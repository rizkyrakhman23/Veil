import React, { useState } from 'react';
import { Shield, Cpu, Code2, Compass, Wallet } from 'lucide-react';
import { NETWORKS, NetworkKey, connectAdena } from './lib/gno';
import { ProverView } from './components/ProverView';
import { CodegenView } from './components/CodegenView';
import { ExplorerView } from './components/ExplorerView';

type Tab = 'prover' | 'codegen' | 'explorer';

export const App: React.FC = () => {
  const [tab, setTab] = useState<Tab>('prover');
  const [netKey, setNetKey] = useState<NetworkKey>('onyx');
  const [walletAddr, setWalletAddr] = useState<string | null>(null);
  const [walletErr, setWalletErr] = useState<string | null>(null);

  const net = NETWORKS[netKey];

  const handleConnect = async () => {
    setWalletErr(null);
    try {
      const addr = await connectAdena();
      setWalletAddr(addr);
    } catch (e) {
      setWalletErr((e as Error).message);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#04060c]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-emerald-400 to-sky-500 flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <Shield className="h-5 w-5 text-slate-950" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-white">Veil</h1>
                <span className="rounded-md border border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                  GROTH16 · BN254
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Native Groth16 ZK-SNARK Verifier SDK &amp; Anonymous GovDAO Governance on Gno.land v1.8.1
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900 p-0.5 text-xs font-mono">
              <button
                onClick={() => setNetKey('mainnet')}
                className={`px-2.5 py-1.5 rounded-lg transition cursor-pointer ${
                  netKey === 'mainnet' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Mainnet
              </button>
              <button
                onClick={() => setNetKey('onyx')}
                className={`px-2.5 py-1.5 rounded-lg transition cursor-pointer ${
                  netKey === 'onyx' ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Onyx
              </button>
            </div>

            <button
              onClick={handleConnect}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-100 hover:border-emerald-500/50 transition cursor-pointer"
            >
              <Wallet className="h-3.5 w-3.5 text-emerald-400" />
              {walletAddr ? `${walletAddr.slice(0, 10)}…${walletAddr.slice(-6)}` : 'Connect Adena'}
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl w-full mx-auto px-4 pt-6">
        {walletErr && (
          <div className="mb-4 rounded-xl border border-sky-500/35 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-200">
            {walletErr}
          </div>
        )}
        <div className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-slate-800 bg-slate-900/80 p-1.5">
          <button
            onClick={() => setTab('prover')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
              tab === 'prover' ? 'bg-emerald-500 text-slate-950 shadow' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            Live WASM ZK Prover
          </button>
          <button
            onClick={() => setTab('codegen')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
              tab === 'codegen' ? 'bg-emerald-500 text-slate-950 shadow' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            snarkjs → Gno Codegen
          </button>
          <button
            onClick={() => setTab('explorer')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
              tab === 'explorer' ? 'bg-emerald-500 text-slate-950 shadow' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            Live Chain &amp; Benchmarks
          </button>
        </div>
      </div>

      <main className="max-w-6xl w-full mx-auto px-4 py-6 flex-1">
        {tab === 'prover' && <ProverView net={net} walletAddr={walletAddr} />}
        {tab === 'codegen' && <CodegenView />}
        {tab === 'explorer' && <ExplorerView net={net} />}
      </main>

      <footer className="border-t border-slate-800/70 py-5 text-center text-xs text-slate-500 font-mono">
        Veil — Independent community project built for Gnome Tavern Hackathon · Native Gno.land v1.8.1 crypto/bn254
      </footer>
    </div>
  );
};

export default App;
