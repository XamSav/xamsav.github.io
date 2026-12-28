package main

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"math/rand"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"syscall"
	"testing"
	"time"

	"github.com/itchio/headway/state"
	"github.com/itchio/httpkit/eos"
	"github.com/itchio/lake/pools/fspool"
	"github.com/itchio/savior/seeksource"
	"github.com/itchio/wharf/pwr/bowl"
	"github.com/itchio/wharf/pwr/patcher"
)

const testKey = "clave-de-prueba"

type storedFile struct {
	kind      string
	build     int
	data      []byte
	finalized bool
}

// fakeItch imita la API de itch.io y el almacén de subidas por trozos.
type fakeItch struct {
	*httptest.Server
	mu       sync.Mutex
	files    []*storedFile
	builds   []map[string]string // formulario con que se creó cada build
	failures []string
	putDelay time.Duration
}

func newFakeItch(t *testing.T) *fakeItch {
	f := &fakeItch{}
	mux := http.NewServeMux()
	reply := func(w http.ResponseWriter, v any) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(v)
	}
	api := func(pattern string, h http.HandlerFunc) {
		mux.HandleFunc(pattern, func(w http.ResponseWriter, r *http.Request) {
			if r.Header.Get("Authorization") != testKey && r.Header.Get("Authorization") != "Bearer "+testKey {
				w.WriteHeader(http.StatusForbidden)
				reply(w, map[string]any{"errors": []string{"invalid key"}})
				return
			}
			_ = r.ParseForm()
			f.mu.Lock()
			defer f.mu.Unlock()
			h(w, r)
		})
	}
	api("GET /profile", func(w http.ResponseWriter, _ *http.Request) {
		reply(w, map[string]any{"user": map[string]any{"id": 1, "username": "tester"}})
	})
	api("GET /profile/games", func(w http.ResponseWriter, _ *http.Request) {
		reply(w, map[string]any{"games": []any{map[string]any{"id": 7, "title": "Mi juego", "url": "https://tester.itch.io/mi-juego", "cover_url": f.URL + "/cover.png", "published_at": "2026-01-02T03:04:05Z"}}})
	})
	api("GET /wharf/channels", func(w http.ResponseWriter, _ *http.Request) {
		reply(w, map[string]any{"channels": map[string]any{
			"html5":   map[string]any{"name": "html5", "head": map[string]any{"id": 1, "user_version": "1.2"}},
			"android": map[string]any{"name": "android"},
		}})
	})
	api("POST /wharf/builds", func(w http.ResponseWriter, r *http.Request) {
		form := map[string]string{}
		for k := range r.Form {
			form[k] = r.Form.Get(k)
		}
		f.builds = append(f.builds, form)
		build := map[string]any{"id": len(f.builds), "upload_id": 1}
		if len(f.builds) > 1 {
			build["parent_build"] = map[string]any{"id": len(f.builds) - 1}
		}
		reply(w, map[string]any{"build": build})
	})
	api("POST /wharf/builds/{build}/files", func(w http.ResponseWriter, r *http.Request) {
		var build int
		fmt.Sscan(r.PathValue("build"), &build)
		f.files = append(f.files, &storedFile{kind: r.Form.Get("type"), build: build})
		id := len(f.files)
		reply(w, map[string]any{"file": map[string]any{
			"id": id, "upload_url": fmt.Sprintf("%s/session/%d", f.URL, id),
			"upload_headers": map[string]string{"x-goog-resumable": "start"},
		}})
	})
	api("GET /wharf/builds/{build}/files", func(w http.ResponseWriter, r *http.Request) {
		list := []any{}
		for i, file := range f.files {
			if fmt.Sprint(file.build) == r.PathValue("build") {
				list = append(list, map[string]any{"id": i + 1, "type": file.kind, "sub_type": "default", "state": "uploaded", "size": len(file.data)})
			}
		}
		reply(w, map[string]any{"files": list})
	})
	api("POST /wharf/builds/{build}/files/{file}", func(w http.ResponseWriter, r *http.Request) {
		file := f.file(r.PathValue("file"))
		if fmt.Sprint(len(file.data)) != r.Form.Get("size") {
			w.WriteHeader(400)
			reply(w, map[string]any{"errors": []string{"size mismatch"}})
			return
		}
		file.finalized = true
		reply(w, map[string]any{})
	})
	api("GET /wharf/builds/{build}/files/{file}/download", func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, f.URL+"/cdn/"+r.PathValue("file"), http.StatusFound)
	})
	api("POST /wharf/builds/{build}/failures", func(w http.ResponseWriter, r *http.Request) {
		f.failures = append(f.failures, r.PathValue("build"))
		reply(w, map[string]any{})
	})
	mux.HandleFunc("GET /cdn/{file}", func(w http.ResponseWriter, r *http.Request) {
		http.ServeContent(w, r, "f", time.Time{}, bytes.NewReader(f.file(r.PathValue("file")).data))
	})
	mux.HandleFunc("POST /session/{file}", func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("x-goog-resumable") != "start" {
			w.WriteHeader(400)
			return
		}
		w.Header().Set("Location", f.URL+"/put/"+r.PathValue("file"))
		w.WriteHeader(http.StatusCreated)
	})
	mux.HandleFunc("PUT /put/{file}", func(w http.ResponseWriter, r *http.Request) {
		data, _ := io.ReadAll(r.Body)
		time.Sleep(f.putDelay)
		f.mu.Lock()
		defer f.mu.Unlock()
		file := f.file(r.PathValue("file"))
		file.data = append(file.data, data...)
		w.Header().Set("Range", fmt.Sprintf("bytes=0-%d", len(file.data)-1))
		if strings.HasSuffix(r.Header.Get("Content-Range"), "/*") {
			w.WriteHeader(http.StatusPermanentRedirect)
		}
	})
	mux.HandleFunc("GET /cover.png", func(w http.ResponseWriter, r *http.Request) {
		http.ServeFile(w, r, "../../docs/img/og-image.png")
	})
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		t.Logf("ruta no esperada: %s %s", r.Method, r.URL.Path)
		if strings.Contains(r.URL.Path, "fail") {
			f.mu.Lock()
			f.failures = append(f.failures, r.URL.Path)
			f.mu.Unlock()
		}
		w.WriteHeader(404)
	})
	f.Server = httptest.NewServer(mux)
	t.Cleanup(f.Server.Close)
	return f
}

