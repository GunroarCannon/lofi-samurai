// Tap strings, parries, dashes and the longer freezes, all through real button presses.
import { describe, expect, it } from 'vitest';
import { cpuInput, newBrain, presses } from './cpu';
import { Game, STAGE_HALF, createGame, step } from './game';
import { ATK, DOWN, DSH, LEFT, RIGHT, SPC, SUP, UP } from './input';
import { ROSTER } from './moves';

function ready(char = 'lofi', gap = 900): Game {
  const g = createGame(char, char === 'lofi' ? 'fud' : 'lofi', 3);
  for (let i = 0; i < 110; i++) step(g, [0, 0]);
  g.f[0].x = -gap / 2; g.f[1].x = gap / 2;
  // hands already warm: every string is open
  g.f[0].style = g.f[1].style = 1000;
  // one certain move for one press; the surprise has tests of its own
  g.wild = false;
  return g;
}
/** Every move player one starts while these inputs run. */
function movesOf(g: Game, inputs: number[], after = 90) {
  const seen: string[] = [];
  for (const m of [...inputs, ...Array<number>(after).fill(0)]) {
    step(g, [m, 0]);
    for (const e of g.events) if (e.type === 'start' && e.who === 0) seen.push(e.move!);
  }
  return seen;
}
const taps = (n: number, every: number) => Array.from({ length: n * every }, (_, i) => (i % every === 0 ? ATK : 0));

describe('tap strings', () => {
  for (const char of ['lofi', 'fud']) for (const s of ROSTER[char]!.strings) {
    if (s.keys.startsWith('p')) continue;
    for (const [where, gap] of [['in reach', 900], ['in thin air', 4000]] as const) {
      // a heavy that hits nothing leads nowhere: that is the price of it
      if (gap === 4000 && s.keys.startsWith('k')) continue;
      it(`${char} ${s.keys} gives ${s.name} ${where}`, () => {
        const seen = movesOf(ready(char, gap), presses(char, s.move, 1, s.keys));
        expect(seen.at(-1)).toBe(s.move);
      });
    }
  }
  it('three taps stop at the third; a fourth in time turns it into the rush', () => {
    expect(movesOf(ready(), taps(3, 8))).not.toContain('RUSH');
    expect(movesOf(ready(), taps(4, 8))).toContain('RUSH');
  });
  it('plain mashing at any speed gives strings, and more taps give more cuts', () => {
    for (const every of [4, 6, 8, 10, 12]) expect(movesOf(ready(), taps(9, every)), `a tap every ${every} frames`).toContain('RUSH');
    const cuts = (n: number) => { const g = ready(); let hits = 0; for (const m of [...taps(n, 6), ...Array<number>(120).fill(0)]) { step(g, [m, 0]); hits += g.events.filter((e) => e.type === 'hit' && e.move === 'RUSH').length; } return hits; };
    expect(cuts(12)).toBeGreaterThan(cuts(4));
  });
});

describe('surprises', () => {
  const heavies = (seed: number, gap = 1000) => { const g = ready('lofi', gap); g.wild = true; g.seed = seed; const seen: string[] = []; for (let n = 0; n < 12; n++) { g.f[0].x = -gap / 2; g.f[1].x = gap / 2; g.f[1].hp = 1000; seen.push(movesOf(g, [SPC], 200)[0]!); } return seen; };
  it('a heavy with no direction is a different special each time, never the same twice running', () => {
    const seen = heavies(9); expect(new Set(seen).size).toBeGreaterThan(3); seen.forEach((m, i) => { expect(['5K', '6K', '4K', '2K', '8K']).toContain(m); if (i) expect(m).not.toBe(seen[i - 1]); });
  });
  it('only draws what can reach, and the same seed draws the same', () => { expect(heavies(5, 4000)).not.toContain('2K'); expect(heavies(5)).toEqual(heavies(5)); });
  it('a super with no direction is any that can be paid for; a direction still decides', () => {
    const run = (seed: number, meter: number, dir: number) => { const g = ready(); g.wild = true; g.seed = seed; g.f[0].meter = meter; return movesOf(g, [SUP | dir], 0)[0]; }, all = (meter: number, dir = 0) => new Set(Array.from({ length: 30 }, (_, i) => run(i * i * 7919 + i * 31 + 1, meter, dir)));
    expect(all(1000)).toEqual(new Set(['L6'])); expect(all(2000)).toEqual(new Set(['L6', 'L'])); expect(all(3000).size).toBe(3); expect(all(3000, DOWN)).toEqual(new Set(['L2']));
  });
});

