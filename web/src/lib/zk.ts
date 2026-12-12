import * as snarkjs from 'snarkjs';

export interface VoterProfile {
  index: number;
  label: string;
  role: string;
  secretHex: string;
  commitmentDec: string;
  pathElements: string[];
  pathIndices: string[];
}

export interface GeneratedVoteProof {
  voterLabel: string;
  proposalId: string;
  choice: 0 | 1 | 2;
  choiceLabel: 'NO' | 'YES' | 'ABSTAIN';
  merkleRoot: string;
  nullifierDec: string;
  nullifierHex: string;
  proofHex: string;
  rawProof: snarkjs.Groth16Proof;
  publicSignals: string[];
  proveMs: number;
  localVerified: boolean;
}

export function decToHex32(decStr: string): string {
  return BigInt(decStr).toString(16).padStart(64, '0');
}

/**
 * Packs a snarkjs BN254 Groth16 proof into exact 256-byte (512 hex char) EIP-196/197 format
 * expected by Gno.land v1.8.1 crypto/bn254 (with G2 [imag, real] coordinate swap).
 */
export function packProofHex(proof: snarkjs.Groth16Proof): string {
  const ax = decToHex32(proof.pi_a[0]);
  const ay = decToHex32(proof.pi_a[1]);
  const bxi = decToHex32(proof.pi_b[0][1]);
  const bxr = decToHex32(proof.pi_b[0][0]);
  const byi = decToHex32(proof.pi_b[1][1]);
  const byr = decToHex32(proof.pi_b[1][0]);
  const cx = decToHex32(proof.pi_c[0]);
  const cy = decToHex32(proof.pi_c[1]);
  return ax + ay + bxi + bxr + byi + byr + cx + cy;
}

export function unpackProofHexToSnarkJS(proofHex: string): snarkjs.Groth16Proof {
  const clean = proofHex.replace(/^0x/i, '').trim();
  if (clean.length !== 512) throw new Error('Proof hex must be exactly 512 chars (256 bytes)');
  const chunk = (i: number) => BigInt('0x' + clean.slice(i * 64, (i + 1) * 64)).toString(10);
  return {
    pi_a: [chunk(0), chunk(1), '1'],
    // Reverse EIP-197 [imag, real] back to snarkjs [real, imag]
    pi_b: [
      [chunk(3), chunk(2)],
      [chunk(5), chunk(4)],
      ['1', '0'],
    ],
    pi_c: [chunk(6), chunk(7), '1'],
    protocol: 'groth16',
    curve: 'bn128',
  };
}

let cachedVKey: unknown = null;

export async function loadVerificationKey(): Promise<Record<string, unknown>> {
  if (cachedVKey) return cachedVKey as Record<string, unknown>;
  const res = await fetch(`${import.meta.env.BASE_URL}zk/verification_key.json`);
  if (!res.ok) throw new Error('Failed to load verification_key.json');
  cachedVKey = await res.json();
  return cachedVKey as Record<string, unknown>;
}

/**
 * Generates a REAL BN254 Groth16 ZK-SNARK proof directly in the user's browser via WebAssembly.
 */
export async function generateRealVoteProof(
  voter: VoterProfile,
  merkleRoot: string,
  nullifierDec: string,
  proposalId: string,
  choice: 0 | 1 | 2,
): Promise<GeneratedVoteProof> {
  const input = {
    secret: BigInt(voter.secretHex).toString(10),
    pathElements: voter.pathElements,
    pathIndices: voter.pathIndices,
    merkleRoot,
    nullifierHash: nullifierDec,
    proposalId,
    voteChoice: String(choice),
  };

  const wasmUrl = `${import.meta.env.BASE_URL}zk/anonymous_vote.wasm`;
  const zkeyUrl = `${import.meta.env.BASE_URL}zk/anonymous_vote_final.zkey`;
  const vKey = await loadVerificationKey();

  const t0 = performance.now();
  const { proof, publicSignals } = await snarkjs.groth16.fullProve(input, wasmUrl, zkeyUrl);
  const proveMs = Math.round(performance.now() - t0);
  const localVerified = await snarkjs.groth16.verify(vKey, publicSignals, proof);

  const choiceLabel = choice === 1 ? 'YES' : choice === 0 ? 'NO' : 'ABSTAIN';
  return {
    voterLabel: voter.label,
    proposalId,
    choice,
    choiceLabel,
    merkleRoot,
    nullifierDec,
    nullifierHex: '0x' + decToHex32(nullifierDec),
    proofHex: packProofHex(proof),
    rawProof: proof,
    publicSignals,
    proveMs,
    localVerified,
  };
}

export async function verifyProofHexLocally(proofHex: string, publicSignals: string[]): Promise<boolean> {
  try {
    const vKey = await loadVerificationKey();
    const proof = unpackProofHexToSnarkJS(proofHex);
    return await snarkjs.groth16.verify(vKey, publicSignals, proof);
  } catch {
    return false;
  }
}

/**
 * Browser-side equivalent of `veil-codegen`: converts ANY snarkjs verification_key.json
 * into ready-to-deploy Gno.land v1.8.1 crypto/bn254 code with EIP-197 G2 swaps.
 */
export function generateGnoVerifierCode(rawJSON: string, pkgName = 'verifier'): string {
  const vk = JSON.parse(rawJSON);
  if (!vk.vk_alpha_1 || !vk.vk_beta_2 || !vk.vk_gamma_2 || !vk.vk_delta_2 || !Array.isArray(vk.IC)) {
    throw new Error('Missing required Groth16 fields (vk_alpha_1, vk_beta_2, vk_gamma_2, vk_delta_2, IC)');
  }
  const g1 = (pt: string[]) => decToHex32(pt[0]) + decToHex32(pt[1]);
  const g2 = (pt: string[][]) =>
    decToHex32(pt[0][1]) + decToHex32(pt[0][0]) + decToHex32(pt[1][1]) + decToHex32(pt[1][0]);

  const alpha1 = g1(vk.vk_alpha_1);
  const beta2 = g2(vk.vk_beta_2);
  const gamma2 = g2(vk.vk_gamma_2);
  const delta2 = g2(vk.vk_delta_2);
  const icLines = (vk.IC as string[][]).map((pt) => `\t\t"${g1(pt)}",`).join('\n');
  const nPub = vk.nPublic ?? vk.IC.length - 1;

  return `// Code generated by Veil (snarkjs -> Gno.land v1.8.1 crypto/bn254).
// G2 coordinates are pre-swapped to EIP-197 [imag, real] order.
package ${pkgName.trim() || 'verifier'}

import (
\t"gno.land/p/g17jy52z95k4d7y4c25n9els05nfw40layx8ymjr/veil/groth16"
)

const NumPublicInputs = ${nPub}

var circuitVK = groth16.MustHexVK(
\t"${alpha1}",
\t"${beta2}",
\t"${gamma2}",
\t"${delta2}",
\t[]string{
${icLines}
\t},
)

func VerifyingKey() *groth16.VerifyingKey {
\treturn circuitVK
}

func VerifyProof(proofHex string, publicSignals []string) (bool, error) {
\treturn groth16.VerifyHex(circuitVK, proofHex, publicSignals)
}
`;
}
