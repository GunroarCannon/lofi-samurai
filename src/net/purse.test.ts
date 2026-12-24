import { describe, expect, it } from 'vitest';
import { CONTRACT, brief, build, isAddress, plainName, readKept } from './purse';

const ME = `0x${'ab'.repeat(32)}`, OBJECT = `0x${'cd'.repeat(32)}`, BLOB = 'M4hsZGQ1oCktdzegB6HnI6Mi28S2nqOPHxK-W7_4BUk';
const none = { id: null, blob: '', clears: 0, best: 0 };
const reply = (...nodes: unknown[]) => ({ data: { address: { objects: { nodes } } } });

describe('the wallet nobody needs', () => {
  it('believes nothing that does not look right', () => {
    expect(isAddress(ME)).toBe(true); for (const bad of [null, '', '0x12', ME.toUpperCase(), `${ME}0`, `<b>${ME}`]) expect(isAddress(bad)).toBe(false);
    expect(plainName('<img onerror=1>Slush|x')).toBe('img onerror1Slushx'); expect(plainName('<<>>')).toBe('WALLET'); expect(plainName(5)).toBe('WALLET');
    expect(brief(ME)).toBe('0xabab...abab');
    for (const bad of [null, {}, { data: null }, reply(null), reply({ address: 'x', contents: { json: {} } }), reply({ address: OBJECT })]) expect(readKept(bad)).toEqual(none);
  });
  it('reads what somebody has, the fuller one if there are two', () => {
    const o = (address: string, clears: string) => ({ address, contents: { json: { blob_id: BLOB, saves: '1', clears, best_clear_seconds: '320' } } });
    expect(readKept(reply(o(OBJECT, '2')))).toEqual({ id: OBJECT, blob: BLOB, clears: 2, best: 320 });
    expect(readKept(reply(o(ME, '1'), o(OBJECT, '4')))).toMatchObject({ id: OBJECT, clears: 4 });
    expect(readKept(reply({ address: OBJECT, contents: { json: { blob_id: '<script>', clears: '-3', best_clear_seconds: 'x' } } }))).toEqual({ ...none, id: OBJECT });
  });
  it('asks our contract, and only for what was wished', async () => {
    const calls = async (...a: Parameters<typeof build>) => (JSON.parse(await (await build(...a)).toJSON()) as { commands: { MoveCall: { package: string; module: string; function: string } }[] }).commands.map((c) => c.MoveCall);
    const mine = { ...none, id: OBJECT };
    for (const [wish, have, f] of [[{ do: 'ghost', blob: BLOB }, none, 'create'], [{ do: 'ghost', blob: BLOB }, mine, 'update'], [{ do: 'clear', seconds: 300 }, mine, 'record_clear']] as const) expect(await calls(wish, have)).toMatchObject([{ package: CONTRACT, module: 'memory', function: f }]);
    await expect(build({ do: 'clear', seconds: 300 }, none)).rejects.toThrow();
  });
});