describe('heavy, both together, and every direction', () => {
  for (const char of ['lofi', 'fud', 'tryhard', 'blub', 'sudeng', 'walrus', 'blast', 'bear']) for (const id of ['5K', '6K', '4K', '2K', '8K', 'jK']) it(`${char} ${id}`, () => { expect(movesOf(ready(char, id === '8K' ? 2000 : 900), presses(char, id, 1))).toContain(id); });
  for (const char of ['lofi', 'tryhard', 'blub', 'sudeng', 'walrus', 'blast', 'bear']) it(`${char}: up and a heavy, up close, is a short throw, lower than up and a light`, () => {
    const high = (bit: number) => { const g = ready(char, 800); let top = 0; for (let i = 0; i < 90; i++) { step(g, [i < 6 ? UP | (i < 4 ? bit : 0) : 0, 0]); top = Math.max(top, g.f[1].y); } return top; };
    const small = high(SPC), big = high(ATK); expect(small).toBeGreaterThan(500); expect(small).toBeLessThan(big);
  });
  const together = (dir: number, gap: number, meter: number) => { const g = ready(); g.f[0].meter = meter; return movesOf(g, gap ? [ATK | dir, ...Array<number>(gap - 1).fill(dir), SPC | dir, 0] : [ATK | SPC | dir, 0], 30); };
  it('both attacks at once give the super for that direction', () => {
    expect(together(0, 0, 3000)).toContain('L'); expect(together(RIGHT, 0, 3000)).toContain('L6'); expect(together(DOWN, 0, 3000)).toContain('L2');
  });
  it('up may come first, as it does on a stick: the throw comes out all the same, by a light or a heavy, and he is back on the floor for it', () => {
    for (const [bit, id] of [[ATK, '8J'], [SPC, 'POP']] as const) for (const late of [0, 3, 6, 9]) { const g = ready('lofi', 800), seen = movesOf(g, Array.from({ length: 24 }, (_, i) => (i < late + 5 ? UP : 0) | (i >= late && i < late + 3 ? bit : 0)), 0); expect(seen, `${id} ${late} late`).toEqual([id]); expect(g.f[1].state).toBe('airHit'); }
  });
  it('up held after a throw goes after them, and tapping light keeps them up there', () => {
    for (const char of ['lofi', 'fud', 'sudeng', 'blast']) { const g = ready(char, 800); let best = 0; for (let i = 0; i < 200; i++) { step(g, [(i < 60 ? UP : 0) | (i < 4 ? ATK : i > 34 && i % 9 < 3 ? ATK : 0), 0]); best = Math.max(best, g.f[0].combo); } expect(best, char).toBeGreaterThan(4); }
  });
  for (const char of ['lofi', 'fud', 'tryhard', 'blub', 'sudeng', 'walrus', 'blast', 'bear']) it(`${char}: after a throw, heavy after heavy up there is three different cuts and a slam, with up held or not; with down it slams at once`, () => {
    const after = (dir: number) => { const g = ready(char, 800), hit: string[] = []; g.f[1].hp = 100000; for (let i = 0; i < 170; i++) { const y = g.f[0].y > 0; step(g, [(y ? dir : i < 60 ? UP : 0) | (i < 4 ? ATK : y && i % 8 < 3 ? SPC : 0), 0]); for (const e of g.events) if (e.type === 'hit' && e.who === 0 && e.move!.startsWith('j')) hit.push(e.move!); } return hit; };
    expect(after(0).slice(0, 4)).toEqual(['jKA', 'jPOP', 'jKC', 'jK']); expect(after(UP).slice(0, 3)).toEqual(['jKA', 'jPOP', 'jKC']); expect(after(DOWN)[0]).toBe('jK');
  });
  for (const char of ['lofi', 'fud', 'tryhard', 'blub', 'sudeng', 'walrus', 'blast', 'bear']) it(`${char}: up and a heavy, then heavy again and again, goes after them and never repeats the throw`, () => {
    for (const how of ['held', 'tapped', 'let go']) for (const every of [8, 14]) { const g = ready(char, 800), seen: string[] = []; g.f[1].hp = 100000;
      for (let i = 0; i < 230; i++) { const t = i % every < 3; step(g, [(how === 'held' || (how === 'tapped' && t) || i < 6 ? UP : 0) | (t ? SPC : 0), 0]); for (const e of g.events) if (e.type === 'hit' && e.who === 0) seen.push(e.move!); }
      expect(seen.slice(0, 5), `${how} ${every}`).toEqual([char === 'fud' ? '8K' : 'POP', 'jKA', 'jPOP', 'jKC', 'jK']); }
  });
  it('two thumbs a few frames apart still count, and too little frost never eats the press', () => {
    expect(together(0, 3, 3000)).toContain('L'); expect(together(DOWN, 0, 1000)).toContain('L6'); expect(together(0, 0, 0).length).toBeGreaterThan(0);
  });
  it('a three bar super hurts more than a two bar one, and neither ends a full bar', () => {
    const cost = (dir: number) => { const g = ready(); g.f[0].meter = 3000; movesOf(g, [SUP | dir], 330); return ROSTER.fud!.hp - g.f[1].hp; };
    expect(cost(DOWN)).toBeGreaterThan(cost(0)); expect(cost(0)).toBeGreaterThan(cost(RIGHT)); expect(cost(DOWN)).toBeLessThan(600);
  });
});

