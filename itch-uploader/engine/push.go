package main

// Adaptado de cmd/push de butler (https://github.com/itchio/butler),
// licencia MIT, Copyright (c) 2018 Leaf Corcoran and Amos Wenger.

import (
	"context"
	"net/http"
	"sync/atomic"
	"time"

	itchio "github.com/itchio/go-itchio"
	"github.com/itchio/headway/counter"
	"github.com/itchio/headway/state"
	"github.com/itchio/httpkit/uploader"
	"github.com/itchio/lake/pools"
	"github.com/itchio/lake/tlc"
	"github.com/itchio/savior/seeksource"
	"github.com/itchio/wharf/pwr"
	"github.com/itchio/wharf/wsync"
	"github.com/pkg/errors"
)

const apiTimeout = 2 * time.Minute

func push(ctx context.Context, client *itchio.Client, req request, em *emitter) (res object, retErr error) {
	spec, err := itchio.ParseSpec(req.Target + ":" + req.Channel)
	if err != nil {
		return nil, err
	}
	if err := spec.EnsureChannel(); err != nil {
		return nil, err
	}

	em.emit("stage", object{"stage": "scan"})
	container, err := tlc.WalkAny(ctx, req.Src, tlc.WalkOpts{Filter: tlc.PresetFilter})
	if err != nil {
		return nil, errors.Wrap(err, "leyendo los archivos")
	}
	pool, err := pools.New(ctx, container, req.Src)
	if err != nil {
		return nil, errors.Wrap(err, "abriendo los archivos")
	}
	defer pool.Close()
	if err := container.FixPermissions(ctx, pool); err != nil {
		return nil, errors.Wrap(err, "ajustando permisos")
	}
	if len(container.Files) == 0 {
		return nil, errors.New("no hay ningún archivo que subir")
	}
	if err := container.Validate(); err != nil {
		return nil, errors.Wrap(err, "hay archivos que itch.io no admite")
	}

	em.emit("stage", object{"stage": "create"})
	created, err := withTimeout(ctx, func(ctx context.Context) (*itchio.CreateBuildResponse, error) {
		return client.CreateBuild(ctx, itchio.CreateBuildParams{
			Target:      spec.Target,
			Channel:     spec.Channel,
			UserVersion: req.Version,
			Hidden:      req.Hidden,
			SourceSize:  container.Size,
		})
	})
	if err != nil {
		return nil, errors.Wrap(err, "creando la build")
	}
	buildID := created.Build.ID
	defer func() {
		if retErr != nil {
			// contexto nuevo: también hay que avisar si se ha cancelado
			failCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
			defer cancel()
			_, _ = client.CreateBuildFailure(failCtx, itchio.CreateBuildFailureParams{
				BuildID: buildID, Message: retErr.Error(), Fatal: true,
			})
		}
	}()

	previous := &pwr.SignatureInfo{Container: &tlc.Container{}, Hashes: []wsync.BlockHash{}}
	if parent := created.Build.ParentBuild.ID; parent != 0 {
		em.emit("stage", object{"stage": "previous"})
		previous, err = fetchSignature(ctx, client, parent)
		if err != nil {
			return nil, errors.Wrap(err, "leyendo la build anterior")
		}
	}

	patchFile, err := createFile(ctx, client, buildID, itchio.BuildFileTypePatch)
	if err != nil {
		return nil, err
	}
	sigFile, err := createFile(ctx, client, buildID, itchio.BuildFileTypeSignature)
	if err != nil {
		return nil, err
	}

	em.emit("stage", object{"stage": "upload"})
	pushCtx, cancelPush := context.WithCancel(ctx)
	defer cancelPush()

	var uploaded, read atomic.Int64
	patchUp := uploader.NewResumableUpload(pushCtx, patchFile.UploadURL,
		uploader.WithProgressListener(func(n int64) { uploaded.Store(n) }))
	sigUp := uploader.NewResumableUpload(pushCtx, sigFile.UploadURL)
	patch := counter.NewWriter(patchUp)
	sig := counter.NewWriter(sigUp)

	stopProgress := reportProgress(em, container.Size, patch.Count, &uploaded, &read)
	defer stopProgress()

	dctx := &pwr.DiffContext{
		Compression: &pwr.CompressionSettings{
			Algorithm: pwr.CompressionAlgorithm_BROTLI,
			Quality:   1,
		},
		SourceContainer: container,
		Pool:            pool,
		TargetContainer: previous.Container,
		TargetSignature: previous.Hashes,
		Consumer: &state.Consumer{OnProgress: func(p float64) {
			read.Store(int64(float64(container.Size) * p))
		}},
	}
	if err := dctx.WritePatch(pushCtx, patch, sig); err != nil {
		return nil, errors.Wrap(err, "subiendo")
	}
	if err := both(patchUp.Close, sigUp.Close); err != nil {
		return nil, errors.Wrap(err, "subiendo")
	}
	stopProgress()

	em.emit("stage", object{"stage": "finalize"})
	finalize := func(id, size int64) func() error {
		return func() error {
			_, err := withTimeout(ctx, func(ctx context.Context) (*itchio.FinalizeBuildFileResponse, error) {
				return client.FinalizeBuildFile(ctx, itchio.FinalizeBuildFileParams{
					BuildID: buildID, FileID: id, Size: size,
				})
			})
			return err
		}
	}
	if err := both(finalize(patchFile.ID, patch.Count()), finalize(sigFile.ID, sig.Count())); err != nil {
		return nil, errors.Wrap(err, "finalizando la build")
	}

	return object{
		"buildId": buildID, "channel": spec.Channel,
		"size": container.Size, "uploaded": patch.Count(),
	}, nil
}

