# Veil — Measured GnoVM `crypto/bn254` & WASM Proving Benchmarks

All figures below are **directly measured** using `circom v2.2.3`, `snarkjs v0.8.0`, official Ethereum Foundation PSE 80-contributor `ppot_0080_13.ptau`, `gno v1.8.1` (`gno test -v`), and live `gnokey v1.8.1` Onyx Testnet (`onyx-1`) deployments.

## 1. Circom Circuit Metrics (`circuits/anonymous_vote.circom`)
- **Curve:** BN254 (`alt_bn128`)
- **Trusted Setup Phase 1:** Official PSE Multi-Party Powers-of-Tau (`ppot_0080_13.ptau`, 80 contributors, 8,192 capacity)
- **Constraints:** `2,429` non-linear R1CS + `2,666` linear (`5,106` wires, `143` template instances)
- **Public Signals (4):** `merkleRoot`, `nullifierHash`, `proposalId`, `voteChoice`
- **Private Inputs (17):** `secret`, `pathElements[8]`, `pathIndices[8]` (supports up to `256` eligible DAO voters)
- **Browser Artifacts:** `anonymous_vote.wasm` (`1,943.2 KB`) + `anonymous_vote_final.zkey` (`2,318.9 KB`)
- **Measured Proving Time (Node/WASM):** `2,099 ms` – `2,695 ms` per proof; proof size strictly **256 bytes (`512` hex chars)**.

## 2. GnoVM `v1.8.1` `crypto/bn254` Verification Gas
| Test | Description | Measured Gas |
|---|---|---:|
| `TestVerifyRealSnarkJSGroth16ProofsOnBN254` | 3 real Groth16 proofs (4 public inputs each) | `91,853,615` (**`~30.62M` gas/proof**) |
| `TestBallotTamperingAndBitFlipRejected` | Ballot swap + wrong proposal + 1-bit proof flip | `92,085,629` |
| `TestScalarMalleabilityAndZeroForgeryRejected` | Scalar `>= Fr`, wrong count, all-zero forgery | `76,373,683` |
| `TestAnonymousGovDAOVotingEndToEndWithRealGroth16Proofs` | CreateProposal + 3 real votes + replay & tamper blocks + SVG Render | `121,210,612` |
| `TestUniversalGroth16VerifierRegistry` | RegisterVerifier + read-only verify + stateful AttestCustomProof | `104,478,903` |

## 3. Live Onyx Testnet (`onyx-1`) Deployment Receipts
| Layer | Package / Realm Path | Block Height | Gas Used | TX Hash |
|---|---|---:|---:|---|
| Layer 1 (`p/`) | `gno.land/p/g17jy52z95k4d7y4c25n9els05nfw40layx8ymjr/veil/groth16` | `1,810,509` | `23,067,122` | `dqxELNudlFmLzlcwCDcJDFnFOKotJ7RsYKKnSB9PCJQ=` |
| Layer 2 (`r/`) | `gno.land/r/g17jy52z95k4d7y4c25n9els05nfw40layx8ymjr/veil/v1` | `1,810,511` | `40,284,834` | `7QF7hSzFbM4Xn3kYm9epJEBAxxtGkf0UAZ2cOBP96g4=` |