func (f *fakeItch) file(id string) *storedFile {
	var i int
	fmt.Sscan(id, &i)
	return f.files[i-1]
}

func call(t *testing.T, req request) (int, []object) {
	t.Helper()
	in, _ := json.Marshal(req)
	var out bytes.Buffer
	code := run(bytes.NewReader(in), &out)
	var lines []object
	dec := json.NewDecoder(&out)
	for dec.More() {
		var o object
		if err := dec.Decode(&o); err != nil {
			t.Fatal(err)
		}
		lines = append(lines, o)
	}
	return code, lines
}

func mustPush(t *testing.T, f *fakeItch, src string) object {
	t.Helper()
	code, lines := call(t, request{Cmd: "push", Key: testKey, Server: f.URL, Src: src, Target: "tester/mi-juego", Channel: "html5", Version: "1.0"})
	last := lines[len(lines)-1]
	if code != 0 || last["type"] != "result" {
		t.Fatalf("la subida ha fallado: %v", last)
	}
	return last
}

// applyPatch reconstruye la build a partir de lo que se ha subido, como hace itch.io.
func applyPatch(t *testing.T, patch []byte, old string) string {
	t.Helper()
	path := filepath.Join(t.TempDir(), "patch.pwr")
	check(t, os.WriteFile(path, patch, 0o600))
	file, err := eos.Open(context.Background(), path)
	check(t, err)
	defer file.Close()
	p, err := patcher.New(seeksource.FromFile(file), &state.Consumer{})
	check(t, err)
	out := t.TempDir()
	pool := fspool.New(p.GetTargetContainer(), old)
	b, err := bowl.NewFreshBowl(context.Background(), bowl.FreshBowlParams{
		SourceContainer: p.GetSourceContainer(), TargetContainer: p.GetTargetContainer(),
		TargetPool: pool, OutputFolder: out,
	})
	check(t, err)
	check(t, p.Resume(nil, pool, b))
	check(t, b.Commit())
	return out
}

func check(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatalf("%+v", err)
	}
}

func randomBytes(seed int64, n int) []byte {
	b := make([]byte, n)
	rand.New(rand.NewSource(seed)).Read(b)
	return b
}

func writeZip(t *testing.T, path string, files map[string][]byte) {
	t.Helper()
	f, err := os.Create(path)
	check(t, err)
	zw := zip.NewWriter(f)
	for name, data := range files {
		w, err := zw.Create(name)
		check(t, err)
		_, err = w.Write(data)
		check(t, err)
	}
	check(t, zw.Close())
	check(t, f.Close())
}

func same(t *testing.T, dir string, files map[string][]byte) {
	t.Helper()
	for name, want := range files {
		got, err := os.ReadFile(filepath.Join(dir, name))
		check(t, err)
		if !bytes.Equal(got, want) {
			t.Fatalf("%s no coincide con el original", name)
		}
	}
}

func TestGamesAndChannels(t *testing.T) {
	f := newFakeItch(t)
	_, lines := call(t, request{Cmd: "games", Key: testKey, Server: f.URL})
	if s := fmt.Sprint(lines); !strings.Contains(s, "tester") || !strings.Contains(s, "https://tester.itch.io/mi-juego") || !strings.Contains(s, "/cover.png") {
		t.Fatal(s)
	}
	_, lines = call(t, request{Cmd: "channels", Key: testKey, Server: f.URL, Target: "tester/mi-juego"})
	if s := fmt.Sprint(lines); !strings.Contains(s, "html5") || !strings.Contains(s, "1.2") {
		t.Fatal(s)
	}
}