// reportProgress emite el avance dos veces por segundo. Lo que ya se ha leído y
// no ha acabado en el parche (comprimido o reutilizado) se descuenta del total.
func reportProgress(em *emitter, size int64, patched func() int64, uploaded, read *atomic.Int64) func() {
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan struct{})
	go func() {
		defer close(done)
		ticker := time.NewTicker(500 * time.Millisecond)
		defer ticker.Stop()
		best := 0.0
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				up := uploaded.Load()
				total := size - read.Load() + patched()
				if total > 0 {
					best = max(best, min(1, float64(up)/float64(total)))
				}
				em.emit("progress", object{"progress": best, "uploaded": up})
			}
		}
	}()
	return func() { cancel(); <-done }
}

func createFile(ctx context.Context, client *itchio.Client, buildID int64, typ itchio.BuildFileType) (*itchio.FileUploadSpec, error) {
	return withTimeout(ctx, func(ctx context.Context) (*itchio.FileUploadSpec, error) {
		res, err := client.CreateBuildFile(ctx, itchio.CreateBuildFileParams{
			BuildID:        buildID,
			Type:           typ,
			SubType:        itchio.BuildFileSubTypeDefault,
			FileUploadType: itchio.FileUploadTypeDeferredResumable,
		})
		if err != nil {
			return nil, errors.Wrap(err, "preparando la subida")
		}
		req, err := http.NewRequestWithContext(ctx, http.MethodPost, res.File.UploadURL, nil)
		if err != nil {
			return nil, errors.WithStack(err)
		}
		for k, v := range res.File.UploadHeaders {
			req.Header.Add(k, v)
		}
		session, err := client.HTTPClient.Do(req)
		if err != nil {
			return nil, errors.Wrap(err, "abriendo la sesión de subida")
		}
		defer session.Body.Close()
		if session.StatusCode != http.StatusCreated {
			return nil, errors.Errorf("abriendo la sesión de subida: HTTP %d", session.StatusCode)
		}
		return &itchio.FileUploadSpec{ID: res.File.ID, UploadURL: session.Header.Get("Location")}, nil
	})
}

func fetchSignature(ctx context.Context, client *itchio.Client, buildID int64) (*pwr.SignatureInfo, error) {
	files, err := withTimeout(ctx, func(ctx context.Context) (*itchio.ListBuildFilesResponse, error) {
		return client.ListBuildFiles(ctx, buildID)
	})
	if err != nil {
		return nil, err
	}
	file := itchio.FindBuildFile(itchio.BuildFileTypeSignature, files.Files)
	if file == nil {
		return nil, errors.Errorf("la build %d no tiene firma", buildID)
	}
	reader, err := client.OpenBuildFileDownload(ctx, itchio.BuildFileDownloadParams{BuildID: buildID, FileID: file.ID})
	if err != nil {
		return nil, err
	}
	defer reader.Close()
	source := seeksource.FromFile(reader)
	if _, err := source.Resume(nil); err != nil {
		return nil, err
	}
	sig, err := pwr.ReadSignature(ctx, source)
	if err != nil {
		return nil, err
	}
	return sig, sig.Container.Validate()
}

func withTimeout[T any](ctx context.Context, f func(context.Context) (T, error)) (T, error) {
	ctx, cancel := context.WithTimeout(ctx, apiTimeout)
	defer cancel()
	return f(ctx)
}

func both(a, b func() error) error {
	errs := make(chan error, 2)
	go func() { errs <- a() }()
	go func() { errs <- b() }()
	first, second := <-errs, <-errs
	if first != nil {
		return first
	}
	return second
}
