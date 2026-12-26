// Flames that stay for as long as a picture needs them: a wall that swallows somebody, a lane of fire for him to come out of.
// They stand up one after another, never two alike, and sink back when they are told to.
import * as THREE from 'three';
import { Column } from './fx';

interface Flame { c: Column; w: number; h: number; delay: number; k: number; v: number; want: number; breath: number }
const MANY = 18;

export class Pyre {
  readonly group = new THREE.Group(); private all: Flame[] = []; private t = 0;
  constructor() { for (let i = 0; i < MANY; i++) { const c = new Column(); this.group.add(c.mesh); this.all.push({ c, w: 1, h: 1, delay: 0, k: 0, v: 0, want: 0, breath: 1 }); } }
  /** One flame, `delay` seconds from now. The number it gives back is for `sink`. */
  light(x: number, z: number, w: number, h: number, delay = 0) {
    const i = this.all.findIndex((f) => f.want === 0 && f.k < 0.01); if (i < 0) return -1;
    const f = this.all[i]!; Object.assign(f, { w, h, delay, k: 0, v: 0, want: 1, breath: 1.6 + (i % 5) * 0.37 }); f.c.steady(x, -0.04, z, w, 0.001); f.c.mesh.visible = false; f.c.mesh.material.uniforms.uSeed!.value = x * 3.7 + z * 5.1 + i; return i;
  }
  sink(...which: number[]) { for (const i of which) if (this.all[i]) this.all[i]!.want = 0; }
  clear() { for (const f of this.all) { f.want = f.k = f.v = 0; f.c.mesh.visible = false; } }
  update(dt: number, cam: THREE.Camera) {
    this.t += dt;
    this.all.forEach((f, i) => {
      if (f.want && f.delay > 0) { f.delay -= dt; return; }
      if (!f.want && f.k < 0.01) { f.k = 0; f.c.mesh.visible = false; return; }
      // up past where it belongs and back; down without a bounce
      for (let left = dt; left > 1e-5; left -= 0.008) { const h = Math.min(0.008, left); f.v += ((f.want - f.k) * (f.want ? 90 : 60) - f.v * (f.want ? 9 : 16)) * h; f.k = Math.max(0, f.k + f.v * h); }
      const m = f.c.mesh, tall = f.k * (1 + 0.07 * Math.sin(this.t * f.breath + i)); m.visible = true; m.scale.set(f.w * 1.6 * (0.55 + 0.45 * Math.min(1, f.k)), Math.max(0.01, f.h * 1.2 * tall), 1);
      m.rotation.y = Math.atan2(cam.position.x - m.position.x, cam.position.z - m.position.z); f.c.tick(dt / 0.6);
    });
  }
}
