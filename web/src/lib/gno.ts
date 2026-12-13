export type NetworkKey = 'mainnet' | 'onyx';

export interface NetworkConfig {
  key: NetworkKey;
  label: string;
  chainId: string;
  rpcUrl: string;
  fallbackRpcUrls: string[];
  gnowebUrl: string;
  deployer: string;
  groth16Pkg: string;
  veilPkg: string;
}

export const DEPLOYER_ADDR = 'g17jy52z95k4d7y4c25n9els05nfw40layx8ymjr';

export const NETWORKS: Record<NetworkKey, NetworkConfig> = {
  mainnet: {
    key: 'mainnet',
    label: 'Gno.land Mainnet',
    chainId: 'gnoland-1',
    rpcUrl: 'https://rpc.gno.land',
    fallbackRpcUrls: [],
    gnowebUrl: 'https://gno.land',
    deployer: DEPLOYER_ADDR,
    groth16Pkg: `gno.land/p/${DEPLOYER_ADDR}/veil/groth16`,
    veilPkg: `gno.land/r/${DEPLOYER_ADDR}/veil/v1`,
  },
  onyx: {
    key: 'onyx',
    label: 'Onyx Testnet',
    chainId: 'onyx-1',
    rpcUrl: 'https://gno.rpc.testnet.cumulo.me',
    fallbackRpcUrls: [
      'https://gnoland-testnet-rpc.itrocket.net',
      'https://rpc.onyx.testnets.gno.land',
    ],
    gnowebUrl: 'https://onyx.testnets.gno.land',
    deployer: DEPLOYER_ADDR,
    groth16Pkg: `gno.land/p/${DEPLOYER_ADDR}/veil/groth16`,
    veilPkg: `gno.land/r/${DEPLOYER_ADDR}/veil/v1`,
  },
};

async function fetchFailover(net: NetworkConfig, pathAndQuery: string): Promise<Response> {
  const urls = [net.rpcUrl, ...net.fallbackRpcUrls];
  let lastErr: unknown;
  for (const base of urls) {
    try {
      const res = await fetch(`${base}${pathAndQuery}`);
      if (res.ok) return res;
      lastErr = new Error(`RPC ${base} HTTP ${res.status}`);
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('All RPC endpoints unreachable');
}

export async function fetchBlockHeight(net: NetworkConfig): Promise<{ height: string; rpc: string }> {
  const urls = [net.rpcUrl, ...net.fallbackRpcUrls];
  for (const base of urls) {
    try {
      const res = await fetch(`${base}/status`);
      if (!res.ok) continue;
      const body = await res.json();
      return { height: body?.result?.sync_info?.latest_block_height || '?', rpc: base };
    } catch {}
  }
  throw new Error('RPC unreachable');
}

function toHex(str: string): string {
  const bytes = new TextEncoder().encode(str);
  return '0x' + Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function queryRealmEval(net: NetworkConfig, expr: string): Promise<string> {
  const res = await fetchFailover(net, `/abci_query?path=%22vm/qeval%22&data=${toHex(`${net.veilPkg}.${expr}`)}`);
  const body = await res.json();
  const resp = body?.result?.response;
  if (!resp || resp.Error || !resp.Data || resp.Log?.includes('not found') || resp.Log?.includes('not available')) {
    throw new Error(resp?.Log || 'Realm deployed — pending GPAS enablement');
  }
  const raw = atob(resp.Data).trim();
  const s = raw.indexOf('"');
  const e = raw.lastIndexOf('"');
  return s !== -1 && e > s ? JSON.parse(raw.slice(s, e + 1)) : raw;
}

export async function queryRealmRender(net: NetworkConfig, renderPath = ''): Promise<string> {
  const payload = `${net.veilPkg}:${renderPath}`;
  const res = await fetchFailover(net, `/abci_query?path=%22vm/qrender%22&data=${toHex(payload)}`);
  const body = await res.json();
  const resp = body?.result?.response;
  if (!resp || resp.Error || !resp.Data || resp.Log?.includes('not found') || resp.Log?.includes('not available')) {
    throw new Error(resp?.Log || 'Realm render unavailable until GPAS activation');
  }
  return atob(resp.Data);
}

export function buildGnokeyVoteCmd(
  net: NetworkConfig,
  proposalId: string,
  proofHex: string,
  nullifier: string,
  choice: number,
  keyName = 'relayer',
): string {
  return [
    `gnokey maketx call \\`,
    `  -pkgpath "${net.veilPkg}" \\`,
    `  -func "CastAnonymousVote" \\`,
    `  -args "${proposalId}" \\`,
    `  -args "${proofHex}" \\`,
    `  -args "${nullifier}" \\`,
    `  -args "${choice}" \\`,
    `  -gas-fee 1000000ugnot \\`,
    `  -gas-wanted 35000000 \\`,
    `  -max-deposit 1000000ugnot \\`,
    `  -broadcast \\`,
    `  -chainid "${net.chainId}" \\`,
    `  -remote "${net.rpcUrl}:443" \\`,
    `  ${keyName}`,
  ].join('\n');
}

interface AdenaProvider {
  AddEstablish: (siteName: string) => Promise<unknown>;
  GetAccount: () => Promise<{ data?: { address?: string } }>;
  DoContract: (req: unknown) => Promise<{ status: string; data?: { hash?: string }; message?: string }>;
}
declare global {
  interface Window {
    adena?: AdenaProvider;
  }
}

export async function connectAdena(): Promise<string> {
  if (!window.adena) throw new Error('Adena wallet not detected. Copy the gnokey v1.8.1 command instead.');
  await window.adena.AddEstablish('Veil — Groth16 ZK Governance on Gno.land');
  const acct = await window.adena.GetAccount();
  const addr = acct?.data?.address;
  if (!addr) throw new Error('Unable to read Adena account address');
  return addr;
}

export async function submitVoteViaAdena(
  net: NetworkConfig,
  caller: string,
  proposalId: string,
  proofHex: string,
  nullifier: string,
  choice: number,
): Promise<string> {
  if (!window.adena) throw new Error('Adena wallet not detected');
  const res = await window.adena.DoContract({
    messages: [
      {
        type: '/vm.m_call',
        value: {
          caller,
          send: '',
          pkg_path: net.veilPkg,
          func: 'CastAnonymousVote',
          args: [proposalId, proofHex, nullifier, String(choice)],
        },
      },
    ],
    gasFee: 1_000_000,
    gasWanted: 35_000_000,
    memo: `Veil ZK Vote #${proposalId}`,
  });
  if (res.status !== 'success') throw new Error(res.message || 'Transaction rejected');
  return res.data?.hash || 'submitted';
}
