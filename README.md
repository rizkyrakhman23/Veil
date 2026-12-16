# Veil — Native Groth16 ZK-SNARK Verifier SDK & Anonymous GovDAO on Gno.land

[![CI](https://github.com/rizkyrakhman23/Veil/actions/workflows/ci.yml/badge.svg)](https://github.com/rizkyrakhman23/Veil/actions/workflows/ci.yml)
[![Live WASM Prover](https://img.shields.io/badge/Live_App-GitHub_Pages_WASM_Prover-10B981?style=flat-square)](https://rizkyrakhman23.github.io/Veil/)
![Precompile](https://img.shields.io/badge/Gno.land_v1.8.1-crypto%2Fbn254_EIP--196%2F197-38BDF8?style=flat-square)
![Circuit](https://img.shields.io/badge/Circom_v2.2.3-2%2C429_R1CS_·_PSE_Ceremony-A855F7?style=flat-square)

**The first end-to-end Groth16 ZK-SNARK stack built directly on Gno.land `v1.8.1`'s native `crypto/bn254` precompile (`G1Add`, `G1Mul`, `PairingCheck`): reusable pure-Gno verifier SDK, `snarkjs -> Gno` verifier code generator, universal on-chain verifier registry, anonymous GovDAO voting realm, and a real in-browser WebAssembly Groth16 prover.**

> Built for the **Gnome Tavern Hackathon** (Gno.land × DoraHacks). Veil is an independent community project and is not affiliated with or endorsed by Gno.land.

- **Live Web App (Real In-Browser WASM Groth16 Prover + `snarkjs -> Gno` Codegen):** [https://rizkyrakhman23.github.io/Veil/](https://rizkyrakhman23.github.io/Veil/)
- **1080p Narrated Walkthrough Video (Real Live Browser WASM + `gno test` `crypto/bn254`, 1m 58s):** [`docs/veil-demo-1080p.mp4`](docs/veil-demo-1080p.mp4)
- **Measured GnoVM `crypto/bn254` Gas & Proof Benchmarks:** [`docs/BENCHMARKS.md`](docs/BENCHMARKS.md)
- **Live Onyx Testnet Receipts:** [`docs/DEPLOY_ONYX.md`](docs/DEPLOY_ONYX.md)

<p align="center">
  <img src="docs/img/prover-verified.png" alt="Veil Real In-Browser WASM Groth16 ZK Prover — BN254 Proof Verified Live" width="100%" />
</p>

| Cryptographic 1-Bit Tamper Rejection | First `snarkjs -> Gno v1.8.1` Verifier Codegen |
|---|---|
| ![Tamper Rejection](docs/img/prover-tamper.png) | ![Codegen Gno](docs/img/codegen-gno.png) |

---

## Live Deployments (`onyx-1` Testnet — Deployer `g17jy52z95k4d7y4c25n9els05nfw40layx8ymjr`)

| Layer | Package / Realm Path | Block Height | Gas Used | TX Hash |
|---|---|---:|---:|---|
| **Layer 1 — Pure Groth16 BN254 Verifier** | [`gno.land/p/g17jy52z95k4d7y4c25n9els05nfw40layx8ymjr/veil/groth16`](https://onyx.testnets.gno.land/p/g17jy52z95k4d7y4c25n9els05nfw40layx8ymjr/veil/groth16) | **`1,810,509`** | **`23,067,122`** | `dqxELNudlFmLzlcwCDcJDFnFOKotJ7RsYKKnSB9PCJQ=` |
| **Layer 2 — Anonymous GovDAO & Verifier Registry** | [`gno.land/r/g17jy52z95k4d7y4c25n9els05nfw40layx8ymjr/veil/v1`](https://onyx.testnets.gno.land/r/g17jy52z95k4d7y4c25n9els05nfw40layx8ymjr/veil/v1) | **`1,810,511`** | **`40,284,834`** | `7QF7hSzFbM4Xn3kYm9epJEBAxxtGkf0UAZ2cOBP96g4=` |
| **Live On-Chain ZK Election (`GP-42` + 3 Real BN254 Votes + Custom Verifier)** | [`veil/v1:p/1` (Live On-Chain SVG Tally)](https://onyx.testnets.gno.land/r/g17jy52z95k4d7y4c25n9els05nfw40layx8ymjr/veil/v1:p/1) | **`1,891,192–1,891,201`** | **`27.0M–28.1M` / vote** | [`6 verified TXs in DEPLOY_ONYX.md`](docs/DEPLOY_ONYX.md) |

*Mainnet (`gnoland-1`) deploys from the exact same canonical deployer (`g17jy52z95k4d7y4c25n9els05nfw40layx8ymjr`) via `scripts/deploy.ps1 -Network mainnet`.*

---

## Why Veil?

1. **Zero ZK-SNARK Infrastructure on Gno.land Until Now:** Gno `v1.8.1` shipped native `crypto/bn254` precompiles (`G1Add`, `G1Mul`, `PairingCheck` — EIP-196/197), yet developers had no pure-Gno Groth16 verifier package and no `snarkjs -> Gno` verifier generator (especially given the subtle `snarkjs [real, imag]` vs EIP-197 `[imag, real]` G2 coordinate swap).
2. **Public GovDAO Votes Invite Coercion & Whale Intimidation:** Today every governance vote on Gno.land publicly links wallet identity to ballot choice. Veil proves eligible membership in an 8-level Poseidon Merkle tree and enforces a deterministic per-proposal nullifier (`Poseidon(secret, proposalId)`) while keeping the voter's identity mathematically hidden — any relayer can submit the 256-byte proof on-chain.

---

## Architecture (Zero Mocks — 100% Real BN254 Groth16 Cryptography)

```text
circuits/anonymous_vote.circom  (Circom v2.2.3 · 2,429 non-linear R1CS · Official PSE 80-contributor ptau13)
  ├── Private inputs: secret, pathElements[8], pathIndices[8]
  ├── Public inputs : merkleRoot, nullifierHash, proposalId, voteChoice ∈ {0, 1, 2}
  └── Artifacts     : anonymous_vote.wasm (1.94 MB) + anonymous_vote_final.zkey (2.31 MB)

Layer 1 (Pure Gno Package — Zero math/big, Fixed-Width 256-Bit Arithmetic)
  gno.land/p/<deployer>/veil/groth16
    ├── Verify / VerifyHex     (e(-A, B) · e(α, β) · e(vk_x, γ) · e(C, δ) == 1 via native crypto/bn254)
    ├── ParseScalar            (canonical 32-byte Fr scalar check < 21888242...95617; prevents malleability)
    └── NegateG1               (exact Fq - y negation over BN254 base field prime)

Layer 2 (Stateful Gno Realm)
  gno.land/r/<deployer>/veil/v1
    ├── CreateProposal / CastAnonymousVote (real BN254 pairing check + canonical nullifier replay guard + SVG tally)
    └── RegisterVerifier / VerifyRegisteredProof / AttestCustomProof (universal developer ZK verifier registry)

Layer 3 (Zero-Dependency Go Tooling + Real Browser WASM Prover)
  ├── tools/cmd/veil-codegen   (snarkjs verification_key.json -> Gno v1.8.1 verifier with EIP-197 G2 swap)
  ├── tools/cmd/veil-mcp       (pure Go stdlib JSON-RPC 2.0 MCP server for AI agents)
  └── web/                     (real snarkjs.groth16.fullProve() in browser WASM + live Gno codegen + RPC explorer)
```

---

## Measured GnoVM `v1.8.1` `crypto/bn254` Benchmarks

All numbers directly measured via `gno test -p 1 -v` against real `circom v2.2.3` + `snarkjs v0.8.0` proofs:

| Test Suite / Operation | Result | Measured Gas |
|---|---|---:|
| `p/groth16`: `TestVerifyRealSnarkJSGroth16ProofsOnBN254` (3 real proofs: YES / NO / ABSTAIN) | **PASS** | `91,853,615` (`~30.6M / proof`) |
| `p/groth16`: `TestBallotTamperingAndBitFlipRejected` (ballot swap, wrong proposal, 1-bit flip) | **PASS** | `92,085,629` |
| `p/groth16`: `TestScalarMalleabilityAndZeroForgeryRejected` (`>= Fr`, wrong count, all-zero) | **PASS** | `76,373,683` |
| `r/veil`: `TestAnonymousGovDAOVotingEndToEndWithRealGroth16Proofs` (3 votes + replay + tamper + SVG) | **PASS** | `121,210,612` |
| `r/veil`: `TestUniversalGroth16VerifierRegistry` (custom developer VK registration & attestation) | **PASS** | `104,478,903` |
| `tools/`: `TestParseAndGenerateGnoSwapsG2ToEIP197` + `TestVeilMCPToolsAndCodegen` | **PASS** | Go stdlib (0 external deps) |

---

## Quickstart (Reproduce Everything Locally)

```bash
# 1. Verify real Circom/snarkjs Groth16 proofs inside GnoVM v1.8.1 crypto/bn254
gno test -v ./gno/p/groth16
gno test -v ./gno/r/veil

# 2. Convert ANY snarkjs verification_key.json into a Gno v1.8.1 verifier
cd tools
go test -v ./...
go run ./cmd/veil-codegen -vk ../circuits/build/verification_key.json -pkg myverifier -out verifier.gno

# 3. Run the real in-browser WASM Groth16 Prover
cd ../web && npm install && npm run dev
```
