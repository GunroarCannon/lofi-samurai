// Everything flat on top of the fight: blades of health, the ink clock, calls, names of moves, and every screen.
// Reads the sim, never writes it. Nothing simply appears: it is cut in, thrown in, or grows out of something. And once it
// has landed it holds still. Big things sit on the thirds of the frame, never in its middle.
import type { DrillView } from '../dojo';
import type { Tip } from '../tips';
import gsap from 'gsap';
import type { Step } from '../lesson';
import { Game, MAX_METER, ROUNDS_TO_WIN, ROUND_TIME } from '../sim/game';
import { RANKS, ROSTER } from '../sim/moves';
import { rankOf } from '../sim/game';
import { numeral, P, canvas, dice, enso, swipe } from './brush';
import { Logo, logoHtml, putSaint } from './logo';
import { twinTone } from './fx';
import { both, cap, currentDevice, drawn, padPicture, label } from './pads';
import { TouchMode, rough } from './controls';
import { crackle } from './crackle';

export const TRAITS: Record<string, string[]> = { lofi: ['KATANA', 'LONG REACH', 'ICE'], fud: ['CANE', 'COUNTERS', 'GOLD'], tryhard: ['KATANA', 'FASTEST', 'FIRE'], blub: ['TRIDENT', 'QUICK', 'WATER'], sudeng: ['HAMMER', 'HEAVY', 'WATER'], walrus: ['GLOVES', 'READS YOU', 'WATER'], blast: ['RAY GUN', 'HAS A ROCKET', 'PINK'], bear: ['PAWS', 'HEAVIEST', 'RED CANDLES'],
  fomo: ['CANE', 'RUSHES IN', 'GOLD'], deep: ['TRIDENT', 'LONGEST REACH', 'WATER'], lava: ['HAMMER', 'BAD MOOD', 'FIRE'], backup: ['GLOVES', 'LEAVES AND RETURNS', 'WATER'], harder: ['KATANA', 'ALWAYS WARM', 'FIRE'] };
export const TOUCH = matchMedia('(pointer: coarse)').matches;
const MOVE_WORD: Record<string, string> = { '5J': 'quick cuts', '5JJ': 'quick cuts', '6J': 'lunge', '4J': 'step-back cut', '8J': 'rising cut', '2J': 'low sweep', '5K': 'heavy', '2K': 'uppercut', L: 'super' };

const el = (cls: string, parent: Element, html = '', tag = 'div') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; parent.append(e); return e; };
const arrow = (deg: number, c = '') => `<svg class="arrow ${c}" viewBox="0 0 20 20" style="transform:rotate(${deg}deg)"><path d="M10 1.5 L17.6 10.6 L12.6 9.8 C12.4 13 12.9 16 13.6 18.6 L7.2 18 C7.6 15.4 7.8 12.6 7.5 9.9 L2.2 11 Z"/></svg>`;
const key = (t: string, c = '') => (/^[A-Z]+$/.test(t) ? cap(t, c) : `<b class="k ${c}">${t}</b>`);
/** Two buttons at once, in the letters of whatever is in his hands. */
/** Shut, for now: a padlock out of the same torn paper as everything else. */
export const LOCK = '<svg class="lock" viewBox="0 0 20 24"><path fill-rule="evenodd" d="M1.2 10.6 L4 10.2 L3.9 6.4 C4.2 2.4 7 .4 10.4 .7 C14 1 16.2 3.4 16.1 7 L16 10 L19 10.4 L18.2 23.2 L1.9 22.4 Z M7 10.1 L13 10 L13.1 7 C13 4.9 11.9 3.8 10.1 3.7 C8.2 3.7 7.1 4.8 7 6.8 Z M9 14.2 L8.4 19 L11.9 19.2 L11.2 14.3 Z"/></svg>';
/** Named for the device in hand at that moment: every fight writes it anew. */
const superKeys = () => `<u data-k="J">${drawn(label('J'))}</u>+<u data-k="K">${drawn(label('K'))}</u>`;
const SKIP = () => `<button class="skip">${both(`${key('K')}${key('K')} skip`, 'Tap here twice to skip')}</button>`;
/** Plain words with J and K in them, as keys. */
export const spell = (t: string) => t.replace(/\b[JK]\b/g, (k) => cap(k, k === 'K' ? 'h' : ''));
/** Words for somebody with a pad: RT is a button there. */
const padWords = (t: string) => t.replace(/\bRT\b/g, () => cap('I'));
/** One step of an input as a small picture. Made anew each time: the letters are those of whatever is in his hands now. */
const glyph = (): Record<string, string> => ({
  a: key('J'), k: key('K', 'h'), _: '<b class="wait">wait</b>', j: both(key(arrow(0)), key(arrow(0)), key('SPACE')), d: key(arrow(180)), b: key(arrow(-90, 'away')), x: both(key(arrow(90)).repeat(2), key(arrow(90)).repeat(2), key('DASH')), p: '<b class="wait">parry</b>',
  '←': key(arrow(-90)), '→': key(arrow(90)), '+': '<b class="plus">+</b>', S: `${key('J')}<b class="plus">+</b>${key('K', 'h')}`,
});
const glyphs = (keys: string) => { const g = glyph(); return [...keys].map((k) => g[k] ?? '').join(''); };

/** The lesson's keys. On a pad the first of each says in its corner what else does the same. */
function taughtKeys(keys: string): string {
  const g = glyph(), told = new Set<string>();
  const also = (main: string, or: string) => `<span class="also">${main}<em>or ${or}</em></span>`;
  const more: Record<string, [string, string]> = { j: [key('SPACE'), key('W')], x: [key('DASH'), key('A') + key('D') + '<s>twice</s>'], S: [g.S!, key('I') + key('LT')] };
  return [...keys].map((k) => { const m = more[k]; if (!m || told.has(k)) return g[k] ?? ''; told.add(k); return k === 'S' ? both(g.S!, g.S!, also(...m)) : both(k === 'j' ? key(arrow(0)) : key(arrow(90)).repeat(2), k === 'j' ? key(arrow(0)) : key(arrow(90)).repeat(2), also(...m)); }).join('');
}

/** On its way (`side`: there are buttons under the words already): a brush that paints its circle again and again, what is being done, and three drops of ink. */
const working = (t: string, side = false) => `<div class="busy ${side ? 'side' : ''}"><i class="go" style="background-image:url(${enso(260, '#a9e2ff', 27)})"></i><b>${t}</b><span class="dots"><u></u><u></u><u></u></span></div>`;
/** Every key at once, thrown in a heap: the other way to play. Where each lies: [what, x, y (percent), size, lean, heavy]. */
const HEAP: [string, number, number, number, number, boolean?][] = [['S', 5, 40, 1.1, -24], ['up', 17, 6, 1.25, 15], ['K', 14, 58, 1.35, 19, true], ['down', 29, 34, 1, -38], ['J', 33, 66, 1.2, -13], ['W', 36, 3, 1.1, -9], ['D', 50, 28, 1.3, 27], ['left', 53, 68, 1.15, 12], ['K', 61, 2, 1.2, -21, true], ['A', 71, 44, 1.15, -16], ['J', 77, 5, 1.4, 14], ['right', 82, 62, 1.25, -28], ['S', 91, 28, 1, 33]];
const heap = () => { const way: Record<string, number> = { up: 0, right: 90, down: 180, left: -90 }; return `<div class="mash"><div class="heap">${HEAP.map(([k, x, y, s, r, h]) => `<i style="left:${x}%;top:${y}%;font-size:${s}em;rotate:${r}deg">${k in way ? key(arrow(way[k]!)) : key(k, h ? 'h' : '')}</i>`).join('')}</div><div class="say"><span>OR JUST</span><b class="worn">${letters('BUTTON MASH', 0.9)}</b></div></div>`; };
/** They drop in one on top of the other, and twitch as if somebody were at it. */
function spill(o: Element) {
  const q = gsap.utils.selector(o), caps = q('.heap .k');
  gsap.timeline().fromTo(caps, { y: () => -innerHeight * (0.7 + Math.random() * 0.4), rotation: () => Math.random() * 300 - 150 }, { y: 0, rotation: 0, duration: 0.42, stagger: 0.03, ease: 'bounce.out' }, 0.25)
    .fromTo(q('.say span'), { x: -300, opacity: 0 }, { x: 0, opacity: 1, duration: 0.2, ease: 'expo.out' }, 0.8)
    .fromTo(q('.say .l u'), { scale: 5, opacity: 0, rotation: (i: number) => (i % 2 ? 40 : -40) }, { scale: 1, opacity: 1, rotation: 0, duration: 0.16, stagger: 0.03, ease: 'power4.in' }, 0.85);
  caps.forEach((c, i) => gsap.fromTo(c, { scale: 1 }, { scale: 0.86, duration: 0.07, repeat: -1, yoyo: true, repeatDelay: 0.25 + ((i * 7) % 5) * 0.19, delay: 1.5 + ((i * 5) % 7) * 0.13, ease: 'power2.out' }));
}

/** Poster letters set by hand: each has its own size, lean and height. */
export function letters(text: string, wild = 1) {
  const s = [0.31, 0.83, 0.12, 0.64, 0.47, 0.95, 0.22, 0.71, 0.05, 0.58];
  return [...text].map((c, i) => { const r = s[(i * 3 + text.length) % 10]! - 0.5; return c === ' ' ? '<i class="sp"></i>' : `<i class="l" style="font-size:${(1 + r * 0.36 * wild).toFixed(2)}em;transform:rotate(${(r * -7 * wild).toFixed(1)}deg) translateY(${(r * 0.12 * wild).toFixed(2)}em)"><u>${c}</u></i>`; }).join('');
}

/** Scratches and missing ink for big type: long scars, flecks and worn patches, on a sheet large enough not to repeat in view. */
function worn(): string {
  const [c, x] = canvas(1100, 700), r = dice(31);
  x.fillStyle = '#000'; x.fillRect(0, 0, 1100, 700); x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 1500; i++) { const q = 0.3 + r() ** 7 * 5.5; x.globalAlpha = 0.5 + r() * 0.5; x.beginPath(); x.ellipse(r() * 1100, r() * 700, q * (1 + r() * 2.5), q * 0.7, r() * 3.1, 0, 6.3); x.fill(); }
  for (let i = 0; i < 75; i++) { const px = r() * 1100, py = r() * 700, a = -0.5 + (r() - 0.5) * 0.7, l = 20 + r() ** 3 * 330; x.globalAlpha = 0.35 + r() * 0.65; x.lineWidth = 0.4 + r() ** 4 * 3; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * l * 0.5 + (r() - 0.5) * 14, py + Math.sin(a) * l * 0.5 + (r() - 0.5) * 14, px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
  for (let i = 0; i < 9; i++) { const px = r() * 1100, py = r() * 700; for (let k = 0; k < 90; k++) { const a = r() * 6.3, d = r() ** 0.7 * 60; x.globalAlpha = r() * 0.8; x.beginPath(); x.arc(px + Math.cos(a) * d * 1.8, py + Math.sin(a) * d, 0.4 + r() ** 4 * 5, 0, 6.3); x.fill(); } }
  return c.toDataURL();
}

/** It begins well behind the portrait (left of 0), so that there is never a gap between the two. */
const BLADE = 'M-140 38 L0 30 C260 12 620 8 872 24 C930 28 972 42 1000 66 C962 74 918 78 872 78 C610 66 270 72 0 92 L-140 98 Z';
const HAMON = 'M-140 64 L0 70 C40 58 66 72 104 62 C150 50 170 66 212 58 C270 48 300 64 372 53 C420 46 452 62 520 52 C590 42 640 60 700 50 C752 43 800 58 872 52 C920 50 962 58 1000 66';

