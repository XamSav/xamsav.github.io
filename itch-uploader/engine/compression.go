package main

import (
	"io"

	"github.com/andybalholm/brotli"
	"github.com/itchio/wharf/pwr"

	_ "github.com/itchio/wharf/decompressors/brotli"
	_ "github.com/itchio/wharf/decompressors/gzip"
)

// brotliCompressor sustituye al de wharf, que usa cgo: así el motor es Go puro
// y se compila para Android sin el NDK.
type brotliCompressor struct{}

func (brotliCompressor) Apply(w io.Writer, quality int32) (io.Writer, error) {
	return brotli.NewWriterLevel(w, int(quality)), nil
}

func init() {
	pwr.RegisterCompressor(pwr.CompressionAlgorithm_BROTLI, brotliCompressor{})
}