describe('the ends, and who takes more', () => {
  const walk = (open: boolean, dir: number) => { const g = ready(); g.open = open; for (let i = 0; i < 400; i++) step(g, [dir, 0]); return g; };
  it('he can only leave when the way out is open, and the other one never can', () => {
    expect(Math.abs(walk(false, LEFT).f[0].x)).toBe(STAGE_HALF); expect(walk(true, LEFT).f[0].x).toBeLessThan(-STAGE_HALF - 2000);
    const g = ready(); g.open = true; for (let i = 0; i < 400; i++) step(g, [0, RIGHT]); expect(g.f[1].x).toBe(STAGE_HALF);
  });
  it('a softer enemy loses more to the same cut, and hits no softer himself', () => {
    const hurt = (who: 0 | 1, take: [number, number]) => { const g = ready(); g.take = take; step(g, who ? [0, ATK] : [ATK, 0]); for (let i = 0; i < 40; i++) step(g, [0, 0]); return ROSTER[g.f[1 - who as 0 | 1].char]!.hp - g.f[1 - who as 0 | 1].hp; };
    expect(hurt(0, [100, 120])).toBe(Math.trunc(hurt(0, [100, 100]) * 1.2)); expect(hurt(1, [100, 120])).toBe(hurt(1, [100, 100]));
  });
});

