// How the player fights: which moves they lean on. The CPU reads it to guard their favourites, and it is what a ghost is
// made of: saved to Walrus it becomes a link, and whoever opens the link fights a copy of the player.
// Local first, always. Blobs on Walrus are public, so only combat counts go in.
import { ROSTER } from '../sim/moves';

export interface Memory { v: 1; game: 'lofi-samurai'; char: string; fights: number; wins: number; moves: { [id: string]: number } }

const KEY = 'lofi-samurai.memory';
const env = import.meta.env as Record<string, string | undefined>;
/** Network settings live in the environment, never in the code paths: switching networks is a config change. */
export const WALRUS = {
  publisher: env.VITE_WALRUS_PUBLISHER ?? 'https://publisher.walrus-testnet.walrus.space',
  aggregator: env.VITE_WALRUS_AGGREGATOR ?? 'https://aggregator.walrus-testnet.walrus.space',
  epochs: Number(env.VITE_WALRUS_EPOCHS ?? 5),
};

export const empty = (): Memory => ({ v: 1, game: 'lofi-samurai', char: 'lofi', fights: 0, wins: 0, moves: {} });

const known = new Set(Object.values(ROSTER).flatMap((f) => Object.keys(f.moves)));
const count = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(9999, Math.round(n))) : 0);

/** Anything read back (storage, a stranger's blob) is untrusted: keep known move ids and sane counts, drop the rest. */
export function parse(raw: unknown): Memory | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<Memory>;
  if (r.v !== 1 || r.game !== 'lofi-samurai') return null;
  const m = empty();
  if (typeof r.char === 'string' && Object.hasOwn(ROSTER, r.char)) m.char = r.char;
  m.fights = count(r.fights); m.wins = count(r.wins);
  for (const [k, n] of Object.entries(r.moves && typeof r.moves === 'object' ? r.moves : {})) if (known.has(k) && count(n)) m.moves[k] = count(n);
  return m;
}

/** Old habits fade as new ones form. */
export function learn(m: Memory, habits: { [k: string]: number }, won: boolean, char = m.char): Memory {
  const next: Memory = { ...m, char, fights: m.fights + 1, wins: m.wins + (won ? 1 : 0), moves: {} };
  for (const id of known) {
    const n = Math.round((m.moves[id] ?? 0) * 0.6) + (habits[id] ?? 0);
    if (n) next.moves[id] = n;
  }
  return next;
}

export function loadLocal(): Memory {
  try { return parse(JSON.parse(localStorage.getItem(KEY) ?? 'null')) ?? empty(); } catch { return empty(); }
}
export function saveLocal(m: Memory) { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* private window: no memory */ } }

const BLOB_ID = /^[A-Za-z0-9_-]{43}$/;

/** Store the memory on Walrus and return its blob id. Throws in plain words; the game never waits on this. */
export async function saveWalrus(m: Memory): Promise<string> {
  const r = await fetch(`${WALRUS.publisher}/v1/blobs?epochs=${WALRUS.epochs}`, { method: 'PUT', body: JSON.stringify(m), signal: AbortSignal.timeout(45000) });
  if (!r.ok) throw new Error(`Walrus answered ${r.status}`);
  const id = blobId(await r.json());
  if (!id) throw new Error('Walrus sent no blob id');
  return id;
}

/** New blobs and already stored ones answer in different shapes. */
export function blobId(reply: unknown): string | null {
  const r = reply as { newlyCreated?: { blobObject?: { blobId?: string } }; alreadyCertified?: { blobId?: string } } | null;
  const id = r?.newlyCreated?.blobObject?.blobId ?? r?.alreadyCertified?.blobId;
  return typeof id === 'string' && BLOB_ID.test(id) ? id : null;
}

export async function loadWalrus(id: string): Promise<Memory | null> {
  if (!BLOB_ID.test(id)) return null;
  const r = await fetch(`${WALRUS.aggregator}/v1/blobs/${id}`, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) return null;
  const text = await r.text();
  if (text.length > 20000) return null;
  try { return parse(JSON.parse(text)); } catch { return null; }
}
