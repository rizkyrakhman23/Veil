import React, { useEffect, useMemo, useState } from 'react';
import { Code2, Copy, Check, Terminal } from 'lucide-react';
import { generateGnoVerifierCode } from '../lib/zk';

export const CodegenView: React.FC = () => {
  const [pkgName, setPkgName] = useState('myzkverifier');
  const [vkJson, setVkJson] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}zk/verification_key.json`)
      .then((r) => r.text())
      .then((t) => setVkJson(t))
      .catch(() => {});
  }, []);

  const { code, error } = useMemo(() => {
    if (!vkJson.trim()) return { code: '', error: null };
    try {
      return { code: generateGnoVerifierCode(vkJson, pkgName), error: null };
    } catch (e) {
      return { code: '', error: (e as Error).message };
    }
  }, [vkJson, pkgName]);

  const handleCopy = () => {
    if (!code) return;
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="veil-panel rounded-2xl p-6 space-y-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/35 bg-sky-500/10 px-3 py-1 font-mono text-[11px] text-sky-300">
          <Code2 className="h-3.5 w-3.5" />
          FIRST SNARKJS → GNO.LAND v1.8.1 VERIFIER CODE GENERATOR
        </div>
        <h2 className="text-2xl font-bold text-white">Convert Any Circom Verifying Key to Native Gno Code</h2>
        <p className="text-sm text-slate-300 max-w-3xl">
          Paste any <code>verification_key.json</code> exported by <code>snarkjs zkey export verificationkey</code>.
          Veil automatically pads BN254 coordinates to 32-byte big-endian hex and performs the critical{' '}
          <code className="text-emerald-300">snarkjs [real, imag] → EIP-197 [imag, real]</code> G2 swap required by Gno&apos;s{' '}
          <code>crypto/bn254</code> precompile.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="veil-panel rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <label className="text-xs font-mono text-slate-400">Input: snarkjs verification_key.json</label>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 font-mono">package</span>
              <input
                value={pkgName}
                onChange={(e) => setPkgName(e.target.value)}
                className="w-36 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 font-mono text-xs text-emerald-300"
              />
            </div>
          </div>
          <textarea
            rows={18}
            value={vkJson}
            onChange={(e) => setVkJson(e.target.value)}
            className="w-full rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] text-slate-200 focus:border-sky-400 focus:outline-none"
          />
        </div>

        <div className="veil-panel rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-emerald-300">Output: verifier.gno (Gno v1.8.1 crypto/bn254)</span>
            <button
              onClick={handleCopy}
              disabled={!code}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy Gno File'}
            </button>
          </div>
          {error ? (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 font-mono text-xs text-red-300">
              {error}
            </div>
          ) : (
            <pre className="rounded-xl border border-slate-800 bg-slate-950 p-3.5 font-mono text-[11px] text-emerald-300 overflow-x-auto h-[410px]">
              {code}
            </pre>
          )}
        </div>
      </div>

      <div className="veil-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Terminal className="h-5 w-5 text-sky-400" />
          <div className="text-xs text-slate-300">
            <div className="font-bold text-white">Also Available as Zero-Dependency Go CLI &amp; AI Agent MCP Server</div>
            <div className="font-mono text-slate-400 mt-0.5">
              cd tools &amp;&amp; go run ./cmd/veil-codegen -vk ../circuits/build/verification_key.json -pkg veil -out verifier.gno
            </div>
          </div>
        </div>
        <span className="rounded-md bg-emerald-500/15 px-3 py-1 font-mono text-xs text-emerald-300">
          Go stdlib · 0 external deps
        </span>
      </div>
    </div>
  );
};
