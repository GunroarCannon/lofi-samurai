// Keyboard and touch both become one input mask a frame (src/sim/input.ts).
import { currentDevice, label, padStyle, using } from './pads';
import { ATK, DOWN, DSH, LEFT, RIGHT, SPC, SUP, UP } from '../sim/input';

// (no Shift: pressed five times in a row Windows opens a window of its own over the game and takes the keyboard with it)
const KEYS: Record<string, number> = {
  KeyA: LEFT, KeyD: RIGHT, KeyW: UP, KeyS: DOWN, Space: ATK,
  ArrowLeft: LEFT, ArrowRight: RIGHT, ArrowUp: UP, ArrowDown: DOWN,
  KeyJ: ATK, KeyL: ATK, KeyK: SPC, KeyI: SUP,
};

/** Two people on one keyboard: the left half and the right half. */
const LEFT_HALF: Record<string, number> = { KeyA: LEFT, KeyD: RIGHT, KeyW: UP, KeyS: DOWN, KeyF: ATK, KeyG: SPC, Space: DSH };
const RIGHT_HALF: Record<string, number> = { ArrowLeft: LEFT, ArrowRight: RIGHT, ArrowUp: UP, ArrowDown: DOWN, KeyK: ATK, KeyL: SPC, Numpad1: ATK, Numpad2: SPC, Numpad0: DSH };
/** A pad: left stick or cross to move, X light, Y heavy, A jump, B and shoulders dash, triggers super. */
const PAD: [number, number][] = [[0, UP], [1, DSH], [2, ATK], [3, SPC], [4, DSH], [5, DSH], [6, SUP], [7, SUP], [12, UP], [13, DOWN], [14, LEFT], [15, RIGHT]];
const PAD_KEY: [number, string][] = [[12, 'ArrowUp'], [13, 'ArrowDown'], [14, 'ArrowLeft'], [15, 'ArrowRight'], [0, 'Enter'], [2, 'Enter'], [1, 'Escape'], [9, 'Escape'], [3, 'PadHeavy']];

export type TouchMode = 'swipe' | 'stick' | 'dpad';
/** A circle cut out with a knife. */
export function rough(x: number, y: number, r: number, seed: number): string {
  const n = 22; return `${Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, k = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453, q = r * (0.965 + 0.07 * (k - Math.floor(k))); return `${i ? 'L' : 'M'}${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}`; }).join(' ')} Z`;
}

export class Controls {
  /** Two players share this machine. */
  two = false;
  /** Is a page open that a pad should steer like the arrow keys? */
  menus: () => boolean = () => false;
  private held2 = 0; private latched2 = 0;
  private pads = [0, 0]; private padWas: number[] = [];
  private held = 0;
  private touchDir = 0;
  private touchButtons = 0;
  /** Presses that happened between two sim frames: kept for one frame so a quick tap is never lost. */
  private latched = 0;
  anyKey: (() => void) | null = null;
  /** Keys that are not part of the fight: Escape, Enter, M... Return true to swallow it. */
  onKey: ((code: string, key?: string) => boolean) | null = null;
  /** The keyboard has left the page, or is back. */
  onAway: ((away: boolean) => void) | null = null;
  /** Two players, and a pad came or went: their buttons have other names now. */
  onHands: (() => void) | null = null;
  /** A pad has been plugged in or woken up. */
  onPad: ((style: 'xbox' | 'ps') => void) | null = null;
  readonly touchLayer: HTMLDivElement;

