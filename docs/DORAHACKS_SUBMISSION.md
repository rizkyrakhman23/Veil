# DoraHacks BUIDL Submission Packet — Veil

> Copy-paste ready submission materials for **Gnome Tavern Hackathon | Gno.land**.
> **Compliance Check:** Project name `Veil` does **NOT** use the `"Gno"` prefix.

## Project Name
**Veil**

## One-Line Tagline
First native Groth16 ZK-SNARK Verifier SDK (`crypto/bn254`), `snarkjs -> Gno` verifier codegen, universal verifier registry, and anonymous GovDAO voting with a real in-browser WASM prover on Gno.land v1.8.1.

## Categories
- **Realm** (`r/.../veil/v1` — Anonymous GovDAO Voting & Universal Groth16 Registry)
- **Tools / Reusable Package** (`p/.../veil/groth16`, `veil-codegen` Go CLI, `veil-mcp` AI MCP server)
- **dApp** (Real In-Browser `snarkjs` WebAssembly Groth16 Prover + Live Gno Codegen)

## Top-of-Description Deployment Links (Update Mainnet Line After `gnoland-1` Deploy)

```markdown
### Live Links & Deployments (Deployer: `g17jy52z95k4d7y4c25n9els05nfw40layx8ymjr`)
- **Live Web App (Real Browser WASM Groth16 Prover + snarkjs→Gno Codegen):** https://rizkyrakhman23.github.io/Veil/
- **1080p Narrated Walkthrough Video (1m 58s — Real WASM Proving + Adversarial Lab + GnoVM `crypto/bn254`):** https://github.com/rizkyrakhman23/Veil/blob/main/docs/veil-demo-1080p.mp4
- **GitHub Repository (CI Passing — Gno v1.8.1 crypto/bn254 + Go + Web):** https://github.com/rizkyrakhman23/Veil
- **Measured GnoVM crypto/bn254 Benchmarks:** https://github.com/rizkyrakhman23/Veil/blob/main/docs/BENCHMARKS.md
- **Mainnet (`gnoland-1`):** _(Pending Batch 2 GPAS/screening GNOT to `g17jy52z95k4d7y4c25n9els05nfw40layx8ymjr` — will deploy with the exact same key and update link here before Dec 18 01:00 UTC)_
- **Onyx Testnet (`onyx-1`) — Pure Groth16 Verifier (`groth16`):** `gno.land/p/g17jy52z95k4d7y4c25n9els05nfw40layx8ymjr/veil/groth16` (Height `1,810,509`, Gas `23,067,122`, TX `dqxELNudlFmLzlcwCDcJDFnFOKotJ7RsYKKnSB9PCJQ=`)
- **Onyx Testnet (`onyx-1`) — Anonymous GovDAO & Verifier Registry (`veil/v1`):** `gno.land/r/g17jy52z95k4d7y4c25n9els05nfw40layx8ymjr/veil/v1` (Height `1,810,511`, Gas `40,284,834`, TX `7QF7hSzFbM4Xn3kYm9epJEBAxxtGkf0UAZ2cOBP96g4=`)
```

## Full BUIDL Description

**Veil** brings real, production-grade **Groth16 Zero-Knowledge Proofs (ZK-SNARKs)** to Gno.land `v1.8.1` by building the first complete end-to-end ZK stack on top of Gno's native `crypto/bn254` EIP-196/197 precompiles (`G1Add`, `G1Mul`, `PairingCheck`):

1. **Reusable Pure-Gno Groth16 BN254 Verifier (`p/.../veil/groth16`):** Zero `math/big` dependencies — uses constant-width 256-bit big-endian byte arithmetic for `Fq` point negation (`NegateG1`) and strict `Fr` scalar-field range checks (`< 21888242...95617`) to defeat malleability attacks, executing the full 4-pairing equation $e(-A,B)\cdot e(\alpha,\beta)\cdot e(\text{vk}_x,\gamma)\cdot e(C,\delta)=1$ in **`~30.6M` gas per proof**.
2. **Real Circom v2.2.3 Circuit & Official PSE Trusted Setup (`circuits/anonymous_vote.circom`):** 2,429 non-linear R1CS constraints proving Poseidon Merkle-tree membership (depth 8, up to 256 DAO voters), deterministic per-proposal nullifier (`Poseidon(secret, proposalId)`), and R1CS-bound ballot choice (`0=No, 1=Yes, 2=Abstain`) — compiled against the official Ethereum Foundation PSE 80-contributor `ppot_0080_13.ptau` ceremony.
3. **Anonymous GovDAO Voting & Universal Developer Verifier Registry (`r/.../veil/v1`):** Eliminates whale coercion and public vote pressure in Gno.land governance while letting any relayer submit 256-byte proofs without revealing voter wallets. Canonical `0x`-hex nullifier normalization prevents hex/decimal double-vote replay. Also lets any developer register their own Circom `VerifyingKey` on-chain (`RegisterVerifier`, `VerifyRegisteredProof`, `AttestCustomProof`).
4. **First `snarkjs -> Gno v1.8.1` Verifier Code Generator (`tools/cmd/veil-codegen` & `veil-mcp`):** Automatically pads BN254 coordinates to 32-byte big-endian hex and performs the critical `snarkjs [real, imag]` → EIP-197 `[imag, real]` G2 coordinate swap so any Circom developer can deploy a Gno verifier in 10 seconds.
5. **Zero-Mock Real Browser WASM Prover (`https://rizkyrakhman23.github.io/Veil/`):** Judges generate real Groth16 proofs in Chrome via `snarkjs.groth16.fullProve()`, test 1-bit proof tampering, ballot-swap attacks, and double-vote nullifier replay live, and convert any `verification_key.json` into Gno code right in the browser.
