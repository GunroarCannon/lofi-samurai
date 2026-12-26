// The two pictures of the story: black shapes on plain paper, made by the game itself out of the fighters it already has.
// Everybody can be in them at once, which a fight cannot do.
import * as THREE from 'three';
import { createGame } from '../sim/game';
import type { Fighter } from '../sim/game';
import type { Actor } from './dummy';
import { FighterView, GAIT } from './fighter';

const INK = '#05080f', STEP = 0.9, DROP = 0.17, EDGE = -0.4, BACK = -0.75;
/** How far down the stairs the ground is at this place. */
const ground = (x: number) => { const s = Math.max(0, (EDGE - x) / STEP), n = Math.floor(s), f = s - n; return -DROP * (n + (s > 0 ? THREE.MathUtils.smoothstep(f, 0, 0.28) : 0)); };
/** How far down a body is there: it does not drop from step to step, it goes down a slope, low enough for the front foot to reach the next one. */
const slope = (x: number) => { const s = (EDGE - x) / STEP, w = THREE.MathUtils.smoothstep(s, -0.7, 0.6); return -DROP * w * (Math.max(0, s) + 0.62 * w); };
/** The big ones wait on the balls of their feet. As a black shape that is a gap under the heel: they stand this much deeper in the ground (metres). */
const SINK: Record<string, number> = { sudeng: 0.075, walrus: 0.075, bear: 0.085 };
interface Guest { p: Fighter; v: Actor; x: number; pace: number; at: number }

export class Picture {
  readonly group = new THREE.Group(); readonly sun: THREE.Mesh; private stairs = new THREE.Group(); private floor: THREE.Mesh; private guests: Guest[] = [];
  /** On the stairs everyone is as high as the step they are on. */
  steps = false;
  /** Somebody in the picture has set a foot down. */
  onStep: ((char: string, x: number) => void) | null = null;
  constructor() {
    const ink = new THREE.MeshBasicMaterial({ color: INK, toneMapped: false, fog: false });
    this.floor = new THREE.Mesh(new THREE.BoxGeometry(60, 6, 2), ink); this.floor.position.y = -3;
    for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(STEP, 6, 2), ink); m.position.set(EDGE - STEP * (i + 0.5), -3 - DROP * (i + 1), 0); this.stairs.add(m); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(30, 6, 2), ink); top.position.set(EDGE + 15, -3, 0); this.stairs.add(top);
    this.sun = new THREE.Mesh(new THREE.CircleGeometry(1, 72), new THREE.MeshBasicMaterial({ color: '#d8261c', toneMapped: false, fog: false })); this.sun.renderOrder = -1;
    this.group.add(this.floor, this.stairs, this.sun); this.clear();
  }
  get on() { return this.group.visible; }
  set(steps: boolean, sun: [x: number, y: number, r: number] | null) {
    this.group.visible = true; this.steps = steps; this.stairs.visible = steps; this.floor.visible = !steps;
    this.sun.visible = !!sun; if (sun) { this.sun.position.set(sun[0], sun[1], -7); this.sun.scale.setScalar(sun[2]); }
  }
  /** Someone else in the picture. With a pace (metres a second) they walk off to the left, each in their own time. */
  invite(char: string, v: Actor, from: number, pace = 0) {
    const p = createGame(char, char === 'fud' ? 'lofi' : 'fud').f[0]; p.x = from * 1000; p.facing = -1; p.state = 'idle';
    v.root.visible = true; if (v instanceof FighterView) { v.stroll = pace > 0; v.gait = pace > 0 ? GAIT : null; if (v.wave) { v.wave.mesh.visible = true; v.wave.cut = true; } } this.guests.push({ p, v, x: from, pace, at: from * 1.7 });
  }
  dismiss() { for (const g of this.guests) { g.v.root.visible = false; if (g.v instanceof FighterView) { g.v.gait = null; g.v.stroll = false; if (g.v.wave) { g.v.wave.mesh.visible = false; g.v.wave.cut = false; } } } this.guests.length = 0; }
  /** Out of the way for a moment, while something else is photographed. */
  aside(away: boolean) { if (!this.guests.length && !this.group.visible && away) return false; this.group.visible = !away; for (const g of this.guests) g.v.root.visible = !away; return true; }
  clear() { this.dismiss(); this.group.visible = false; }
  /** Put a body on the stairs: the body on the slope, each foot on its own step, and water along all of it. */
  settle(v: Actor) {
    if (!this.steps) return; const x = v.root.position.x, y = slope(x); v.root.position.y += y; v.root.updateMatrixWorld(true);
    if (!(v instanceof FighterView)) return; v.plant(ground, y);
    if (v.wave) { v.wave.mesh.position.y += y; v.wave.mesh.rotation.z = Math.atan((slope(x + 1) - slope(x - 1)) / 2); }
  }
  update(dt: number) {
    if (!this.on) return;
    for (const g of this.guests) {
      // nobody walks like a clock: a little slower, a little faster, and never two of them together
      g.at += dt; g.x -= g.pace * (1 + 0.07 * Math.sin(g.at * 0.9) + 0.04 * Math.sin(g.at * 2.3)) * dt;
      if (g.pace > 0) { g.p.x = Math.round(g.x * 1000); g.p.state = 'walkF'; g.p.vx = -Math.round((g.pace * 1000) / 60); }
      g.v.depth = BACK; g.v.sync(g.p, dt, false); g.v.ink(1, dt, true); this.settle(g.v); if (g.pace === 0) g.v.root.position.y -= SINK[g.p.char] ?? 0;
      if (g.v.footfall() && g.pace > 0) this.onStep?.(g.p.char, g.p.x / 1000);
    }
  }
}