describe('parry', () => {
  function duel(at: number) {
    const g = ready();
    let parried = false, reply = false;
    for (let i = 0; i < 120; i++) {
      const me = i === at ? ATK : parried && !reply && g.hitstop === 0 ? ATK : 0;
      step(g, [me, i === 0 ? ATK : 0]);
      for (const e of g.events) { if (e.type === 'parry') parried = true; if (e.type === 'start' && e.move === 'REPLY') reply = true; }
    }
    return { g, parried, reply };
  }
  it('swinging a moment after him: no damage, the attacker reels and the reply lands', () => {
    const r = duel(2);
    expect(r.parried).toBe(true); expect(r.reply).toBe(true);
    expect(r.g.f[0].hp).toBe(ROSTER.lofi!.hp);
    expect(r.g.f[1].hp).toBeLessThan(ROSTER.fud!.hp);
  });
  const meet = (id: string, me: (i: number) => number, gap = 900) => { const g = ready('lofi', gap); const q = presses('fud', id, -1), seen: string[] = []; for (let i = 0; i < 90; i++) { step(g, [me(i), q[i] ?? 0]); for (const e of g.events) if (['hit', 'block', 'parry'].includes(e.type)) seen.push(e.type); } return seen; };
  it('holding away blocks, however early or late, and is never mistaken for a parry', () => {
    for (const id of ['5J', '6J', '2J', '6K', '4K']) for (const from of [0, 3, 5]) { const seen = meet(id, (i) => (i >= from ? LEFT : 0)); expect(seen[0], `${id} from frame ${from}`).toBe('block'); expect(seen).not.toContain('parry'); expect(seen).not.toContain('hit'); }
  });
  it('a guard comes up out of the end of your own swing, and out of a dash', () => {
    for (const mine of [ATK, DSH]) { const g = ready('lofi', 2400), seen: string[] = []; g.f[0].x = -1200; for (let i = 0; i < 80; i++) { if (i === 18) g.f[1].x = g.f[0].x + 900; step(g, [i === 0 ? mine : i > 16 ? LEFT : 0, i === 18 ? ATK : 0]); for (const e of g.events) if (e.who === 1 && ['hit', 'block'].includes(e.type)) seen.push(e.type); } expect(seen[0]).toBe('block'); }
  });
  /** What the first contact is when he throws `his` on frame 0 and I press `mine` on frame `at`, and who it belongs to. */
  const first = (his: string, mine: number, at: number, meter = 0) => { const g = ready(), q = presses('fud', his, -1); g.f[0].meter = g.f[1].meter = meter; for (let i = 0; i < 120; i++) { step(g, [i === at ? mine : 0, q[i] ?? 0]); const e = g.events.find((x) => ['hit', 'parry', 'clash'].includes(x.type)); if (e) return `${e.type}${e.type === 'clash' ? '' : e.who}`; } return 'none'; };
  it('light against light: together they clash, a moment later is a parry', () => {
    expect(first('5J', ATK, 0)).not.toBe('parry0');
    for (let late = 1; late < 5; late++) expect(first('5J', ATK, late), `${late} frames later`).toBe('parry0');
  });
  it('a slow blow is parried just before it lands, by a light or a heavy, and never by swinging far too soon', () => {
    const lands = ROSTER.fud!.moves['6J']!.startup;
    for (const mine of [ATK, SPC]) for (let early = 1; early < 6; early++) expect(first('6J', mine, lands - early), `${early} frames early`).toBe('parry0');
    expect(first('6J', SPC, 1)).toBe('hit1');
  });
  it('a shot from across the stage does not make its owner stagger', () => { const g = createGame('blast', 'lofi', 3); for (let i = 0; i < 110; i++) step(g, [0, 0]); g.wild = false; g.f[0].x = -1500; g.f[1].x = 1500; const seen: string[] = []; for (let i = 0; i < 200; i++) { step(g, [i === 0 ? SPC : 0, i % 6 ? 0 : ATK]); seen.push(...g.events.map((e) => e.type)); } expect(seen).not.toContain('parry'); });
  it('nobody parries an ultimate', () => { for (let at = 1; at < 14; at++) expect(first('L', ATK, at, 3000), `frame ${at}`).not.toBe('parry0'); });
  it('a blocked blow leaves time to hit back', () => {
    const g = ready(); let blocked = false, back = false;
    for (let i = 0; i < 90; i++) { step(g, [blocked && g.hitstop === 0 && i % 3 === 0 ? ATK : blocked ? 0 : LEFT, i === 0 ? ATK : 0]); for (const e of g.events) { if (e.type === 'block') blocked = true; if (e.type === 'hit' && e.who === 0) back = true; } }
    expect(back).toBe(true);
  });
  it('hammering on a guard does no damage, and gives few swings with long gaps', () => {
    for (const char of ['lofi', 'fud', 'blub', 'sudeng', 'walrus', 'tryhard', 'blast', 'bear']) for (const [name, bit] of [['light', ATK], ['heavy', SPC], ['low', ATK | DOWN]] as const) for (const every of [4, 7, 11]) {
      const g = ready(char); let swings = 0, blocked = 0; g.wild = true;
      for (let i = 0; i < 600; i++) { step(g, [(i % every ? 0 : bit) | (i % 40 < 20 ? RIGHT : 0), RIGHT]); for (const e of g.events) { if (e.type === 'start' && e.who === 0) swings++; if (e.type === 'block' && e.who === 0) blocked++; } }
      const at = `${char} ${name} every ${every}`; expect(g.f[1].hp, at).toBe(ROSTER[g.f[1].char]!.hp); expect(blocked, at).toBeGreaterThan(0); expect(swings, at).toBeLessThan(14);
    }
  });
  it('an ultimate is finished by hand: right keys hurt more than wrong ones, and nobody else is asked', () => {
    const run = (how: 'right' | 'wrong' | 'none', who: number = 0) => { const g = ready(); g.qteFor = who; g.f[0].meter = 3000; let asked = 0; for (let i = 0; i < 700; i++) { const q = g.qte, live = !!q && !q.over && g.hitstop === 0 && q.t > 6 && g.frame % 2 === 0; step(g, [i === 0 ? SUP | DOWN : live && how !== 'none' ? (how === 'right' ? q!.keys[q!.at]! : q!.keys[q!.at] === ATK ? SPC : ATK) : 0, 0]); asked += g.events.filter((e) => e.type === 'qte').length; } return { hurt: ROSTER.fud!.hp - g.f[1].hp, asked, stuck: !!g.qte }; };
    const right = run('right'), wrong = run('wrong'), none = run('none');
    expect(right.hurt).toBeGreaterThan(wrong.hurt); expect(right.asked).toBe(6); expect(wrong.asked).toBe(2); expect(none.hurt).toBe(wrong.hurt); expect(right.stuck || wrong.stuck || none.stuck).toBe(false);
    expect(run('right', -1).asked).toBe(0); expect(run('right', 1).asked).toBe(0);
    // two people: both of them are asked
    expect(run('right', 2)).toEqual(right);
  });
});

