// A Sui wallet, for whoever wants one. Nobody needs it to play, and nothing of this is loaded before somebody asks for it.
// With it, two things are written down in the player's own name by our contract (move/sources/memory.move): where their ghost
// lies on Walrus, and the arcade runs they finished. The test network: nothing here costs real money.
import type { Wallet, WalletAccount } from '@mysten/wallet-standard';
import { BOARD } from './scores';

const env = import.meta.env as Record<string, string | undefined>;
export const CONTRACT = env.VITE_LOFI_PACKAGE ?? '0x64a03a4bed7c387589e3bcbc4004eff272af2221e9ad4e789f4f2ecb08f8c889';
const NET = 'testnet', CHAIN = `sui:${NET}` as const, ADDRESS = /^0x[0-9a-f]{64}$/;
/** What a transaction may need at most, in the smallest coin: with less than this it is not even tried. */
const FARE = 10_000_000n;
export const FAUCET = 'https://faucet.sui.io';

/** What the player owns of ours. `id`: the object, once there is one. */
export interface Kept { id: string | null; blob: string; clears: number; best: number }
export type Trouble = 'poor' | 'refused' | 'failed';
/** Something the player can do something about. */
export class PurseError extends Error { constructor(readonly why: Trouble, text: string) { super(text); } }

export const isAddress = (a: unknown): a is string => typeof a === 'string' && ADDRESS.test(a);
export const brief = (a: string) => `${a.slice(0, 6)}...${a.slice(-4)}`;
/** A wallet says its own name, and anything on a page can say it is one: letters and numbers only, and not many. */
export const plainName = (n: unknown) => (typeof n === 'string' ? n.replace(/[^A-Za-z0-9 .-]/g, '').trim().slice(0, 18) : '') || 'WALLET';

/** The answer of the network, with nothing believed that does not look right. */
export function readKept(reply: unknown): Kept {
  const nodes = (reply as { data?: { address?: { objects?: { nodes?: unknown[] } } } } | null)?.data?.address?.objects?.nodes ?? [], none: Kept = { id: null, blob: '', clears: 0, best: 0 };
  const whole = (n: unknown) => { const v = Number(n); return Number.isSafeInteger(v) && v > 0 ? v : 0; };
  let most = none;
  for (const n of nodes) {
    const o = n as { address?: unknown; contents?: { json?: { blob_id?: unknown; clears?: unknown; best_clear_seconds?: unknown } } } | null, j = o?.contents?.json;
    if (!isAddress(o?.address) || !j) continue;
    const k: Kept = { id: o.address, blob: typeof j.blob_id === 'string' && /^[A-Za-z0-9_-]{43}$/.test(j.blob_id) ? j.blob_id : '', clears: whole(j.clears), best: whole(j.best_clear_seconds) };
    // one is enough; if somebody has two, the one with more in it
    if (!most.id || k.clears > most.clears) most = k;
  }
  return most;
}

async function ask(query: string, variables: Record<string, string>): Promise<unknown> {
  const r = await fetch(BOARD.graphql, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`Sui answered ${r.status}`); return r.json();
}
export async function kept(who: string): Promise<Kept> {
  return readKept(await ask('query($a: SuiAddress!, $t: String!) { address(address: $a) { objects(first: 10, filter: { type: $t }) { nodes { address contents { json } } } } }', { a: who, t: `${CONTRACT}::memory::PlayerMemoryRef` }));
}
async function coins(who: string): Promise<bigint> {
  const r = (await ask('query($a: SuiAddress!) { address(address: $a) { balance(coinType: "0x2::sui::SUI") { totalBalance } } }', { a: who })) as { data?: { address?: { balance?: { totalBalance?: string } } } };
  const n = r.data?.address?.balance?.totalBalance; return n && /^\d+$/.test(n) ? BigInt(n) : 0n;
}

