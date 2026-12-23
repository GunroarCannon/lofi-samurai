// What the picture itself does on a big beat: it bends round the blow, splits its colours, turns to ink, frosts over,
// or is cut in two. One shader over a copy of the finished frame, and it only runs while something is happening.
import * as THREE from 'three';

export type InkMode = 'night' | 'snow' | 'negative';
const MODE: Record<InkMode, number> = { night: 0, snow: 1, negative: 2 };

/** A value that jumps up on a beat and dies away on real time, so it keeps moving while the fight is frozen. */
interface Fade { v: number; rate: number }

export class Post {
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mat: THREE.ShaderMaterial;
  private tex: THREE.FramebufferTexture | null = null;
  private size = new THREE.Vector2();
  private f: Record<'shock' | 'split' | 'zoom' | 'lines' | 'frost' | 'cut' | 'gash' | 'dim', Fade> = {
    shock: { v: 0, rate: 2.1 }, split: { v: 0, rate: 4 }, zoom: { v: 0, rate: 5 }, lines: { v: 0, rate: 3 }, frost: { v: 0, rate: 0.9 }, cut: { v: 0, rate: 2.6 }, gash: { v: 0, rate: 2.2 }, dim: { v: 0, rate: 2 },
  };
  private inkLeft = 0; private sinceInk = 9; private time = 0;
  /** Fewer full-screen flashes for people who ask their system for less motion. */
  readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** Lab only: hold a value where it is. */
  hold: Partial<Record<keyof Post['f'], number>> = {};

