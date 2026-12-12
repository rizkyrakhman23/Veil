package main

import (
	"bufio"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"strings"

	"github.com/rizkyrakhman23/Veil/tools/pkg/codegen"
)

const (
	serverName    = "veil-mcp"
	serverVersion = "1.0.0"
	protoVersion  = "2024-11-05"
	deployerAddr  = "g17jy52z95k4d7y4c25n9els05nfw40layx8ymjr"
)

type rpcReq struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id,omitempty"`
	Method  string          `json:"method"`
	Params  json.RawMessage `json:"params,omitempty"`
}

type rpcResp struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id,omitempty"`
	Result  any             `json:"result,omitempty"`
	Error   *rpcErr         `json:"error,omitempty"`
}

type rpcErr struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type toolDef struct {
	Name        string         `json:"name"`
	Description string         `json:"description"`
	InputSchema map[string]any `json:"inputSchema"`
}

func toolsList() []toolDef {
	return []toolDef{
		{
			Name:        "veil_codegen_gno",
			Description: "Convert a snarkjs Groth16 verification_key.json into a ready-to-deploy Gno.land v1.8.1 crypto/bn254 verifier file (with automatic EIP-197 G2 [imag, real] coordinate swap).",
			InputSchema: map[string]any{
				"type":     "object",
				"required": []string{"verification_key_json"},
				"properties": map[string]any{
					"verification_key_json": map[string]any{"type": "string", "description": "Raw JSON from snarkjs zkey export verificationkey"},
					"pkg_name":              map[string]any{"type": "string", "default": "verifier"},
				},
			},
		},
		{
			Name:        "veil_build_vote_cmd",
			Description: "Generate a ready-to-run gnokey v1.8.1 CLI command for CastAnonymousVote on Veil (onyx-1 or gnoland-1).",
			InputSchema: map[string]any{
				"type":     "object",
				"required": []string{"proposal_id", "proof_hex", "nullifier", "vote_choice"},
				"properties": map[string]any{
					"network":     map[string]any{"type": "string", "enum": []string{"onyx", "mainnet"}, "default": "onyx"},
					"proposal_id": map[string]any{"type": "integer"},
					"proof_hex":   map[string]any{"type": "string"},
					"nullifier":   map[string]any{"type": "string"},
					"vote_choice": map[string]any{"type": "integer", "description": "0=No, 1=Yes, 2=Abstain"},
					"key_name":    map[string]any{"type": "string", "default": "mykey"},
				},
			},
		},
		{
			Name:        "veil_build_register_verifier_cmd",
			Description: "Generate a gnokey v1.8.1 command to register a custom Circom/snarkjs VerifyingKey on-chain in Veil's universal Groth16 registry.",
			InputSchema: map[string]any{
				"type":     "object",
				"required": []string{"slug", "description", "verification_key_json"},
				"properties": map[string]any{
					"network":               map[string]any{"type": "string", "enum": []string{"onyx", "mainnet"}, "default": "onyx"},
					"slug":                  map[string]any{"type": "string"},
					"description":           map[string]any{"type": "string"},
					"verification_key_json": map[string]any{"type": "string"},
					"key_name":              map[string]any{"type": "string", "default": "mykey"},
				},
			},
		},
	}
}

func handleReq(req rpcReq) *rpcResp {
	switch req.Method {
	case "initialize":
		return &rpcResp{
			JSONRPC: "2.0",
			ID:      req.ID,
			Result: map[string]any{
				"protocolVersion": protoVersion,
				"capabilities":    map[string]any{"tools": map[string]any{}},
				"serverInfo":      map[string]any{"name": serverName, "version": serverVersion},
			},
		}
	case "notifications/initialized", "initialized":
		return nil
	case "tools/list":
		return &rpcResp{JSONRPC: "2.0", ID: req.ID, Result: map[string]any{"tools": toolsList()}}
	case "tools/call":
		var p struct {
			Name      string         `json:"name"`
			Arguments map[string]any `json:"arguments"`
		}
		if err := json.Unmarshal(req.Params, &p); err != nil {
			return &rpcResp{JSONRPC: "2.0", ID: req.ID, Error: &rpcErr{Code: -32602, Message: err.Error()}}
		}
		text, isErr := runTool(p.Name, p.Arguments)
		return &rpcResp{
			JSONRPC: "2.0",
			ID:      req.ID,
			Result: map[string]any{
				"isError": isErr,
				"content": []map[string]string{{"type": "text", "text": text}},
			},
		}
	default:
		return &rpcResp{JSONRPC: "2.0", ID: req.ID, Error: &rpcErr{Code: -32601, Message: "method not found"}}
	}
}