describe('no spamming', () => {
  it('hammering light has no limit of its own and nobody loses his breath over it', () => {
    for (const char of ['lofi', 'sudeng', 'blast']) for (const lean of [0, RIGHT]) {
      const g = ready(char); let best = 0; g.f[1].hp = 100000;
      for (let i = 0; i < 700; i++) { g.f[0].style = 1000; step(g, [(i % 6 ? 0 : ATK) | lean, 0]); best = Math.max(best, g.f[0].combo); expect(g.events.some((e) => e.type === 'spent')).toBe(false); }
      expect(best, char).toBeGreaterThan(8);
    }
  });
  it('forward and a heavy, over and over, lands eight at most, and then he has to stand there', () => {
    for (const char of ['lofi', 'fud', 'blub', 'sudeng', 'walrus', 'tryhard', 'blast', 'bear']) for (const every of [4, 6, 9]) {
      const g = ready(char); let best = 0, punish = 0, row = 0, most = 0; g.f[1].hp = 100000;
      for (let i = 0; i < 900; i++) {
        step(g, [(i % every ? 0 : SPC) | (g.f[0].facing === 1 ? RIGHT : LEFT), 0]); best = Math.max(best, g.f[0].combo);
        for (const e of g.events) if (e.type === 'spent') row = 0; else if (e.type === 'hit') most = Math.max(most, ++row);
        if (g.f[0].state === 'recoil' && g.f[1].y === 0 && ['land', 'idle'].includes(g.f[1].state)) punish++;
      }
      expect(best, `${char} every ${every}`).toBeLessThanOrEqual(8); expect(most, `${char} every ${every}`).toBeLessThanOrEqual(8); expect(punish, `${char} every ${every}`).toBeGreaterThan(10);
    }
  });
  it('something else in between gives him his breath back', () => {
    const g = ready(); g.f[0].drills = 7; movesOf(g, presses('lofi', '5J', 1), 40); expect(g.f[0].drills).toBe(0);
  });
  const swings = (g: Game, inputs: number[]) => { let n = 0; for (const m of inputs) { step(g, [m, 0]); n += g.events.filter((e) => e.type === 'start' && e.who === 0).length; } return n; };
  it('hammering in thin air gives few swings, each with a gap after it', () => {
    expect(swings(ready('lofi', 4000), taps(60, 5))).toBeLessThan(12);
    expect(swings(ready('lofi', 4000), Array.from({ length: 300 }, (_, i) => (i % 5 ? 0 : SPC)))).toBeLessThan(8);
  });
  it('the same special cannot be repeated at once, but moving and blocking can start right away', () => {
    const g = ready('lofi', 4000);
    movesOf(g, presses('lofi', '5K', 1), 0);
    while (g.f[0].state === 'attack') step(g, [0, 0]);
    expect(g.f[0].cool).toBeGreaterThan(10);
    step(g, [SPC, 0]); expect(g.f[0].state).not.toBe('attack');
    const x = g.f[0].x; for (let i = 0; i < 6; i++) step(g, [RIGHT, 0]); expect(g.f[0].x).toBeGreaterThan(x);
  });
  it('the same big move loses its bite, and gets it back after others', () => {
    const g = ready(), hurt = (id: string) => { g.f[0].x = -450; g.f[1].x = 450; g.f[1].hp = 1000; g.f[1].safe = 0; movesOf(g, presses('lofi', id, 1), 260); return 1000 - g.f[1].hp; };
    const one = hurt('5K'), two = hurt('5K'), three = hurt('5K');
    expect(two).toBeLessThan(one); expect(three).toBeLessThan(two);
    for (const id of ['2K', '6K', '4K', '2K']) hurt(id);
    expect(hurt('5K')).toBeGreaterThan(two);
  });
  it('standing up is safe for a moment: a blade already swinging cannot catch you before you can guard', () => {
    const g = ready(); g.f[1].state = 'getup'; g.f[1].frame = 0; g.f[1].hp = 900;
    for (let i = 0; i < 40; i++) step(g, [i % 5 ? 0 : ATK, 0]);
    expect(g.f[1].hp).toBe(900);
  });
  it('a missed heavy can be punished', () => {
    const g = ready('lofi', 2900); let hit = false;
    for (let i = 0; i < 90; i++) { step(g, [i === 0 ? SPC : 0, i === 26 ? DSH | 4 : i === 40 ? ATK : 0]); if (g.events.some((e) => e.type === 'hit' && e.who === 1)) hit = true; }
    expect(hit).toBe(true);
  });
});