  constructor(private renderer: THREE.WebGLRenderer) {
    this.mat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: {
        uTex: { value: null }, uC: { value: new THREE.Vector2(0.5, 0.5) }, uAspect: { value: 1.7 }, uTime: { value: 0 }, uSeed: { value: 1 },
        uShock: { value: 0 }, uSplit: { value: 0 }, uZoom: { value: 0 }, uLines: { value: 0 }, uFrost: { value: 0 }, uCut: { value: 0 }, uGash: { value: 0 }, uDim: { value: 0 },
        uAngle: { value: 0.3 }, uInk: { value: 0 }, uMode: { value: 0 }, uTint: { value: new THREE.Color('#9fdcff') },
      },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uC; uniform vec3 uTint;
        uniform float uAspect, uTime, uSeed, uShock, uSplit, uZoom, uLines, uFrost, uCut, uGash, uDim, uAngle, uInk, uMode;
        float h1(float n) { return fract(sin(n * 91.345 + uSeed) * 47453.545); }
        float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
        float fbm(vec2 p) { return noise(p) * 0.5 + noise(p * 2.1 + 7.0) * 0.28 + noise(p * 4.3 + 3.0) * 0.22; }
        // strokes that rush in from the frame: every one its own width, length and distance
        float rush(vec2 q, float amount) {
          float r = length(q), a = atan(q.y, q.x) / 6.2831853 + 0.5, s = 0.0;
          for (int k = 0; k < 3; k++) {
            float n = 13.0 + float(k) * 17.0, warp = a + 0.012 * sin(a * 37.0 + float(k) * 2.0 + uSeed), c = floor(warp * n), f = fract(warp * n) - 0.5;
            float one = h1(c + float(k) * 40.0), two = h1(c * 1.7 + 9.0), reach = 0.95 - amount * (0.25 + 0.5 * one);
            float w = (0.05 + 0.32 * two * two) * smoothstep(reach, reach + 0.75, r);
            s = max(s, step(0.45, h1(c * 3.1 + 5.0)) * smoothstep(w, w * 0.55, abs(f + (one - 0.5) * 0.4)) * step(reach, r));
          }
          return s;
        }
        // the split is all cold: a pale ghost to one side, deep blue to the other
        vec3 cold(vec2 p, vec2 o) { vec3 m = texture2D(uTex, p).rgb, a = texture2D(uTex, p + o).rgb, b = texture2D(uTex, p - o * 0.7).rgb; return vec3(min(m.r, a.r), mix(m.g, a.g, 0.5), max(m.b, b.b)); }
        void main() {
          vec2 uv = vUv, q = (uv - uC) * vec2(uAspect, 1.0);
          float r = length(q); vec2 dir = q / max(r, 1e-4) * smoothstep(0.02, 0.2, r);
          // the cut: both halves slide along the blade
          vec2 along = vec2(cos(uAngle), sin(uAngle)); float side = dot(q, vec2(-along.y, along.x)), t = dot(q, along);
          float bent = side + 0.004 * sin(t * 7.0 + uSeed);
          uv += along / vec2(uAspect, 1.0) * sign(bent) * uCut * 0.055;
          // the ring that runs out from the blow
          float age = 1.0 - uShock, ring = age * 1.7;
          float band = uShock > 0.0 ? smoothstep(0.24, 0.0, abs(r - ring)) * uShock : 0.0;
          uv -= dir / vec2(uAspect, 1.0) * band * 0.085;
          // frost bends what is behind it
          vec2 e = min(vUv, 1.0 - vUv) * vec2(uAspect, 1.0); float edge = min(e.x, e.y);
          vec2 fp = vUv * vec2(uAspect, 1.0); float vein = 1.0 - abs(fbm(fp * 4.0 + uSeed) * 2.0 - 1.0), fern = 1.0 - abs(noise(fp * vec2(11.0, 7.0) + vein * 3.0) * 2.0 - 1.0);
          float grow = (1.0 - vein) * 0.34 + (1.0 - fern) * 0.09;
          float ice = smoothstep(0.0, 0.05, uFrost * 0.27 - edge - grow * 0.62 + 0.06) * step(0.001, uFrost);
          uv += (vec2(vein, fern) - 0.5) * 0.05 * ice;
          vec3 c;
          float sp = uSplit * 0.013 + band * 0.008;
          if (uZoom > 0.01) {
            c = vec3(0.0);
            for (int i = 0; i < 6; i++) { vec2 s = uv - (uv - uC) * uZoom * 0.16 * float(i) / 6.0; c += cold(s, dir * sp); }
            c /= 6.0;
          } else c = cold(uv, dir * sp);
          c *= 1.0 - uDim * 0.75 * smoothstep(0.15, 0.9, r);
          c = mix(c, c * 0.5 + mix(vec3(0.16, 0.46, 0.74), vec3(0.93, 0.99, 1.0), smoothstep(0.55, 0.95, vein * 0.6 + fern * 0.4)) * 0.62, ice * 0.88);
          // the frame of ink: three flat values, dragged a little like a dry brush
          if (uInk > 0.0) {
            float l = dot(c, vec3(0.35, 0.5, 0.15)) + (noise(vec2(t * 9.0, side * 90.0)) - 0.5) * 0.16;
            vec3 deep = vec3(0.012, 0.025, 0.07), mid = vec3(0.09, 0.36, 0.68), pale = vec3(0.78, 0.94, 1.0);
            vec3 night = mix(deep, mix(mid, pale, smoothstep(0.5, 0.56, l)), smoothstep(0.2, 0.25, l));
            vec3 snow = mix(deep, vec3(0.94, 0.985, 1.0), smoothstep(0.24, 0.3, l));
            vec3 neg = mix(pale, mix(mid, deep, smoothstep(0.4, 0.46, l)), smoothstep(0.13, 0.18, l));
            c = mix(c, uMode < 0.5 ? night : uMode < 1.5 ? snow : neg, uInk);
          }
          float st = rush(q, clamp(uLines, 0.0, 1.0)) * smoothstep(0.0, 0.2, uLines);
          c = mix(c, uInk > 0.5 && uMode > 0.5 && uMode < 1.5 ? vec3(0.012, 0.025, 0.07) : vec3(0.93, 0.985, 1.0), st * min(1.0, 0.5 + uLines));
          // the light along the cut: a long tapering sliver, never an even line
          float reach = 1.7 * min(1.0, uGash * 3.0), w = uGash * 0.032 * max(0.0, 1.0 - pow(abs(t) / max(reach, 0.01), 1.4)) * (0.7 + 0.5 * noise(vec2(t * 6.0 + uSeed, 1.0)));
          c = mix(c, vec3(0.012, 0.03, 0.09), smoothstep(w * 2.1 + 0.001, w * 1.4, abs(bent - w * 0.4)) * step(0.001, w));
          c = mix(c, vec3(1.0), smoothstep(w, w * 0.6, abs(bent)) * step(0.001, w));
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    const tri = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    tri.frustumCulled = false;
    this.scene.add(tri);
  }

  private at(p?: THREE.Vector2 | null) { if (p) this.mat.uniforms.uC!.value.set(Math.max(0.1, Math.min(0.9, p.x)), Math.max(0.1, Math.min(0.9, p.y))); this.mat.uniforms.uSeed!.value = Math.random() * 60; }
  private up(k: keyof Post['f'], v: number, rate?: number) { const f = this.f[k]; f.v = Math.max(f.v, v); if (rate) f.rate = rate; }

  /** Plain fighting: the picture itself is left alone, so the fighters can be read. */
  plain = false;
  /** A blow: the picture bends away from it. */
  blow(p: THREE.Vector2, strength: number) { if (this.plain) return; this.at(p); this.f.shock.v = Math.min(1, 0.55 + strength * 0.45); this.up('split', strength, 4); this.up('zoom', strength * 0.8, 6); }
  lines(strength: number, rate = 3) { if (this.plain) return; this.up('lines', strength, rate); }
  frost(strength: number, rate = 0.9) { if (this.plain) return; this.up('frost', strength, rate); }
  dim(strength: number, rate = 2) { this.up('dim', strength, rate); }
  split(strength: number, rate = 4) { this.up('split', strength, rate); }
  /** Cut the picture in two along a line (radians). */
  cut(p: THREE.Vector2, angle: number, strength = 1) { if (this.plain) return; this.at(p); this.mat.uniforms.uAngle!.value = angle; this.f.cut.v = strength; this.f.gash.v = 1; }
  /** Hold the frame in ink for a moment. They never come closer together than half a second, unless the moment is the last one. */
  ink(mode: InkMode, seconds: number, always = false) {
    if (!always && (this.sinceInk < 0.55 || this.calm)) return;
    this.mat.uniforms.uMode!.value = MODE[mode]; this.inkLeft = seconds; this.sinceInk = 0;
  }
  clear() { for (const f of Object.values(this.f)) f.v = 0; this.inkLeft = 0; }

  /** `idle`: let the values run down without drawing (checks only). */
  render(dt: number, idle = false) {
    this.time += dt; this.sinceInk += dt; this.inkLeft = Math.max(0, this.inkLeft - dt);
    const u = this.mat.uniforms;
    let on = this.inkLeft > 0;
    for (const [k, f] of Object.entries(this.f) as [keyof Post['f'], Fade][]) {
      f.v = this.hold[k] ?? Math.max(0, f.v - dt * f.rate * (0.35 + f.v));
      if (f.v < 0.012) f.v = 0; else on = true;
      u['u' + k[0]!.toUpperCase() + k.slice(1)]!.value = f.v;
    }
    if (!on || idle) return;
    const r = this.renderer;
    r.getDrawingBufferSize(this.size);
    if (!this.tex || this.tex.image.width !== this.size.x || this.tex.image.height !== this.size.y) {
      this.tex?.dispose();
      this.tex = new THREE.FramebufferTexture(this.size.x, this.size.y);
      this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
      u.uTex!.value = this.tex;
    }
    r.copyFramebufferToTexture(this.tex);
    u.uAspect!.value = this.size.x / this.size.y; u.uTime!.value = this.time; u.uInk!.value = this.inkLeft > 0 ? 1 : 0;
    const auto = r.autoClear; r.autoClear = false;
    r.render(this.scene, this.cam);
    r.autoClear = auto;
  }

  /** Build the shader and the copy before the first blow, so the first one does not stutter. */
  warm() { this.f.split.v = 0.02; this.render(0); this.clear(); }
}
