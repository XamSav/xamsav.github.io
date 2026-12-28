// Motor de subida de "Subir a itch.io".
//
// Reimplementa la parte de `butler push` que necesita la app, sobre las mismas
// librerías oficiales de itch.io (go-itchio, wharf, lake, httpkit).
//
// Protocolo: lee una petición JSON por stdin (así la clave API nunca aparece en
// los argumentos ni en el entorno del proceso) y escribe un objeto JSON por
// línea en stdout. La última línea es siempre de tipo "result" o "error".
package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"os"
	"os/signal"
	"sort"
	"sync"
	"sync/atomic"
	"syscall"
	"time"

	itchio "github.com/itchio/go-itchio"
)

type request struct {
	Cmd     string   `json:"cmd"`
	Key     string   `json:"key"`
	Server  string   `json:"server"`
	DNS     []string `json:"dns"`
	Src     string   `json:"src"`
	Target  string   `json:"target"`
	Channel string   `json:"channel"`
	Version string   `json:"version"`
	Hidden  bool     `json:"hidden"`
}

type object map[string]any

type emitter struct {
	mu  sync.Mutex
	enc *json.Encoder
}

func (e *emitter) emit(typ string, o object) {
	if o == nil {
		o = object{}
	}
	o["type"] = typ
	e.mu.Lock()
	defer e.mu.Unlock()
	_ = e.enc.Encode(o)
}

func main() {
	os.Exit(run(os.Stdin, os.Stdout))
}

func run(in io.Reader, out io.Writer) int {
	em := &emitter{enc: json.NewEncoder(out)}

	var req request
	if err := json.NewDecoder(in).Decode(&req); err != nil {
		em.emit("error", object{"code": "internal", "message": "petición no válida: " + err.Error()})
		return 2
	}

	// Process.destroy() de Android manda SIGTERM: se cancela la subida y se
	// avisa a itch.io para que la build no se quede a medias.
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGTERM, os.Interrupt)
	defer stop()
	// destroy() también cierra stdout: sin esto, la siguiente línea de progreso
	// mataría el proceso por SIGPIPE antes de poder avisar.
	signal.Notify(make(chan os.Signal, 1), syscall.SIGPIPE)

	useDNS(req.DNS)

	client := itchio.ClientWithKey(req.Key)
	client.UserAgent = "itch-uploader-android"
	if req.Server != "" {
		client.SetServer(req.Server)
	}

	res, err := dispatch(ctx, client, req, em)
	if err != nil {
		code, msg := describe(ctx, err)
		em.emit("error", object{"code": code, "message": msg})
		return 1
	}
	em.emit("result", res)
	return 0
}

func dispatch(ctx context.Context, client *itchio.Client, req request, em *emitter) (object, error) {
	switch req.Cmd {
	case "games":
		return listGames(ctx, client)
	case "channels":
		return listChannels(ctx, client, req.Target)
	case "push":
		return push(ctx, client, req, em)
	}
	return nil, fmt.Errorf("orden desconocida: %q", req.Cmd)
}

func listGames(ctx context.Context, client *itchio.Client) (object, error) {
	ctx, cancel := context.WithTimeout(ctx, time.Minute)
	defer cancel()

	profile, err := client.GetProfile(ctx)
	if err != nil {
		return nil, err
	}
	if profile.User == nil {
		return nil, errors.New("itch.io no ha devuelto el perfil")
	}
	list, err := client.ListProfileGames(ctx)
	if err != nil {
		return nil, err
	}
	games := []object{}
	for _, g := range list.Games {
		cover := g.StillCoverURL // la portada normal puede ser un GIF
		if cover == "" {
			cover = g.CoverURL
		}
		games = append(games, object{
			"id": g.ID, "title": g.Title, "url": g.URL, "published": g.PublishedAt != nil, "cover": cover,
		})
	}
	return object{"username": profile.User.Username, "games": games}, nil
}

func listChannels(ctx context.Context, client *itchio.Client, target string) (object, error) {
	ctx, cancel := context.WithTimeout(ctx, time.Minute)
	defer cancel()

	res, err := client.ListChannels(ctx, target)
	if err != nil {
		return nil, err
	}
	channels := []object{}
	for name, ch := range res.Channels {
		o := object{"name": name, "version": "", "pending": false}
		if ch != nil {
			o["pending"] = ch.Pending != nil
			if ch.Head != nil {
				o["version"] = ch.Head.UserVersion
			}
		}
		channels = append(channels, o)
	}
	sort.Slice(channels, func(i, j int) bool {
		return channels[i]["name"].(string) < channels[j]["name"].(string)
	})
	return object{"channels": channels}, nil
}

// describe clasifica el error para que la app pueda mostrar un texto claro.
func describe(ctx context.Context, err error) (string, string) {
	if ctx.Err() != nil {
		return "cancelled", "cancelado"
	}
	if ae, ok := itchio.AsAPIError(err); ok {
		if ae.StatusCode == 401 || ae.StatusCode == 403 {
			return "auth", ae.Error()
		}
		for _, m := range ae.Messages {
			if m == "invalid key" || m == "missing authorization header" {
				return "auth", ae.Error()
			}
		}
		return "api", ae.Error()
	}
	var ne net.Error
	if errors.As(err, &ne) {
		return "network", err.Error()
	}
	return "internal", err.Error()
}

// useDNS hace que Go resuelva nombres con los servidores que le pasa la app:
// Android no tiene /etc/resolv.conf y sin esto Go preguntaría a localhost.
func useDNS(servers []string) {
	if len(servers) == 0 {
		return
	}
	var next atomic.Uint32
	net.DefaultResolver = &net.Resolver{
		PreferGo: true,
		Dial: func(ctx context.Context, network, _ string) (net.Conn, error) {
			i := int(next.Add(1)-1) % len(servers)
			var d net.Dialer
			return d.DialContext(ctx, network, net.JoinHostPort(servers[i], "53"))
		},
	}
}
