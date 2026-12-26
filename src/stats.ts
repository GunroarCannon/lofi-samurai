// Everything a player has done so far, counted from what happens in the fights. Kept on this device only: it is not part of a ghost.
import type { GameEvent } from './sim/game';

export const COUNTED = ['time', 'strokes', 'hits', 'dealt', 'taken', 'parries', 'supers', 'kos'] as const;
export type Stats = Record<(typeof COUNTED)[number], number>;

export const none = (): Stats => ({ time: 0, strokes: 0, hits: 0, dealt: 0, taken: 0, parries: 0, supers: 0, kos: 0 });

/** What was saved, or nothing yet. A broken or edited save never breaks the page. */
export function readStats(raw: string | null | undefined): Stats {
  const s = none();
  try { const r = JSON.parse(raw ?? '{}') as Record<string, unknown> | null; for (const k of COUNTED) { const n = Number(r?.[k]); if (Number.isFinite(n) && n > 0) s[k] = n; } } catch { /* nothing usable */ }
  return s;
}

/** Adds one step of a fight, seen from `you`. */
export function count(s: Stats, events: GameEvent[], you: number) {
  for (const e of events) {
    const mine = e.who === you;
    if (e.type === 'start' && mine) s.strokes++;
    else if (e.type === 'super' && mine) s.supers++;
    else if (e.type === 'hit') { if (mine) { s.hits++; s.dealt += e.damage ?? 0; } else s.taken += e.damage ?? 0; }
    else if (e.type === 'parry' && mine) { s.parries++; s.taken -= e.damage ?? 0; }
    else if (e.type === 'ko' && mine) s.kos++;
  }
}

/** 45s, 12m, 3h 20m */
export function clock(seconds: number) {
  const m = Math.floor(seconds / 60), h = Math.floor(m / 60);
  return h ? `${h}h ${m % 60}m` : m ? `${m}m` : `${Math.floor(seconds)}s`;
}
/** 950, 12.4K, 3.1M */
export const short = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${(n / 1e3).toFixed(1)}K` : String(Math.round(n)));
