import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import * as snarkjs from 'snarkjs';
import { buildPoseidon } from 'circomlibjs';

const ROOT = 'C:\\Users\\rizkyrakhman\\.gemini\\antigravity\\scratch\\veil-gno';
const CIRCUITS = path.join(ROOT, 'circuits');
const BUILD = path.join(CIRCUITS, 'build');
const CIRCOM = 'C:\\Users\\rizkyrakhman\\tools\\bin\\circom.exe';
const DEPTH = 8;

fs.mkdirSync(BUILD, { recursive: true });

function decToHex32(decStr) {
  return BigInt(decStr).toString(16).padStart(64, '0');
}

// Pack snarkjs Groth16 proof into exact 256-byte EIP-196/197 hex:
// A(x,y) [64B] || B(x_imag, x_real, y_imag, y_real) [128B] || C(x,y) [64B]
function packProofHex(proof) {
  const ax = decToHex32(proof.pi_a[0]);
  const ay = decToHex32(proof.pi_a[1]);
  // CRITICAL: snarkjs stores Fq2 as [real, imag]; EIP-197 & Gno bn254 require [imag, real]!
  const bxi = decToHex32(proof.pi_b[0][1]);
  const bxr = decToHex32(proof.pi_b[0][0]);
  const byi = decToHex32(proof.pi_b[1][1]);
  const byr = decToHex32(proof.pi_b[1][0]);
  const cx = decToHex32(proof.pi_c[0]);
  const cy = decToHex32(proof.pi_c[1]);
  return ax + ay + bxi + bxr + byi + byr + cx + cy;
}

function packG1Hex(pt) {
  return decToHex32(pt[0]) + decToHex32(pt[1]);
}

function packG2Hex(pt) {
  return decToHex32(pt[0][1]) + decToHex32(pt[0][0]) + decToHex32(pt[1][1]) + decToHex32(pt[1][0]);
}

