// What each move puts on the stage: ice, spirit blades, pillars of light, lightning, and where the camera goes for it.
// Reads the fight, never writes it.
import * as THREE from 'three';
import { moveOf } from '../sim/game';
import { ROSTER } from '../sim/moves';
import { BLOW_SHOTS, SUPER_SHOTS } from './camera';
import { Element, LOOKS, isTwin, toneOf } from './fighter';
import type { Lab } from './main';
import { Ray, Shot } from './shots';
import { Ticker } from './ticker';
import { Rocket } from './toys';

const v = new THREE.Vector3(), w = new THREE.Vector3();
const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export class Staging {
  private sinceQuake = 9;
  private shots: Shot[] = []; private rays: Ray[] = []; private rockets: Rocket[] = [];
  /** Red candles and a falling line: the bear brings his own market. */
  readonly ticker = new Ticker();
  constructor(private l: Lab) {
    l.fx.group.add(this.ticker.group);
    this.ticker.onTurn = (x, y, z, up) => { const at = V(x, y, z), c = up ? '#4fe08a' : '#ff5440'; l.fx.ink('splash', at, 0.8, 0.8, x * 3, 0.24, c); l.fx.emit(at, 7, new THREE.Color(c), 4, 0.17, 0.5, 9, 1, 0, up ? 0.6 : -0.2); l.sound.play('swing', { vol: 0.22, rate: up ? 1.9 : 1.3, pan: this.pan(x) }); };
    const tint = LOOKS.blast!.trail;
    for (let i = 0; i < 2; i++) { this.shots.push(new Shot(tint)); this.rays.push(new Ray(tint)); this.rockets.push(new Rocket()); l.fx.group.add(this.shots[i]!.group, this.rays[i]!.group, this.rockets[i]!.group); }
  }
  /** Nothing stays in the air when the page changes. */
  clear() { for (const s of [...this.shots, ...this.rays, ...this.rockets]) s.clear(); this.ticker.clear(); this.drop = [null, null]; this.wait = [null, null]; for (const v of this.l.views.values()) v.seat = null; }
  /** Drawn once while the loading page is up, so nothing is built in the middle of a fight. */
  warm(on: boolean) { for (const s of [...this.shots, ...this.rays, ...this.rockets]) s.group.visible = on; if (on) { this.ticker.fall(0, 1, 4, 2, 1); this.ticker.chart(0, 1, 3, 2); this.ticker.update(0.14); } else this.ticker.clear(); }
  update(dt: number) { this.ticker.update(dt); }

  /** Her rocket: it pops up under her, she is in it for as long as the move lasts, and then it is a cloud again. */
  private ride(i: number, step: number) {
    const g = this.l.game, { fx, sound, director } = this.l, { p, dir, x, y, tint } = this.side(i), m = moveOf(p), r = this.rockets[i]!, v = this.l.viewOf(i), stopped = g.hitstop > 0 || g.freeze > 0;
    if (m?.fx === 'ride' && p.move.startsWith('RIDE')) { this.pass(i, step); return; }
    if ((m?.fx === 'overkill' || m?.fx === 'laser') && this.aboard(i, step)) return;
    if (m?.fx !== 'overkill' && m?.fx !== 'laser') this.drop[i] = this.wait[i] = null;
    if (m?.fx === 'ride') {
      this.rode[i] = { dir, high: 0, was: dir };
      const lift = p.move === '2K', up = lift || p.move === 'HEAVEN', down = p.move === 'METEOR', a = p.frame - m.startup, t = Math.min(1, p.frame / Math.min(9, m.startup)), /* on the way up she stays in it until it runs out of climb */ out = Math.min(1, Math.max(0, (a - m.active - (lift ? 10 : 2)) / 9));
      const k = Math.max(0.02, (1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2) * (1 - out * out)), size = 2.7 * k, angle = up ? 0.1 : down ? Math.PI - 0.18 : Math.PI / 2 - (a < 0 ? 0.16 * t : 0.05);
      const ox = up || down ? dir * 0.2 : dir * 0.3, oy = up ? 1.3 : down ? 1.4 : 0.88;
      if (!r.on) { const at = V(x + ox, y + oy, 0.3); fx.ink('puff', at, 3.2, 2, 0, 0.4, fx.hue('#ffe3f0')); fx.ink('ring', at, 0.5, 3, 0, 0.3, tint); sound.play('boom', { vol: 0.4, rate: 2.4, pan: this.pan(x) }); }
      r.put(x + ox, y + oy, dir, angle, size, stopped ? 0 : step, a < 0 ? 0.35 : 1.25 * (1 - out)); v.seat = Rocket.seat(ox, oy, dir, angle, size, ROSTER[p.char]!.height / 1000, Math.min(1, t * 1.4) * (1 - out));
      if (stopped || a < 0 || out > 0) return;
      const tail = V(x + ox - Math.sin(angle) * dir * size * 0.62, y + oy - Math.cos(angle) * size * 0.62, 0.1);
      if (a % 2 === 0) { fx.emit(tail, 7, new THREE.Color(a % 4 ? '#ffb03a' : tint), 5, 0.2, 0.45, 1, 0.5, -Math.sin(angle) * dir, -Math.cos(angle)); fx.glow(tail, '#ff9a4a', 20, 7); } if (a % 4 === 0) fx.ink('puff', tail, 1.3, 1, a, 0.5, fx.hue('#ffeaf3'));
      if (down && p.y < 260 && this.sinceQuake > 0.35) { const at = V(x + dir * 0.4, 0.6, 0.3); this.quake(x + dir * 0.4, dir, true, 1.4); fx.ink('splash', at, 3.6, 3.6, 0.5, 0.4, tint); fx.ink('splash', at, 2, 2, 2, 0.3, '#ffffff'); fx.emit(at, 50, new THREE.Color(tint), 12, 0.22, 0.7, 6, 1.2, 0, 0.6); fx.glow(at, tint, 50, 4); sound.play('boom', { vol: 1, rate: 0.8 }); director.shake(0.8); }
      return;
    }
    v.seat = null; this.pressing[i] = '';
    const hot = m?.fx === 'missile' && p.frame > m.startup && p.frame <= m.startup + m.active;
    if (hot && p.struck === 0) {
      const f = p.frame - m!.startup, at = this.leaves(i, f, V(x + (dir * (m!.box.x + m!.travel! * f + m!.box.w / 2)) / 1000, y + (m!.box.y + m!.box.h / 2) / 1000, 0.12));
      r.put(at.x, at.y, dir, Math.PI / 2, 1.35, stopped ? 0 : step); if (!stopped) { const tail = V(at.x - dir * 0.8, at.y, 0.1); fx.emit(tail, 4, new THREE.Color('#ffb03a'), 3, 0.17, 0.4, 1, 0.6, -dir * 0.8, 0); if (f % 3 === 0) fx.ink('puff', tail, 0.8, 0.6, f, 0.55, fx.hue('#ffeaf3')); fx.glow(at, tint, 13, 7); }
    } else if (r.on) {
      const at = r.group.position.clone().setZ(0.3), big = p.struck > 0 && hot, huge = r.group.scale.x > 4; if (huge) for (const k of [-1, 0, 1]) fx.ink('puff', V(at.x + k * 1.1, 1.2 + (k ? 0 : 1.6), 0.3), 4.4, 3.4, k * 2, 0.6, fx.hue('#ffe3f0'));
      fx.ink('puff', at, big ? 2.8 : 2.2, big ? 2.2 : 1.5, 0, 0.45, fx.hue('#ffe3f0')); r.clear();
      if (big) { fx.ink('splash', at, 3.2, 3.2, 1, 0.36, tint); fx.ink('splash', at, 1.7, 1.7, 2, 0.26, '#ffffff'); fx.ink('ring', at, 0.6, 4, 0, 0.42, tint); fx.emit(at, 36, new THREE.Color(tint), 10, 0.2, 0.6, 5, 1); fx.glow(at, tint, 46, 5); sound.play('boom', { vol: 1, rate: 1, pan: this.pan(at.x) }); director.shake(0.6); }
    }
  }

  /** Her ultimates end in it: a rocket as tall as the gate comes down on them, and she is at the wheel. */
  private drop: ({ t: number; x: number; size: number; land: (() => void) | null } | null)[] = [null, null];
  /** While the keys are asked for: where she hangs, where she is off to, and how far she has got (1 is there). */
  private wait: ({ n: number; from: [number, number]; to: [number, number]; go: number; clock: number } | null)[] = [null, null]; private aim = [0, 0];
  /** Overkill: loop after loop, through them on every blow. Says whether she is flying. */
  private aboard(i: number, step: number): boolean {
    const g = this.l.game, { fx } = this.l, { p, dir, x, y, tint } = this.side(i), m = moveOf(p)!, r = this.rockets[i]!, v = this.l.viewOf(i), o = g.f[1 - i]!, tall = ROSTER[p.char]!.height / 1000, stopped = g.hitstop > 0 || g.freeze > 0, d = this.drop[i];
    if (d) {
      d.t += step; const k = Math.min(1, d.t / 0.2), up = 1 - k * k, after = Math.max(0, d.t - 0.2), angle = Math.PI - 0.16 - (1 - k) * 0.3 + 0.07 * Math.exp(-after * 5) * Math.sin(after * 34), cx = d.x - dir * (up * 3 + d.size * 0.05), cy = d.size * 0.4 + up * (d.size + 5);
      r.put(cx, cy, dir, angle, d.size, step, k < 1 ? 1.7 : 0.22 + 0.5 * Math.exp(-after * 5), -0.35); v.seat = Rocket.seat(cx - x, cy - y, dir, angle, d.size, tall, 1);
      if (k < 1) { const tail = V(cx - dir * 0.3, cy + d.size * 0.6, 0); fx.emit(tail, 14, new THREE.Color('#ffb03a'), 8, 0.34, 0.5, 0, 0.8, 0, 1.2); fx.glow(tail, '#ff9a4a', 40, 6); } else if (d.land) { const land = d.land; d.land = null; land(); }
      return true;
    }
    if (m.fx === 'laser' || g.freeze > 0) { this.wait[i] = null; return false; }
    const slice = Math.floor(m.active / m.hits!), a = p.frame - m.startup, C: [number, number] = [o.x / 1000, Math.max(1.05, o.y / 1000 + 0.85)], q = g.qte && !g.qte.over && g.qte.who === i; let at: [number, number], way: [number, number], size = 2.7, rate = 26;
    if (q) {
      const w = (this.wait[i] ??= { n: 0, from: [r.group.position.x, r.group.position.y], to: [C[0] - dir * 2.3, 2.1], go: 0.5, clock: 0 }); w.clock += step; w.go = Math.min(1, w.go + step / 0.26);
      if (w.go < 1) { const s = w.go < 0.5 ? (w.go * 2) ** 1.6 : 1 - (2 - w.go * 2) ** 2, [f, t] = w.go < 0.5 ? [w.from, C] : [C, w.to]; at = [f[0] + (t[0] - f[0]) * s, f[1] + (t[1] - f[1]) * s]; way = [t[0] - f[0], t[1] - f[1]]; }
      else { at = [w.to[0] + 0.07 * Math.sin(w.clock * 3.1), w.to[1] + 0.1 * Math.sin(w.clock * 4.3)]; way = [C[0] - at[0], C[1] - at[1]]; rate = 13; }
    } else if (a < 1) {
      const s = p.frame / (m.startup + 1), k = Math.min(1, p.frame / 7); size *= Math.max(0.05, 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2); at = [x + dir * 0.3 + (C[0] - x - dir * 0.3) * s ** 4, 0.95 + (C[1] - 0.95) * s ** 4]; way = [dir, 0.12];
      if (!r.on) { const h = V(x, 1, 0.3); fx.ink('puff', h, 3.4, 2.4, 0, 0.4, fx.hue('#ffe3f0')); fx.ink('ring', h, 0.5, 3.4, 0, 0.32, tint); this.aim[i] = Math.PI / 2; this.l.sound.play('boom', { vol: 0.6, rate: 1.9, pan: this.pan(x) }); }
    } else {
      // a flower drawn in one line: every petal starts and ends in the middle, and the middle is them
      const bloom = (f: number): [number, number] => { const t = (Math.PI * (f - 1)) / slice, turn = 0.2 + t * 0.62, far = Math.sin(t); return [C[0] + dir * 3 * far * Math.cos(turn), Math.max(0.72, C[1] + 1.9 * far * Math.sin(turn))]; }, f = Math.min(a, (m.hits! - 1) * slice + 3), was = bloom(f - 0.6);
      at = bloom(f); way = [at[0] - was[0], at[1] - was[1]]; if (a > (m.hits! - 1) * slice + 4) this.crash(i, C[0]);
    }
    const want = Math.atan2(way[0] * dir, way[1]), off = Math.atan2(Math.sin(want - this.aim[i]!), Math.cos(want - this.aim[i]!)); if (!stopped) this.aim[i]! += off * Math.min(1, step * rate); const angle = this.aim[i]!;
    r.put(at[0], at[1], dir, angle, size, stopped ? 0 : step, a < 1 ? 0.6 : 1.4, 0.12); v.seat = Rocket.seat(at[0] - x, at[1] - y, dir, angle, size, tall, Math.min(1, p.frame / 6));
    if (!stopped && a >= 1) { const tail = V(at[0] - Math.sin(angle) * dir * size * 0.62, at[1] - Math.cos(angle) * size * 0.62, 0.05); fx.emit(tail, 5, new THREE.Color(p.frame % 4 < 2 ? '#ffb03a' : tint), 4, 0.22, 0.5, 1, 0.5, -Math.sin(angle) * dir, -Math.cos(angle)); if (p.frame % 3 === 0 && !q) fx.ink('puff', tail, 1.2, 0.9, p.frame, 0.45, fx.hue('#ffd3ea')); if (p.frame % 2 === 0) fx.glow(tail, '#ff9a4a', 16, 7); }
    return true;
  }
  /** It did not go to plan: nose first into the floor, at its usual size. */
  private crash(i: number, x: number) {
    const { fx, sound, director } = this.l; this.wait[i] = null;
    this.drop[i] = { t: 0.05, x, size: 2.7, land: () => { const at = V(x, 0.5, 0.3); fx.ink('splash', at, 3.4, 3.4, 1, 0.4, fx.hue(LOOKS.blast!.trail)); fx.ink('puff', at, 3, 2, 0, 0.6, fx.hue('#ffe3f0')); fx.emit(at, 40, new THREE.Color('#ffb03a'), 9, 0.22, 0.7, 6, 1); fx.cracks(x, 6); fx.dust(V(x, 0), 24); sound.play('boom', { vol: 1, rate: 0.8 }); sound.quake(); director.shake(0.7); } };
  }

  /** Which way the rocket was going, and how far off the ground it has climbed after them. */
  private rode = [{ dir: 1, high: 0, was: 1 }, { dir: 1, high: 0, was: 1 }]; private pressing = ['', ''];
  /** Coming back for more: a turn in the air (a whole loop if they are still in front), then straight through them. The last one ends in the floor. */
  private pass(i: number, step: number) {
    const g = this.l.game, { fx, sound } = this.l, { p, dir, x, tint } = this.side(i), m = moveOf(p)!, r = this.rockets[i]!, v = this.l.viewOf(i), o = g.f[1 - i]!, q = this.rode[i]!, stopped = g.hitstop > 0 || g.freeze > 0;
    if (this.pressing[i] !== p.move) { this.pressing[i] = p.move; q.was = q.dir; q.dir = dir; sound.dash(this.pan(x)); sound.fire(0.5, 1.5); }
    const last = p.move === 'RIDE6', a = p.frame - m.startup, t = Math.min(1, p.frame / m.startup), s = t * t * (3 - 2 * t), out = Math.min(1, Math.max(0, (a - m.active - 2) / 9)), arc = Math.sin(t * Math.PI) * 0.9;
    const want = last ? (a < 0 ? 2.5 : Math.max(0, 2.5 - a * 0.42)) : Math.min(2.3, Math.max(0.2, o.y / 1000)); if (!stopped) q.high += (want - q.high) * Math.min(1, step * (last && a >= 0 ? 30 : 11));
    // measured against the way she faces now: from the way she came, over the top, to straight ahead
    const ahead = last ? Math.PI * 0.8 : Math.PI / 2 + Math.max(-0.3, Math.min(0.3, (q.high - want) * 0.5)), from = q.was === dir ? Math.PI / 2 - Math.PI * 2 : -Math.PI / 2, angle = from + (ahead - from) * s, size = 2.7 * (1 - out * out), ox = dir * 0.3, y = p.y / 1000, oy = 0.88 + q.high + arc;
    r.put(x + ox, y + oy, dir, angle, size, stopped ? 0 : step, 1.25 * (1 - out)); v.seat = Rocket.seat(ox, oy, dir, angle, size, ROSTER[p.char]!.height / 1000, 1 - out);
    if (stopped || out > 0) return;
    const tail = V(x + ox - Math.sin(angle) * dir * size * 0.62, y + oy - Math.cos(angle) * size * 0.62, 0.1);
    fx.emit(tail, 5, new THREE.Color(p.frame % 4 < 2 ? '#ffb03a' : tint), 4, 0.2, 0.5, 1, 0.5, -Math.sin(angle) * dir, -Math.cos(angle)); if (p.frame % 2 === 0) fx.glow(tail, '#ff9a4a', 16, 7); if (p.frame % 4 === 0) fx.ink('puff', tail, 1.2, 0.9, p.frame, 0.6, fx.hue('#ffeaf3'));
    if (last && q.high < 0.35 && this.sinceQuake > 0.35) { const at = V(x + dir * 0.7, 0.6, 0.3); this.quake(x + dir * 0.7, dir, true, 1.6); fx.ink('splash', at, 4.2, 4.2, 0.5, 0.45, tint); fx.ink('splash', at, 2.4, 2.4, 2, 0.32, '#ffffff'); fx.emit(at, 60, new THREE.Color('#ffb03a'), 11, 0.24, 0.8, 6, 1); fx.glow(at, tint, 60, 4); sound.thunder(0.6); }
  }

  /** The end of her barrel, as it is drawn. Anybody else shoots from an open hand. */
  private muzzle(i: number) { const v = this.l.viewOf(i), { x, y, dir } = this.side(i); return v.look.gun ? v.bladeTip.clone() : V(x + dir * 0.95, y + 1.02, 0.12); }
  private from = [V(0, 0), V(0, 0)];
  /** On its way from the barrel to where the sim has it: there within a few frames. */
  private leaves(i: number, a: number, at: THREE.Vector3) { if (a <= 1) this.from[i]!.copy(this.muzzle(i)); return at.lerp(this.from[i]!, Math.max(0, 1 - (a - 1) / 8)); }
  /** Where a shot is right now, and what is left of it when it is not. */
  private fly(i: number, step: number) {
    const g = this.l.game, { fx } = this.l, { p, dir, x, y, tint } = this.side(i), m = moveOf(p), s = this.shots[i]!, a = m ? p.frame - m.startup : 0, stopped = g.hitstop > 0 || g.freeze > 0; s.dye(tint); this.rays[i]!.dye(tint); this.rockets[i]!.dye(fx.twin);
    if (m?.travel && m.fx !== 'missile' && a >= 1 && a <= m.active && p.struck === 0) {
      const at = this.leaves(i, a, V(x + (dir * (m.box.x + m.travel * a + m.box.w / 2)) / 1000, y + (m.box.y + m.box.h / 2) / 1000, 0.12)), out = Math.min(1, a / 8);
      s.put(at.x, at.y, dir, (m.box.h / 1000) * (0.55 + 0.45 * out), stopped ? 0 : step, at.z, out);
      if (!stopped && a % 3 === 0) { fx.ink('ring', at, 0.5, 1.1 * (m.box.h / 420), 0, 0.26, tint); fx.emit(at, 4, new THREE.Color(tint), 2.4, 0.15, 0.4, 1, 0.8, -dir * 0.6, 0); fx.glow(at, tint, 11, 7); }
    } else if (s.on) { const at = s.group.position; if (p.struck === 0) { fx.ink('splash', at, 0.8, 0.8, 1, 0.22, tint); fx.emit(at, 10, new THREE.Color(tint), 3, 0.14, 0.4, 2, 1); } s.clear(); }
    const r = this.rays[i]!, beam = m?.fx === 'laser' && !this.drop[i] && a >= 1 && a <= m.active + 5;
    if (beam) { const q = this.muzzle(i); r.put(q.x, q.y, dir, 0.95, a / (m!.active + 5), stopped ? 0 : step, q.z); } else r.clear();
  }

  private side(i: number) {
    const p = this.l.game.f[i as 0 | 1]!, look = LOOKS[p.char]!, tint = toneOf(this.l.game.f, i); this.l.fx.twin = isTwin(this.l.game.f, i);
    return { p, dir: p.facing, x: p.x / 1000, y: p.y / 1000, tint, el: look.element, ice: look.element !== 'gold', weapon: look.spirit ?? look.weapon?.file ?? 'katana', blunt: !!look.blunt, ox: this.l.game.f[1 - i as 0 | 1]!.x / 1000 };
  }
  private el: Element = 'ice'; private heavy = false;
  /** One stroke in the air: a cut for a blade; for a fist or a hammer the air bursts instead. */
  private stroke(at: THREE.Vector3, sx: number, sy: number, angle: number, life: number, tint: string, opt: { vx?: number; delay?: number } = {}) {
    const { fx } = this.l;
    if (!this.heavy) { fx.ink('slash', at, sx, sy, angle, life, tint, opt); return; }
    fx.ink('ring', at, 0.9 + sy * 1.5, 0.9 + sy * 1.5, angle, life, tint, opt); fx.ink('splash', at, 0.7 + sy, 0.7 + sy, angle * 2 + sx, life * 0.8, '#ffffff', opt);
  }
  /** A wave sent forward: a crescent off a blade, a wall of pushed air off a blunt thing. */
  private wave(at: THREE.Vector3, sx: number, sy: number, life: number, tint: string, opt: { vx?: number; delay?: number } = {}) {
    if (!this.heavy) this.l.fx.ink('crescent', at, sx, sy, 0, life, tint, opt); else { this.l.fx.ink('puff', at, sx * 0.9, sy * 0.7, 0, life, tint, opt); this.l.fx.ink('ring', at, sy * 0.8, sy * 0.8, 1, life, '#ffffff', opt); }
  }
  /** The picture itself is cut, or jolts. */
  private slit(at: THREE.Vector3, angle: number, power: number) { const c = this.l.onScreen(at); if (this.heavy) this.l.post.blow(c, power); else this.l.post.cut(c, angle, power); }
  /** What comes out of the ground: ice for the yeti, fire for the oni, water for the river folk. */
  private grow(x: number, dir: number, n: number, reach: number, tall: number, hold = 0.45, gap = 0.028) {
    if (this.el === 'blast') {
      // a row of small bangs, each a little further out
      const { fx } = this.l, tint = fx.hue(LOOKS.blast!.trail), k = Math.min(5, Math.ceil(n / 3));
      for (let i = 0; i < k; i++) { const at = V(x + dir * reach * (k > 1 ? i / (k - 1) : 0.5), tall * (0.3 + (i % 2) * 0.25), 0.15); fx.after(i * gap * 2, () => { fx.ink('splash', at, tall * 0.9, tall * 0.9, i * 1.7, 0.3, tint); fx.ink('ring', at, 0.3, tall * 1.1, i, 0.34, '#ffffff'); fx.ink('puff', at, tall * 0.9, tall * 0.7, 0, 0.45, fx.hue('#ffd3ea'), { delay: 0.04 }); fx.emit(at, 7, new THREE.Color(tint), 5, 0.17, 0.5, 6, 1); }); }
      fx.glow(V(x + dir * reach * 0.4, 0.6), tint, 26, 4); return;
    }
    if (this.el === 'earth') {
      // prices fall, and the floor gives
      this.ticker.fall(x, dir, Math.min(7, Math.ceil(n / 2.2)), reach, tall * 1.25, hold, gap * 1.7, (at) => { this.l.fx.dust(V(at, 0), 6); this.l.sound.slam(0.28, 1.5); });
      const { fx } = this.l, k = Math.min(5, Math.ceil(n / 3));
      for (let i = 0; i < k; i++) { const at = V(x + dir * reach * (k > 1 ? i / (k - 1) : 0.5), 0.1, 0.2); fx.after(i * gap * 2, () => { fx.ink('puff', V(at.x, tall * 0.35, 0.2), tall * 1.2, tall * 0.9, i * 1.3, 0.5, i % 2 ? '#d9b48a' : '#b98a5c'); fx.ink('splash', V(at.x, tall * 0.3, 0.25), tall * 0.8, tall * 0.8, i * 1.7, 0.26, fx.hue(LOOKS.bear!.trail)); fx.emit(at, 14, new THREE.Color(i % 2 ? '#7a5233' : '#4d3524'), 6 + tall, 0.24, 0.8, 14, 0.7, dir * 0.2, 1); fx.dust(at, 10); }); }
      fx.cracks(x + dir * reach * 0.5, 2 + reach * 1.6); return;
    }
    if (this.el === 'ice') this.l.fx.spikes(x, dir, n, reach, tall, hold, gap); else this.l.fx.columns(this.el === 'fire' ? 'fire' : 'water', x, dir, Math.ceil(n * 0.7), reach, tall * 1.25, hold + 0.12, gap * 1.4);
  }
  private voice(vol: number, rate = 1) { const s = this.l.sound; if (this.el === 'ice') s.ice(vol, rate); else if (this.el === 'fire') s.fire(vol, rate); else if (this.el === 'earth') s.play('boom', { vol: vol * 0.7, rate: rate * 0.7 }); else if (this.el === 'blast') s.play('boom', { vol: vol * 0.6, rate: rate * 1.7 }); else s.water(vol, rate); }
  private pan = (x: number) => (x - this.l.camera.position.x) / 3;

  /** The blade is out. */
  release(i: number, id: string) {
    const { fx, post, director, sound } = this.l, { p, dir, x, y, tint, ice, el, weapon, blunt } = this.side(i), m = ROSTER[p.char]!.moves[id]!;
    this.el = el; this.heavy = blunt;
    sound.swing(!!m.fx, this.pan(x));
    switch (m.fx) {
      case 'fang':
        this.wave(V(x + dir * 0.9, 1.05, 0.2), dir * 2.4, 2.8, 0.42, tint, { vx: dir * 5 });
        if (ice) { this.grow(x + dir * 0.7, dir, 5, 1.1, 1.05, 0.3); this.voice(0.5, 1.2); } break;
      case 'wall':
        this.grow(x + dir * 0.6, dir, 15, 2.5, 1.95, 0.5); this.wave(V(x + dir, 1.1, 0.2), dir * 3.2, 3.6, 0.5, tint, { vx: dir * 6 });
        fx.cracks(x + dir * 1.6, 4.4); post.lines(0.45); director.kick({ z: 1.1, fov: 7, roll: dir * 0.05 }); this.voice(1, 0.8); sound.quake(); break;
      case 'cut':
        if (el === 'earth') this.ticker.chart(x + dir * 1.5, dir, 4.6, 2.2, 0.6);
        this.stroke(V(x + dir * 0.7, 1.05 + y, 0.25), 8.5, 1.2, 0.05 * dir, 0.42, tint, { vx: dir * 3 });
        fx.glow(V(x + dir, 1.1), tint, 20); post.lines(0.6, 3.5); director.kick({ x: dir * 0.7, fov: 9, roll: -dir * 0.06 }); sound.dash(this.pan(x)); break;
      case 'cross': this.stroke(V(x + dir * 0.9, 1.1, 0.3), 5, 0.9, -0.8 * dir, 0.3, tint); fx.after(0.12, () => { this.stroke(V(x + dir * 1.0, 1.25, 0.3), 5.4, 1, 0.8 * dir, 0.34, tint); sound.swing(true); }); break;
      case 'whirl': fx.ink('ring', V(x, 0.95, 0.1), 4.6, 1.2, 0, 0.42, tint); fx.ink('ring', V(x, 1.35, 0.1), 3.6, 0.8, 2, 0.36, '#ffffff', { delay: 0.06 }); fx.dust(V(x, 0), 18); director.kick({ roll: dir * 0.09, fov: 4 }); break;
      case 'giant':
        // the same swing, five metres long
        // (a glove does not swing, it arrives)
        fx.spirit(weapon, ['glove', 'rocket'].includes(weapon) ? { tint, from: [x - dir * 4.2, 1.2, -0.4], to: [x + dir * 0.4, 1.0, -0.2], spin: [-dir * 1.5, -dir * 1.58], size: 2.6, life: 0.75, hit: 0.24 } : { tint, from: [x - dir * 0.7, 1.3, -0.35], to: [x + dir * 0.7, 0.45, -0.1], spin: [dir * 0.7, -dir * 1.42], size: 3.4, life: 0.75, hit: 0.24 }, () => { this.quake(x + dir * 2.2, dir, ice, 1.5); fx.ink('puff', V(x + dir * 2.4, 0.5, 0.2), 3.4, 1.4, 0, 0.6, '#cfe6ee'); });
        director.kick({ z: -1.3, fov: 9, y: -0.3 }); sound.dash(this.pan(x)); break;
      case 'slide': fx.dust(V(x, 0), 26, dir); this.stroke(V(x + dir * 0.5, 0.28, 0.3), 4.6, 0.7, 0.03, 0.34, tint, { vx: dir * 5 }); if (ice) this.grow(x + dir * 0.3, dir, 6, 1.5, 0.5, 0.3, 0.03); director.kick({ y: -0.35, x: dir * 0.4 }); sound.dash(this.pan(x)); break;
      case 'pillar':
        // even a dead cat bounces, once
        if (el === 'earth') { this.ticker.chart(x + dir * 0.5, dir, 3.2, 2.0, 0.85, { bounce: true }); this.ticker.candle(x + dir * 0.75, 2.3, { down: false, sky: false, life: 0.6, z: -0.4 }); fx.beam(x + dir * 0.35, 0.9, 0.34, '#ff4a3c'); director.kick({ y: -0.35, fov: 6 }); break; }
        fx.ink('ring', V(x + dir * 0.4, 0.4, 0.2), 2.6, 0.9, 0, 0.45, tint); fx.beam(x + dir * 0.35, 1.1, 0.38, tint);
        if (ice) { this.grow(x - dir * 0.2, dir, 7, 1.2, 2.5, 0.28, 0.02); this.voice(0.9, 1.1); } else fx.spirit('cane', { from: [x + dir * 0.6, -2, -0.5], to: [x + dir * 0.5, 0.4, -0.5], spin: [0, 0.2 * dir], size: 2.8, life: 0.5 });
        director.kick({ y: -0.35, fov: 6 }); break;
      case 'spikes':
        if (ice) { this.grow(x + dir * 0.6, dir, 17, 2.4, 1.5, 0.4, 0.016); this.voice(1, 0.9); } else for (let k = 0; k < 4; k++) fx.spirit('cane', { from: [x + dir * (0.8 + k * 0.6), -1.6, -0.1 - k * 0.12], to: [x + dir * (0.9 + k * 0.6), -0.1, -0.1 - k * 0.12], spin: [0, -dir * 0.3], size: 1.2 + (k % 2) * 0.7, life: 0.55, delay: k * 0.04 });
        fx.cracks(x + dir * 1.8, 5); sound.quake(); director.kick({ y: 0.25, roll: dir * 0.04, fov: 5 }); break;
      case 'quake': if (el === 'earth' && p.y === 0) this.ticker.chart(x + dir * 0.6, dir, 3.2, 2.1, 0.75); director.kick({ z: -0.6, fov: -4 }); break;
      case 'wake':
        // he is already gone; the cold keeps going
        this.wave(V(x + dir * 1.1, 0.9, 0.25), dir * 1.7, 2.5, 0.55, tint, { vx: dir * 9 }); this.wave(V(x + dir * 0.7, 0.9, 0.15), dir * 1.2, 1.9, 0.5, '#ffffff', { vx: dir * 7, delay: 0.05 });
        fx.dust(V(x, 0), 18, -dir); director.kick({ x: dir * 0.5, fov: 5 }); break;
      case 'hail': fx.beam(x + dir * 0.15, 0.5, 0.7, tint, 0.1); fx.glow(V(x, 2), tint, 24, 3); director.play([{ eye: [0.7, 0.3, 4.6], eye2: [0.8, 0.28, 5.2], look: [0.8, 1.3, 0], look2: [1.1, 1.7, 0], fov: 46, fov2: 54, roll: -0.05, secs: 0.75, glide: true, pair: true }], x, dir); break;
      case 'bump': { const at = V(x + dir * 0.7, 0.8, 0.3); fx.ink('ring', at, 0.5, 2.6, 0, 0.34, tint); fx.ink('splash', at, 1.8, 1.8, 0.8, 0.26, '#ffffff'); fx.emit(at, 16, new THREE.Color(tint), 7, 0.18, 0.5, 4, 1, dir * 0.8, 0.2); director.kick({ x: dir * 0.4, fov: 5, roll: dir * 0.05 }); sound.slam(0.5, 1.5); break; }
      case 'ride': director.kick({ x: dir * 0.5, fov: 9, roll: -dir * 0.05 }); post.lines(0.7, 2.4); sound.dash(this.pan(x)); sound.play('boom', { vol: 0.8, rate: 1.3, pan: this.pan(x) }); sound.fire(0.6, 1.2); break;
      case 'shot': case 'missile': {
        const h = V(x + dir * 0.62, (m.box.y + m.box.h / 2) / 1000 + y, 0.2), big = m.fx === 'missile' ? 1.5 : 1;
        fx.ink('splash', h, 1.1 * big, 1.1 * big, 1.2, 0.2, '#ffffff'); fx.ink('ring', h, 0.4, 1.9 * big, 0, 0.3, tint); fx.glow(h, tint, 13 * big, 8); fx.emit(h, 16, new THREE.Color(tint), 7, 0.17, 0.4, 3, 0.7, dir * 0.8, 0.1);
        sound.play('boom', { vol: 0.55 * big, rate: 2.1 / big, pan: this.pan(x) }); sound.fire(0.35, 1.7); director.shake(0.22 * big); director.kick({ x: -dir * 0.18 * big, fov: 3 * big }); if (big > 1) post.lines(0.5, 2); break;
      }
      case 'boom': {
        const h = this.muzzle(i); fx.ink('splash', h, 3, 3, 0.6, 0.34, tint); fx.ink('splash', h, 1.6, 1.6, 2.2, 0.24, '#ffffff'); fx.ink('ring', h, 0.6, 3.6, 0, 0.42, tint); fx.ink('puff', V(x + dir * 1.5, 0.9, 0.2), dir * 2.4, 1.6, 0, 0.5, fx.hue('#ffd3ea'), { vx: dir * 3 });
        fx.emit(h, 34, new THREE.Color(tint), 10, 0.2, 0.6, 5, 1, dir * 0.8, 0.2); fx.glow(h, tint, 44, 5); director.shake(0.5); director.kick({ x: dir * 0.3, z: 0.5, fov: 6 }); sound.play('boom', { vol: 0.9, rate: 1.4, pan: this.pan(x) }); break;
      }
      case 'rain': fx.ink('ring', V(x, 1.75, 0.2), 0.4, 2.2, 0, 0.34, tint); fx.emit(V(x, 1.8, 0.1), 30, new THREE.Color(tint), 11, 0.2, 0.6, -2, 0.35, 0, 1.2); fx.glow(V(x, 1.9), tint, 34, 4); sound.play('boom', { vol: 0.6, rate: 1.9 }); director.play([{ eye: [0.7, 0.3, 4.6], eye2: [0.8, 0.28, 5.2], look: [0.8, 1.3, 0], look2: [1.1, 1.7, 0], fov: 46, fov2: 54, roll: -0.05, secs: 0.75, glide: true, pair: true }], x, dir); break;
      case 'auto': {
        // over her shoulder, down the barrel
        director.play([{ eye: [-1.25, 0.62, 1.35], eye2: [-1.0, 0.56, 1.1], look: [2.4, 0.95, -0.1], fov: 50, fov2: 58, roll: -0.07, roll2: 0.03, secs: 0.42 }, { eye: [1.5, 0.35, 4.0], eye2: [1.7, 0.45, 4.5], look: [1.6, 1.0, 0], fov: 46, fov2: 52, roll: 0.06, roll2: -0.02, secs: 0.9, pair: true }], x, dir);
        post.lines(1, 1.4); sound.play('boom', { vol: 0.8, rate: 1.5 }); break;
      }
      case 'dive': this.stroke(V(x, y, 0.2), 4.5, 0.9, -1.2 * dir, 0.3, tint); break;
      case 'charge': fx.spirit('cane', { from: [x, 0.9, 0.1], to: [x + dir * 4.6, 0.9, 0.1], spin: [-dir * 1.5, -dir * 1.55], size: 2.6, life: 0.7, hit: 0.6 }); post.lines(0.8, 1.6); break;
    }
  }

  private quake(x: number, dir: number, ice: boolean, big = 1) {
    if (this.sinceQuake < 0.35) return;
    this.sinceQuake = 0;
    const { fx, director, sound } = this.l;
    fx.cracks(x, 6 * big); if (ice) this.grow(x - dir * 0.5, dir, 9, 1.7 * big, 1.4 * big, 0.35, 0.012); fx.dust(V(x, 0), 24); director.shake(0.75); sound.quake();
  }

  /** Moments inside a move, by its own frame. Called once per frame of the sim. */
  beat(i: number, step: number) {
    if (i === 0) this.sinceQuake += step;
    this.fly(i, step); this.ride(i, step);
    const g = this.l.game, { fx, post, director, sound, stage } = this.l, { p, dir, x, tint, ice, el, weapon, ox, blunt } = this.side(i), m = moveOf(p);
    if (!m || g.hitstop > 0 || g.freeze > 0 || (g.qte && !g.qte.over)) return;
    this.heavy = blunt;
    const f = p.frame - m.startup, hits = m.hits ?? 1, slice = Math.floor(m.active / hits), last = hits - 1, blow = f > 0 && f <= m.active && f % slice === 1 ? Math.min(last, Math.floor(f / slice)) : -1;
    if (m.fx === 'rush' && f > 0 && f <= m.active && f % 4 === 1) { this.stroke(V(x + dir * rnd(0.7, 1.4), rnd(0.6, 1.7), 0.3), rnd(3, 6.4), blunt ? rnd(0.2, 0.7) : rnd(0.6, 1.1), rnd(-1.2, 1.2), 0.24, tint); sound.swing(false, this.pan(x)); director.kick({ roll: rnd(-0.025, 0.025) }); }
    if (m.fx === 'quake' && ((p.move === 'LATE' && f === 2) || (el === 'earth' && p.move === '5K' && f === 2) || ((p.move === 'MOON' || p.move === 'METEOR') && p.y < 200 && f > 0 && f < 30))) this.quake(x + dir * 0.9, dir, ice);
    if (m.fx === 'dive' && f > 0 && p.y < 260) this.quake(x, dir, ice, 0.8);
    // Full Auto: a stream of it, both hands, brass everywhere, and she slides back on her heels
    if (m.fx === 'auto' && f > 0 && f <= m.active) {
      const n = f % 2, muzzle = this.muzzle(i), high = muzzle.y, lean = rnd(-0.07, 0.07), pink = new THREE.Color(tint);
      fx.ink('slash', V(muzzle.x + dir * 0.95, high + lean * 0.8, muzzle.z), 1.9, 0.5, lean * dir, 0.13, f % 3 ? tint : '#ffffff', { vx: dir * 34 });
      fx.ink('splash', muzzle, rnd(0.7, 1.25), rnd(0.6, 1), f * 1.9, 0.09, n ? '#ffffff' : '#ffd447'); fx.emit(V(muzzle.x - dir * 0.42, high + 0.06, muzzle.z + 0.08), 2, new THREE.Color('#ffd447'), 4, 0.15, 0.6, 15, 0.4, -dir * 0.7, 1.3); fx.emit(muzzle, 3, pink, 9, 0.15, 0.25, 0, 0.35, dir * 1.2, 0);
      if (n) { fx.glow(muzzle, tint, 26, 14); this.l.viewOf(i).bend(0.955); director.kick({ x: -dir * 0.035, roll: rnd(-0.012, 0.012) }); } if (f % 3 === 0) sound.play('boom', { vol: 0.42, rate: rnd(2.3, 2.8), pan: this.pan(x) }); if (f % 6 === 0) { sound.play('tick', { vol: 0.25, rate: 2.2 }); fx.dust(V(x - dir * 0.3, 0), 4, -dir); }
    }
    if (blow < 0) return;
    // the keys are coming: the last word is said after them
    const asked = (g.qteFor === i || g.qteFor === 2) && p.combo > 0;
    this.el = el;
    switch (m.fx) {
      case 'hail': for (let k = 0; k < 3; k++) { const lx = x + dir * rnd(1.0, 2.7); fx.spirit(weapon, { tint, from: [lx - dir * 1.2, 6, rnd(-0.6, 0.3)], to: [lx, 1.0, rnd(-0.5, 0.2)], spin: [Math.PI - dir * 0.35, Math.PI - dir * 0.18], size: rnd(1.0, 1.5), life: 0.5, hit: 0.3, delay: k * 0.03 }, () => { fx.dust(V(lx, 0), 7); fx.ink('splash', V(lx, 0.2, 0.2), 0.9, 0.9, 1, 0.25, tint); sound.slam(0.4, 1.4); }); } break;
      // pink from above: a thread of light, and a bang where it lands
      case 'rain': { const lx = x + dir * (1.15 + blow * 0.62); fx.spirit('rocket', { from: [lx - dir * 1.7, 6.5, 0.1], to: [lx, 1.05, 0.1], spin: [Math.PI - dir * 0.3, Math.PI - dir * 0.26], size: 1.2, life: 0.32, hit: 0.6 }); fx.beam(lx, 0.42, 0.3, tint); const at = V(lx, 0.35, 0.2); fx.ink('splash', at, 1.7, 1.7, blow, 0.3, tint); fx.ink('ring', at, 0.4, 2.2, 0, 0.36, '#ffffff'); fx.emit(at, 18, new THREE.Color(tint), 7, 0.18, 0.5, 8, 1, 0, 0.7); fx.dust(V(lx, 0), 8); sound.play('boom', { vol: 0.7, rate: 1.5 + blow * 0.12 }); director.shake(0.32); break; }
      // one bar: both hands, as fast as they go
      case 'auto': {
        const far = (ox - x) * dir, there = far > 0 && far < 4.1, at = V(there ? ox - dir * 0.25 : x + dir * 3.6, rnd(0.6, 1.5), 0.3);
        if (there) { fx.ink('splash', at, 1.5, 1.5, blow * 1.7, 0.2, blow % 2 ? '#ffffff' : tint); fx.ink('ring', at, 0.4, 2, 0, 0.28, tint); fx.emit(at, 16, new THREE.Color(tint), 9, 0.18, 0.45, 5, 1, dir * 0.8, 0.3); this.l.viewOf(1 - i).bend(blow % 2 ? 0.88 : 1.1); }
        director.shake(0.3 + blow * 0.03); sound.play('punch', { vol: 0.4, rate: 1.3 + blow * 0.05 });
        // and when the magazines are empty: everything else she has on her
        if (blow === last - 1) for (let k = 0; k < 3; k++) { const to = there ? ox : x + dir * 3.2, h = [1.5, 0.95, 0.5][k]!; fx.spirit('rocket', { from: [x + dir * 0.3, 1.25 + (k - 1) * 0.55, 0.3 - k * 0.2], to: [to - dir * 0.55, h, 0.15], spin: [-dir * (1.57 - (k - 1) * 0.5), -dir * 1.57], size: 1.25, life: 0.3, hit: 0.4, delay: k * 0.035 }, () => { const b = V(to + dir * (k - 1) * 0.4, h, 0.3); fx.ink('splash', b, 3, 3, k * 2, 0.36, k === 1 ? '#ffffff' : tint); fx.ink('ring', b, 0.6, 4, 0, 0.42, tint); fx.ink('puff', b, 2.6, 2, k, 0.55, fx.hue('#ffd3ea')); fx.emit(b, 30, new THREE.Color(k ? tint : '#ffb03a'), 11, 0.22, 0.6, 6, 1); fx.glow(b, tint, 48, 5); sound.play('boom', { vol: 0.9, rate: 1.1 + k * 0.15, pan: this.pan(to) }); director.shake(0.7); if (k === 2) this.l.post.blow(this.l.onScreen(w.set(to, 1, 0)), 0.8); }); }
        break;
      }
      // two bars: everything in one line
      case 'laser': {
        if (blow === last) break;
        const at = V(ox, 1.0, 0.3); if (blow === 0) { sound.thunder(0.5); sound.play('boom', { vol: 1, rate: 0.9 }); post.lines(1, 1.6); stage.flash = 0.7; stage.flashColor.set(tint); }
        fx.ink('splash', at, rnd(1.6, 2.6), rnd(1.6, 2.6), blow * 1.3, 0.26, blow % 2 ? '#ffffff' : tint); fx.ink('ring', at, 0.6, 3.4, 0, 0.34, tint); fx.emit(at, 22, new THREE.Color(tint), 12, 0.2, 0.5, 4, 1, dir * 0.9, 0.2); fx.glow(V(ox, 1.1), tint, 50); director.shake(0.5); sound.play('boom', { vol: 0.6, rate: 1.1 + blow * 0.1 });
        if (blow === last - 1 && !asked) this.giant(ox, dir, tint, weapon, ice, 0, i);
        break;
      }
      // three bars: from everywhere at once
      case 'overkill': {
        if (blow === last) break;
        // she has just gone through them: what is left there is a hole in the air, and now and then something small follows her
        const a = blow * 2.1, at = V(ox, 1.05, 0.3), rx = ox + (blow % 2 ? 1 : -1) * 0.8; fx.ink('splash', at, 3.2, 3.2, a, 0.32, tint); fx.ink('splash', at, 1.7, 1.7, a + 1, 0.22, '#ffffff'); fx.ink('ring', at, 0.6, 4.6, 0, 0.42, '#ffffff'); fx.emit(at, 36, new THREE.Color(blow % 2 ? '#ffb03a' : tint), 12, 0.22, 0.6, 5, 1.1); fx.glow(at, tint, 44, 5); post.lines(0.7, 2); sound.dash(this.pan(ox));
        if (blow % 2) fx.spirit('rocket', { from: [rx - dir * 2.2, 7, -0.5], to: [rx, 1.0, -0.3], spin: [Math.PI - dir * 0.34, Math.PI - dir * 0.26], size: 1.2, life: 0.34, hit: 0.5 }, () => { fx.ink('splash', V(rx, 0.4, 0.1), 2, 2, a, 0.3, '#ffb03a'); fx.dust(V(rx, 0), 10); fx.cracks(rx, 3); });
        sound.play('boom', { vol: 1, rate: 0.8 + blow * 0.08 }); sound.quake(); director.shake(0.6); this.l.post.blow(this.l.onScreen(w.set(ox, 1, 0)), 0.5);
        const e = ([[1.4, 0.4, 3.4], [-1.6, 1.4, 3.0], [0.2, 0.25, 2.9], [2.2, 1.9, 3.2], [-0.6, 0.35, 3.7], [0.8, 2.4, 3.5]] as [number, number, number][])[blow % 6]!;
        director.play([{ eye: e, eye2: [e[0] * 0.8, e[1], e[2] * 0.86], look: [0, 1.0, 0], fov: 44, fov2: 38, roll: rnd(-0.2, 0.2), secs: 0.5, pair: true }], ox, dir);
        if (blow === last - 1 && !asked) this.giant(ox, dir, tint, weapon, ice, 1, i);
        break;
      }
      // one bar: a storm that runs along the ground
      case 'blizzard': { const at = x + dir * (0.8 + blow * 0.8); this.grow(at, dir, 7, 1.0, 1.2 + blow * 0.35, 0.5, 0.012); this.wave(V(at, 1.1, 0.25), dir * (2 + blow * 0.4), 2.6 + blow * 0.4, 0.45, tint, { vx: dir * 7 }); fx.cracks(at, 4); if (el === 'ice') post.frost(0.45 + blow * 0.08, 1.2); fx.glow(V(at, 1), tint, 26); this.voice(0.7, 0.8 + blow * 0.1); director.shake(0.3); break; }
      case 'charge': fx.ink('slash', V(x + dir * 1.2, rnd(0.7, 1.3), 0.3), 5, 0.9, rnd(-0.3, 0.3), 0.26, tint); fx.dust(V(x, 0), 16, dir); fx.glow(V(x + dir, 1), tint, 20); break;
      // two bars: lightning and a blade as tall as the gate
      case 'destiny': case 'storm': {
        if (blow === last) break;
        const gold = m.fx === 'storm';
        if (el === 'earth') { this.bearish(ox, dir, blow, last); if (blow === last - 1) this.giant(ox, dir, tint, weapon, ice, 0); break; }
        this.stroke(V(ox, 1 + (blow % 2) * 0.3, 0.35), 8, 1.1, [0.6, -0.5, 1.2, -1.0, 0.1][blow % 5]!, 0.4, tint);
        fx.storm(V(ox, 1.1, 0.1), 6, 1.9, tint, 0.34); fx.glow(V(ox, 1.1), tint, 34);
        if (gold) for (let k = 0; k < 2; k++) { const lx = ox + rnd(-1.2, 1.2); fx.spirit(weapon, { tint, from: [lx - dir * 1.4, 5.5, -0.5 + k * 0.5], to: [lx, 1.5, -0.5 + k * 0.5], spin: [Math.PI - dir * 0.5, Math.PI - dir * 0.2], size: 1.6, life: 0.55, hit: 0.3 }, () => { fx.dust(V(lx, 0), 9); sound.slam(0.6, 1.2); }); }
        else { fx.bolt(V(ox + rnd(-2, 2), 7, -1), V(ox + rnd(-0.35, 0.35), 0.1, 0), rnd(0.12, 0.2), 0.4, tint); stage.flash = 0.8; sound.thunder(0.35); }
        sound.swing(true);
        if (blow === last - 1) this.giant(ox, dir, tint, weapon, ice, 0);
        break;
      }
      // three bars: everything stops, he does not
      case 'iceage': case 'liquidate': {
        const gold = m.fx === 'liquidate';
        if (blow === last) break;
        const angle = rnd(-1.3, 1.3), at = v.set(ox, 1.1, 0); if (el === 'earth') this.bearish(ox, dir, blow, last);
        this.slit(at, angle, 0.55); this.stroke(V(ox, 1.1, 0.4), 11, 1.3, angle, 0.45, tint); fx.storm(V(ox, 1.1, 0.1), 7, 2.4, tint, 0.45); fx.glow(V(ox, 1.1), tint, 45);
        const a = (blow / last) * Math.PI * 2, rx = ox + Math.cos(a) * 1.9, rz = -0.6 + Math.sin(a) * 0.9;
        fx.spirit(weapon, { tint, from: [rx - dir * 1.5, 8, rz], to: [rx, 2.3, rz], spin: [Math.PI - dir * 0.4, Math.PI + rnd(-0.2, 0.2)], size: 2.6, life: 2.6, hit: 0.1 }, () => { fx.dust(V(rx, 0, rz), 12); sound.slam(0.8, 0.9); director.shake(0.4); });
        if (gold) sound.slam(0.8, 0.8); else this.voice(0.8, 0.7 + blow * 0.08);
        sound.swing(true); director.kick({ roll: angle * 0.1, z: -0.35 });
        // the camera walks round him, one step a cut
        const e = ([[1.4, 0.4, 3.0], [-1.6, 1.4, 2.6], [0.2, 0.25, 2.4], [2.2, 1.9, 2.8], [-0.6, 0.35, 3.4], [0.8, 2.4, 3.2]] as [number, number, number][])[blow % 6]!;
        director.play([{ eye: e, eye2: [e[0] * 0.8, e[1], e[2] * 0.86], look: [0, 1.0, 0], fov: 44, fov2: 38, roll: rnd(-0.2, 0.2), secs: 0.5, pair: true }], ox, dir);
        if (blow === last - 1) this.giant(ox, dir, tint, weapon, ice, 1);
        break;
      }
    }
  }

  /** A market with a bear in it: every blow is another candle, a size bigger, and the line behind it all only goes one way. */
  private bearish(ox: number, dir: number, blow: number, last: number) {
    const { fx, director, sound, stage } = this.l, at = ox + [0.35, -0.8, 0.95, -0.4, 1.4, -1.3][blow % 6]! * dir;
    if (blow === 0) { this.ticker.chart(ox, dir, 6.4, 2.7, 2.4, { z: -0.9, thick: 0.2, onLand: () => { fx.cracks(ox + dir * 3.6, 6); director.shake(0.5); sound.quake(); } }); stage.flash = 0.6; stage.flashColor.set('#ff3a2a'); }
    this.ticker.candle(at, 1.5 + (blow / Math.max(1, last)) * 1.1, { life: 0.8, z: -0.75 - (blow % 2) * 0.3, tilt: rnd(-0.14, 0.14), onLand: () => { fx.cracks(at, 4); fx.dust(V(at, 0), 14); sound.slam(0.8, 1 - blow * 0.05); director.shake(0.4); } });
    fx.ink('splash', V(ox, 1.1, 0.35), 2.4, 2.4, blow * 1.4, 0.28, blow % 2 ? '#ffffff' : '#ff4a3c'); fx.ink('ring', V(ox, 1.0, 0.3), 0.6, 3.2, 0, 0.36, '#ff4a3c'); fx.glow(V(ox, 1.1), '#ff3a2a', 32); sound.play('boom', { vol: 0.7, rate: 0.95 - blow * 0.05 });
  }
  /** The keys at the end of an ultimate: each right one is a cut from a new side; all of them bring the giant down again. */
  key(i: number, n: number, what: string) {
    const { fx, sound, director, post } = this.l, { dir, ox, tint, ice, el, weapon, blunt } = this.side(i); this.el = el; this.heavy = blunt;
    const angle = [0.7, -0.6, 0.15, -1.1, 1.2][n % 5]!, shot = ([[0.9, 0.35, 3.3], [-0.9, 0.9, 3.0], [0.4, 0.3, 2.8], [1.3, 1.2, 3.1], [-0.4, 0.4, 2.7]] as [number, number, number][])[n % 5]!;
    if (what === 'start') { post.dim(0.7, 0.25); director.play([{ eye: [0.5, 0.4, 4.0], eye2: [0.4, 0.4, 3.3], look: [0, 1.05, 0], fov: 40, secs: 9, pair: true }], ox, dir); return; }
    if (what === 'miss') { sound.quake(); director.stop(); if (this.wait[i]) this.crash(i, ox); return; }
    // hers is not a cut: off she goes again, straight through them and out the other side
    const fly = this.wait[i]; if (fly) { const r = this.rockets[i]!.group.position; fly.n++; fly.from = [r.x, r.y]; fly.to = [ox + dir * (fly.n % 2 ? 2.4 : -2.4), [2.1, 1.3, 2.4, 1.6][fly.n % 4]!]; fly.go = 0; sound.dash(); sound.play('boom', { vol: 0.8, rate: 1 + n * 0.12 }); fx.ink('splash', V(ox, 1.1, 0.4), 3, 3, n * 2, 0.34, tint); fx.ink('ring', V(ox, 1.1, 0.4), 0.6, 4.4, 0, 0.4, '#ffffff'); }
    this.stroke(V(ox, 1.1, 0.4), 8, 1.2, angle, 0.4, tint); this.slit(v.set(ox, 1.1, 0), angle, 0.6); fx.storm(V(ox, 1.1, 0.1), 5, 1.8, tint, 0.35); sound.swing(true); sound.hit(true, 0, blunt); this.voice(0.5, 0.9 + n * 0.12); director.shake(0.5); this.l.viewOf(1 - i).hitFlash(1); this.l.viewOf(1 - i).bend(0.8);
    if (what === 'all') { this.giant(ox, dir, tint, weapon, ice, 1, i); return; }
    post.dim(0.7, 0.25); director.play([{ eye: shot, eye2: [shot[0] * 0.8, shot[1], shot[2] * 0.93], look: [0, 1.0, 0], fov: 42, fov2: 39, roll: angle * 0.06, secs: 9, pair: true }], ox, dir);
  }
  /** The end of a super: a giant comes down on them and a pillar of light stands where it struck. */
  private giant(ox: number, dir: number, tint: string, weapon: string, ice: boolean, more: number, who?: number) {
    const { fx, post, director, sound, stage } = this.l, size = 5 + more * 2;
    const land = () => {
      fx.beam(ox, 2.6 + more * 1.6, 1.0 + more * 0.5, tint); fx.storm(V(ox, 1.0, 0.1), 11 + more * 3, 3.4 + more, tint, 0.8); fx.cracks(ox, 10 + more * 4);
      if (this.el === 'earth') this.ticker.fall(ox + dir * 1.2, dir, 4, 2.2, 1.9, 0.6, 0.06); else if (ice) { this.grow(ox + 0.4, 1, 10, 2.6 + more, 2.7 + more, 0.7, 0.03); this.grow(ox - 0.4, -1, 10, 2.6 + more, 2.7 + more, 0.7, 0.03); }
      for (const s of [-1, 1]) fx.dust(V(ox + s * 1.2, 0), 30, -s);
      fx.ink('ring', V(ox, 0.5, 0.3), 9, 2.4, 0, 0.7, tint);
      const c = this.l.onScreen(w.set(ox, 1, 0)); post.blow(c, 1); if (!['glove', 'rocket', 'candle', 'hammer'].includes(weapon)) post.cut(c, 1.35, 1); post.lines(0.9, 1.2);
      stage.flash = 1; stage.flashColor.set(tint); director.shake(1); sound.quake(); sound.thunder(ice ? 0.9 : 0.4); this.l.slowmo(0.7 + more * 0.5, 0.3);
    };
    if (who !== undefined && weapon === 'rocket') { this.wait[who] = null; this.drop[who] = { t: 0, x: ox, size, land }; sound.dash(); sound.fire(0.8, 0.9); }
    else fx.spirit(weapon, { tint, from: [ox - dir * 2.6, size + 5, -0.7], to: [ox + dir * 0.15, size * 0.93, -0.35], spin: [Math.PI - dir * 0.75, Math.PI - dir * 0.07], size, life: 1.5, hit: 0.14, delay: 0.02 }, land);
    director.play([{ eye: [0.4, 0.3, 4.8], eye2: [0.3, 0.26, 6.6 + more], look: [0, 1.4, 0], look2: [0, 2.2, 0], fov: 50, fov2: 62, roll: 0.12, roll2: 0.02, secs: 1.15, pair: true }], ox, dir);
  }

  /** A super begins: the freeze, the face, the name, the dark. */
  superStart(i: number, id: string) {
    const { fx, post, director, sound, stage, hud } = this.l, { p, dir, x, tint, ice, el, weapon } = this.side(i), def = ROSTER[p.char]!, h = def.height / 1000, bars = (def.moves[id]!.cost ?? 0) / 1000;
    this.el = el;
    hud.cutin(def.names[id] ?? 'SUPER', i); this.l.film(i); stage.flash = 1; stage.flashColor.set(tint);
    fx.frost(V(x, h * 0.5), 50); fx.glow(V(x, h * 0.7), tint, 40, 2); this.l.viewOf(i).bend(0.8); sound.superStart();
    if (bars < 2) {
      director.play([{ face: true, eye: [1.0, -0.05, 1.5], eye2: [0.75, 0.05, 1.15], look: [0.05, 0, 0], fov: 38, fov2: 32, roll: -0.14, roll2: -0.05, secs: 0.62 }], x, dir);
      post.lines(0.8, 1.6); post.dim(0.8, 0.9);
      return;
    }
    this.l.silhouette(0.14, '#f4fcff', true); post.lines(0.9, 1); post.dim(0.8, 0.7); if (el === 'ice') post.frost(0.9, 0.6);
    fx.darken(bars > 2 ? 5.2 : 3.6, tint);
    const shots = SUPER_SHOTS(h);
    if (bars > 2) shots.push({ eye: [2.6, 0.35, 3.2], eye2: [2.2, 0.4, 2.7], look: [1.6, 1.0, 0], fov: 40, fov2: 34, roll: 0.12, secs: 0.4 });
    director.play(shots, x, dir);
    fx.after(0.4, () => { fx.beam(x - dir * 0.5, 1.8, 1.0, tint, -1.7); fx.storm(V(x, h * 0.7, -0.4), 8, 2.4, tint, 0.7); });
    fx.spirit(weapon, { tint, from: [x - dir * 0.4, -4.5, -1.9], to: [x - dir * 0.7, 0.1, -1.9], spin: [0, dir * 0.16], size: weapon === 'cane' ? 3.6 : 4.6, life: 1.5, delay: 0.34, hit: 0.28 }, () => { director.shake(0.7); sound.quake(); fx.cracks(x, 7); if (ice) this.grow(x - 1.2, 1, 9, 2.4, 1.3, 0.6, 0.02); });
  }

  private shot = 0;
  /** Close shot of a heavy blow, from a different side every time. */
  close(at: THREE.Vector3, dir: number, gap = 0) { if (gap > 3.2) return; this.l.director.play([BLOW_SHOTS[this.shot = (this.shot + 1) % 3]!(Math.max(0.7, at.y))], at.x, dir); }
}