interface Side {
  root: HTMLElement; blade: HTMLElement; lag: SVGElement; lost: SVGElement; face: HTMLElement; name: HTMLElement; who: HTMLElement; wins: HTMLElement[];
  frost: HTMLElement; count: HTMLElement; fill: HTMLElement; ready: HTMLElement; style: HTMLElement; marks: SVGRectElement[]; hits: HTMLElement; note: HTMLElement;
  lagAt: number; lagWait: number; hp: number; meter: number; bars: number; combo: number; hold: number; won: number; heat: number;
}
/** Three strokes of a brush, no two alike: style, one mark at a time. */
const MARKS = ['M6 62 C16 40 26 22 47 3 C43 24 33 47 18 66 C14 68 9 67 6 62 Z', 'M47 66 C56 38 68 18 92 0 C90 26 78 50 60 70 C55 73 49 72 47 66 Z', 'M88 70 C98 36 114 12 146 -8 C142 26 126 54 103 75 C97 79 90 77 88 70 Z'];
export interface Item { label: string; note?: string; /** Greyed out: cannot be chosen yet. */ locked?: boolean; /** Sparks jump round the word. */ spark?: boolean; /** SWORD SAINT: painted by the hand that painted the logo. */ saint?: boolean; run: () => void | Promise<void> }

/** The steel of the life bar, from its edge down. His has been in the fire. */
/** The picture of the second of two of the same is kept under the name with this behind it. */
export const TWIN = '~2';
const STEEL: Record<string, string[]> = { any: ['#f6fdff', '#9fdcff', '#4bb0f0', '#1c78c8'], tryhard: ['#fff1e6', '#ff9a86', '#ee2f22', '#a50d10'], harder: ['#fff6dc', '#ffb06a', '#f2451a', '#b01408'] };
/** CHAPTER 2: the word on one stroke of the brush, and the number painted beside it by hand. */
function chapterTag(t: string): string {
  const [, word = t, n] = /^(.*?) ?(\d+)?$/.exec(t) ?? [], num = n ? numeral(n, 260, '#ff4a34') : null;
  return `<div class="tag ${n ? 'sealed' : ''}"><i style="background-image:url(${swipe(900, 190, 23, '#040a18', 0.4, 0.1)})"></i><span class="worn">${letters(word, 0.5)}</span>${num ? `<b role="img" aria-label="${n}" style="aspect-ratio:${num.wide.toFixed(3)};background-image:url(${num.url})"></b>` : ''}</div>`;
}
export class Hud {
  private fight: HTMLElement; private sides: Side[]; private clock: HTMLElement; private ring: HTMLElement; private digits: HTMLElement;
  private stageText: HTMLElement; private flashEl: HTMLElement; private flashV = 0; private shownTime = -1;
  private screen: HTMLElement | null = null; private tl: gsap.core.Timeline | null = null; private callTl: gsap.core.Timeline | null = null;
  private items: { els: HTMLElement[]; list: Item[]; at: number; big: boolean; onFocus?: (i: number) => void } | null = null; private kept: typeof this.items = null;
  private over: HTMLElement | null = null; private lessonEl: HTMLElement | null = null;
  /** Pictures of the fighters' heads, taken when the game loads. */
  faces: Record<string, string> = {};
  onTick: (() => void) | null = null;

  constructor() {
    gsap.config({ nullTargetWarn: false });
    const root = document.documentElement.style;
    root.setProperty('--stroke-ink', `url(${swipe(1200, 260, 5, '#040a18', 0.4)})`);
    root.setProperty('--stroke-ice', `url(${swipe(1200, 200, 11, '#a9e2ff', 0.55)})`);
    root.setProperty('--worn', `url(${worn()})`);
    el('vignette', document.body);
    this.fight = el('hud', document.body);
    const mk = (n: 1 | 2): Side => {
      const r = el(`side p${n}`, this.fight, `
        <div class="face"><img alt=""></div>
        <div class="blade"><svg viewBox="-30 -6 1050 116" preserveAspectRatio="none">
          <defs><clipPath id="b${n}"><path d="${BLADE}"/></clipPath>
          <linearGradient id="g${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6fdff"/><stop offset=".42" stop-color="#9fdcff"/><stop offset=".46" stop-color="#4bb0f0"/><stop offset="1" stop-color="#1c78c8"/></linearGradient></defs>
          <path class="back" d="M-150 22 L-22 14 C250 -6 640 -10 884 10 C950 16 1000 40 1018 68 C972 92 914 94 868 92 C600 82 262 92 -26 108 L-150 112 Z"/>
          <g clip-path="url(#b${n})"><rect class="steel" x="-150" y="0" width="1180" height="110" fill="url(#g${n})"/><path class="hamon" d="${HAMON} L1000 110 L-140 110 Z"/>
            <path class="lag" d="M0 -10 L-34 120 L-1200 120 L-1200 -10 Z"/><path class="lost" d="M0 -10 L-34 120 L-1200 120 L-1200 -10 Z"/></g>
          <path class="edge" d="M-140 38 L0 30 C260 12 620 8 872 24 C930 28 972 42 1000 66"/>
        </svg></div>
        <div class="plate"><span class="name"></span><span class="who"></span></div>
        <div class="wins">${Array.from({ length: ROUNDS_TO_WIN }, () => '<svg viewBox="0 0 40 60"><path d="M22 1 C14 20 8 34 3 58 L12 50 C20 38 30 18 37 4 Z"/></svg>').join('')}</div>
        <div class="hits"></div><div class="note"></div>`);
      const f = el(`frost p${n}`, this.fight, `<div class="count"><u>0</u></div><div class="sheath"><i></i></div><div class="ready">${superKeys()} <b>SUPER</b></div><div class="style"><svg viewBox="0 -12 152 92"><defs>${MARKS.map((d, i) => `<clipPath id="m${n}${i}"><path d="${d}"/></clipPath>`).join('')}</defs>${MARKS.map((d, i) => `<g class="mark"><path class="back" d="${d}"/><g clip-path="url(#m${n}${i})"><rect class="fill" x="0" y="-12" width="152" height="92"/></g></g>`).join('')}</svg><span>STYLE</span></div>`);
      const q = <T extends Element = HTMLElement>(s: string, from: Element = r) => from.querySelector(s) as T;
      return {
        root: r, blade: q('.blade'), lag: q('.lag'), lost: q('.lost'), face: q('.face'), name: q('.name'), who: q('.who'), wins: [...r.querySelectorAll<HTMLElement>('.wins svg')],
        frost: f, count: q('.count u', f), fill: q('.sheath i', f), ready: q('.ready', f), style: q('.style', f), marks: [...f.querySelectorAll<SVGRectElement>('.fill')], hits: q('.hits'), note: q('.note'),
        lagAt: 1, lagWait: 0, hp: -1, meter: -1, bars: -1, combo: 0, hold: 0, won: 0, heat: -1,
      };
    };
    this.sides = [mk(1), mk(2)];
    this.clock = el('clock', this.fight, `<div class="ring" style="background-image:url(${enso(420, '#040a18', 5)})"></div><div class="ring left" style="background-image:url(${enso(420, '#a9e2ff', 5)})"></div><div class="digits"></div>`);
    this.ring = this.clock.querySelector('.left')!; this.digits = this.clock.querySelector('.digits')!;
    this.stageText = el('calls', this.fight);
    this.flashEl = el('flash', document.body);
    this.showFight(false);
  }

  // ---------------------------------------------------------------- the fight
  showFight(on: boolean) { if (!on) this.drill(null); this.fight.style.display = on ? '' : 'none'; document.body.classList.toggle('fighting', on); }
  poster(on: boolean) { document.body.classList.toggle('poster', on); }

  /** Which keys make a super, when two share a keyboard. */
  prompts(two: [string, string][] | null) { this.fight.classList.toggle('duel', !!two); this.fight.querySelectorAll('.ready').forEach((e, i) => { e.innerHTML = `${two ? two[i]!.map(drawn).join('+') : superKeys()} <b>SUPER</b>`; }); }
  setup(g: Game, you: number, tags?: [string?, string?]) {
    this.sides.forEach((s, i) => {
      const char = g.f[i]!.char;
      const twin = i === 1 && g.f[0].char === char, bar = STEEL[char] ?? STEEL.any!;
      s.blade.querySelectorAll('stop').forEach((e, k) => e.setAttribute('stop-color', twin ? twinTone(bar[k]!) : bar[k]!));
      s.name.innerHTML = letters(ROSTER[char]!.name, 0.6);
      s.who.textContent = tags?.[i] ?? (i === you ? 'YOU' : 'CPU');
      const img = s.face.querySelector('img')!; const face = (twin && this.faces[char + TWIN]) || this.faces[char]; if (face) img.src = face;
      s.lagAt = 1; s.hp = s.meter = s.bars = -1; s.combo = 0; s.won = 0; s.heat = -1; s.hits.innerHTML = s.note.innerHTML = '';
      s.wins.forEach((w, k) => { w.classList.remove('on'); w.style.display = k < g.need ? '' : 'none'; });
    });
    this.stageText.innerHTML = '';
    this.shownTime = -1;
  }

  /** The HUD arrives: portraits spin in, the blades are drawn, the clock is painted. */
  enter() {
    const tl = gsap.timeline();
    this.sides.forEach((s, i) => {
      const d = i ? 1 : -1, q = gsap.utils.selector(s.root);
      tl.fromTo(s.face, { xPercent: d * 160, rotation: d * 70, scale: 2.2 }, { xPercent: 0, rotation: 0, scale: 1, duration: 0.5, ease: 'back.out(1.5)' }, 0.05 + i * 0.08)
        .fromTo(s.blade, { scaleX: 0, rotation: d * 7 }, { scaleX: 1, rotation: 0, duration: 0.42, ease: 'expo.out' }, 0.3 + i * 0.08)
        .fromTo(q('.name .l'), { yPercent: -260, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.3, stagger: 0.04, ease: 'back.out(2)' }, 0.5 + i * 0.08)
        .fromTo(s.who, { scaleX: 0 }, { scaleX: 1, duration: 0.2, ease: 'power3.out' }, 0.75)
        .fromTo(s.wins, { scale: 0, rotation: 200 }, { scale: 1, rotation: 0, duration: 0.35, stagger: 0.09, ease: 'back.out(2)' }, 0.7)
        .fromTo(s.frost, { yPercent: 130, xPercent: d * 30, rotation: d * -9 }, { yPercent: 0, xPercent: 0, rotation: 0, duration: 0.5, ease: 'back.out(1.3)' }, 0.45 + i * 0.08);
    });
    tl.fromTo(this.clock.querySelectorAll('.ring'), { rotation: -300, scale: 0.2, opacity: 0 }, { rotation: 0, scale: 1, opacity: 1, duration: 0.6, ease: 'expo.out' }, 0.35)
      .fromTo(this.digits, { scale: 5, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.28, ease: 'power4.in' }, 0.5);
    return tl;
  }