async function main() {
  console.log('1. Compiling circuits/anonymous_vote.circom with circom v2.2.3...');
  execFileSync(CIRCOM, [
    path.join(CIRCUITS, 'anonymous_vote.circom'),
    '--r1cs', '--wasm', '--sym',
    '-o', BUILD,
  ], { stdio: 'inherit', cwd: CIRCUITS });

  const r1cs = path.join(BUILD, 'anonymous_vote.r1cs');
  const wasm = path.join(BUILD, 'anonymous_vote_js', 'anonymous_vote.wasm');
  const ptau0 = path.join(BUILD, 'pot13_0000.ptau');
  const ptau1 = path.join(BUILD, 'pot13_0001.ptau');
  const ptauFinal = path.join(BUILD, 'pot13_final.ptau');
  const zkey0 = path.join(BUILD, 'anonymous_vote_0000.zkey');
  const zkeyFinal = path.join(BUILD, 'anonymous_vote_final.zkey');
  const vkPath = path.join(BUILD, 'verification_key.json');

  if (!fs.existsSync(zkeyFinal)) {
    const hermezPtau = path.join(BUILD, 'ppot_0080_13.ptau');
    let ptauToUse = hermezPtau;
    if (!fs.existsSync(hermezPtau)) {
      console.log('2. Running local BN254 Powers-of-Tau (2^13 = 8192 constraints)...');
      await snarkjs.powersOfTau.newAccumulator(await snarkjs.curves.getCurveFromName('bn128'), 13, ptau0);
      await snarkjs.powersOfTau.contribute(ptau0, ptau1, 'Veil Gnome Tavern Phase1', 'veil-gno-bn254-phase1-entropy-2026');
      await snarkjs.powersOfTau.preparePhase2(ptau1, ptauFinal);
      ptauToUse = ptauFinal;
    } else {
      console.log('2. Using official PSE Ethereum Foundation 80-contributor Powers-of-Tau (ppot_0080_13.ptau)...');
    }

    console.log('3. Running Groth16 circuit-specific Phase-2 setup...');
    await snarkjs.zKey.newZKey(r1cs, ptauToUse, zkey0);
    await snarkjs.zKey.contribute(zkey0, zkeyFinal, 'Veil Gnome Tavern Phase2', 'veil-gno-bn254-phase2-entropy-2026');

    const vKey = await snarkjs.zKey.exportVerificationKey(zkeyFinal);
    fs.writeFileSync(vkPath, JSON.stringify(vKey, null, 2));

    for (const f of [ptau0, ptau1, ptauFinal, zkey0]) {
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
  }

  const vKey = JSON.parse(fs.readFileSync(vkPath, 'utf-8'));

  console.log('4. Building real 8-level Poseidon Merkle Tree (4 GovDAO voters) & generating 3 real Groth16 proofs...');
  const poseidon = await buildPoseidon();
  const F = poseidon.F;
  const H1 = (a) => F.toObject(poseidon([BigInt(a)]));
  const H2 = (a, b) => F.toObject(poseidon([BigInt(a), BigInt(b)]));

  // 4 realistic GovDAO voter secrets (kept private in real voting; deterministic here for reproducible test vectors)
  const secrets = [
    BigInt('0x1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f8'),
    BigInt('0x2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f809'),
    BigInt('0x3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f8091a'),
    BigInt('0x4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f8091a2b'),
  ];
  const leaves = secrets.map((s) => H1(s));

  // Build full 8-level binary Poseidon tree (zero leaf = 0n)
  const zeros = [0n];
  for (let lvl = 0; lvl < DEPTH; lvl++) {
    zeros.push(H2(zeros[lvl], zeros[lvl]));
  }

  let layer = [...leaves];
  const layers = [layer];
  for (let lvl = 0; lvl < DEPTH; lvl++) {
    const next = [];
    const len = Math.max(2, Math.ceil(layer.length / 2) * 2);
    for (let i = 0; i < len; i += 2) {
      const left = i < layer.length ? layer[i] : zeros[lvl];
      const right = i + 1 < layer.length ? layer[i + 1] : zeros[lvl];
      next.push(H2(left, right));
    }
    layer = next;
    layers.push(layer);
  }
  const merkleRoot = layers[DEPTH][0];

  function getMerkleProof(leafIdx) {
    const pathElements = [];
    const pathIndices = [];
    let idx = leafIdx;
    for (let lvl = 0; lvl < DEPTH; lvl++) {
      const isRight = idx % 2 === 1;
      const sibIdx = isRight ? idx - 1 : idx + 1;
      const sib = sibIdx < layers[lvl].length ? layers[lvl][sibIdx] : zeros[lvl];
      pathElements.push(sib.toString());
      pathIndices.push(isRight ? '1' : '0');
      idx = Math.floor(idx / 2);
    }
    return { pathElements, pathIndices };
  }

  const proposalId = 1n;
  const testVotes = [
    { voter: 'alice', idx: 0, choice: 1n, label: 'YES' },
    { voter: 'bob', idx: 1, choice: 0n, label: 'NO' },
    { voter: 'carol', idx: 2, choice: 2n, label: 'ABSTAIN' },
  ];

  const vectors = {
    depth: DEPTH,
    proposalId: proposalId.toString(),
    merkleRootDec: merkleRoot.toString(),
    merkleRootHex: decToHex32(merkleRoot.toString()),
    vk: {
      alpha1Hex: packG1Hex(vKey.vk_alpha_1),
      beta2Hex: packG2Hex(vKey.vk_beta_2),
      gamma2Hex: packG2Hex(vKey.vk_gamma_2),
      delta2Hex: packG2Hex(vKey.vk_delta_2),
      icHex: vKey.IC.map(packG1Hex),
    },
    voters: secrets.map((s, i) => ({
      index: i,
      secretHex: '0x' + s.toString(16),
      commitmentDec: leaves[i].toString(),
    })),
    proofs: [],
  };

  for (const tv of testVotes) {
    const { pathElements, pathIndices } = getMerkleProof(tv.idx);
    const nullifier = H2(secrets[tv.idx], proposalId);
    const input = {
      secret: secrets[tv.idx].toString(),
      pathElements,
      pathIndices,
      merkleRoot: merkleRoot.toString(),
      nullifierHash: nullifier.toString(),
      proposalId: proposalId.toString(),
      voteChoice: tv.choice.toString(),
    };
    const t0 = Date.now();
    const { proof, publicSignals } = await snarkjs.groth16.fullProve(input, wasm, zkeyFinal);
    const ms = Date.now() - t0;
    const verified = await snarkjs.groth16.verify(vKey, publicSignals, proof);
    if (!verified) throw new Error(`snarkjs verify failed for ${tv.voter}!`);
    console.log(`  [${tv.voter}] vote=${tv.label} proved in ${ms}ms | snarkjs verify=${verified}`);
    vectors.proofs.push({
      voter: tv.voter,
      label: tv.label,
      choice: Number(tv.choice),
      proveMs: ms,
      nullifierDec: nullifier.toString(),
      nullifierHex: decToHex32(nullifier.toString()),
      proofHex: packProofHex(proof),
      publicSignals,
    });
  }

  fs.writeFileSync(path.join(BUILD, 'test_vectors.json'), JSON.stringify(vectors, null, 2));
  console.log('SUCCESS: Real Circom + Groth16 artifacts and test_vectors.json generated!');
  console.log(`  wasm size: ${(fs.statSync(wasm).size / 1024).toFixed(1)} KB`);
  console.log(`  zkey size: ${(fs.statSync(zkeyFinal).size / 1024).toFixed(1)} KB`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