  constructor() {
    addEventListener('keydown', (e) => {
      // Alt and F10 would hand the keyboard to the browser's own menu
      if (e.code === 'AltLeft' || e.code === 'AltRight' || e.code === 'F10') { e.preventDefault(); return; }
      // the browser's own shortcuts (copy, paste, reload) stay the browser's while a page is open
      if ((e.ctrlKey || e.metaKey) && this.menus()) return;
      // a key that was down before the page was looked at again counts from now on
      if (e.repeat) { const bit = this.two ? 0 : KEYS[e.code] ?? 0; if (bit) { e.preventDefault(); if (bit & (LEFT | RIGHT | UP | DOWN) && !this.menus()) this.held |= bit; } return; } using('keys'); this.touchLayer.classList.remove('on');
      if (this.onKey?.(e.code, e.key)) { e.preventDefault(); return; }
      if (this.two) { const a = this.mixed ? KEYS[e.code] ?? LEFT_HALF[e.code] ?? 0 : LEFT_HALF[e.code] ?? 0, b = this.mixed ? 0 : RIGHT_HALF[e.code] ?? 0; this.held |= a; this.latched |= a; this.held2 |= b; this.latched2 |= b; if (a || b) e.preventDefault(); this.anyKey?.(); return; }
      const bit = KEYS[e.code];
      if (bit) { this.held |= bit; this.latched |= bit; e.preventDefault(); }
      this.anyKey?.();
    });
    addEventListener('keyup', (e) => { if (this.two) { this.held &= ~(this.mixed ? KEYS[e.code] ?? LEFT_HALF[e.code] ?? 0 : LEFT_HALF[e.code] ?? 0); this.held2 &= ~(RIGHT_HALF[e.code] ?? 0); return; } const bit = KEYS[e.code]; if (bit) this.held &= ~bit; });
    // the keyboard went somewhere else: nothing stays held, and the player is told, because from the outside it only looks broken
    addEventListener('blur', () => { this.held = this.held2 = 0; setTimeout(() => { if (!document.hasFocus()) this.onAway?.(true); }, 120); });
    addEventListener('focus', () => this.onAway?.(false));
    addEventListener('pointerdown', () => { if (!document.hasFocus()) window.focus(); this.onAway?.(false); }, true);
    this.touchLayer = this.buildTouch();
    addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { using('touch'); this.touchLayer.classList.add('on'); } this.anyKey?.(); });
    addEventListener('gamepadconnected', (e) => { this.onPad?.(padStyle((e as GamepadEvent).gamepad.id)); }); if (currentDevice() === 'touch') this.touchLayer.classList.add('on');
  }

  /** Forget everything held: after a pause or a change of screen no old press may count. */
  reset() { this.held = this.latched = this.touchDir = this.touchButtons = this.held2 = this.latched2 = 0; }

  /** One pad and two players: the pad is the second player's, and the first has the whole keyboard, the usual keys as well as F and G. */
  private pad1 = ''; private get mixed() { return this.two && !!this.pad1; }
  /** The keys for light and heavy, as they are written on the keyboard. */
  names(side: number): [string, string] { if (this.mixed) { const on = padStyle(this.pad1); return side ? [label('J', on), label('K', on)] : ['J', 'K']; } return this.two ? (side ? ['K', 'L'] : ['F', 'G']) : currentDevice() === 'keys' ? ['J', 'K'] : [label('J'), label('K')]; }
  /** Pads do not send events: look at them once a frame. One pad with two players belongs to the second. */
  poll() {
    let said = false; this.pads = [0, 0]; const live = [...(navigator.getGamepads?.() ?? [])].filter((p): p is Gamepad => !!p && p.connected); const one = live.length === 1 ? live[0]!.id : ''; const other = !one !== !this.pad1; this.pad1 = one; if (this.two && other) { this.held = this.held2 = 0; this.onHands?.(); }
    live.forEach((p, k) => {
      const down = (i: number) => (p.buttons[i]?.pressed ? 1 : 0), [x = 0, y = 0] = p.axes; let m = 0, raw = 0;
      for (const [i, bit] of PAD) if (down(i)) m |= bit;
      const was = this.padWas[p.index] ?? 0;
      m |= (x < -0.5 ? LEFT : x > 0.5 ? RIGHT : 0) | (y < -0.65 ? UP : y > 0.55 ? DOWN : 0);
      for (let i = 0; i < 16; i++) raw |= down(i) << i; 
      // a stick that trembles on the line is still one push: it has to come most of the way back first
      const lean = (v: number, line: number, bit: number) => { if (v > (was & (1 << bit) ? line * 0.55 : line)) raw |= 1 << bit; }; lean(-y, 0.65, 12); lean(y, 0.55, 13); lean(-x, 0.5, 14); lean(x, 0.5, 15);
      const fresh = raw & ~was, who = this.two ? (live.length > 1 ? Math.min(k, 1) : 1) : 0; this.padWas[p.index] = raw;
      if (fresh) { using(padStyle(p.id)); this.touchLayer.classList.remove('on'); this.anyKey?.(); const key = PAD_KEY.find(([i]) => fresh & (1 << i)); if (key && (this.menus() || key[0] === 9)) { if (!said) this.onKey?.(key[1]); /* one controller can show up as two */ said = true; return; } }
      this.pads[who]! |= m; let edge = 0; for (const [i, bit] of PAD) if (fresh & (1 << i)) edge |= bit; if (who) this.latched2 |= edge; else this.latched |= edge;
    });
  }
  /** The second player's mask, when two share this machine. */
  read2(): number { const v = this.held2 | this.latched2 | this.pads[1]!; this.latched2 = 0; return v; }
  /** The mask for this sim frame. */
  read(): number {
    const v = this.held | this.latched | this.touchDir | this.touchButtons | this.pads[0]!;
    this.latched = 0;
    this.touchButtons &= ~(ATK | SPC | SUP | DSH);
    return v;
  }

  /** How the left thumb moves him. */
  private how: TouchMode = 'swipe';
  get mode() { return this.how; }
  set mode(m: TouchMode) { this.how = m; this.touchDir = 0; this.touchLayer.dataset.mode = m; }

  /** The left thumb moves, the right one has two buttons. Nothing else: a dash is the same way twice. */
  private buildTouch(): HTMLDivElement {
    const layer = document.createElement('div'); layer.className = 'touch'; layer.dataset.mode = this.how;
    const arrow = (a: number) => `<path class="way${a / 90}" transform="rotate(${a} 60 60)" d="M46 41 L45 12 Q60 3 75 12 L74 41 L60 54 Z"/><path class="t" transform="rotate(${a} 60 60)" d="M60 16 L68 27 L52 27 Z"/>`;
    layer.innerHTML = `<div class="base"><svg viewBox="0 0 120 120"><path class="ring" d="${rough(60, 60, 52, 3)}"/><path class="gate" d="M60 14 L67 23 L53 23 Z M60 106 L67 97 L53 97 Z M14 60 L23 53 L23 67 Z M106 60 L97 53 L97 67 Z"/></svg><i class="knob"><svg viewBox="0 0 60 60"><path d="${rough(30, 30, 26, 8)}"/></svg></i></div>
      <div class="cross"><svg viewBox="0 0 120 120"><path class="under" d="M41 4 L80 3 L82 39 L118 41 L117 80 L81 82 L79 118 L40 116 L39 81 L3 79 L4 40 L39 38 Z"/>${[0, 90, 180, 270].map(arrow).join('')}<circle cx="60" cy="60" r="8"/></svg></div>
      ${(['a1', 'a2'] as const).map((c, k) => `<div class="act ${c}"><svg viewBox="0 0 120 120"><path class="under" d="${rough(60, 62, 57, 5 + k * 6)}"/><path class="face" d="${rough(60, 59, 49, 12 + k * 5)}"/><path class="cut" d="${k ? 'M22 84 L96 30 L101 37 L30 93 Z M34 96 L104 46 L107 51 L42 101 Z' : 'M24 90 L98 31 L102 36 Z'}"/></svg><b>${c.toUpperCase()}</b></div>`).join('')}
      <button class="pausebtn" aria-label="Pause"><i></i><i></i></button>`;
    const q = <T extends HTMLElement>(s: string) => layer.querySelector(s) as T, base = q('.base'), knob = q('.knob'), cross = q('.cross'), acts = [q('.act.a1'), q('.act.a2')];
    q('.pausebtn').addEventListener('pointerdown', (e) => { e.stopPropagation(); this.onKey?.('Escape'); });
    let id = -1, ox = 0, oy = 0, side = 0, lastSide = 0, lastAt = -1e9;
    const size = () => Math.min(innerWidth, innerHeight);
    /** (`now` is when the finger moved, not when a slow frame got round to it.) Eight ways. A new push to one side soon after the last one to the same side is a dash. */
    const steer = (dx: number, dy: number, dead: number, now: number) => {
      const far = Math.hypot(dx, dy), a = Math.atan2(dy, dx), was = this.touchDir; let d = 0;
      if (far > dead) d = (Math.cos(a) > 0.42 ? RIGHT : Math.cos(a) < -0.42 ? LEFT : 0) | (Math.sin(a) < -0.5 ? UP : Math.sin(a) > 0.5 ? DOWN : 0);
      if (d === was) return; this.touchDir = d;
      const h = d & (LEFT | RIGHT);
      if (h && h !== side) { this.latched |= h; if (h === lastSide && now - lastAt < 340 && !(d & (UP | DOWN))) { this.touchButtons |= DSH; lastAt = -1e9; this.buzz(12); } else { lastSide = h; lastAt = now; } }
      if (d & UP && !(was & UP)) this.latched |= UP;
      side = h; cross.dataset.on = [d & UP && 'u', d & RIGHT && 'r', d & DOWN && 'd', d & LEFT && 'l'].filter(Boolean).join('');
    };
    const middle = (e: HTMLElement) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] as const; };
    const push = (dx: number, dy: number) => { const far = Math.hypot(dx, dy), max = size() * 0.085, k = far > max ? max / far : 1; knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`; };
    const held = new Map<number, { x: number; y: number; which: number; done: boolean }>();
    const hit = (f: { which: number; done: boolean }, dir = 0) => { if (f.done) return; f.done = true; this.touchButtons |= f.which ? SPC : ATK; if (dir) this.latched |= dir; };
    layer.addEventListener('pointerdown', (e) => {
      if (e.clientX < innerWidth / 2) {
        if (id >= 0) return;
        id = e.pointerId; layer.classList.add('held'); [ox, oy] = [e.clientX, e.clientY];
        // the stick and the cross stay where they are; a swipe starts wherever the thumb comes down
        if (this.how === 'swipe') { base.style.left = `${ox}px`; base.style.top = `${oy}px`; }
        else { [ox, oy] = middle(this.how === 'dpad' ? cross : base); push(e.clientX - ox, e.clientY - oy); steer(e.clientX - ox, e.clientY - oy, size() * (this.how === 'dpad' ? 0.045 : 0.05), e.timeStamp); }
        return;
      }
      // whichever button is nearer: nobody looks at their thumb
      const [a, b] = acts.map((n) => { const [x, y] = middle(n); return Math.hypot(e.clientX - x, e.clientY - y); }), f = { x: e.clientX, y: e.clientY, which: a! <= b! ? 0 : 1, done: false };
      held.set(e.pointerId, f); acts[f.which]!.classList.add('lit'); this.buzz(6);
      // a flick needs a moment to show itself; everything else goes off at once
      if (this.touchDir) hit(f); else setTimeout(() => hit(f), 60);
    });
    layer.addEventListener('pointermove', (e) => {
      const f = held.get(e.pointerId);
      if (f) { const dx = e.clientX - f.x, dy = e.clientY - f.y; if (!f.done && Math.hypot(dx, dy) > size() * 0.045) hit(f, Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? LEFT : RIGHT) : dy < 0 ? UP : DOWN); return; }
      if (e.pointerId !== id) return;
      let dx = e.clientX - ox, dy = e.clientY - oy; const dead = size() * (this.how === 'swipe' ? 0.03 : this.how === 'dpad' ? 0.045 : 0.05);
      // the middle comes along behind the thumb, so turning round is one short move and not a long way back
      if (this.how === 'swipe') { const far = Math.hypot(dx, dy), max = size() * 0.085; if (far > max) { ox += dx * (1 - max / far); oy += dy * (1 - max / far); dx = e.clientX - ox; dy = e.clientY - oy; base.style.left = `${ox}px`; base.style.top = `${oy}px`; } }
      push(dx, dy); steer(dx, dy, dead, e.timeStamp);
    });
    const up = (e: PointerEvent) => {
      const f = held.get(e.pointerId);
      if (f) { held.delete(e.pointerId); if (e.type === 'pointerup') hit(f); if (![...held.values()].some((o) => o.which === f.which)) acts[f.which]!.classList.remove('lit'); return; }
      if (e.pointerId !== id) return;
      id = -1; this.touchDir = side = 0; cross.dataset.on = ''; knob.style.transform = ''; layer.classList.remove('held'); base.style.left = base.style.top = '';
    };
    layer.addEventListener('pointerup', up); layer.addEventListener('pointercancel', up);
    document.body.append(layer);
    return layer;
  }
  private buzz(ms: number) { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms); }
}
