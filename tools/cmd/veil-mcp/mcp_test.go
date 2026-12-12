package main

import (
	"bytes"
	"strings"
	"testing"
)

func TestVeilMCPToolsAndCodegen(t *testing.T) {
	sampleVK := `{\"protocol\":\"groth16\",\"curve\":\"bn128\",\"nPublic\":1,\"vk_alpha_1\":[\"1\",\"2\",\"1\"],\"vk_beta_2\":[[\"10\",\"11\"],[\"12\",\"13\"],[\"1\",\"0\"]],\"vk_gamma_2\":[[\"20\",\"21\"],[\"22\",\"23\"],[\"1\",\"0\"]],\"vk_delta_2\":[[\"30\",\"31\"],[\"32\",\"33\"],[\"1\",\"0\"]],\"IC\":[[\"1\",\"2\",\"1\"],[\"3\",\"4\",\"1\"]]}`

	input := strings.Join([]string{
		`{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}`,
		`{"jsonrpc":"2.0","method":"notifications/initialized"}`,
		`{"jsonrpc":"2.0","id":2,"method":"tools/list"}`,
		`{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"veil_codegen_gno","arguments":{"pkg_name":"demo","verification_key_json":"` + sampleVK + `"}}}`,
		`{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"veil_build_vote_cmd","arguments":{"network":"mainnet","proposal_id":1,"proof_hex":"aabb","nullifier":"12345","vote_choice":1,"key_name":"voter"}}}`,
	}, "\n") + "\n"

	var out bytes.Buffer
	if err := serve(strings.NewReader(input), &out); err != nil {
		t.Fatalf("serve failed: %v", err)
	}
	lines := strings.Split(strings.TrimSpace(out.String()), "\n")
	if len(lines) != 4 {
		t.Fatalf("expected 4 responses, got %d:\n%s", len(lines), out.String())
	}
	if !strings.Contains(lines[2], "groth16.MustHexVK") || !strings.Contains(lines[2], "package demo") {
		t.Fatalf("unexpected codegen output: %s", lines[2])
	}
	if !strings.Contains(lines[3], "gnoland-1") || !strings.Contains(lines[3], "CastAnonymousVote") {
		t.Fatalf("unexpected vote cmd output: %s", lines[3])
	}
}