describe('movement', () => {
  it('a dash covers ground fast, then stops dead', () => {
    const g = ready('lofi', 4000), from = g.f[0].x;
    for (let i = 0; i < 16; i++) step(g, [i === 0 ? RIGHT | DSH : 0, 0]);
    const at = g.f[0].x;
    expect(at - from).toBeGreaterThan(1500);
    for (let i = 0; i < 20; i++) step(g, [0, 0]);
    expect(g.f[0].x).toBe(at);
  });
  it('a double tap works the way fingers do it: each press held for a few frames', () => {
    for (const [held, gap] of [[2, 3], [5, 4], [7, 5]] as const) {
      const g = ready('lofi', 4000), press = [...Array<number>(held).fill(RIGHT), ...Array<number>(gap).fill(0), ...Array<number>(held).fill(RIGHT), ...Array<number>(12).fill(0)];
      let dashed = false; for (const m of press) { step(g, [m, 0]); if (g.events.some((e) => e.type === 'dash')) dashed = true; }
      expect(dashed, `held ${held}, gap ${gap}`).toBe(true);
    }
  });
  it('a dash pressed just before a swing ends comes out when it can', () => {
    const g = ready('lofi', 4000); let dashed = false;
    for (let i = 0; i < 60; i++) { step(g, [i === 0 ? ATK : i === 19 ? DSH : 0, 0]); if (g.events.some((e) => e.type === 'dash')) dashed = true; }
    expect(dashed).toBe(true);
  });
  it('walking one way does not dash', () => { const g = ready('lofi', 4000); let dashed = false; for (let i = 0; i < 80; i++) { step(g, [RIGHT, 0]); if (g.events.some((e) => e.type === 'dash')) dashed = true; } expect(dashed).toBe(false); });
  it('nobody is moved while standing still, even when walked into', () => {
    const g = ready('lofi', 600), at = g.f[1].x;
    for (let i = 0; i < 60; i++) step(g, [RIGHT, 0]);
    expect(g.f[1].x).toBe(at);
  });
  it('a launch into the wall comes back off it', () => {
    const g = ready(); g.f[0].x = STAGE_HALF - 1500; g.f[1].x = STAGE_HALF - 600;
    let wall = false;
    for (const m of [...presses('lofi', '5K', 1), ...Array<number>(120).fill(0)]) { step(g, [m, 0]); if (g.events.some((e) => e.type === 'wall')) wall = true; }
    expect(wall).toBe(true);
  });
  it('a super hurts but never takes a full bar', () => {
    const g = ready(); g.f[0].meter = 3000;
    movesOf(g, [SUP], 260);
    expect(g.f[1].hp).toBeLessThan(ROSTER.fud!.hp * 0.8);
    expect(g.f[1].hp).toBeGreaterThan(ROSTER.fud!.hp * 0.5);
  });
});

describe('light, heavy, light', () => {
  it('is the crossing cut at an easy pace as well as a quick one, and with a tap too many', () => {
    for (const gap of [5, 8, 12, 16, 20, 26]) for (const extra of [0, 1, 2]) { const g = ready('lofi', 800); g.f[0].meter = 0; const seq = Array<number>(gap * 2 + 40).fill(0); [[0, ATK], [gap, SPC], [gap * 2, ATK], ...Array.from({ length: extra }, (_, k) => [gap * 2 + 6 * (k + 1), ATK])].forEach(([at, b]) => { for (let k = 0; k < 3; k++) seq[at! + k] = b!; });
      expect(movesOf(g, seq), `every ${gap}, ${extra} more`).toContain('CROSS'); }
  });
});
