// The online score board. There is no server of ours: a score is a small public blob on Walrus, and its Sui object is handed
// to one fixed address. Reading the board is asking Sui which blobs that address holds, then fetching them from Walrus.
// The address is a hash of a phrase, so nobody holds its key: scores can be added by anyone and removed by no one.
// Anyone can also write any number they like. It is a wall to scratch your initials into, not a proof.
import type { GameId } from '../sim/games';
import { WALRUS } from './memory';

/** The three small games, and a run through the arcade. */
export type BoardId = GameId | 'run';
export interface Score { g: BoardId; n: string; s: number }
const env = import.meta.env as Record<string, string | undefined>;
export const BOARD = {
  /** sha256('scoreboard v1') */
  address: env.VITE_BOARD_ADDRESS ?? '0x1a605eb51fe4ac2c695bef2d3615ed72c77bad9ebdcce2e036763736b40a11a8',
  graphql: env.VITE_SUI_GRAPHQL ?? 'https://graphql.testnet.sui.io/graphql',
  blob: env.VITE_WALRUS_BLOB_TYPE ?? '0xd84704c17fc870b8764832c535aa6b11f21a95cd6f5bb38a9b07d2cf42220c66::blob::Blob',
  epochs: Number(env.VITE_BOARD_EPOCHS ?? 30),
};
const IDS: BoardId[] = ['run', 'cut', 'ice', 'draw'];
const MOST: Record<BoardId, number> = { run: 500000, cut: 3000, ice: 20000, draw: 4000 };

/** A stranger wrote it: three letters, a known game, a number that can be reached, or nothing. */
export function parseScore(raw: unknown): Score | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as { v?: unknown; k?: unknown; g?: unknown; n?: unknown; s?: unknown };
  if (r.v !== 1 || r.k !== 'score' || !IDS.includes(r.g as BoardId) || typeof r.n !== 'string' || !/^[A-Z]{3}$/.test(r.n)) return null;
  if (typeof r.s !== 'number' || !Number.isInteger(r.s) || r.s <= 0 || r.s > MOST[r.g as BoardId]) return null;
  return { g: r.g as BoardId, n: r.n, s: r.s };
}

/** Sui gives a blob's id as a decimal number; Walrus wants its 32 bytes, lowest first, in url-safe base64. */
export function idOf(decimal: string): string | null {
  if (!/^\d{1,78}$/.test(decimal)) return null;
  let n = BigInt(decimal), s = '';
  for (let i = 0; i < 32; i++) { s += String.fromCharCode(Number(n & 255n)); n >>= 8n; }
  return n ? null : btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

/** The best line of each name in each game, highest first. */
export function rank(all: Score[], top = 8): Record<BoardId, Score[]> {
  const best = new Map<string, Score>();
  for (const s of all) { const k = s.g + s.n, b = best.get(k); if (!b || s.s > b.s) best.set(k, s); }
  return Object.fromEntries(IDS.map((g) => [g, [...best.values()].filter((s) => s.g === g).sort((a, b) => b.s - a.s || a.n.localeCompare(b.n)).slice(0, top)])) as Record<BoardId, Score[]>;
}

export async function sendScore(s: Score, to = BOARD.address): Promise<void> {
  if (!parseScore({ v: 1, k: 'score', ...s })) throw new Error('not a score');
  // `t` makes every entry its own blob, even the same score twice
  const body = JSON.stringify({ v: 1, k: 'score', g: s.g, n: s.n, s: s.s, t: Date.now() });
  const r = await fetch(`${WALRUS.publisher}/v1/blobs?epochs=${BOARD.epochs}&permanent=true&send_object_to=${to}`, { method: 'PUT', body, signal: AbortSignal.timeout(45000) });
  if (!r.ok) throw new Error(`Walrus answered ${r.status}`);
}

/** A blob never changes, so each one is fetched once. */
const seen = new Map<string, Score | null>();
export async function loadScores(at = BOARD.address): Promise<Score[]> {
  const ids: string[] = []; let after: string | null = null;
  const query = 'query($a: SuiAddress!, $t: String!, $c: String) { objects(first: 50, after: $c, filter: { owner: $a, type: $t }) { pageInfo { hasNextPage endCursor } nodes { asMoveObject { contents { json } } } } }';
  for (let page = 0; page < 6; page++) {
    const r: Response = await fetch(BOARD.graphql, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query, variables: { a: at, t: BOARD.blob, c: after } }), signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error(`Sui answered ${r.status}`);
    const o = ((await r.json()) as { data?: { objects?: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: { asMoveObject?: { contents?: { json?: { blob_id?: unknown; size?: unknown } } } }[] } } }).data?.objects;
    if (!o) throw new Error('Sui sent no list');
    // a score is under two hundred bytes; anything bigger was put there by someone being clever
    for (const n of o.nodes) { const j = n.asMoveObject?.contents?.json, id = typeof j?.blob_id === 'string' && Number(j.size) <= 200 ? idOf(j.blob_id) : null; if (id) ids.push(id); }
    if (!o.pageInfo.hasNextPage) break; after = o.pageInfo.endCursor;
  }
  const todo = ids.filter((i) => !seen.has(i));
  for (let i = 0; i < todo.length; i += 12) await Promise.all(todo.slice(i, i + 12).map(async (id) => {
    try { const r = await fetch(`${WALRUS.aggregator}/v1/blobs/${id}`, { signal: AbortSignal.timeout(12000) }); if (!r.ok) return; const t = await r.text(); seen.set(id, t.length > 200 ? null : parseScore(JSON.parse(t))); } catch { /* one missing scratch on the wall */ }
  }));
  return ids.map((i) => seen.get(i)).filter((s): s is Score => !!s);
}