func TestBadKey(t *testing.T) {
	f := newFakeItch(t)
	code, lines := call(t, request{Cmd: "games", Key: "mala", Server: f.URL})
	if code == 0 || lines[0]["code"] != "auth" {
		t.Fatal(lines)
	}
}

func TestPushZipThenUpdate(t *testing.T) {
	f := newFakeItch(t)
	src := filepath.Join(t.TempDir(), "juego.zip")

	v1 := map[string][]byte{"index.html": []byte("<h1>v1</h1>"), "Build/data.bin": randomBytes(1, 6<<20)}
	writeZip(t, src, v1)
	mustPush(t, f, src)
	oldDir := applyPatch(t, f.files[0].data, t.TempDir())
	same(t, oldDir, v1)

	v2 := map[string][]byte{"index.html": []byte("<h1>v2</h1>"), "Build/data.bin": v1["Build/data.bin"]}
	writeZip(t, src, v2)
	mustPush(t, f, src)
	patch2 := f.files[2]
	if len(patch2.data) > 1<<20 {
		t.Fatalf("la actualización debería reutilizar datos y ha subido %d bytes", len(patch2.data))
	}
	same(t, applyPatch(t, patch2.data, oldDir), v2)

	for _, file := range f.files {
		if !file.finalized {
			t.Fatalf("archivo sin finalizar: %s", file.kind)
		}
	}
	if b := f.builds[0]; b["channel"] != "html5" || b["target"] != "tester/mi-juego" || b["user_version"] != "1.0" {
		t.Fatal(b)
	}
}

// Un APK es un zip por dentro, pero hay que subirlo tal cual.
func TestPushAPKIsNotUnpacked(t *testing.T) {
	f := newFakeItch(t)
	src := filepath.Join(t.TempDir(), "juego.apk")
	writeZip(t, src, map[string][]byte{"classes.dex": randomBytes(2, 1000)})
	apk, err := os.ReadFile(src)
	check(t, err)
	mustPush(t, f, src)
	same(t, applyPatch(t, f.files[0].data, t.TempDir()), map[string][]byte{"juego.apk": apk})
}

func TestInvalidZip(t *testing.T) {
	f := newFakeItch(t)
	src := filepath.Join(t.TempDir(), "roto.zip")
	check(t, os.WriteFile(src, []byte("esto no es un zip"), 0o600))
	code, _ := call(t, request{Cmd: "push", Key: testKey, Server: f.URL, Src: src, Target: "tester/mi-juego", Channel: "html5"})
	if code == 0 || len(f.builds) != 0 {
		t.Fatalf("no debería crear la build: code=%d builds=%d", code, len(f.builds))
	}
}

// Lanza el binario de verdad y lo cancela como hace la app: Process.destroy()
// de Android manda SIGTERM y además cierra la salida del motor.
func TestCancelReportsFailure(t *testing.T) {
	f := newFakeItch(t)
	f.putDelay = 3 * time.Second
	dir := t.TempDir()
	bin := filepath.Join(dir, "engine")
	if out, err := exec.Command("go", "build", "-o", bin, ".").CombinedOutput(); err != nil {
		t.Fatalf("%s", out)
	}
	src := filepath.Join(dir, "datos.bin")
	check(t, os.WriteFile(src, randomBytes(3, 8<<20), 0o600))
	in, _ := json.Marshal(request{Cmd: "push", Key: testKey, Server: f.URL, Src: src, Target: "tester/mi-juego", Channel: "win"})
	cmd := exec.Command(bin)
	cmd.Stdin = bytes.NewReader(in)
	stdout, err := cmd.StdoutPipe()
	check(t, err)
	check(t, cmd.Start())
	time.Sleep(1200 * time.Millisecond)
	check(t, stdout.Close())
	time.Sleep(700 * time.Millisecond) // le da tiempo a escribir en la salida cerrada
	check(t, cmd.Process.Signal(syscall.SIGTERM))
	_ = cmd.Wait()
	f.mu.Lock()
	defer f.mu.Unlock()
	if len(f.failures) != 1 {
		t.Fatalf("no se ha avisado a itch.io de la cancelación: %v (%v)", f.failures, cmd.ProcessState)
	}
}

// Servidor de pruebas para usar la app en el emulador:
//
//	FAKE_ITCH=:8080 FAKE_ITCH_URL=http://10.0.2.2:8080 go test -run TestServe -timeout 0 .
func TestServe(t *testing.T) {
	addr := os.Getenv("FAKE_ITCH")
	if addr == "" {
		t.Skip("solo con FAKE_ITCH")
	}
	f := newFakeItch(t)
	f.URL = os.Getenv("FAKE_ITCH_URL")
	f.putDelay, _ = time.ParseDuration(os.Getenv("FAKE_ITCH_DELAY")) // para simular una red lenta
	t.Fatal(http.ListenAndServe(addr, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		fmt.Println(r.Method, r.URL.Path, r.Header.Get("Content-Range"), r.ContentLength)
		f.Config.Handler.ServeHTTP(w, r)
	})))
}
