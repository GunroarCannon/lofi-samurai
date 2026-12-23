import { describe, expect, it } from 'vitest';
import { blobId, empty, learn, parse } from './memory';

const ID = 'M4hsZGQ1oCktdzegB6HnI6Mi28S2nqOPHxK-W7_4BUk';

describe('player memory', () => {
  it('learns what the player leans on and lets old habits fade', () => {
    let m = learn(empty(), { '6J': 10, hitBy: 5 }, true);
    expect(m).toMatchObject({ fights: 1, wins: 1, moves: { '6J': 10 } });
    m = learn(m, { '2J': 4 }, false);
    expect(m).toMatchObject({ fights: 2, wins: 1, moves: { '6J': 6, '2J': 4 } });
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