  /** What is lost goes from the outside, and what is left stands by the clock. */
  update(g: Game, dt: number) {
    const gone = (hp: number) => (1 - hp) * 1060 - 25;
    this.sides.forEach((s, i) => {
      const p = g.f[i]!, hp = p.hp / ROSTER[p.char]!.hp;
      if (hp !== s.hp) {
        if (hp > s.hp) s.lagAt = hp; else s.lagWait = 0.4;
        s.hp = hp;
        s.lag.style.transform = `translateX(${gone(hp)}px)`;
        s.blade.classList.toggle('low', hp <= 0.3 && hp > 0);
      }
      if (s.lagAt > hp && p.state !== 'hit' && p.state !== 'airHit') { s.lagWait -= dt; if (s.lagWait <= 0) s.lagAt = Math.max(hp, s.lagAt - dt * 0.9); }
      s.lost.style.transform = `translateX(${gone(s.lagAt)}px)`;
      if (p.meter !== s.meter) {
        s.meter = p.meter;
        const bar = MAX_METER / 3, bars = Math.floor(p.meter / bar), left = bars >= 3 ? 1 : (p.meter % bar) / bar;
        s.fill.style.transform = `scaleX(${left})`;
        if (bars !== s.bars) {
          const up = bars > s.bars && s.bars >= 0;
          s.bars = bars; s.count.textContent = String(bars); s.frost.classList.toggle('one', bars >= 1); s.frost.classList.toggle('three', bars >= 3);
          if (up) gsap.fromTo(s.count, { scale: 2.6, rotation: -40 }, { scale: 1, rotation: 0, duration: 0.4, ease: 'back.out(2)' });
          if (up) gsap.fromTo(s.ready, { scaleX: 0, rotation: -14 }, { scaleX: 1, rotation: -3, duration: 0.3, ease: 'back.out(3)' });
        }
      }
      if (p.style !== s.heat) {
        s.heat = p.style; const warm = rankOf(p);
        s.marks.forEach((m, k) => { const from = k ? RANKS[k - 1]! : 0, v = k < warm ? 1 : Math.max(0, Math.min(1, (p.style - from) / (RANKS[k]! - from))); m.style.transform = `translateY(${(1 - v) * 92}px)`; m.parentElement!.parentElement!.classList.toggle('on', v >= 1); });
      }
      if (g.wins[i as 0 | 1] > s.won) { const w = s.wins[s.won]!; s.won = g.wins[i as 0 | 1]; w.classList.add('on'); gsap.fromTo(w, { scale: 7, rotation: -160, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.45, ease: 'power4.in' }); }
      if (p.combo >= 2 && p.combo !== s.combo) {
        s.combo = p.combo; s.hold = 0.8;
        s.hits.innerHTML = `<b>${p.combo}</b><span>HITS</span><small>${p.comboDamage}</small>`;
        const big = Math.min(1.7, 0.85 + p.combo * 0.07);
        gsap.killTweensOf(s.hits); gsap.set(s.hits, { opacity: 1, x: 0 });
        gsap.fromTo(s.hits, { scale: big * 1.7, rotation: (i ? -1 : 1) * (4 + Math.random() * 9) }, { scale: big, rotation: (i ? 1 : -1) * 4, duration: 0.16, ease: 'power3.out' });
      } else if (p.combo < 2 && s.combo) {
        s.hold -= dt;
        if (s.hold <= 0) { s.combo = 0; gsap.to(s.hits, { x: (i ? 1 : -1) * 260, opacity: 0, duration: 0.2, ease: 'power3.in' }); }
      }
    });
    const t = Math.ceil(g.timer / 60);
    if (t !== this.shownTime) {
      this.shownTime = t; this.digits.textContent = String(t).padStart(2, '0'); this.clock.classList.toggle('late', t <= 10);
      if (t <= 10 && t > 0) gsap.fromTo(this.digits, { scale: 1.9, rotation: t % 2 ? 9 : -9 }, { scale: 1.12, rotation: 0, duration: 0.35, ease: 'back.out(2)' });
    }
    this.ring.style.setProperty('--left', String(g.timer / (ROUND_TIME * 60)));
    if (this.flashV > 0) { this.flashV = Math.max(0, this.flashV - dt * 6); this.flashEl.style.opacity = String(this.flashV); }
  }

  /** A side was struck: the blade jolts in its mount and the portrait recoils. */
  struck(side: number, heavy: boolean) {
    const s = this.sides[side]!, d = side ? 1 : -1;
    gsap.fromTo(s.blade, { y: heavy ? 16 : 6, rotation: d * (heavy ? -2.4 : -0.8) }, { y: 0, rotation: 0, duration: heavy ? 0.5 : 0.25, ease: 'elastic.out(1.1, 0.35)' });
    gsap.fromTo(s.face, { scale: heavy ? 1.28 : 1.1, rotation: d * (heavy ? 13 : 5) }, { scale: 1, rotation: 0, duration: 0.32, ease: 'back.out(2)' });
  }
  clearCombos() { for (const s of this.sides) { s.combo = 0; s.hold = 0; s.hits.innerHTML = s.note.innerHTML = ''; } }

  /** A mark of style is earned (stamped down hard) or lost (it drops). */
  rank(side: number, n: number, up: boolean) {
    const s = this.sides[side]!, marks = s.style.querySelectorAll('.mark');
    if (!up) { gsap.fromTo(marks[n] ?? null, { y: 14, rotation: 12, transformOrigin: '50% 50%' }, { y: 0, rotation: 0, duration: 0.35, ease: 'power2.out' }); return; }
    gsap.fromTo(marks[n - 1] ?? null, { scale: 4.2, rotation: -70, opacity: 0, transformOrigin: '50% 50%' }, { scale: 1, rotation: 0, opacity: 1, duration: 0.2, ease: 'power4.in' });
    gsap.fromTo(s.style, { scale: 1.3 }, { scale: 1, duration: 0.45, delay: 0.2, ease: 'elastic.out(1.2, 0.35)' });
  }
  /** Blocked: whoever guarded is told, and the other one's string ends there. */
  guarded(side: number) { const o = this.sides[1 - side]!; o.note.innerHTML = ''; this.say(side, 'Block', 'parry small'); gsap.fromTo(this.sides[side]!.face, { x: (side ? 1 : -1) * 14 }, { x: 0, duration: 0.3, ease: 'elastic.out(1.3, 0.3)' }); }

  /** The name of what just came out: one word small, one word huge. */
  say(side: number, text: string, cls = '') {
    const n = this.sides[side]!.note, w = text.toUpperCase().split(' '), d = side ? 1 : -1;
    const big = w.reduce((a, b) => (b.length <= 8 && b.length > a.length ? b : a), w[w.length - 1]!);
    n.className = `note ${cls}`;
    n.innerHTML = `<div class="ink"></div>${w.map((q) => `<span class="${q === big ? 'big worn' : 'sm'}">${q === big ? letters(q, 0.8) : q}</span>`).join('')}`;
    const q = gsap.utils.selector(n);
    gsap.killTweensOf(n); gsap.set(n, { opacity: 1, x: 0 });
    gsap.timeline()
      .fromTo(q('.ink'), { scaleX: 0 }, { scaleX: 1, duration: 0.16, ease: 'power4.out' }, 0)
      .fromTo(q('.big'), { x: d * 520, skewX: d * 50 }, { x: 0, skewX: 0, duration: 0.24, ease: 'expo.out' }, 0.03)
      .fromTo(q('.sm'), { x: -d * 260, opacity: 0 }, { x: 0, opacity: 1, duration: 0.2, ease: 'expo.out' }, 0.1)
      .to(n, { x: d * 420, opacity: 0, duration: 0.18, ease: 'power3.in' }, 1.05);
  }

  /** The huge words. Each has its own way of arriving and leaving. */
  call(kind: 'round' | 'final' | 'fight' | 'ko' | 'time', text = '') {
    const box = this.stageText; box.innerHTML = ''; this.callTl?.kill();
    const tl = this.callTl = gsap.timeline({ onComplete: () => { box.innerHTML = ''; } });
    if (kind === 'round') {
      // the number is born inside the O and swallows the screen
      const c = el('call round', box, `<div class="w worn">${letters('ROUND', 0.9)}</div><div class="n worn">${text}</div>`), q = gsap.utils.selector(c), b = q('.l')[1]!.getBoundingClientRect();
      gsap.set(q('.n'), { left: b.left + b.width / 2, top: b.top + b.height / 2, xPercent: -50, yPercent: -50 });
      tl.fromTo(q('.l u'), { yPercent: (i: number) => (i % 2 ? 340 : -340), rotation: (i: number) => (i % 2 ? 40 : -30) }, { yPercent: 0, rotation: 0, duration: 0.34, stagger: 0.05, ease: 'back.out(1.4)' }, 0)
        .fromTo(q('.n'), { scale: 0, rotation: -160 }, { scale: 0.3, rotation: -8, duration: 0.3, ease: 'back.out(2.4)' }, 0.42)
        .to(q('.n'), { scale: 1, rotation: 0, left: '50%', top: '50%', duration: 0.24, ease: 'power4.in' }, 0.86)
        .to(q('.w'), { scale: 0.2, opacity: 0, duration: 0.2, ease: 'power3.in' }, 0.92)
        .to(q('.n'), { scale: 9, opacity: 0, rotation: 14, duration: 0.32, ease: 'power3.in' }, 1.34);
    } else if (kind === 'fight') {
      const word = letters('FIGHT', 1.1), c = el('call fightw', box, `<div class="cutaway top"><div class="worn">${word}</div></div><div class="cutaway low"><div class="worn">${word}</div></div>`), q = gsap.utils.selector(c);
      tl.fromTo(q('.l u'), { scale: 4.5, opacity: 0, rotation: (i: number) => (i % 2 ? 40 : -40) }, { scale: 1, opacity: 1, rotation: 0, duration: 0.17, stagger: { each: 0.028, from: 'start', grid: [2, 5], axis: 'x' }, ease: 'power4.in' }, 0)
        .fromTo(c, { scale: 1.14 }, { scale: 1, duration: 0.2, ease: 'back.out(4)' }, 0.32)
        .to(q('.top'), { xPercent: -60, yPercent: -22, rotation: -7, opacity: 0, duration: 0.32, ease: 'power3.in' }, 0.7)
        .to(q('.low'), { xPercent: 60, yPercent: 22, rotation: -7, opacity: 0, duration: 0.32, ease: 'power3.in' }, 0.7);
    } else if (kind === 'ko') {
      // in the colour of whoever won it
      const c = el('call ko', box, '<b class="kk worn">K</b><b class="oo worn">O</b>'), q = gsap.utils.selector(c); if (text) c.style.color = text;
      tl.fromTo(q('.kk'), { xPercent: -260, rotation: -50, scale: 1.8 }, { xPercent: 0, rotation: -6, scale: 1, duration: 0.24, ease: 'power4.in' }, 0.25)
        .fromTo(q('.oo'), { xPercent: 260, rotation: 90, scale: 0.3 }, { xPercent: 0, rotation: 5, scale: 1, duration: 0.24, ease: 'power4.in' }, 0.33)
        .fromTo(c, { scale: 1.25 }, { scale: 1, duration: 0.4, ease: 'elastic.out(1.2, .4)' }, 0.57)
        .to(q('.kk'), { yPercent: 160, xPercent: -30, rotation: -46, duration: 0.42, ease: 'power3.in' }, 1.8)
        .to(q('.oo'), { scale: 6, opacity: 0, duration: 0.42, ease: 'power3.in' }, 1.84);
    } else {
      const c = el(`call ${kind}`, box, `<div class="worn">${letters(text || (kind === 'final' ? 'LAST ROUND' : 'TIME'), 0.9)}</div>`), q = gsap.utils.selector(c);
      tl.fromTo(q('.l u'), { scaleY: 0, yPercent: 60, rotation: (i: number) => (i % 2 ? 24 : -30) }, { scaleY: 1, yPercent: 0, rotation: 0, duration: 0.3, stagger: 0.035, ease: 'back.out(2.4)' }, 0)
        .to(q('.l u'), { yPercent: (i: number) => (i % 2 ? -400 : 400), rotation: 50, duration: 0.26, stagger: 0.02, ease: 'power3.in' }, 1.25);
    }
    return tl;
  }

  /** A super's name, thrown across the lower third in time with the camera. */
  cutin(name: string, side: number) {
    const w = name.toUpperCase().split(' '), big = w.length > 1 ? w.slice(1).join(' ') : w[0]!, small = w.length > 1 ? w[0]! : '', box = this.stageText;
    box.innerHTML = ''; this.callTl?.kill();
    const c = el(`call cutin ${side ? 'right' : ''}`, box, `<div class="ink"></div><div class="small">${letters(small, 0.6)}</div><div class="big worn" style="--fit:${Math.min(1, 7.5 / big.length)}">${letters(big, 0.9)}</div>`), q = gsap.utils.selector(c), d = side ? 1 : -1;
    this.callTl = gsap.timeline({ onComplete: () => { box.innerHTML = ''; } })
      .fromTo(q('.ink'), { scaleX: 0, rotation: -3 }, { scaleX: 1, rotation: -5, duration: 0.22, ease: 'expo.out' }, 0.05)
      .fromTo(q('.small .l u'), { yPercent: 200 }, { yPercent: 0, duration: 0.2, stagger: 0.03, ease: 'back.out(2)' }, 0.14)
      .fromTo(q('.big .l u'), { scale: 5, opacity: 0, rotation: -30 }, { scale: 1, opacity: 1, rotation: 0, duration: 0.18, stagger: 0.03, ease: 'power4.in' }, 0.3)
      .to(q('.small'), { x: d * 900, duration: 0.24, ease: 'power3.in' }, 1.02)
      .to(q('.ink'), { scaleX: 0, transformOrigin: side ? '0% 50%' : '100% 50%', duration: 0.24, ease: 'power3.in' }, 1.05)
      .to(q('.big'), { scale: 3.4, opacity: 0, duration: 0.26, ease: 'power3.in' }, 1.02);
  }
  flash(strength: number, color = '#dff5ff') { this.flashV = Math.max(this.flashV, strength); this.flashEl.style.background = color; this.flashEl.style.opacity = String(this.flashV); }