func strArg(m map[string]any, k, def string) string {
	if v, ok := m[k].(string); ok && strings.TrimSpace(v) != "" {
		return strings.TrimSpace(v)
	}
	return def
}

func chainMeta(net string) (string, string) {
	if strings.EqualFold(net, "mainnet") || strings.EqualFold(net, "gnoland-1") {
		return "gnoland-1", "https://rpc.gno.land:443"
	}
	return "onyx-1", "https://gno.rpc.testnet.cumulo.me:443"
}

func runTool(name string, args map[string]any) (string, bool) {
	switch name {
	case "veil_codegen_gno":
		raw := strArg(args, "verification_key_json", "")
		pkg := strArg(args, "pkg_name", "verifier")
		src, err := codegen.GenerateGno([]byte(raw), pkg, "")
		if err != nil {
			return err.Error(), true
		}
		return src, false

	case "veil_build_vote_cmd":
		chainID, remote := chainMeta(strArg(args, "network", "onyx"))
		key := strArg(args, "key_name", "mykey")
		cmd := fmt.Sprintf(`gnokey maketx call \
  -pkgpath "gno.land/r/%s/veil/v1" \
  -func "CastAnonymousVote" \
  -args "%v" \
  -args "%s" \
  -args "%s" \
  -args "%v" \
  -gas-fee 1000000ugnot \
  -gas-wanted 25000000 \
  -max-deposit 1000000ugnot \
  -broadcast \
  -chainid "%s" \
  -remote "%s" \
  %s`, deployerAddr, args["proposal_id"], strArg(args, "proof_hex", ""), strArg(args, "nullifier", ""), args["vote_choice"], chainID, remote, key)
		return cmd, false

	case "veil_build_register_verifier_cmd":
		chainID, remote := chainMeta(strArg(args, "network", "onyx"))
		key := strArg(args, "key_name", "mykey")
		vk, err := codegen.ParseSnarkJSVKey([]byte(strArg(args, "verification_key_json", "")))
		if err != nil {
			return err.Error(), true
		}
		cmd := fmt.Sprintf(`gnokey maketx call \
  -pkgpath "gno.land/r/%s/veil/v1" \
  -func "RegisterVerifier" \
  -args "%s" \
  -args "%s" \
  -args "%s" \
  -args "%s" \
  -args "%s" \
  -args "%s" \
  -args "%s" \
  -gas-fee 1000000ugnot \
  -gas-wanted 30000000 \
  -max-deposit 2000000ugnot \
  -broadcast \
  -chainid "%s" \
  -remote "%s" \
  %s`, deployerAddr, strArg(args, "slug", ""), strArg(args, "description", ""),
			vk.Alpha1Hex, vk.Beta2Hex, vk.Gamma2Hex, vk.Delta2Hex, strings.Join(vk.ICHex, ","),
			chainID, remote, key)
		return cmd, false

	default:
		return "unknown tool: " + name, true
	}
}

func serve(r io.Reader, w io.Writer) error {
	sc := bufio.NewScanner(r)
	sc.Buffer(make([]byte, 0, 64*1024), 2*1024*1024)
	enc := json.NewEncoder(w)
	for sc.Scan() {
		line := strings.TrimSpace(sc.Text())
		if line == "" {
			continue
		}
		var req rpcReq
		if err := json.Unmarshal([]byte(line), &req); err != nil {
			_ = enc.Encode(&rpcResp{JSONRPC: "2.0", Error: &rpcErr{Code: -32700, Message: err.Error()}})
			continue
		}
		if resp := handleReq(req); resp != nil {
			if err := enc.Encode(resp); err != nil {
				return err
			}
		}
	}
	return sc.Err()
}

func main() {
	if err := serve(os.Stdin, os.Stdout); err != nil {
		fmt.Fprintf(os.Stderr, "veil-mcp error: %v\n", err)
		os.Exit(1)
	}
}
