package codegen

import (
	"strings"
	"testing"
)

func TestParseAndGenerateGnoSwapsG2ToEIP197(t *testing.T) {
	sample := `{
		"protocol": "groth16",
		"curve": "bn128",
		"nPublic": 2,
		"vk_alpha_1": ["1", "2", "1"],
		"vk_beta_2": [["10", "11"], ["12", "13"], ["1", "0"]],
		"vk_gamma_2": [["20", "21"], ["22", "23"], ["1", "0"]],
		"vk_delta_2": [["30", "31"], ["32", "33"], ["1", "0"]],
		"IC": [["1", "2", "1"], ["3", "4", "1"], ["5", "6", "1"]]
	}`

	vk, err := ParseSnarkJSVKey([]byte(sample))
	if err != nil {
		t.Fatalf("ParseSnarkJSVKey failed: %v", err)
	}
	if vk.NPublic != 2 || len(vk.ICHex) != 3 {
		t.Fatalf("unexpected nPublic/IC: %d / %d", vk.NPublic, len(vk.ICHex))
	}
	// Verify EIP-197 swap: beta_2 [x_real=10=0x0a, x_imag=11=0x0b] -> x_imag (0x0b) MUST come first!
	if !strings.HasPrefix(vk.Beta2Hex, strings.Repeat("0", 62)+"0b"+strings.Repeat("0", 62)+"0a") {
		t.Fatalf("G2 EIP-197 [imag, real] swap failed: got %s", vk.Beta2Hex[:128])
	}

	src, err := GenerateGno([]byte(sample), "veil", "")
	if err != nil {
		t.Fatalf("GenerateGno failed: %v", err)
	}
	for _, want := range []string{"package veil", "groth16.MustHexVK", "NumPublicInputs = 2", "func VerifyProof"} {
		if !strings.Contains(src, want) {
			t.Fatalf("generated Gno missing %q", want)
		}
	}
}