  // ---------------------------------------------------------------- screens
  /** Keys a page wants for itself. Says whether it used this one. */
  onCode: ((code: string, key?: string) => boolean) | null = null;
  open(cls: string, html: string) { this.close(); this.screen = el(`screen ${cls}`, document.body, html); return this.screen; }
  close() { this.onCode = null; this.tl?.kill(); this.tl = null; this.items = null; this.screen?.remove(); this.screen = null; }

  loading() {
    document.getElementById('boot')?.remove();
    const s = this.open('load', `<div class="thaw"><div class="ring" style="background-image:url(${enso(420, '#0c3c70', 9)})"></div><div class="ring left" style="background-image:url(${enso(420, '#a9e2ff', 9)})"></div><b>0</b></div>`);
    const ring = s.querySelector<HTMLElement>('.left')!, n = s.querySelector('b')!, at = { v: 0 };
    ring.style.setProperty('--left', '0');
    return (k: number) => { gsap.to(at, { v: k, duration: 0.35, ease: 'power2.out', overwrite: true, onUpdate: () => { ring.style.setProperty('--left', String(at.v)); n.textContent = String(Math.round(at.v * 100)); } }); };
  }
  /** Everything is in. Black, and one thing to do: browsers allow no sound before a press. */
  ready() {
    const s = this.open('load begin', `<div class="go"><i class="ink"></i><span>${both('CLICK', 'TAP', 'PRESS')} TO CONTINUE</span></div>`), q = gsap.utils.selector(s);
    this.tl = gsap.timeline().fromTo(q('.ink'), { scaleX: 0 }, { scaleX: 1, duration: 0.35, ease: 'expo.out' }).fromTo(q('span'), { yPercent: 160 }, { yPercent: 0, duration: 0.25, ease: 'back.out(2)' }, 0.12)
      .fromTo(q('.go'), { scale: 1 }, { scale: 1.05, duration: 0.7, ease: 'sine.inOut', repeat: -1, yoyo: true }, 0.8);
  }
  error(text: string) { this.open('load', `<p>${text}</p>`); }

  /** The opening. A press while it plays jumps to its end; the next one goes on. */
  title(on: { pen: () => void; brush: () => void; stamp: () => void; letter: (i: number) => void }, skip = false) {
    const s = this.open('title', `<div class="dark"></div><div class="mark">${logoHtml()}</div><div class="go"><i class="ink"></i><span>${both('CLICK', 'TAP', 'PRESS')} TO CONTINUE</span></div>`), q = gsap.utils.selector(s);
    gsap.set(q('.go'), { visibility: 'hidden' });
    const tl = this.tl = new Logo(s).opening({ ...on, stamp: () => { gsap.set(q('.dark'), { opacity: 0 }); on.stamp(); } });
    tl.set(q('.go'), { visibility: 'visible' }, '-=0.05')
      .fromTo(q('.go .ink'), { scaleX: 0 }, { scaleX: 1, duration: 0.3, ease: 'expo.out' }, '<')
      .fromTo(q('.go span'), { yPercent: 160 }, { yPercent: 0, duration: 0.25, ease: 'back.out(2)' }, '<0.08');
    if (skip) tl.progress(1);
    return { done: () => tl.progress() >= 1, skip: () => tl.progress(1), /** Nothing but black behind the letters: the place need not be drawn. */ dark: () => tl.time() > 0.2 && tl.time() < tl.labels.stamp! + 0.05 };
  }
  /** Where the S sits on screen, 0..1: the way out of the title goes through it. */
  logoAt(): P { const b = this.screen?.querySelector('canvas.s')?.getBoundingClientRect(); return b ? [(b.left + b.width * 0.4) / innerWidth, (b.top + b.height * 0.3) / innerHeight] : [0.3, 0.6]; }

  /** A page of big choices on the left third; the fighter has the right one. */
  sheet(head: string, list: Item[], onFocus: (i: number) => void, at = 0, traits?: (i: number) => string[], cls = '') {
    const s = this.open(`sheet ${list.length > 5 ? 'many' : ''} ${cls}`, `<h2 class="worn">${letters(head, 0.7)}</h2><nav></nav><ul class="traits"></ul><div class="help">${both(`${key('W')}${key('S')} choose ${key('SPACE')} go ${key('ESC')} back`, '')}</div>`), q = gsap.utils.selector(s);
    const els = this.menu(s.querySelector('nav')!, list, true, (i) => {
      onFocus(i);
      if (!traits) return;
      const u = s.querySelector('.traits')!; u.innerHTML = traits(i).map((t) => `<li>${t}</li>`).join('');
      gsap.fromTo(u.children, { x: 520, rotation: 14 }, { x: 0, rotation: 0, duration: 0.32, stagger: 0.05, ease: 'back.out(1.5)' });
    }, at);
    this.tl = gsap.timeline({ delay: 0.25 })
      .fromTo(q('h2 .l u'), { yPercent: -260, rotation: (i: number) => (i % 2 ? 30 : -24) }, { yPercent: 0, rotation: 0, duration: 0.34, stagger: 0.03, ease: 'back.out(1.7)' })
      .fromTo(els, { x: -900, rotation: -9 }, { x: 0, rotation: 0, duration: 0.4, stagger: 0.07, ease: 'back.out(1.25)' }, '<0.1')
      .fromTo(q('.help'), { yPercent: 300 }, { yPercent: 0, duration: 0.3, ease: 'power3.out' }, '<0.3');
  }