/** What the contract is asked to do. Built apart from the wallet, so it can be tried without one. */
export type Wish = { do: 'ghost'; blob: string } | { do: 'clear'; seconds: number };
export async function build(wish: Wish, have: Kept) {
  const { Transaction } = await import('@mysten/sui/transactions'), tx = new Transaction(), call = (f: string) => `${CONTRACT}::memory::${f}` as const;
  if (wish.do === 'clear') { if (!have.id) throw new Error('nothing to write it on'); tx.moveCall({ target: call('record_clear'), arguments: [tx.object(have.id), tx.pure.u64(wish.seconds)] }); }
  else if (have.id) tx.moveCall({ target: call('update'), arguments: [tx.object(have.id), tx.pure.string(wish.blob)] });
  else tx.moveCall({ target: call('create'), arguments: [tx.pure.string(wish.blob)] });
  return tx;
}

let open: { wallet: Wallet; account: WalletAccount } | null = null, slush = false;
const can = (w: Wallet) => w.chains.some((c) => c === CHAIN) && 'standard:connect' in w.features && 'sui:signAndExecuteTransaction' in w.features;
/** Every wallet this browser has. Slush can also be opened as a page of its own, so there is always one, on a phone too. */
export async function wallets(): Promise<Wallet[]> {
  const [{ getWallets }, s] = await Promise.all([import('@mysten/wallet-standard'), import('@mysten/slush-wallet').catch(() => null)]), all = getWallets();
  if (!slush && s && !all.get().some((w) => w.name === s.SLUSH_WALLET_NAME)) { slush = true; s.registerSlushWallet('Lofi Samurai'); }
  return all.get().filter(can);
}
export async function connect(w: Wallet): Promise<string> {
  const f = w.features['standard:connect'] as { connect: () => Promise<{ accounts: readonly WalletAccount[] }> };
  let accounts: readonly WalletAccount[];
  try { accounts = (await f.connect()).accounts; } catch (e) { throw new PurseError('refused', String((e as Error)?.message ?? e)); }
  const account = accounts.find((a) => isAddress(a.address)); if (!account) throw new PurseError('refused', 'no account was shared');
  open = { wallet: w, account }; return account.address;
}
export async function disconnect() {
  const w = open?.wallet; open = null;
  try { await (w?.features['standard:disconnect'] as { disconnect?: () => Promise<void> } | undefined)?.disconnect?.(); } catch { /* it is forgotten here either way */ }
}
/** The wallet that was used last time, asked again. */
async function again(name: string, address: string) {
  if (open?.account.address === address) return open;
  const w = (await wallets()).find((q) => plainName(q.name) === name); if (!w) throw new PurseError('refused', 'the wallet is not there');
  const old = w.accounts.find((a) => a.address === address); if (old) return (open = { wallet: w, account: old });
  if ((await connect(w)) !== address) { open = null; throw new PurseError('refused', 'that is another account'); }
  return open!;
}

/** Everything that can be done beforehand. What comes back asks the wallet to sign, and must be called right out of a press: a wallet that
 *  is a page of its own is only allowed to open then. It ends when the network has it. */
export async function prepare(wish: Wish, name: string, address: string): Promise<() => Promise<void>> {
  const { wallet, account } = await again(name, address);
  if ((await coins(address)) < FARE) throw new PurseError('poor', 'no coins for the fare');
  const tx = await build(wish, await kept(address)); return () => sign(wallet, account, tx);
}
async function sign(wallet: Wallet, account: WalletAccount, tx: { toJSON: () => Promise<string> }) {
  const f = wallet.features['sui:signAndExecuteTransaction'] as { signAndExecuteTransaction: (i: unknown) => Promise<{ digest: string }> };
  let digest: string;
  try { digest = (await f.signAndExecuteTransaction({ transaction: { toJSON: () => tx.toJSON() }, account, chain: CHAIN })).digest; } catch (e) { throw new PurseError('refused', String((e as Error)?.message ?? e)); }
  // signed is not done: it can still fail out there
  for (let i = 0; i < 20; i++) {
    const r = (await ask('query($d: String!) { transactionEffects(digest: $d) { status } }', { d: digest }).catch(() => null)) as { data?: { transactionEffects?: { status?: string } | null } } | null, s = r?.data?.transactionEffects?.status;
    if (s === 'SUCCESS') return; if (s === 'FAILURE') throw new PurseError('failed', digest);
    await new Promise((ok) => setTimeout(ok, 700));
  }
  throw new PurseError('failed', 'the network did not say');
}
