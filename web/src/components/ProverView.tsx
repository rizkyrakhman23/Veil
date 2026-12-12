import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Cpu,
  Copy,
  Check,
  Send,
  AlertTriangle,
  Fingerprint,
  Lock,
  Loader2,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import {
  GeneratedVoteProof,
  VoterProfile,
  generateRealVoteProof,
  verifyProofHexLocally,
} from '../lib/zk';
import { NetworkConfig, buildGnokeyVoteCmd, submitVoteViaAdena } from '../lib/gno';

interface BundleVoter extends VoterProfile {
  nullifiersByProposal: Record<string, string>;
}

interface MerkleBundle {
  depth: number;
  merkleRoot: string;
  voters: BundleVoter[];
}

interface ProverViewProps {
  net: NetworkConfig;
  walletAddr: string | null;
}

const PROPOSALS = [
  { id: '1', title: 'GP-42: Fund Gno.land ZK Ecosystem Grants (50,000 GNOT)' },
  { id: '2', title: 'GP-43: Enable BN254 Gas Schedule Optimization on gnoland-1' },
  { id: '3', title: 'GP-44: Adopt Anonymous Groth16 Ballots for GovDAO Tier-1' },
];

export const ProverView: React.FC<ProverViewProps> = ({ net, walletAddr }) => {
  const [bundle, setBundle] = useState<MerkleBundle | null>(null);
  const [voterIdx, setVoterIdx] = useState(0);
  const [proposalId, setProposalId] = useState('1');
  const [choice, setChoice] = useState<0 | 1 | 2>(1);

  const [proving, setProving] = useState(false);
  const [proof, setProof] = useState<GeneratedVoteProof | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Real cryptographic adversarial test feedback
  const [attackResult, setAttackResult] = useState<{ label: string; valid: boolean; detail: string } | null>(null);

  // Local nullifier ledger mirroring r/.../veil/v1 CastAnonymousVote checks
  const [spentNullifiers, setSpentNullifiers] = useState<Record<string, boolean>>({});
  const [tally, setTally] = useState<{ yes: number; no: number; abstain: number }>({ yes: 0, no: 0, abstain: 0 });
  const [receipts, setReceipts] = useState<Array<{ nullifier: string; choice: string; ms: number; proposalId: string }>>([]);

  const [copied, setCopied] = useState(false);
  const [txMsg, setTxMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}zk/merkle_bundle.json`)
      .then((r) => r.json())
      .then((d: MerkleBundle) => setBundle(d))
      .catch((e) => setErr(`Failed to load Poseidon Merkle tree: ${(e as Error).message}`));
  }, []);

  const selectedVoter = bundle?.voters[voterIdx] ?? null;

  const handleGenerate = async () => {
    if (!bundle || !selectedVoter) return;
    setProving(true);
    setErr(null);
    setAttackResult(null);
    setTxMsg(null);
    try {
      const nullifierDec = selectedVoter.nullifiersByProposal[proposalId];
      const generated = await generateRealVoteProof(
        selectedVoter,
        bundle.merkleRoot,
        nullifierDec,
        proposalId,
        choice,
      );
      setProof(generated);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setProving(false);
    }
  };

  const handleTamperBit = async () => {
    if (!proof) return;
    const last = proof.proofHex[511] === 'a' ? 'b' : 'a';
    const flipped = proof.proofHex.slice(0, 511) + last;
    const ok = await verifyProofHexLocally(flipped, proof.publicSignals);
    setAttackResult({
      label: '1-Bit Flip Attack on Proof.C',
      valid: ok,
      detail: ok
        ? 'Unexpectedly accepted'
        : 'CRYPTOGRAPHICALLY REJECTED — BN254 pairing check e(-A,B)·e(α,β)·e(vk_x,γ)·e(C,δ) != 1',
    });
  };

  const handleTamperBallot = async () => {
    if (!proof) return;
    const swappedChoice = proof.choice === 1 ? '0' : '1';
    const tamperedSignals = [proof.publicSignals[0], proof.publicSignals[1], proof.publicSignals[2], swappedChoice];
    const ok = await verifyProofHexLocally(proof.proofHex, tamperedSignals);
    setAttackResult({
      label: `Front-Runner Ballot Swap (${proof.choiceLabel} → ${swappedChoice === '1' ? 'YES' : 'NO'})`,
      valid: ok,
      detail: ok
        ? 'Unexpectedly accepted'
        : 'CRYPTOGRAPHICALLY REJECTED — voteChoice is bound inside the Groth16 R1CS constraints',
    });
  };

  const handleRecordVerifiedVote = async () => {
    if (!proof) return;
    const ok = await verifyProofHexLocally(proof.proofHex, proof.publicSignals);
    if (!ok) {
      setAttackResult({ label: 'Proof Invalid', valid: false, detail: 'BN254 pairing verification failed.' });
      return;
    }
    const key = `${proof.proposalId}:${proof.nullifierHex}`;
    if (spentNullifiers[key]) {
      setAttackResult({
        label: 'Double-Vote Nullifier Replay Attack',
        valid: false,
        detail: `BLOCKED — Nullifier ${proof.nullifierHex.slice(0, 14)}… already spent on Proposal #${proof.proposalId}!`,
      });
      return;
    }
    setSpentNullifiers((prev) => ({ ...prev, [key]: true }));
    setTally((t) => ({
      yes: t.yes + (proof.choice === 1 ? 1 : 0),
      no: t.no + (proof.choice === 0 ? 1 : 0),
      abstain: t.abstain + (proof.choice === 2 ? 1 : 0),
    }));
    setReceipts((prev) => [
      { nullifier: proof.nullifierHex, choice: proof.choiceLabel, ms: proof.proveMs, proposalId: proof.proposalId },
      ...prev,
    ]);
    setAttackResult({
      label: 'Anonymous Ballot Accepted (Zero Identity Link)',
      valid: true,
      detail: `Real Groth16 proof verified & nullifier recorded — voter address never revealed.`,
    });
  };

  const handleAdenaSubmit = async () => {
    if (!proof) return;
    if (!walletAddr) {
      setTxMsg('Connect Adena wallet in the top bar, or copy the exact gnokey v1.8.1 CLI command below.');
      return;
    }
    try {
      setTxMsg(`Broadcasting CastAnonymousVote(#${proof.proposalId}) via Adena...`);
      const hash = await submitVoteViaAdena(
        net,
        walletAddr,
        proof.proposalId,
        proof.proofHex,
        proof.nullifierHex,
        proof.choice,
      );
      setTxMsg(`Submitted on ${net.chainId}! Tx hash: ${hash}`);
    } catch (e) {
      setTxMsg(`Tx error: ${(e as Error).message}`);
    }
  };

  const gnokeyCmd = proof
    ? buildGnokeyVoteCmd(net, proof.proposalId, proof.proofHex, proof.nullifierHex, proof.choice)
    : '';

  const copyCmd = () => {
    if (!gnokeyCmd) return;
    navigator.clipboard.writeText(gnokeyCmd);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="veil-panel rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 font-semibold text-emerald-300">
              100% REAL WASM GROTH16 PROVER · ZERO MOCKS
            </span>
            <span className="rounded-full border border-sky-500/35 bg-sky-500/10 px-3 py-1 text-sky-300">
              BN254 (alt_bn128) · PSE 80-Contributor Ceremony
            </span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-white">
            Generate a Real Zero-Knowledge GovDAO Ballot in Your Browser
          </h2>
          <p className="text-sm text-slate-300 max-w-3xl">
            Runs real <code className="text-emerald-300">snarkjs.groth16.fullProve()</code> against our compiled{' '}
            <code className="text-sky-300">anonymous_vote.circom</code> (2,429 non-linear constraints, depth-8 Poseidon Merkle tree).
            The 256-byte EIP-196/197 proof verifies identically inside Gno.land v1.8.1&apos;s native{' '}
            <code className="text-emerald-300">crypto/bn254</code> precompile.
          </p>
        </div>
        {bundle && (
          <div className="rounded-xl border border-slate-800 bg-slate-950/90 px-4 py-3 font-mono text-[11px] max-w-xs">
            <div className="text-slate-400">Poseidon Merkle Root (Depth {bundle.depth})</div>
            <div className="text-emerald-300 truncate mt-0.5">{bundle.merkleRoot}</div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Real WASM Prover Controls */}
        <div className="lg:col-span-6 veil-panel rounded-2xl p-6 space-y-5">
          <div className="space-y-2">
            <label className="text-xs font-mono uppercase tracking-wider text-slate-400">
              1. GovDAO Proposal
            </label>
            <select
              value={proposalId}
              onChange={(e) => {
                setProposalId(e.target.value);
                setProof(null);
                setAttackResult(null);
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
            >
              {PROPOSALS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-mono uppercase tracking-wider text-slate-400">
              2. Private Voter Identity (Stays 100% Local in Browser WASM)
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {bundle?.voters.map((v) => (
                <button
                  key={v.index}
                  onClick={() => {
                    setVoterIdx(v.index);
                    setProof(null);
                    setAttackResult(null);
                  }}
                  className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                    voterIdx === v.index
                      ? 'border-emerald-500/60 bg-emerald-500/12'
                      : 'border-slate-800 bg-slate-950/80 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">{v.label}</span>
                    <Lock className="h-3.5 w-3.5 text-emerald-400" />
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{v.role}</div>
                  <div className="font-mono text-[10px] text-slate-500 truncate mt-1">
                    leaf: {v.commitmentDec.slice(0, 18)}…
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-mono uppercase tracking-wider text-slate-400">
              3. Private Ballot Choice (Bound Into R1CS Constraints)
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {([
                { v: 1 as const, label: 'YES', cls: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200' },
                { v: 0 as const, label: 'NO', cls: 'border-red-500/50 bg-red-500/15 text-red-200' },
                { v: 2 as const, label: 'ABSTAIN', cls: 'border-slate-500/50 bg-slate-500/15 text-slate-200' },
              ]).map((opt) => (
                <button
                  key={opt.v}
                  onClick={() => {
                    setChoice(opt.v);
                    setProof(null);
                    setAttackResult(null);
                  }}
                  className={`rounded-xl border py-2.5 font-mono text-xs font-bold transition cursor-pointer ${
                    choice === opt.v ? opt.cls : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={handleGenerate}
            disabled={proving || !bundle}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 transition cursor-pointer shadow-lg shadow-emerald-500/20"
          >
            {proving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Computing Real BN254 Groth16 Proof in WASM…
              </>
            ) : (
              <>
                <Cpu className="h-4 w-4" />
                Generate Real Groth16 ZK Proof (WASM)
              </>
            )}
          </button>

          {err && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 font-mono text-xs text-red-300">
              {err}
            </div>
          )}

          {/* Live Anonymous Tally */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4 space-y-2.5">
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="text-slate-400">VERIFIED ANONYMOUS TALLY (SESSION)</span>
              <span className="text-emerald-300">
                YES {tally.yes} · NO {tally.no} · ABSTAIN {tally.abstain}
              </span>
            </div>
            {receipts.length > 0 ? (
              <div className="space-y-1.5 max-h-28 overflow-y-auto">
                {receipts.map((r, i) => (
                  <div key={i} className="flex items-center justify-between font-mono text-[11px] text-slate-300">
                    <span>
                      Prop #{r.proposalId} · nullifier <code className="text-sky-300">{r.nullifier.slice(0, 14)}…</code>
                    </span>
                    <span className="font-bold text-emerald-300">
                      {r.choice} ({r.ms}ms)
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-slate-500">
                Generate a proof above and click <strong>Verify &amp; Record Ballot</strong> to test live nullifier enforcement.
              </div>
            )}
          </div>
        </div>

        {/* Right: Cryptographic Proof Inspector + Adversarial Attack Lab + gnokey CLI */}
        <div className="lg:col-span-6 veil-panel rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Fingerprint className="h-4 w-4 text-sky-400" />
              BN254 Groth16 Proof &amp; Adversarial Soundness Lab
            </div>
            {proof && (
              <span className="rounded-full bg-emerald-500/15 border border-emerald-500/40 px-2.5 py-0.5 font-mono text-[11px] text-emerald-300">
                Proved in {proof.proveMs}ms · Verified={String(proof.localVerified)}
              </span>
            )}
          </div>

          {!proof ? (
            <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/60 p-8 text-center space-y-2">
              <ShieldCheck className="h-9 w-9 text-slate-600 mx-auto" />
              <div className="text-sm font-semibold text-slate-300">No proof generated yet</div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Click <strong>Generate Real Groth16 ZK Proof (WASM)</strong> on the left to execute the compiled{' '}
                <code>anonymous_vote.wasm</code> witness generator and BN254 prover live in your browser.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-3.5 space-y-2 font-mono text-[11px]">
                <div className="flex justify-between text-slate-400">
                  <span>256-Byte EIP-196/197 Proof Hex (G2 pre-swapped for Gno bn254)</span>
                  <span className="text-sky-300">512 hex chars</span>
                </div>
                <div className="break-all text-emerald-300/90 text-[10px] leading-relaxed max-h-20 overflow-y-auto">
                  {proof.proofHex}
                </div>
                <div className="border-t border-slate-800 pt-2 text-[10px] text-slate-400 space-y-1">
                  <div>
                    <span className="text-slate-500">nullifierHash:</span>{' '}
                    <span className="text-sky-300 break-all">{proof.nullifierHex}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">publicSignals:</span>{' '}
                    <span className="text-slate-300">
                      [root={proof.merkleRoot.slice(0, 12)}…, nullifier, prop=#{proof.proposalId}, choice={proof.choice}]
                    </span>
                  </div>
                </div>
              </div>

              {/* Adversarial Soundness Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  onClick={handleRecordVerifiedVote}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/45 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Verify &amp; Record
                </button>
                <button
                  onClick={handleTamperBit}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-500/45 bg-red-500/15 px-3 py-2 text-xs font-bold text-red-200 hover:bg-red-500/25 cursor-pointer"
                >
                  <ShieldAlert className="h-3.5 w-3.5" /> Flip 1 Bit
                </button>
                <button
                  onClick={handleTamperBallot}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-500/45 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                >
                  <AlertTriangle className="h-3.5 w-3.5" /> Swap Ballot
                </button>
              </div>

              {attackResult && (
                <div
                  className={`rounded-xl border p-3 text-xs font-mono flex items-start gap-2.5 ${
                    attackResult.valid
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                      : 'border-red-500/45 bg-red-500/12 text-red-200'
                  }`}
                >
                  {attackResult.valid ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-bold">{attackResult.label}</div>
                    <div className="text-[11px] opacity-90 mt-0.5">{attackResult.detail}</div>
                  </div>
                </div>
              )}

              {/* Ready-to-run gnokey v1.8.1 CLI + Adena broadcast */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">Submit Real Proof to {net.chainId}</span>
                  <div className="flex gap-2">
                    <button
                      onClick={handleAdenaSubmit}
                      className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-sky-400 cursor-pointer"
                    >
                      <Send className="h-3 w-3" /> Broadcast Adena
                    </button>
                    <button
                      onClick={copyCmd}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-700 cursor-pointer"
                    >
                      {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      {copied ? 'Copied' : 'Copy gnokey'}
                    </button>
                  </div>
                </div>
                <pre className="rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[10px] text-emerald-300 overflow-x-auto max-h-36">
                  {gnokeyCmd}
                </pre>
                {txMsg && <div className="font-mono text-xs text-sky-300">{txMsg}</div>}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