  /** The text of a page like `rite` says something else now. */
  retell(html: string) { const p = this.screen?.querySelector('p'); if (p) { p.innerHTML = html; gsap.fromTo(p, { opacity: 0 }, { opacity: 1, duration: 0.3 }); } }
  /** The page that is open is the one about playing offline, and its text may count. */
  get counting() { return !!this.screen?.classList.contains('page-offline'); }
  count(text: string) { const p = this.counting && this.screen!.querySelector('p'); if (p) p.textContent = text; }
  /** The small line under one word of the open list says something else from now on. */
  remark(label: string, text: string) { const m = this.items, e = m?.els[m.list.findIndex((l) => l.label === label)]?.querySelector('small em'); if (e) e.textContent = text; }
  /** The first page: the list hangs on a slant, and the chosen word is thrown across the screen on a brush stroke. */
  main(list: Item[], onFocus: (i: number) => void, at = 0, mark?: Item) {
    const s = this.open('sheet main', `<div class="mark"><i class="ink"></i>${logoHtml()}</div><nav></nav>`), q = gsap.utils.selector(s);
    const name = s.querySelector<HTMLElement>('.mark')!; new Logo(name).whole(); gsap.set(name, { rotation: -4 });
    this.strokes ??= [5, 17, 29].map((n) => `url(${swipe(1400, 250, n, '#040a18', 0.42, n === 17 ? -0.1 : 0.12)})`);
    let was = -1;
    const els = this.menu(s.querySelector('nav')!, list, true, (i) => {
      // the logo stands over the first line and is counted after the last one: up from the top, or down from the bottom, leads to it
      const e = s.querySelectorAll<HTMLElement>('.item')[i], down = i > was; was = i;
      s.querySelectorAll<HTMLElement>('.item').forEach((o, k) => o.style.setProperty('--off', String(e ? Math.abs(k - i) : k + 1)));
      if (!e) { gsap.fromTo(name, { scale: 0.9, rotation: 3 }, { scale: 1.1, rotation: -4, duration: 0.3, ease: 'back.out(3)', overwrite: true }); onFocus(i); return; }
      if (gsap.getProperty(name, 'scale') !== 1) gsap.to(name, { scale: 1, rotation: -4, duration: 0.15, overwrite: true });
      gsap.fromTo(e.querySelectorAll('.l u'), { yPercent: down ? -90 : 90, rotation: (k: number) => (k % 2 ? 22 : -18) }, { yPercent: 0, rotation: 0, duration: 0.26, stagger: 0.016, ease: 'back.out(2)', overwrite: true });
      gsap.fromTo(e.querySelector('small'), { x: -120, opacity: 0 }, { x: 0, opacity: 1, duration: 0.24, delay: 0.12, ease: 'expo.out', overwrite: true });
      onFocus(i);
    }, Math.max(0, at));
    if (mark) {
      const n = els.length; name.tabIndex = 0; name.setAttribute('role', 'button'); name.setAttribute('aria-label', mark.label); el('about', name, `<em>${mark.note ?? ''}</em>`, 'small');
      this.items!.els = [...els, name]; this.items!.list = [...list, mark];
      name.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY) && this.items?.at !== n) { this.focus(n); this.onTick?.(); } });
      name.addEventListener('click', (e) => { e.stopPropagation(); this.focus(n); this.nav(0); });
      if (at < 0) this.focus(n);
    }
    [...els, name].forEach((e, i) => { e.querySelector<HTMLElement>('.ink')!.style.backgroundImage = this.strokes![i % 3]!; });
    this.tl = gsap.timeline({ delay: 0.2 })
      // the picture inside flies in, not the box: a hand on the logo moves the box, and would stop it half way, unseen
      .fromTo(q('.mark .logo'), { scale: 3.4, rotation: 28, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.3, ease: 'power4.in' })
      .fromTo(els, { x: -1100, rotation: -14 }, { x: 0, rotation: 0, duration: 0.42, stagger: 0.055, ease: 'back.out(1.2)' }, '<0.12');
  }
  private strokes: string[] | null = null;

  /** Two faces on one torn sheet, their names slammed over them. */
  vs(left: HTMLCanvasElement, right: HTMLCanvasElement, names: [string, string], tag: string, hits: (n: number) => void) {
    // One rip in one sheet: it wanders, snags, opens wide in places and closes to nothing in others. Both edges have their
    // own grain, and torn fibres of white paper stand up along them.
    const w = 1280, h = 720, r = dice(1234), left0: P[] = [], right0: P[] = [];
    let wander = 0, y0 = -30;
    while (y0 < h + 40) {
      const t = y0 / h; wander += (r() - 0.5) * 34; wander *= 0.86;
      const mid = 716 - t * 150 + 44 * Math.sin(t * 4.1 + 0.8) + 17 * Math.sin(t * 11.3) + wander + (r() > 0.88 ? (r() - 0.5) * 120 : 0), open = 2 + r() ** 4 * 46 + 13 * Math.max(0, Math.sin(t * 7.3 + 2));
      left0.push([mid - open * (0.3 + r() * 0.7), y0]); right0.push([mid + open * (0.3 + r() * 0.7), y0 + (r() - 0.5) * 8]);
      y0 += 3 + r() ** 3 * 44;
    }
    const tear = (img: HTMLCanvasElement, first: boolean) => {
      const [c, x] = canvas(w, h), line = first ? left0 : right0, out = first ? 1 : -1, q = dice(first ? 5 : 9);
      x.beginPath(); line.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p)));
      if (first) { x.lineTo(-10, h + 50); x.lineTo(-10, -30); } else { x.lineTo(w + 10, h + 50); x.lineTo(w + 10, -30); }
      x.closePath(); x.save(); x.clip(); x.drawImage(img, first ? 0 : w - 790, 0, 790, h);
      // the picture is darker toward the rip, as if the sheet curled there
      x.lineWidth = 60; x.strokeStyle = 'rgba(3,6,14,.28)'; x.beginPath(); line.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.stroke();
      x.restore();
      for (let i = 1; i < line.length; i++) {
        const [px, py] = line[i - 1]!, [nx, ny] = line[i]!, wide = q() ** 2.2 * 11;
        // bare paper, wide here and gone there
        x.fillStyle = '#eef8fd'; x.globalAlpha = 0.6 + q() * 0.4; x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.lineTo(nx + out * wide * (0.4 + q()), ny - 1); x.lineTo(px + out * wide * q(), py + 1); x.fill();
        if (q() > 0.55) { x.strokeStyle = q() > 0.3 ? '#eef8fd' : '#9fd4ee'; x.lineWidth = 0.4 + q() * 1.3; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + out * (6 + q() * 16), py + (q() - 0.5) * 14, px + out * (4 + q() ** 2 * 44), py + (q() - 0.3) * 30); x.stroke(); }
      }
      x.globalAlpha = 1;
      return c;
    };
    const s = this.open('vs', `<div class="half a"></div><div class="half b"></div><div class="grime"></div>${names.map((n, i) => `<div class="who ${i ? 'b' : 'a'}"><div class="gear" style="background-image:url(${enso(560, '#0a1a30', 15 + i * 8)})"></div><div class="gear in" style="background-image:url(${enso(420, '#7fb4d2', 40 + i * 5)})"></div><div class="nm worn" style="--fit:${Math.min(1, 6 / n.length)}">${letters(n, 1.15)}</div></div>`).join('')}${chapterTag(tag)}`), q = gsap.utils.selector(s);
    s.querySelector('.half.a')!.append(tear(left, true)); s.querySelector('.half.b')!.append(tear(right, false));
    this.tl = gsap.timeline()
      .fromTo(q('.half.a'), { xPercent: -105, yPercent: -12, rotation: -7 }, { xPercent: 0, yPercent: 0, rotation: 0, duration: 0.26, ease: 'power4.in' }, 0)
      .add(() => hits(0), 0.26)
      .fromTo(q('.half.b'), { xPercent: 105, yPercent: 12, rotation: -7 }, { xPercent: 0, yPercent: 0, rotation: 0, duration: 0.26, ease: 'power4.in' }, 0.3)
      .add(() => hits(1), 0.56)
      .fromTo(q('.half canvas'), { scale: 1.18 }, { scale: 1, duration: 0.9, ease: 'expo.out' }, 0.5)
      .fromTo(q('.gear'), { scale: 0, rotation: -420 }, { scale: 1, rotation: 0, duration: 0.7, stagger: 0.06, ease: 'expo.out' }, 0.62)
      .fromTo(q('.who.a .l u'), { scale: 5, opacity: 0, rotation: -40 }, { scale: 1, opacity: 1, rotation: 0, duration: 0.16, stagger: 0.04, ease: 'power4.in' }, 0.75)
      .fromTo(q('.who.b .l u'), { scale: 5, opacity: 0, rotation: 40 }, { scale: 1, opacity: 1, rotation: 0, duration: 0.16, stagger: 0.04, ease: 'power4.in' }, 1.0)
      .add(() => hits(2), 1.2)
      .fromTo(q('.tag > i'), { scaleX: 0, transformOrigin: '0 50%' }, { scaleX: 1, duration: 0.26, ease: 'expo.out' }, 1.3)
      .fromTo(q('.tag > span .l u'), { yPercent: -180, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.2, stagger: 0.025, ease: 'back.out(1.6)' }, 1.4);
    if (tag !== 'VERSUS' && q('.tag b').length) this.tl.fromTo(q('.tag b'), { scale: 4.5, opacity: 0, rotation: -60 }, { scale: 1, opacity: 1, rotation: 0, duration: 0.17, ease: 'power4.in' }, 1.62);
    return this.tl;
  }

  /** A page for something that matters: one huge word, one line under it, and what can be done next. */
  /** `busy`: something is on its way and nobody knows how long it takes. A brush goes round and round, and these lines take turns; the last one stays. */
  rite(head: string, sub: string, list: Item[] = [], even = false, busy: string[] = []) {
    const s = this.open(`rite page-${head.toLowerCase().replace(/\W+/g, '-')}`, `<div class="ink"></div><h2 class="worn" style="--fit:${Math.min(1, 9 / head.length)}">${letters(head, even ? 0 : 1)}</h2><p>${sub}</p>${busy.length ? working(busy[0]!, list.length > 0) : ''}<nav></nav>`), q = gsap.utils.selector(s);
    // many lines: the word goes up and leaves them room
    s.classList.toggle('long', list.length > 2 || (list.length > 1 && sub.length > 100));
    if (list.length) this.menu(s.querySelector('nav')!, list);
    busy.slice(1).forEach((t, k) => setTimeout(() => { const b = s.isConnected && s.querySelector('.busy b'); if (b) { b.textContent = t; gsap.fromTo(b, { x: -30, opacity: 0 }, { x: 0, opacity: 1, duration: 0.25, ease: 'power3.out' }); } }, [1600, 4200, 11000][k]!));
    this.tl = gsap.timeline()
      .fromTo(q('.ink'), { scaleX: 0 }, { scaleX: 1, duration: 0.25, ease: 'expo.out' }, 0)
      .fromTo(q('h2 .l u'), { scale: 6, opacity: 0, rotation: (i: number) => (i % 2 ? 50 : -40) }, { scale: 1, opacity: 1, rotation: 0, duration: 0.18, stagger: 0.045, ease: 'power4.in' }, 0.05)
      .fromTo(q('p'), { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.5, ease: 'power2.inOut' }, 0.5)
      .fromTo(q('.item'), { x: -700, rotation: -8 }, { x: 0, rotation: 0, duration: 0.34, stagger: 0.07, ease: 'back.out(1.3)' }, 0.7);
  }

  /** Pressed before he was ready: the marks shake their heads. */
  early(side: number) { gsap.fromTo(this.sides[side]!.style, { x: 9 }, { x: 0, duration: 0.3, ease: 'elastic.out(1.6, 0.25)', overwrite: 'auto' }); }

  /** One line of talk. The name sits on the speaker's third. */
  /** The bars close in and nobody speaks yet. */
  scene() { this.stageTalk().querySelector('.box')!.innerHTML = ''; }
  /** The whole conversation, not only this line. */
  onSkip: (() => void) | null = null;
  private skips(s: HTMLElement) { let last = -1e9; s.querySelector('.skip')!.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.timeStamp - last < 600) { last = -1e9; this.onSkip?.(); } else last = e.timeStamp; }); }
  private stageTalk() {
    let s = this.screen;
    if (!s?.classList.contains('talk')) { s = this.open('talk', `<i class="bar t"></i><i class="bar b"></i><div class="box"></div><div class="help">${both(key('SPACE'), 'tap')}</div>${SKIP()}`); this.skips(s); gsap.fromTo(s.querySelectorAll('.bar'), { scaleY: 0 }, { scaleY: 1, duration: 0.35, ease: 'expo.out' }); }
    return s;
  }
  line(name: string, text: string, side: number) {
    const s = this.stageTalk();
    const b = s.querySelector<HTMLElement>('.box')!; b.className = `box ${side ? 'right' : ''}`;
    b.innerHTML = `<div class="nm worn">${letters(name, 0.7)}</div><p>${text.split(' ').map((w) => `<span>${w}</span>`).join(' ')}</p>`;
    const q = gsap.utils.selector(b); this.tl?.kill();
    const tl = this.tl = gsap.timeline()
      .fromTo(q('.nm .l u'), { yPercent: 160, rotation: 20 }, { yPercent: 0, rotation: 0, duration: 0.22, stagger: 0.025, ease: 'back.out(1.8)' }, 0)
      .fromTo(q('p span'), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.14, stagger: 0.055, ease: 'power2.out' }, 0.12);
    return { done: () => tl.progress() >= 1, skip: () => tl.progress(1) };
  }

  // ---------------------------------------------------------------- the tutorial
  /** How the left thumb moves him on glass (see controls.ts). */
  thumb: TouchMode = 'swipe';
  lesson(step: Step | null, n = 0, total = 0) {
    // the last one leaves as the new one comes in, so there is never nothing to read
    const was = this.lessonEl; this.lessonEl = null;
    if (!step) { was?.remove(); return; }
    if (was) { gsap.killTweensOf(was); gsap.to(was, { x: -900, opacity: 0, duration: 0.2, ease: 'power3.in', onComplete: () => was.remove() }); }
    const e = this.lessonEl = el('lesson', document.body, `<div class="n">${n + 1}<small>/${total}</small></div><h2 class="worn">${letters(step.title, 0.6)}</h2><div class="keys">${taughtKeys(step.keys)}</div><p>${both(step.hint, typeof step.touch === 'string' ? step.touch : step.touch[this.thumb], padWords(step.pad ?? step.hint))}</p>`), q = gsap.utils.selector(e);
    gsap.timeline()
      .fromTo(q('.n'), { scale: 0, rotation: -90 }, { scale: 1, rotation: 0, duration: 0.3, ease: 'back.out(2)' }, 0)
      .fromTo(q('h2 .l u'), { x: -500, skewX: 40 }, { x: 0, skewX: 0, duration: 0.3, stagger: 0.018, ease: 'expo.out' }, 0.04)
      .fromTo(q('.keys > *'), { scale: 0, rotation: -120 }, { scale: 1, rotation: 0, duration: 0.26, stagger: 0.06, ease: 'back.out(2.2)' }, 0.2)
      .fromTo(q('p'), { x: -200, opacity: 0 }, { x: 0, opacity: 1, duration: 0.25, ease: 'expo.out' }, 0.3);
  }
  /** Stamped as learnt. `clear`: out of the way at once, there is something to look at. */
  lessonDone(word = 'GOOD', clear = false) {
    const e = this.lessonEl; if (!e) return;
    const k = el('okay', e, `<i style="background-image:url(${enso(420, '#a9e2ff', 23)})"></i><b class="worn">${word}</b>`);
    gsap.fromTo(k, { scale: 3.4, rotation: 24, opacity: 0 }, { scale: 1, rotation: -9, opacity: 1, duration: 0.16, ease: 'power4.in' });
    if (clear) gsap.to(e, { x: -900, opacity: 0, duration: 0.24, delay: 0.5, ease: 'power3.in' });
  }
  /** Which way he faces: "away" is the other one. And out of sight while he walks off. */
  lessonFaces(facing: 1 | -1, leaving: boolean) { this.lessonEl?.classList.toggle('turned', facing < 0); this.lessonEl?.classList.toggle('left', leaving); }

  // ---------------------------------------------------------------- menus
  /** A column of choices worked with keys, touch or mouse. */
  /** A list that would run off the page is drawn smaller, all of it: every size in it hangs on --u. */
  private list: HTMLElement | null = null;
  fit() {
    const n = this.list; if (!n?.isConnected) return; n.style.removeProperty('--u'); n.classList.add('still');
    const probe = el('probe', n); probe.style.cssText = 'position:absolute;visibility:hidden;width:calc(var(--u) * 100)'; const u = probe.offsetWidth / 100; probe.remove();
    const help = n.parentElement?.querySelector<HTMLElement>('.help'), room = innerHeight - n.offsetTop - (help ? help.offsetHeight + innerHeight * 0.045 : innerHeight * (n.closest('.pause') ? 0.13 : 0.02)), wide = Math.max(1, ...[...n.querySelectorAll<HTMLElement>('.item > span')].map((e) => (e.offsetWidth + e.offsetLeft) * (e.closest('.main') ? 0.95 : 1)));
    const k = Math.min(1, room / Math.max(1, n.offsetHeight), (innerWidth * 0.97 - n.offsetLeft) / wide); if (k < 0.995 && u > 0) n.style.setProperty('--u', `${(u * Math.max(0.35, k)).toFixed(3)}px`);
    void n.offsetHeight; n.classList.remove('still');
  }
  private menu(root: HTMLElement, list: Item[], big = false, onFocus?: (i: number) => void, at = 0) {
    const els = list.map((it, i) => {
      const b = el(`item ${it.locked ? 'locked' : ''} ${it.saint ? 'saint' : ''}`, root, `<i class="ink"></i><span>${big ? letters(it.label, 0.5) : it.label}${it.locked ? LOCK : ''}</span>${it.note ? `<small><em>${it.note}</em></small>` : ''}`, 'button');
      if (it.saint) putSaint(b.querySelector('span')!);
      if (it.spark) crackle(b.querySelector('span')!, () => true);
      // the list moves when a line is chosen: a mouse lying still under it has not pointed at anything
      b.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY) && this.items?.at !== i) { this.focus(i); this.onTick?.(); } });
      b.addEventListener('click', (e) => { e.stopPropagation(); if (currentDevice() === 'touch' && big && this.items?.at !== i) { this.focus(i); this.onTick?.(); return; } this.focus(i); this.deaf = 0; this.nav(0); });
      return b;
    });
    this.items = { els, list, at: -1, big, onFocus };
    this.focus(at); this.list = root; this.fit();
    return els;
  }
  private focus(i: number) {
    const m = this.items; if (!m || m.at === i) return;
    m.els.forEach((e, k) => {
      const on = k === i; if (!on && k !== m.at && m.at >= 0) return;
      e.classList.toggle('on', on);
      gsap.to(e.querySelector('.ink'), { scaleX: on ? 1 : 0, duration: on ? 0.22 : 0.12, ease: on ? 'expo.out' : 'power2.in', overwrite: true });
      gsap.to(e.querySelector('span'), m.big ? { scale: on ? 1 : 0.46, duration: 0.3, ease: 'back.out(1.9)', overwrite: true } : { x: on ? 26 : 0, scale: on ? 1.14 : 1, duration: 0.2, ease: 'back.out(2)', overwrite: true });
    });
    m.at = i; m.onFocus?.(i);
  }
  /** Keys in a menu: -1 up, 1 down, 0 confirm. Says whether there was a menu to use. */
  private deaf = 0; private deafEnd = 0;
  /** Milliseconds of moving picture: it stands still when the computer does, so nothing runs out that nobody could see. */
  private seen() { return gsap.globalTimeline.time() * 1000; }
  nav(step: number) {
    const m = this.items; if (!m) return false;
    if (step) { this.focus((m.at + step + m.list.length) % m.list.length); this.onTick?.(); return true; }
    const it = m.list[m.at], e = m.els[m.at];
    if (!it) return true;
    // whoever is still hammering from the fight has not chosen anything: it counts again after a short pause, or after three seconds
    const now = this.seen(); if (now < this.deaf) { this.deaf = Math.min(Math.max(this.deaf, now + 450), this.deafEnd); return true; }
    if (it.locked) { if (e) gsap.fromTo(e, { x: -14 }, { x: 0, duration: 0.4, ease: 'elastic.out(1.4, 0.25)' }); return true; }
    void it.run();
    return true;
  }

  /** A line that says how something is set, after it has been changed. */
  relabel(i: number, text: string) { const e = this.items?.els[i]?.querySelector('span'); if (e) { e.textContent = text; gsap.fromTo(e, { y: -10 }, { y: 0, duration: 0.18, ease: 'back.out(3)' }); } }
  result(won: boolean, stats: [string, string][], list: Item[], word = won ? 'WIN' : 'LOSE', tip?: Tip) {
    const s = this.open(`result ${stats.length > 6 ? 'many' : ''}`, `<h2 class="worn">${letters(word, 0.9)}</h2><div class="stats">${stats.map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('')}</div><nav></nav>${tip ? `<div class="tip"><i class="ink"></i><h4>${tip.title}<span class="keys">${glyphs(tip.keys)}</span></h4><p>${tip.text}</p></div>` : ''}`), q = gsap.utils.selector(s);
    const els = this.menu(s.querySelector('nav')!, list), now = this.seen(); if (stats.length <= 6) { this.deaf = now + 900; this.deafEnd = now + 3000; }
    this.tl = gsap.timeline({ delay: 0.3 })
      .fromTo(q('h2 .l u'), { yPercent: won ? 260 : -260, rotation: (i: number) => (i % 2 ? 40 : -30), scale: 1.6 }, { yPercent: 0, rotation: 0, scale: 1, duration: 0.42, stagger: 0.05, ease: won ? 'back.out(1.8)' : 'bounce.out' })
      .fromTo(q('.stats > div'), { x: -500, rotation: -20 }, { x: 0, rotation: 0, duration: 0.32, stagger: 0.08, ease: 'back.out(1.5)' }, '<0.25')
      .fromTo(els, { x: -640, rotation: -8 }, { x: 0, rotation: 0, duration: 0.34, stagger: 0.07, ease: 'back.out(1.3)' }, '<0.2');
    if (tip) this.tl.fromTo(q('.tip'), { x: 900, rotation: 7 }, { x: 0, rotation: -1.5, duration: 0.36, ease: 'back.out(1.4)' }, '<0.15');
    return { note: (i: number, html: string) => { const n = els[i]?.querySelector('small'); if (n) { n.innerHTML = html; gsap.fromTo(n, { scale: 1.2 }, { scale: 1, duration: 0.25, ease: 'back.out(3)' }); } } };
  }
  // ---------------------------------------------------------------- the keys at the end of an ultimate
  private keyEl: HTMLElement | null = null; private keyAt = -1;
  /** `light` says which key; `left` runs from 1 to 0 while it can still be pressed. */
  keys(q: { at: number; total: number; light: boolean; left: number; hits: number; names: [string, string] } | null) {
    if (!q) { const e = this.keyEl; if (!e) return; this.keyEl = null; this.keyAt = -1; gsap.to(e, { scale: 1.7, opacity: 0, duration: 0.2, ease: 'power3.in', onComplete: () => e.remove() }); return; }
    const e = this.keyEl ??= el('qte', document.body, `<div class="tick"></div><b class="cap"></b><div class="pips">${'<i></i>'.repeat(q.total)}</div>`);
    if (q.at !== this.keyAt) {
      this.keyAt = q.at; const cap = e.querySelector<HTMLElement>('.cap')!; cap.innerHTML = drawn(q.names[q.light ? 0 : 1]); cap.className = `cap ${q.light ? 'light' : 'heavy'}`;
      e.querySelectorAll('.pips i').forEach((p, i) => p.classList.toggle('on', i < q.hits));
      gsap.fromTo(cap, { scale: 2.6, rotation: q.at % 2 ? 26 : -26, opacity: 0 }, { scale: 1, rotation: q.at % 2 ? 4 : -4, opacity: 1, duration: 0.14, ease: 'power3.out', overwrite: true });
    }
    e.querySelector<HTMLElement>('.tick')!.style.transform = `scaleX(${Math.max(0, q.left)})`;
  }
  /** What it says under the second fighter's name. */
  tag(text: string) { this.sides[1]!.who.textContent = text; }
  /** Learning to parry: two marks and the key itself, one after another, and how the last one went. */
  private drillEl: HTMLElement | null = null; private drillWas = '';
  drill(v: DrillView | null, name = '') {
    if (!v) { this.drillEl?.remove(); this.drillEl = null; this.drillWas = ''; return; }
    const e = this.drillEl ??= el('drill', document.body, '<p></p><div class="beats"><i></i><i></i><b></b></div><small></small>'), is = `${v.beat}|${v.note}|${v.row}|${v.best}|${name}`; if (is === this.drillWas) return;
    const beat = v.beat > 0 && !this.drillWas.startsWith(`${v.beat}|`); this.drillWas = is;
    const marks = [...e.querySelectorAll<HTMLElement>('.beats > *')], cap = marks[2]!; if (cap.dataset.name !== name) { cap.dataset.name = name; cap.innerHTML = drawn(name); }
    marks.forEach((m, i) => m.classList.toggle('on', v.beat > i));
    if (beat) gsap.fromTo(marks[v.beat - 1]!, { scale: 1.9 }, { scale: 1, duration: 0.22, ease: 'back.out(2.5)', overwrite: true });
    const p = e.querySelector('p')!, says = v.note || 'Swing on the third beat'; if (p.textContent !== says) { p.textContent = says; p.className = v.note === 'Parried' ? 'good' : ''; gsap.fromTo(p, { y: -14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.18, ease: 'back.out(2)' }); }
    e.querySelector('small')!.textContent = v.best ? `${v.row} in a row, best ${v.best}` : '';
  }
  /** A strip across the top while the other side is late. */
  private waitEl: HTMLElement | null = null;
  /** The fight stands still because the other side is late: the picture dims and the words will not sit still. */
  hold(text: string) {
    if (!text && !this.holdEl) return; const e = this.holdEl ??= el('holdline', document.body, '<b></b>'); e.classList.toggle('on', !!text);
    if (text && e.dataset.says !== text) { e.dataset.says = text; e.firstElementChild!.innerHTML = letters(text, 0.9); e.querySelectorAll<HTMLElement>('u').forEach((u, i) => { u.style.animationDelay = `${-((i * 0.37) % 1).toFixed(2)}s`; u.style.animationDuration = `${(0.42 + ((i * 7) % 5) * 0.05).toFixed(2)}s`; }); }
  }
  private holdEl: HTMLElement | null = null;
  wait(text: string) { if (!text && !this.waitEl) return; const e = this.waitEl ??= el('waitline', document.body); if (e.textContent === text) return; e.textContent = text; e.style.display = text ? '' : 'none'; if (text) gsap.fromTo(e, { scaleX: 0 }, { scaleX: 1, duration: 0.3, ease: 'back.out(1.6)' }); }
  /** The mark over the head of whoever you are. */
  private youEl: HTMLElement | null = null;
  you(at: { x: number; y: number } | null, tone = '') {
    const e = this.youEl ??= el('youmark', document.body, '<svg viewBox="0 0 40 26"><path d="M2 3 C14 0 28 1 38 4 C32 12 26 19 19 25 C14 18 8 11 2 3 Z"/></svg>');
    e.style.display = at ? '' : 'none'; if (at) { e.style.transform = `translate(${at.x}px, ${at.y}px)`; e.style.color = tone; }
  }

  // ---------------------------------------------------------------- the small games
  play(name: string, bar: boolean) {
    const s = this.open('playing', `<h2 class="worn">${letters(name, 0.7)}</h2><b class="score">0</b><b class="secs"></b><div class="lives">${'<i></i>'.repeat(3)}</div><div class="shout"></div><div class="sign">!</div>${bar ? '<div class="swing"><i class="gap"></i><i class="pin"></i></div>' : ''}`), q = <T extends HTMLElement>(c: string) => s.querySelector<T>(c)!;
    const lives = [...s.querySelectorAll<HTMLElement>('.lives i')], score = q('.score'), secs = q('.secs'), pin = q('.pin'), gap = q('.gap'); let had = 0, left = 3;
    gsap.fromTo(s.querySelectorAll('h2 .l u'), { yPercent: -260, rotation: 30 }, { yPercent: 0, rotation: 0, duration: 0.32, stagger: 0.03, ease: 'back.out(1.7)' }); gsap.fromTo(lives, { scale: 0, rotation: -120 }, { scale: 1, rotation: 0, duration: 0.3, stagger: 0.08, delay: 0.2, ease: 'back.out(2)' }); gsap.set(q('.sign'), { scale: 0 });
    return {
      set: (n: number, k: number, t: number | null) => { if (n !== had) { had = n; score.textContent = String(n); gsap.fromTo(score, { scale: 1.45, rotation: -5 }, { scale: 1, rotation: 0, duration: 0.3, ease: 'back.out(2.4)', overwrite: true }); } secs.textContent = t === null ? '' : String(Math.max(0, t)); if (k < left) { for (let i = k; i < left; i++) gsap.to(lives[i]!, { y: 260, rotation: 160, opacity: 0, duration: 0.5, ease: 'power2.in' }); left = k; } },
      mark: (at: number, crack: number, wide: number) => { pin.style.left = `${50 + at * 50}%`; gap.style.left = `${50 + (crack - wide) * 50}%`; gap.style.width = `${wide * 100}%`; },
      hurt: () => { gsap.fromTo(q('.lives'), { x: -22 }, { x: 0, duration: 0.5, ease: 'elastic.out(1.6, 0.22)' }); },
      call: (t: string) => { const e = q('.shout'); e.innerHTML = `<span class="worn">${letters(t, 0.9)}</span>`; gsap.killTweensOf(e); gsap.set(e, { opacity: 1 }); gsap.fromTo(e.querySelectorAll('.l u'), { scale: 3.6, opacity: 0, rotation: (i: number) => (i % 2 ? 40 : -30) }, { scale: 1, opacity: 1, rotation: 0, duration: 0.15, stagger: 0.02, ease: 'power4.in' }); gsap.to(e, { opacity: 0, duration: 0.2, delay: 0.95 }); },
      signal: (on: boolean, what = '!') => { const e = q('.sign'); if (!on && what !== '!' && e.textContent !== what) return; if (on) { e.textContent = what; e.classList.toggle('false', what !== '!'); } gsap.killTweensOf(e); if (on) gsap.fromTo(q('.sign'), { scale: 1.9, rotation: -14 }, { scale: 1, rotation: 0, duration: 0.22, ease: 'power3.out' }); else gsap.set(q('.sign'), { scale: 0 }); },
    };
  }
  /** A few letters: typed, turned like wheels the way it was always done, pasted, or tapped on glass. A blank in `was` is still to be filled. */
  initials(say: { head: string; corner: string; text: string; go: string }, was: string, done: (name: string) => void, back: () => void) {
    const n = was.length, cap = (k: string) => `<b class="k">${k}</b>`, s = this.open(`initials n${n}`, `<h2 class="worn">${letters(say.head, 0.8)}</h2><b class="score">${say.corner}</b><div class="abc">${[...was].map(() => '<div class="slot"><button aria-label="previous letter"><svg viewBox="0 0 20 12"><path d="M1 11 L10 1 L19 11 Z"/></svg></button><b></b><button aria-label="next letter"><svg viewBox="0 0 20 12"><path d="M1 1 L10 11 L19 1 Z"/></svg></button></div>').join('')}</div>
      <div class="typing">${['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM<'].map((r) => `<div>${[...r].map((c) => (c === '<' ? '<button data-c="<" class="rub" aria-label="delete"><svg viewBox="0 0 30 20"><path d="M9 1 H29 V19 H9 L1 10 Z"/><path class="x" d="M14 6 L23 14 M23 6 L14 14"/></svg></button>' : `<button data-c="${c}">${c}</button>`)).join('')}</div>`).join('')}</div>
      <p>${say.text}</p><nav></nav><div class="help">${TOUCH ? '' : `Type it, or ${cap('↑')}${cap('↓')} letter ${cap('←')}${cap('→')} place ${key('ENTER')} ${say.go.toLowerCase()} ${key('ESC')} back`}</div>`);
    const at = [...was].map((c) => (c === ' ' ? -1 : c.charCodeAt(0) - 65)), els = [...s.querySelectorAll<HTMLElement>('.slot')]; let i = 0;
    const put = (k: number, d = 0) => { const b = els[k]!.querySelector('b')!; b.textContent = at[k]! < 0 ? '_' : String.fromCharCode(65 + at[k]!); if (d) gsap.fromTo(b, { yPercent: d * 70, opacity: 0.2 }, { yPercent: 0, opacity: 1, duration: 0.16, ease: 'back.out(2)', overwrite: true }); };
    const pick = (k: number) => { i = (k + n) % n; els.forEach((e, q) => e.classList.toggle('on', q === i)); }, turn = (k: number, d: number) => { pick(k); at[k] = at[k]! < 0 ? (d > 0 ? 0 : 25) : (at[k]! + d + 26) % 26; put(k, d); this.onTick?.(); };
    const type = (c: string) => { at[i] = c.charCodeAt(0) - 65; put(i, 1); pick(Math.min(n - 1, i + 1)); this.onTick?.(); };
    const rub = () => { if (at[i]! < 0 && i > 0) pick(i - 1); at[i] = -1; put(i, -1); this.onTick?.(); };
    const sign = () => { const gap = at.findIndex((c) => c < 0); if (gap >= 0) { pick(gap); gsap.fromTo(els.filter((_, k) => at[k]! < 0), { x: -14 }, { x: 0, duration: 0.5, ease: 'elastic.out(1.4, .25)', overwrite: 'auto' }); this.onTick?.(); return; } done(at.map((c) => String.fromCharCode(65 + c)).join('')); };
    els.forEach((e, k) => { put(k); const [up, down] = e.querySelectorAll('button'); up!.addEventListener('click', (v) => { v.stopPropagation(); turn(k, -1); }); down!.addEventListener('click', (v) => { v.stopPropagation(); turn(k, 1); }); e.addEventListener('click', () => { pick(k); this.onTick?.(); }); });
    pick(Math.max(0, at.findIndex((c) => c < 0)));
    // the finger coming down is the press: two quick thumbs lose nothing that way
    s.querySelector('.typing')!.addEventListener('pointerdown', (v) => { const c = (v.target as Element).closest<HTMLElement>('[data-c]'); if (!c) return; v.preventDefault(); if (c.dataset.c === '<') rub(); else type(c.dataset.c!); gsap.fromTo(c, { scale: 0.86 }, { scale: 1, duration: 0.2, ease: 'back.out(3)', overwrite: true }); });
    const paste = (e: ClipboardEvent) => { if (this.screen !== s) { removeEventListener('paste', paste); return; } const t = (e.clipboardData?.getData('text') ?? '').trim().toUpperCase(), w = /[?&]ROOM=([A-Z]+)/.exec(t)?.[1] ?? t.replace(/\s/g, ''); if (w.length !== n || /[^A-Z]/.test(w)) return; e.preventDefault(); pick(0); for (const c of w) type(c); };
    addEventListener('paste', paste);
    this.menu(s.querySelector('nav')!, [{ label: say.go, run: sign }, { label: 'BACK', run: back }]);
    this.onCode = (c, k = '') => {
      const l = /^[a-z]$/i.test(k) ? k.toUpperCase() : /^Key([A-Z])$/.exec(c)?.[1]; if (l) { type(l); return true; }
      if (c === 'ArrowUp') turn(i, -1); else if (c === 'ArrowDown') turn(i, 1); else if (c === 'ArrowLeft') pick(i - 1); else if (c === 'ArrowRight') pick(i + 1); else if (c === 'Backspace') rub(); else if (['Enter', 'NumpadEnter', 'Space'].includes(c)) sign(); else return false; return true;
    };
    gsap.fromTo(els, { y: -700, rotation: (k: number) => k * 20 - 20 }, { y: 0, rotation: 0, duration: 0.45, stagger: 0.09, ease: 'bounce.out' });
    gsap.fromTo(s.querySelectorAll('.typing button'), { y: 260 }, { y: 0, duration: 0.3, stagger: 0.008, ease: 'back.out(1.4)' });
  }
  /** The wall itself. `say` fills it when the answer comes. */
  board(list: Item[]) {
    const s = this.open('board', `<h2 class="worn">${letters('THE WALL', 0.8)}</h2><div class="lists"></div><nav></nav>`), box = s.querySelector<HTMLElement>('.lists')!; box.innerHTML = working('Reading the wall');
    this.menu(s.querySelector('nav')!, list);
    return (cols: { name: string; rows: [string, number, boolean][] }[] | string) => {
      if (this.screen !== s) return; if (typeof cols === 'string') { box.innerHTML = `<p>${cols}</p>`; return; }
      box.innerHTML = cols.map((c) => `<section><h4>${c.name}</h4><ol>${c.rows.map(([n, v, me], i) => `<li class="${me ? 'me' : ''}"><i>${i + 1}</i><b>${n}</b><span>${v}</span></li>`).join('') || '<li class="none">Nobody yet.</li>'}</ol></section>`).join('');
      gsap.fromTo(box.querySelectorAll('h4'), { scaleX: 0 }, { scaleX: 1, duration: 0.25, stagger: 0.08, ease: 'expo.out' }); gsap.fromTo(box.querySelectorAll('li'), { x: (i: number) => (i % 2 ? 380 : -380), opacity: 0 }, { x: 0, opacity: 1, duration: 0.32, stagger: 0.022, ease: 'power4.out' });
    };
  }
  /** One line under a picture. The next one takes its place. */
  tale(text: string) {
    let s = this.screen; if (!s?.classList.contains('tale')) { s = this.open('talk tale', `<p></p><div class="help">${both(key('SPACE'), 'tap')}</div>${SKIP()}`); this.skips(s); }
    const p = s.querySelector('p')!; p.innerHTML = text.split(' ').map((w) => `<span>${w}</span>`).join(' ');
    gsap.fromTo(p.querySelectorAll('span'), { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.2, stagger: 0.05, ease: 'power2.out' });
  }
  /** Black, and one line. */
  card(text: string) {
    const s = this.open('talk card', `<p>${text.split(' ').map((w) => `<span>${w}</span>`).join(' ')}</p><div class="help">${both(key('SPACE'), 'tap')}</div>`);
    gsap.fromTo(s.querySelectorAll('p span'), { opacity: 0 }, { opacity: 1, duration: 0.12, stagger: 0.09, delay: 0.35 });
  }
  /** The end of the story. */
  end(text: string, news = '') {
    const s = this.open('end', `<h2 class="worn">${letters(text, 0.8)}</h2>${news ? `<div class="news">${letters(news, 0.6)}</div>` : ''}<div class="help">${both(key('SPACE'), 'tap')}</div>`);
    gsap.fromTo(s.querySelectorAll('.l u'), { scale: 4, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.2, stagger: 0.05, ease: 'power4.in', delay: 0.4 });
    if (news) { const n = s.querySelector<HTMLElement>('.news')!; crackle(n, () => true); gsap.fromTo(n, { scaleX: 0 }, { scaleX: 1, duration: 0.3, delay: 0.95, ease: 'back.out(1.8)' }); }
  }

  // ---------------------------------------------------------------- pause and the move list, over whatever is on
  /** A line in the corner of the open page: somebody is being looked for, and how many are there. */
  looking() {
    const e = el('looking', this.screen!, `${working('CONNECTING')}<em></em>`), b = e.querySelector('b')!, n = e.querySelector('em')!; gsap.fromTo(e, { x: 700 }, { x: 0, duration: 0.4, delay: 0.7, ease: 'back.out(1.2)' });
    return (text: string, sub: string) => { if (b.textContent !== text) { b.textContent = text; e.classList.toggle('found', text === 'FOUND ONE'); } if (n.textContent !== sub) { n.textContent = sub; if (sub) gsap.fromTo(n, { scale: 1.25 }, { scale: 1, duration: 0.3, ease: 'back.out(3)' }); } };
  }
  /** Does the open page say BACK itself? */
  /** The line that leads one step back, if this page has one. */
  wayBack(...names: string[]) { for (const n of names) { const it = this.items?.list.find((i) => i.label === n && !i.locked); if (it) return it; } return null; }
  get goesBack() { return !!this.items?.list.some((i) => i.label === 'BACK'); }
  get overlayOpen() { return !!this.over; }
  /** What the open overlay asks. */
  get asked() { return this.over?.dataset.head ?? ''; }
  pause(list: Item[], head = 'PAUSE', text = '') {
    if (!this.over) this.kept = this.items;
    this.dropOverlay();
    const o = this.over = el('over pause', document.body, `<div class="veil"></div><i class="band"></i><h2 class="worn">${letters(head, 0.9)}</h2>${text ? `<p class="why">${text}</p>` : ''}<nav></nav>`), q = gsap.utils.selector(o); o.dataset.head = head;
    if (text) gsap.fromTo(q('.why'), { x: -500, opacity: 0 }, { x: 0, opacity: 1, duration: 0.3, delay: 0.1, ease: 'power4.out' });
    const els = this.menu(o.querySelector('nav')!, list);
    gsap.timeline()
      .fromTo(q('.veil'), { opacity: 0 }, { opacity: 1, duration: 0.15 }, 0)
      .fromTo(q('.band'), { scaleX: 0 }, { scaleX: 1, duration: 0.32, ease: 'expo.out' }, 0)
      .fromTo(q('h2 .l u'), { scale: 5, opacity: 0, rotation: -40 }, { scale: 1, opacity: 1, rotation: 0, duration: 0.18, stagger: 0.04, ease: 'power4.in' }, 0.06)
      .fromTo(els, { x: 700, rotation: 12 }, { x: 0, rotation: 0, duration: 0.34, stagger: 0.05, ease: 'back.out(1.4)' }, 0.12);
  }
  moves(char: string, back: () => void) {
    if (!this.over) this.kept = this.items;
    this.over?.remove(); this.over = null; this.items = null;
    const def = ROSTER[char]!, one = (keys: string, name: string, note = '') => `<li><span class="keys">${glyphs(keys)}</span><b>${name}</b><small>${note}</small></li>`, n = def.names;
    const o = this.over = el('over moves', document.body, `<div class="veil"></div><i class="band"></i><h2 class="worn">${letters(def.name, 0.7)}</h2>
      <div class="cols"><section class="s1"><h4>STRINGS</h4><ul>${def.strings.map((s) => one(s.keys, s.name, s.note)).join('')}</ul></section>
      <section><h4>HEAVY</h4><ul>${one('k', 'Any of these', `Or ${n['5K']}. Never the same twice.`)}${one('→k', n['6K']!)}${one('bk', n['4K']!)}${one('dk', n['2K']!)}${n.POP ? one('jk', n.POP, 'Up close: a short throw.') + one('jk', n['8K']!, 'From further off.') : one('jk', n['8K']!, 'On the ground.')}${one('jkkkk', 'After them', 'Heavies up there keep them up. The fourth slams.') + one('dk', n.jK!, 'In the air: straight down.')}</ul>
      <h4>SUPERS</h4><ul>${one('→S', n.L6!, '1 bar')}${one('S', 'Any you can pay', `Or ${n.L}, 2 bars.`)}${one('dS', n.L2!, '3 bars')}</ul>${heap()}</section>
      <section><h4>PARRY</h4><ul class="how"><li><span class="keys">${key('J')}${key('K', 'h')}</span><b>Either one</b><small>Their weapon flashes: press then, once. Quick hits do not flash. Block those.</small></li></ul><h4>CONTROLS</h4><p class="keysline">${both(`${key('J')} or ${key('SPACE')} light<br>${key('K')} heavy<br>${key('J')}${key('K')} together: super<br>${key('D')}${key('D')} double tap to dash<br>${key('A')}${key('D')} move ${key('W')} jump<br>${key('S')} or away: block`, `${key('J')} light<br>${key('K')} heavy<br>${key('J')}${key('K')} together: super<br>${key('DASH', 'w')} the same way twice: dash<br>Hold away: block<br>Flick ${key('J')} or ${key('K')}: add a direction`, `${key('J')} light<br>${key('K')} heavy<br>${cap('I')} or ${key('J')}${key('K')} together: super<br>${key('DASH')} dash<br>${key('SPACE')} jump<br>${key('S')} or away: block`)}</p></section></div><button class="item back"><i class="ink"></i><span>BACK</span></button>`), q = gsap.utils.selector(o);
    const b = o.querySelector<HTMLElement>('.back')!;
    b.addEventListener('click', (e) => { e.stopPropagation(); back(); });
    this.items = { els: [b], list: [{ label: 'BACK', run: back }], at: -1, big: false }; this.focus(0); spill(o);
    gsap.timeline()
      .fromTo(q('.veil'), { opacity: 0 }, { opacity: 1, duration: 0.15 }, 0)
      .fromTo(q('.band'), { scaleX: 0, rotation: 8 }, { scaleX: 1, rotation: 0, duration: 0.34, ease: 'expo.out' }, 0)
      .fromTo(q('h2 .l u'), { yPercent: -300, rotation: 40 }, { yPercent: 0, rotation: 0, duration: 0.32, stagger: 0.04, ease: 'back.out(1.8)' }, 0.05)
      .fromTo(q('h4'), { scaleX: 0 }, { scaleX: 1, duration: 0.2, stagger: 0.08, ease: 'expo.out' }, 0.15)
      .fromTo(q('li'), { x: (i: number) => (i % 2 ? 460 : -460), opacity: 0 }, { x: 0, opacity: 1, duration: 0.3, stagger: 0.018, ease: 'power4.out' }, 0.16)
      .fromTo(q('.keysline, .back'), { y: 160, opacity: 0 }, { y: 0, opacity: 1, duration: 0.28, stagger: 0.08, ease: 'power3.out' }, 0.35);
  }
  /** What every button does: the pad, drawn, and the keyboard beside it. */
  /** On glass: the three ways to move, each drawn, and what the two buttons do. */
  private glass(back: () => void, touch: { at: TouchMode; pick: (m: TouchMode) => void; moves: () => void }) {
    const says: Record<TouchMode, string[]> = {
      swipe: ['Slide a thumb anywhere on the left', 'Swipe the same way twice'], stick: ['Push the stick', 'Push the same way twice'], dpad: ['Hold an arrow', 'Tap the same arrow twice'],
    };
    const o = this.over = el('over moves glass', document.body, `<div class="veil"></div><i class="band"></i><h2 class="worn">${letters('CONTROLS', 0.7)}</h2><nav></nav>
      <div class="hands"><svg viewBox="0 0 400 210"><path class="phone" d="M14 8 L388 5 L395 24 L391 196 L382 205 L16 203 L6 190 L9 20 Z"/><path class="half" d="M200 14 L198 198"/><g class="m swipe"><path class="go" d="M54 134 C74 100 112 98 146 112"/><path class="tip" d="M160 118 L139 119 L150 100 Z"/><path class="thumb" d="${rough(54, 138, 17, 3)}"/></g><g class="m stick"><path class="ring" d="${rough(94, 128, 46, 4)}"/><path class="thumb" d="${rough(112, 122, 21, 7)}"/></g><g class="m dpad"><path class="ring" d="M78 82 L111 81 L112 111 L142 112 L141 145 L112 146 L111 175 L78 174 L77 146 L47 145 L48 112 L77 111 Z"/></g><path class="b1" d="${rough(294, 150, 32, 5)}"/><path class="b2" d="${rough(350, 96, 32, 9)}"/><text x="294" y="162">A1</text><text x="350" y="108">A2</text></svg>
      <ul></ul></div>${heap()}`), q = gsap.utils.selector(o), modes: TouchMode[] = ['swipe', 'stick', 'dpad'], hands = o.querySelector<HTMLElement>('.hands')!, u = hands.querySelector('ul')!;
    const show = (m: TouchMode) => { hands.dataset.mode = m; u.innerHTML = [['Move', says[m][0]!], ['Dash', says[m][1]!], ['A1', 'Light'], ['A2', 'Heavy'], ['A1+A2', 'Super'], ['Parry', 'Attack just after they do'], ['Flick', 'Add a direction to A1 or A2']].map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join(''); gsap.fromTo(u.children, { x: 260, opacity: 0 }, { x: 0, opacity: 1, duration: 0.24, stagger: 0.02, ease: 'power4.out' }); };
    let at = touch.at; const list: Item[] = [...modes.map((m, i) => ({ label: ['SWIPE', 'JOYSTICK', 'D-PAD'][i]!, run: () => { at = m; touch.pick(m); this.thumb = m; mark(); show(m); } })), { label: 'ALL MOVES', run: touch.moves }, { label: 'BACK', run: back }];
    const els = this.menu(o.querySelector('nav')!, list, false, (i) => show(modes[i] ?? at), modes.indexOf(at)), mark = () => els.forEach((e, i) => e.classList.toggle('chosen', modes[i] === at)); mark(); spill(o);
    gsap.timeline().fromTo(q('.veil'), { opacity: 0 }, { opacity: 1, duration: 0.15 }, 0).fromTo(q('.band'), { scaleX: 0, rotation: 8 }, { scaleX: 1, rotation: 0, duration: 0.34, ease: 'expo.out' }, 0)
      .fromTo(q('h2 .l u'), { yPercent: -300, rotation: 40 }, { yPercent: 0, rotation: 0, duration: 0.32, stagger: 0.04, ease: 'back.out(1.8)' }, 0.05)
      .fromTo(els, { x: -700, rotation: -8 }, { x: 0, rotation: 0, duration: 0.34, stagger: 0.05, ease: 'back.out(1.4)' }, 0.1).fromTo(q('.hands svg'), { scale: 1.4, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.24, ease: 'power4.in' }, 0.12);
  }
  /** Small, in the corner of the page that is open: whose work is in here. */
  thanks(url: string) { this.screen?.append(Object.assign(document.createElement('a'), { className: 'thanks', href: url, target: '_blank', rel: 'noopener', textContent: 'Credits' })); }
  pads(back: () => void, touch: { at: TouchMode; pick: (m: TouchMode) => void; moves: () => void }) {
    if (currentDevice() === 'touch') { if (!this.over) this.kept = this.items; this.over?.remove(); this.over = null; this.items = null; this.glass(back, touch); return; }
    if (!this.over) this.kept = this.items;
    this.over?.remove(); this.over = null; this.items = null;
    const row = (k: string, what: string) => `<li><span class="keys">${k}</span><b>${what}</b></li>`, raw = (t: string, c = '') => `<b class="k ${c}">${t}</b>`;
    const o = this.over = el('over moves pads', document.body, `<div class="veil"></div><i class="band"></i><h2 class="worn">${letters('CONTROLS', 0.7)}</h2>
      <section class="onpad"><h4>GAMEPAD</h4>${padPicture(import.meta.env.BASE_URL)}</section>
      <section class="onkeys"><h4>KEYBOARD</h4><ul>${row(raw('A') + raw('D'), 'Move')}${row(raw('W'), 'Jump')}${row(raw('S'), 'Crouch')}${row(raw('J'), 'Light')}${row(raw('K', 'h'), 'Heavy')}${row(raw('J') + raw('K', 'h'), 'Super')}${row(raw('D') + raw('D'), 'Double tap to dash')}${row(raw('ESC', 'w'), 'Pause')}</ul></section>
      <p class="keysline">Hold away from them to block. Attack just after they do to parry.</p>${heap()}<div class="foot"></div>`), q = gsap.utils.selector(o);
    this.menu(o.querySelector<HTMLElement>('.foot')!, [{ label: 'ALL MOVES', run: touch.moves }, { label: 'BACK', run: back }]); spill(o);
    gsap.timeline()
      .fromTo(q('.veil'), { opacity: 0 }, { opacity: 1, duration: 0.15 }, 0)
      .fromTo(q('.band'), { scaleX: 0, rotation: 8 }, { scaleX: 1, rotation: 0, duration: 0.34, ease: 'expo.out' }, 0)
      .fromTo(q('h2 .l u'), { yPercent: -300, rotation: 40 }, { yPercent: 0, rotation: 0, duration: 0.32, stagger: 0.04, ease: 'back.out(1.8)' }, 0.05)
      .fromTo(q('.padpic image'), { opacity: 0, scale: 1.5, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, duration: 0.24, ease: 'power4.in' }, 0.12)
      .fromTo(q('.padpic circle, .padpic text:not(.w)'), { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.22, stagger: 0.02, ease: 'back.out(2.4)' }, 0.34)
      .fromTo(q('.lead, .padpic .w'), { opacity: 0 }, { opacity: 1, duration: 0.2, stagger: 0.02 }, 0.5)
      .fromTo(q('li'), { x: 460, opacity: 0 }, { x: 0, opacity: 1, duration: 0.3, stagger: 0.025, ease: 'power4.out' }, 0.16)
      .fromTo(q('.keysline, .foot'), { y: 160, opacity: 0 }, { y: 0, opacity: 1, duration: 0.28, stagger: 0.08, ease: 'power3.out' }, 0.35);
  }
  /** A word in the corner that goes away by itself. */
  /** The keyboard is somewhere else: say so, large, until it is back. */
  away(on: boolean) { if (TOUCH || currentDevice() === 'touch') on = false; const old = document.querySelector('.elsewhere'); if (!on) { old?.remove(); return; } if (old) return; const e = el('elsewhere', document.body, `<b class="worn">${letters('CLICK ME', 0.9)}</b><span>The keyboard is somewhere else.</span>`); gsap.fromTo(e.querySelectorAll('.l u'), { scale: 3, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.16, stagger: 0.03, ease: 'power4.in' }); }
  toast(t: string) { document.querySelector('.toast')?.remove(); const e = el('toast', document.body, `<span>${t}</span>`); gsap.timeline({ onComplete: () => e.remove() }).fromTo(e, { yPercent: -220, rotation: -6 }, { yPercent: 0, rotation: -2, duration: 0.3, ease: 'back.out(1.8)' }).to(e, { yPercent: -260, duration: 0.24, ease: 'power3.in' }, 2.2); }
  private dropOverlay() { this.over?.remove(); this.over = null; this.items = null; }
  /** The overlay leaves the way it came, and a menu under it takes the keys again. */
  resume() {
    const o = this.over; if (!o) return;
    this.over = null; this.items = this.kept; this.kept = null; o.style.pointerEvents = 'none';
    const q = gsap.utils.selector(o);
    gsap.timeline({ onComplete: () => o.remove() })
      .to(q('.item, li, h4, .keysline, .why'), { x: 800, duration: 0.18, stagger: 0.005, ease: 'power3.in' }, 0)
      .to(q('h2'), { scale: 3, opacity: 0, duration: 0.2, ease: 'power3.in' }, 0)
      .to(q('.band'), { scaleX: 0, transformOrigin: '100% 50%', duration: 0.22, ease: 'power3.in' }, 0.05)
      .to(q('.veil'), { opacity: 0, duration: 0.15 }, 0.12);
  }
  favourite(id: string) { return MOVE_WORD[id] ?? 'attacks'; }
}
