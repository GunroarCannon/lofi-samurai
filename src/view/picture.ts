// The two pictures of the story: black shapes on plain paper, made by the game itself out of the fighters it already has.
// Everybody can be in them at once, which a fight cannot do.
import * as THREE from 'three';
import { createGame } from '../sim/game';
import type { Fighter } from '../sim/game';
import type { Actor } from './dummy';
import { FighterView } from './fighter';

const INK = '#05080f', STEP = 0.9, DROP = 0.17, EDGE = -0.4;
/** How far down the stairs the ground is at this place. */
const ground = (x: number) => { const s = Math.max(0, (EDGE - x) / STEP), n = Math.floor(s), f = s - n; return -DROP * (n + (s > 0 ? THREE.MathUtils.smoothstep(f, 0, 0.28) : 0)); };
/** The big ones wait on the balls of their feet. As a black shape that is a gap under the heel: they stand this much deeper in the ground (metres). */
const SINK: Record<string, number> = { sudeng: 0.075, walrus: 0.075, bear: 0.085 };
interface Guest { p: Fighter; v: Actor; from: number; wait: number; pace: number; low: number }

export class Picture {
  readonly group = new THREE.Group(); readonly sun: THREE.Mesh; private stairs = new THREE.Group(); private floor: THREE.Mesh; private guests: Guest[] = [];
  /** On the stairs everyone is as high as the step they are on. */
  steps = false; private t = 0;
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
    this.group.visible = true; this.steps = steps; this.stairs.visible = steps; this.floor.visible = !steps; this.t = 0;
    this.sun.visible = !!sun; if (sun) { this.sun.position.set(sun[0], sun[1], -7); this.sun.scale.setScalar(sun[2]); }
  }
  /** Someone else in the picture. With a pace they sneak off to the left; `low` is how hard they try. */
  invite(char: string, v: Actor, from: number, pace = 0, wait = 0, low = 0) {
    const p = createGame(char, char === 'fud' ? 'lofi' : 'fud').f[0]; p.x = from * 1000; p.facing = -1; p.state = 'idle';
    v.root.visible = true; if (v instanceof FighterView && v.wave) v.wave.mesh.visible = true; this.guests.push({ p, v, from, wait, pace, low });
  }
  dismiss() { for (const g of this.guests) { g.v.root.visible = false; if (g.v instanceof FighterView) { g.v.sneak = 0; if (g.v.wave) g.v.wave.mesh.visible = false; } } this.guests.length = 0; }
  /** Out of the way for a moment, while something else is photographed. */
  aside(away: boolean) { if (!this.guests.length && !this.group.visible && away) return false; this.group.visible = !away; for (const g of this.guests) g.v.root.visible = !away; return true; }
  clear() { this.dismiss(); this.group.visible = false; }
  /** Two steps, stop, listen, two steps. */
  static tiptoe(t: number, pace: number) { const beat = 1.5, n = Math.floor(t / beat), f = Math.min(1, (t - n * beat) / (beat * 0.72)); return pace * beat * 0.8 * (n + f); }
  static moving(t: number) { return t > 0 && (t % 1.5) / 1.5 < 0.72; }
  /** Put a body on the step it stands on. */
  settle(v: Actor) { if (!this.steps) return; const y = ground(v.root.position.x); v.root.position.y += y; if (v instanceof FighterView && v.wave) v.wave.mesh.position.y += y; }
  update(dt: number) {
    if (!this.on) return; this.t += dt;
    for (const g of this.guests) {
      const t = this.t - g.wait, go = g.pace > 0 && Picture.moving(t);
      if (g.pace > 0) g.p.x = Math.round((g.from - (t > 0 ? Picture.tiptoe(t, g.pace) : 0)) * 1000);
      g.p.state = go ? 'walkF' : 'idle'; g.p.vx = go ? -20 : 0; if (g.v instanceof FighterView) g.v.sneak = g.low;
      g.v.depth = -0.75; g.v.sync(g.p, dt, false); g.v.ink(1, dt, true); g.v.footfall(); this.settle(g.v); if (g.pace === 0) g.v.root.position.y -= SINK[g.p.char] ?? 0;
    }
  }
}
