# Onyx Testnet Deployment Record — Veil (2026-12-12)

- **Chain ID:** `onyx-1`
- **Deployer:** `g17jy52z95k4d7y4c25n9els05nfw40layx8ymjr`
- **Toolchain:** `gno` / `gnokey` `v1.8.1` (Go 1.25.9), `circom v2.2.3`, `snarkjs v0.8.0`
- **RPC Used:** `https://gno.rpc.testnet.cumulo.me:443`

| Layer | Package / Realm Path | Block Height | Gas Used | TX Hash |
|---|---|---:|---:|---|
| Layer 1 (`p/`) | `gno.land/p/g17jy52z95k4d7y4c25n9els05nfw40layx8ymjr/veil/groth16` | `1810509` | `23,067,122` | `dqxELNudlFmLzlcwCDcJDFnFOKotJ7RsYKKnSB9PCJQ=` |
| Layer 2 (`r/`) | `gno.land/r/g17jy52z95k4d7y4c25n9els05nfw40layx8ymjr/veil/v1` | `1810511` | `40,284,834` | `7QF7hSzFbM4Xn3kYm9epJEBAxxtGkf0UAZ2cOBP96g4=` |

## Live On-Chain Groth16 BN254 Verification Transactions (`onyx-1`, 2026-12-16)

Both packages passed GPAS activation and executed real `crypto/bn254` Groth16 pairing verifications live on-chain (`scripts/seed-onchain.ps1 -Network onyx`):

| # | Call | Onyx Block | Gas Used | TX Hash |
|---|---|---:|---:|---|
| 1 | `CreateProposal` (`GP-42`, Poseidon Merkle root) | `1,891,192` | `16,962,700` | `ZprsJLTwIJqN/mTis0E7OZPGJf1FCpJrAtOTvrJOOm8=` |
| 2 | `CastAnonymousVote` (Alice → `YES`, real BN254 Groth16 proof) | `1,891,194` | `27,056,342` | `0KKRAEw5OPaSNmzHBHiBJ7XWy4wxQakhS81rNHcc6XY=` |
| 3 | `CastAnonymousVote` (Bob → `NO`, real BN254 Groth16 proof) | `1,891,196` | `27,177,959` | `P9DiaqJps7N5jFDcE5wBoNnaHmY9zYOKjdItoioENEc=` |
| 4 | `CastAnonymousVote` (Carol → `ABSTAIN`, real BN254 Groth16 proof) | `1,891,197` | `28,080,396` | `iDp92wlpUJcTUEJ0uZeo+YWNVLKnmEDv78qTYxM2XvE=` |
| 5 | `RegisterVerifier` (`govdao-anon-v1` in Universal Registry) | `1,891,199` | `23,005,447` | `vDHytHNCyjWeGiS+zcjHjSlBsgJmGZszvrq4Bmxetqo=` |
| 6 | `AttestCustomProof` (`govdao-anon-v1`, real BN254 proof) | `1,891,201` | `34,898,306` | `sdcSpleIY8r7/YOnsg5Kyn1bNXkl95sjX3+WKFpHg+g=` |

Live `vm/qeval` (`StatsJSON()`): `{"totalProposals":1,"totalVotesVerified":3,"totalVerifiers":1,"totalCustomVerified":1}`
Live `gnoweb`: https://onyx.testnets.gno.land/r/g17jy52z95k4d7y4c25n9els05nfw40layx8ymjr/veil/v1 and `:p/1` (on-chain base64 SVG tally).
