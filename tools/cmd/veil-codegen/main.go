package main

import (
	"flag"
	"fmt"
	"os"

	"github.com/rizkyrakhman23/Veil/tools/pkg/codegen"
)

func main() {
	vkFile := flag.String("vk", "", "path to snarkjs verification_key.json (required)")
	pkgName := flag.String("pkg", "verifier", "target Gno package name")
	outFile := flag.String("out", "", "optional output .gno file path (defaults to stdout)")
	groth16Pkg := flag.String("groth16-pkg", codegen.DefaultGroth16Pkg, "import path for Veil groth16 package")
	flag.Parse()

	if *vkFile == "" {
		fmt.Fprintln(os.Stderr, "usage: veil-codegen -vk verification_key.json [-pkg verifier] [-out verifier.gno]")
		os.Exit(1)
	}

	raw, err := os.ReadFile(*vkFile)
	if err != nil {
		fmt.Fprintf(os.Stderr, "error reading %s: %v\n", *vkFile, err)
		os.Exit(1)
	}

	src, err := codegen.GenerateGno(raw, *pkgName, *groth16Pkg)
	if err != nil {
		fmt.Fprintf(os.Stderr, "codegen failed: %v\n", err)
		os.Exit(1)
	}

	if *outFile != "" {
		if err := os.WriteFile(*outFile, []byte(src), 0o644); err != nil {
			fmt.Fprintf(os.Stderr, "error writing %s: %v\n", *outFile, err)
			os.Exit(1)
		}
		fmt.Fprintf(os.Stderr, "Generated Gno v1.8.1 Groth16 verifier: %s (%d bytes)\n", *outFile, len(src))
		return
	}
	fmt.Print(src)
}
