pragma circom 2.1.6;

include "./node_modules/circomlib/circuits/poseidon.circom";
include "./node_modules/circomlib/circuits/mux1.circom";

// MerkleInclusionProof verifies that `leaf` is a member of a binary Poseidon
// Merkle tree of depth `levels` with root `root`.
template MerkleInclusionProof(levels) {
    signal input leaf;
    signal input pathElements[levels];
    signal input pathIndices[levels];
    signal output root;

    component hashers[levels];
    component mux[levels];

    signal hashes[levels + 1];
    hashes[0] <== leaf;

    for (var i = 0; i < levels; i++) {
        // Enforce pathIndices[i] is strictly boolean (0 or 1)
        pathIndices[i] * (1 - pathIndices[i]) === 0;

        mux[i] = MultiMux1(2);
        mux[i].c[0][0] <== hashes[i];
        mux[i].c[0][1] <== pathElements[i];
        mux[i].c[1][0] <== pathElements[i];
        mux[i].c[1][1] <== hashes[i];
        mux[i].s <== pathIndices[i];

        hashers[i] = Poseidon(2);
        hashers[i].inputs[0] <== mux[i].out[0];
        hashers[i].inputs[1] <== mux[i].out[1];
        hashes[i + 1] <== hashers[i].out;
    }

    root <== hashes[levels];
}

// AnonymousVote proves:
//  1. Knowledge of `secret` whose commitment Poseidon(secret) is inside the
//     eligible GovDAO Merkle tree (`merkleRoot`).
//  2. Correct deterministic `nullifierHash = Poseidon(secret, proposalId)` so
//     each eligible member can vote at most once per proposal without revealing
//     which leaf they own.
//  3. `voteChoice` is strictly in {0 (No), 1 (Yes), 2 (Abstain)} and bound into
//     the SNARK proof so no relayer or front-runner can tamper with the ballot.
template AnonymousVote(levels) {
    // Private inputs (known ONLY to the voter in browser WASM)
    signal input secret;
    signal input pathElements[levels];
    signal input pathIndices[levels];

    // Public inputs (verified on-chain by Gno.land crypto/bn254)
    signal input merkleRoot;
    signal input nullifierHash;
    signal input proposalId;
    signal input voteChoice;

    // 1. Leaf commitment = Poseidon(secret)
    component commitHasher = Poseidon(1);
    commitHasher.inputs[0] <== secret;

    // 2. Verify Merkle tree inclusion against public merkleRoot
    component tree = MerkleInclusionProof(levels);
    tree.leaf <== commitHasher.out;
    for (var i = 0; i < levels; i++) {
        tree.pathElements[i] <== pathElements[i];
        tree.pathIndices[i] <== pathIndices[i];
    }
    tree.root === merkleRoot;

    // 3. Enforce unique per-proposal nullifier = Poseidon(secret, proposalId)
    component nullHasher = Poseidon(2);
    nullHasher.inputs[0] <== secret;
    nullHasher.inputs[1] <== proposalId;
    nullHasher.out === nullifierHash;

    // 4. Enforce voteChoice in {0, 1, 2} and bind it non-trivially to constraints
    signal vMinus1;
    vMinus1 <== voteChoice - 1;
    signal v01;
    v01 <== voteChoice * vMinus1;
    v01 * (voteChoice - 2) === 0;
}

component main {public [merkleRoot, nullifierHash, proposalId, voteChoice]} = AnonymousVote(8);
