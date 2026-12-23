// Keyboard and touch both become one input mask a frame (src/sim/input.ts).
import { currentDevice, label, padStyle, using } from './pads';
import { ATK, DOWN, DSH, LEFT, PAR, RIGHT, SPC, SUP, UP } from '../sim/input';

const KEYS: Record<string, number> = {
  KeyA: LEFT, KeyD: RIGHT, KeyW: UP, KeyS: DOWN, Space: ATK, ShiftLeft: DSH, ShiftRight: DSH, KeyQ: PAR, KeyH: PAR,
  ArrowLeft: LEFT, ArrowRight: RIGHT, ArrowUp: UP, ArrowDown: DOWN,
  KeyJ: ATK, KeyL: ATK, KeyK: SPC, KeyI: SUP,
};

/** Two people on one keyboard: the left half and the right half. */
const LEFT_HALF: Record<string, number> = { KeyA: LEFT, KeyD: RIGHT, KeyW: UP, KeyS: DOWN, KeyF: ATK, KeyG: SPC, KeyH: PAR, KeyQ: PAR, ShiftLeft: DSH, Space: DSH };
const RIGHT_HALF: Record<string, number> = { ArrowLeft: LEFT, ArrowRight: RIGHT, ArrowUp: UP, ArrowDown: DOWN, KeyK: ATK, KeyL: SPC, Semicolon: PAR, ShiftRight: DSH, Numpad1: ATK, Numpad2: SPC, Numpad3: PAR, Numpad0: DSH };
/** A pad: left stick or cross to move, X light, Y heavy, A jump, B dash, shoulders parry, triggers super. */
const PAD: [number, number][] = [[0, UP], [1, DSH], [2, ATK], [3, SPC], [4, PAR], [5, PAR], [6, SUP], [7, SUP], [12, UP], [13, DOWN], [14, LEFT], [15, RIGHT]];
const PAD_KEY: [number, string][] = [[12, 'ArrowUp'], [13, 'ArrowDown'], [14, 'ArrowLeft'], [15, 'ArrowRight'], [0, 'Enter'], [2, 'Enter'], [1, 'Escape'], [9, 'Escape']];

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
  onKey: ((code: string) => boolean) | null = null;
  readonly touchLayer: HTMLDivElement;

  constructor() {
    addEventListener('keydown', (e) => {
      if (e.repeat) return; using('keys');
      if (this.onKey?.(e.code)) { e.preventDefault(); return; }
      if (this.two) { const a = LEFT_HALF[e.code] ?? 0, b = RIGHT_HALF[e.code] ?? 0; this.held |= a; this.latched |= a; this.held2 |= b; this.latched2 |= b; if (a || b) e.preventDefault(); this.anyKey?.(); return; }
      const bit = KEYS[e.code];
      if (bit) { this.held |= bit; this.latched |= bit; e.preventDefault(); }
      this.anyKey?.();
    });
    addEventListener('keyup', (e) => { if (this.two) { this.held &= ~(LEFT_HALF[e.code] ?? 0); this.held2 &= ~(RIGHT_HALF[e.code] ?? 0); return; } const bit = KEYS[e.code]; if (bit) this.held &= ~bit; });
    addEventListener('blur', () => { this.held = this.held2 = 0; });
    this.touchLayer = this.buildTouch();
    addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') this.touchLayer.classList.add('on'); this.anyKey?.(); });
  }

  /** Forget everything held: after a pause or a change of screen no old press may count. */
  reset() { this.held = this.latched = this.touchDir = this.touchButtons = this.held2 = this.latched2 = 0; }

  /** The keys for light and heavy, as they are written on the keyboard. */
  names(side: number): [string, string] { return this.two ? (side ? ['K', 'L'] : ['F', 'G']) : currentDevice() === 'keys' ? ['J', 'K'] : [label('J'), label('K')]; }
  /** Pads do not send events: look at them once a frame. One pad with two players belongs to the second. */
  poll() {
    this.pads = [0, 0]; const live = [...(navigator.getGamepads?.() ?? [])].filter((p): p is Gamepad => !!p && p.connected);
    live.forEach((p, k) => {
      const down = (i: number) => (p.buttons[i]?.pressed ? 1 : 0), [x = 0, y = 0] = p.axes; let m = 0, raw = 0;
      for (const [i, bit] of PAD) if (down(i)) m |= bit;
      m |= (x < -0.5 ? LEFT : x > 0.5 ? RIGHT : 0) | (y < -0.65 ? UP : y > 0.55 ? DOWN : 0);
      for (let i = 0; i < 16; i++) raw |= down(i) << i; if (y < -0.65) raw |= 1 << 12; if (y > 0.55) raw |= 1 << 13; if (x < -0.5) raw |= 1 << 14; if (x > 0.5) raw |= 1 << 15;
      const fresh = raw & ~(this.padWas[p.index] ?? 0), who = this.two ? (live.length > 1 ? Math.min(k, 1) : 1) : 0; this.padWas[p.index] = raw;
      if (fresh) { using(padStyle(p.id)); this.anyKey?.(); const key = PAD_KEY.find(([i]) => fresh & (1 << i)); if (key && (this.menus() || key[0] === 9)) { this.onKey?.(key[1]); return; } }
      this.pads[who]! |= m; let edge = 0; for (const [i, bit] of PAD) if (fresh & (1 << i)) edge |= bit; if (who) this.latched2 |= edge; else this.latched |= edge;
    });
  }
  /** The second player's mask, when two share this machine. */
  read2(): number { const v = this.held2 | this.latched2 | this.pads[1]!; this.latched2 = 0; return v; }
  /** The mask for this sim frame. */
  read(): number {
    const v = this.held | this.latched | this.touchDir | this.touchButtons | this.pads[0]!;
    this.latched = 0;
    this.touchButtons &= ~(ATK | SPC | SUP | DSH | PAR);
    return v;
  }

  private buildTouch(): HTMLDivElement {
    const layer = document.createElement('div');
    layer.className = 'touch';
    const stick = document.createElement('div');
    stick.className = 'stick';
    stick.innerHTML = '<i></i>';
    const rest = document.createElement('div'); rest.className = 'rest';
    layer.append(rest, stick);
    for (const [label, bit, cls] of [['DASH', DSH, 'dash'], ['PARRY', PAR, 'parry']] as const) {
      const b = document.createElement('button');
      b.textContent = label;
      b.className = cls;
      b.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.touchButtons |= bit; });
      layer.append(b);
    }
    // the right side is two pads: light on top, heavy below; both at once is a super
    const pads = (['hi', 'lo'] as const).map((c) => { const p = document.createElement('div'); p.className = `pad ${c}`; p.textContent = c === 'hi' ? 'LIGHT' : 'HEAVY'; layer.append(p); return p; });
    const split = () => (pads[0]!.getBoundingClientRect().bottom + pads[1]!.getBoundingClientRect().top) / 2;
    const light = (y: number) => { const p = pads[y < split() ? 0 : 1]!; p.classList.add('lit'); setTimeout(() => p.classList.remove('lit'), 90); };
    const pause = document.createElement('button');
    pause.className = 'pausebtn'; pause.textContent = 'II'; pause.setAttribute('aria-label', 'Pause');
    pause.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.onKey?.('Escape'); });
    layer.append(pause);
    let moveId = -1, ox = 0, oy = 0;
    const attacks = new Map<number, { x: number; y: number; t: number }>();
    layer.addEventListener('pointerdown', (e) => {
      if (e.clientX < innerWidth / 2 && moveId < 0) {
        moveId = e.pointerId; ox = e.clientX; oy = e.clientY;
        stick.style.display = 'block'; stick.style.left = `${ox}px`; stick.style.top = `${oy}px`; layer.classList.add('held');
      } else { attacks.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now() }); light(e.clientY); }
    });
    layer.addEventListener('pointermove', (e) => {
      if (e.pointerId !== moveId) return;
      const dx = e.clientX - ox, dy = e.clientY - oy, dead = Math.min(innerWidth, innerHeight) * 0.035;
      this.touchDir = (dx < -dead ? LEFT : dx > dead ? RIGHT : 0) | (dy < -dead * 1.6 ? UP : dy > dead * 1.6 ? DOWN : 0);
      const knob = stick.firstChild as HTMLElement;
      const len = Math.min(1, Math.hypot(dx, dy) / (dead * 3));
      const a = Math.atan2(dy, dx);
      knob.style.transform = `translate(${Math.cos(a) * len * 8}vmin, ${Math.sin(a) * len * 8}vmin)`;
    });
    const up = (e: PointerEvent) => {
      if (e.pointerId === moveId) { moveId = -1; this.touchDir = 0; stick.style.display = 'none'; (stick.firstChild as HTMLElement).style.transform = ''; layer.classList.remove('held'); return; }
      const start = attacks.get(e.pointerId);
      if (!start) return;
      attacks.delete(e.pointerId);
      // a flick on the right half is a directional attack; a tap is neutral (or whatever the stick holds)
      const dx = e.clientX - start.x, dy = e.clientY - start.y, far = Math.min(innerWidth, innerHeight) * 0.06;
      let dir = 0;
      if (Math.hypot(dx, dy) > far) dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? LEFT : RIGHT) : dy < 0 ? UP : DOWN;
      this.touchButtons |= start.y < split() ? ATK : SPC;
      if (dir) { this.latched |= dir; }
    };
    layer.addEventListener('pointerup', up);
    layer.addEventListener('pointercancel', up);
    document.body.append(layer);
    return layer;
  }
}
