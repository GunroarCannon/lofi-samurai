import { describe, expect, it } from 'vitest';
import { Shown, blobId, empty, ghostLevel, judge, learn, parse } from './memory';

const ID = 'M4hsZGQ1oCktdzegB6HnI6Mi28S2nqOPHxK-W7_4BUk';

describe('player memory', () => {
  it('learns what the player leans on and lets old habits fade', () => {
    let m = learn(empty(), { '6J': 10, hitBy: 5 }, true);
    expect(m).toMatchObject({ fights: 1, wins: 1, moves: { '6J': 10 } });
    m = learn(m, { '2J': 4 }, false);
    expect(m).toMatchObject({ fights: 2, wins: 1, moves: { '6J': 6, '2J': 4 } });
  });
  const clean: Shown = { dealt: 2000, taken: 0, strokes: 20, hits: 18, parries: 2, level: 3 }, beaten: Shown = { dealt: 200, taken: 1800, strokes: 30, hits: 5, parries: 0, level: 3 };
  it('judges a clean fight above the rival, an even one near him, a lost one below', () => {
    expect(judge(clean)!).toBeGreaterThan(5.5); expect(judge(beaten)!).toBeLessThan(1);
    expect(judge({ dealt: 1000, taken: 1000, strokes: 20, hits: 9, parries: 0, level: 3 })).toBe(3);
    expect(judge({ ...clean, level: 9 })).toBe(10); expect(judge({ ...beaten, level: 0 })).toBe(0);
    expect(judge({ dealt: 0, taken: 0, strokes: 4, hits: 0, parries: 0, level: 3 })).toBeNull();
  });
  it('makes a ghost as good as its player, a little more with every fight', () => {
    let good = empty(), bad = empty(); expect(ghostLevel(good)).toBe(2.5);
    good = learn(good, {}, true, 'lofi', clean); const once = ghostLevel(good); expect(once).toBeGreaterThan(2.5); expect(once).toBeLessThan(judge(clean)!);
    for (let i = 0; i < 8; i++) { good = learn(good, {}, true, 'lofi', clean); bad = learn(bad, {}, false, 'lofi', beaten); }
    expect(ghostLevel(good)).toBeGreaterThan(5.5); expect(ghostLevel(bad)).toBeLessThan(1);
    expect(parse(JSON.parse(JSON.stringify(good)))).toEqual(good);
    expect(parse({ ...empty(), skill: 99 })!.skill).toBe(10); expect(parse({ ...empty(), skill: 'x' })!.skill).toBeUndefined();
  });
  it('survives its own round trip', () => { const m = learn(empty(), { '5J': 3, L: 1 }, true); expect(parse(JSON.parse(JSON.stringify(m)))).toEqual(m); });
  it('drops anything strange in a blob from someone else', () => {
    expect(parse({ v: 1, game: 'lofi-samurai', fights: -4, wins: 'x', moves: { '6J': 1e12, __proto__: 3, evil: 9, '5J': NaN } })).toEqual({ ...empty(), moves: { '6J': 9999 } });
    for (const bad of [null, 5, 'x', [], { v: 2, game: 'lofi-samurai' }, { v: 1, game: 'other' }]) expect(parse(bad)).toBeNull();
  });
  it('reads the blob id from both kinds of Walrus answer', () => {
    expect(blobId({ newlyCreated: { blobObject: { blobId: ID } } })).toBe(ID);
    expect(blobId({ alreadyCertified: { blobId: ID, endEpoch: 9 } })).toBe(ID);
    expect(blobId({ newlyCreated: { blobObject: { blobId: '../../x' } } })).toBeNull();
    expect(blobId({ markedInvalid: {} })).toBeNull();
  });
});
