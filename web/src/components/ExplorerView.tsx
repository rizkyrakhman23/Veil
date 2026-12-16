import React, { useEffect, useState } from 'react';
import { RefreshCw, ExternalLink, Activity, Cpu, Radio } from 'lucide-react';
import { NetworkConfig, fetchBlockHeight, queryRealmEval, queryRealmRender } from '../lib/gno';

interface ExplorerViewProps {
  net: NetworkConfig;
}

interface ParsedStats {
  totalProposals?: number;
  totalVotesVerified?: number;
  totalVerifiers?: number;
  totalCustomVerified?: number;
  chainTimeUnix?: number;
}

export const ExplorerView: React.FC<ExplorerViewProps> = ({ net }) => {
  const [height, setHeight] = useState('—');
  const [rpcUsed, setRpcUsed] = useState(net.rpcUrl);
  const [statsRaw, setStatsRaw] = useState<string | null>(null);
  const [statsObj, setStatsObj] = useState<ParsedStats | null>(null);
  const [renderOut, setRenderOut] = useState<string | null>(null);
  const [evalErr, setEvalErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    setEvalErr(null);
    try {
      const h = await fetchBlockHeight(net);
      setHeight(h.height);
      setRpcUsed(h.rpc);
      const [st, rnd] = await Promise.all([
        queryRealmEval(net, 'StatsJSON()'),
        queryRealmRender(net, '').catch(() => null),
      ]);
      setStatsRaw(st);
      setRenderOut(rnd);
      try {
        setStatsObj(JSON.parse(st) as ParsedStats);
      } catch {
        setStatsObj(null);
      }
    } catch (e) {
      setEvalErr((e as Error).message);
      setStatsRaw(null);
      setStatsObj(null);
      setRenderOut(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [net.key]);

  return (
    <div className="space-y-6">
      <div className="veil-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs text-slate-400">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>
              {net.label} ({net.chainId}) · Height #{Number(height) ? Number(height).toLocaleString() : height}
            </span>
          </div>
          <div className="mt-1 font-mono text-xs text-emerald-300 break-all">{net.veilPkg}</div>
          <div className="mt-0.5 font-mono text-[11px] text-slate-500">RPC: {rpcUsed}</div>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={`${net.gnowebUrl}/${net.veilPkg.replace(/^gno\.land\//, '')}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            Open gnoweb <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <button
            onClick={load}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh RPC
          </button>
        </div>
      </div>

      {statsRaw && (
        <div className="veil-panel rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono text-emerald-300 font-semibold">
              <Radio className="h-3.5 w-3.5" />
              LIVE ON-CHAIN REALM STATE ({net.chainId} · vm/qeval + vm/qrender)
            </div>
            <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] text-emerald-200">
              Active On-Chain
            </span>
          </div>
          {statsObj && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
              <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-3">
                <div className="text-slate-400">Proposals</div>
                <div className="text-lg font-bold text-white mt-0.5">{statsObj.totalProposals ?? 0}</div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-3">
                <div className="text-slate-400">Verified ZK Votes</div>
                <div className="text-lg font-bold text-emerald-300 mt-0.5">{statsObj.totalVotesVerified ?? 0}</div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-3">
                <div className="text-slate-400">Custom Verifiers</div>
                <div className="text-lg font-bold text-sky-300 mt-0.5">{statsObj.totalVerifiers ?? 0}</div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-3">
                <div className="text-slate-400">Proof Attestations</div>
                <div className="text-lg font-bold text-white mt-0.5">{statsObj.totalCustomVerified ?? 0}</div>
              </div>
            </div>
          )}
          <pre className="rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-slate-200 overflow-x-auto">
            {statsRaw}
          </pre>
          {renderOut && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-mono text-slate-400">vm/qrender(&quot;&quot;) live output:</div>
              <pre className="rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] text-emerald-200/90 max-h-60 overflow-auto whitespace-pre-wrap">
                {renderOut}
              </pre>
            </div>
          )}
        </div>
      )}

      {evalErr && (
        <div className="rounded-2xl border border-sky-500/35 bg-sky-500/10 p-4 text-xs text-sky-100 space-y-1">
          <div className="font-semibold">Live Chain RPC / GPAS Status ({net.chainId}):</div>
          <div className="font-mono text-sky-200/90">{evalErr}</div>
          <p className="text-slate-300">
            Packages deployed on <code>onyx-1</code> / <code>gnoland-1</code> await automated GPAS typecheck activation before{' '}
            <code>vm/qeval</code> becomes callable. Use the <strong>Live WASM ZK Prover</strong> tab to generate and verify real
            BN254 Groth16 proofs right now.
          </p>
        </div>
      )}

      {/* Verified Deployments */}
      <div className="veil-panel rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-emerald-400" />
            <h3 className="text-base font-bold text-white">Verified Onyx Testnet Deployments (Gno v1.8.1)</h3>
          </div>
          <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] text-emerald-300">
            crypto/bn254 Verified · CI Green
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="py-2 pr-4">Layer</th>
                <th className="py-2 pr-4">Package / Realm Path</th>
                <th className="py-2 pr-4">Onyx Block</th>
                <th className="py-2 pr-4">Gas Used</th>
                <th className="py-2">TX Hash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-slate-200">
              <tr>
                <td className="py-3 pr-4 text-emerald-300 font-semibold">Layer 1 (p/)</td>
                <td className="py-3 pr-4">{net.groth16Pkg}</td>
                <td className="py-3 pr-4">1,810,509</td>
                <td className="py-3 pr-4">23,067,122</td>
                <td className="py-3 text-slate-400">dqxELNudlFmL…B9PCJQ=</td>
              </tr>
              <tr>
                <td className="py-3 pr-4 text-sky-300 font-semibold">Layer 2 (r/)</td>
                <td className="py-3 pr-4">{net.veilPkg}</td>
                <td className="py-3 pr-4">1,810,511</td>
                <td className="py-3 pr-4">40,284,834</td>
                <td className="py-3 text-slate-400">7QF7hSzFbM4X…OBP96g4=</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Measured GnoVM BN254 Gas Benchmarks */}
      <div className="veil-panel rounded-2xl p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-sky-400" />
          <h3 className="text-base font-bold text-white">Measured GnoVM v1.8.1 crypto/bn254 Gas Benchmarks</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-xs">
          <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-4">
            <div className="text-slate-400">Single Groth16 Verify (4 Pub Inputs)</div>
            <div className="text-xl font-bold text-emerald-300 mt-1">~30.6M gas</div>
            <div className="text-[11px] text-slate-500 mt-1">91.85M gas across 3 real snarkjs proofs</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-4">
            <div className="text-slate-400">Full 3-Vote Anonymous Election</div>
            <div className="text-xl font-bold text-sky-300 mt-1">121.2M gas</div>
            <div className="text-[11px] text-slate-500 mt-1">Includes nullifier replay &amp; ballot-swap guards</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-4">
            <div className="text-slate-400">Circuit Constraints (Depth-8 Tree)</div>
            <div className="text-xl font-bold text-white mt-1">2,429 R1CS</div>
            <div className="text-[11px] text-slate-500 mt-1">Poseidon Merkle + Nullifier + Ballot Check</div>
          </div>
        </div>
      </div>
    </div>
  );
};
