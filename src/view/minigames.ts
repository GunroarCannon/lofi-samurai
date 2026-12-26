// What the three small games look and sound like. The rules are in sim/games.ts; this reads their events, the same way the
// fight does. Everything is drawn with the stage, the fighters and the effects that are already there.
import * as THREE from 'three';
import { KEPT } from './brush';
import { ATK, SPC } from '../sim/input';
import { createGame } from '../sim/game';
import { ROSTER } from '../sim/moves';
import { Beat, CutGame, GAMES, GameId, IceGame, Play, RIVALS, newGame } from '../sim/games';
import type { Lab } from './main';

const V = (x: number, y: number, z = 0.1) => new THREE.Vector3(x, y, z);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

function skin(draw: (x: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; draw(c.getContext('2d', KEPT)!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshLambertMaterial({ map: t });
}
const INK = new THREE.MeshBasicMaterial({ color: '#05080f', side: THREE.BackSide });
/** Half a fruit, flat side facing +z. */
function half(rind: THREE.Material, flesh: THREE.Material) {
  const g = new THREE.Group(), dome = new THREE.SphereGeometry(0.27, 22, 14, 0, Math.PI);
  const line = new THREE.Mesh(new THREE.SphereGeometry(0.292, 22, 14, 0, Math.PI), INK), cap = new THREE.Mesh(new THREE.CircleGeometry(0.27, 26), flesh);
  cap.rotation.y = Math.PI; g.add(new THREE.Mesh(dome, rind), line, cap); return g;
}
interface Bit { o: THREE.Object3D; v: THREE.Vector3; w: THREE.Vector3; life: number }

export class MiniGame {
  readonly play: Play; private group = new THREE.Group(); private held = 0; private bits: Bit[] = []; private flying = new Map<number, THREE.Object3D>();
  private ice: THREE.Group | null = null; private iceMat: THREE.ShaderMaterial | null = null; private card; private done = false; private spare: THREE.BufferGeometry[] = [];
  private mats;
  /** Where Lofi stands. */
  private x = -1.9;
  constructor(private l: Lab, readonly id: GameId, private end: (score: number) => void) {
    this.play = newGame(id, (Date.now() & 0xffff) + 1);
    this.mats = {
      melon: skin((x) => { x.fillStyle = '#2f8a4a'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#17532c'; for (let i = 0; i < 9; i++) { x.beginPath(); for (let y = 0; y <= 128; y += 8) x.lineTo(i * 28.4 + 7 * Math.sin(y * 0.19 + i), y); for (let y = 128; y >= 0; y -= 8) x.lineTo(i * 28.4 + 11 + 7 * Math.sin(y * 0.23 + i * 2), y); x.fill(); } }),
      peach: skin((x) => { const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#ff7a4a'); g.addColorStop(1, '#ffc06a'); x.fillStyle = g; x.fillRect(0, 0, 256, 128); }),
      red: new THREE.MeshLambertMaterial({ color: '#f2495a' }), yellow: new THREE.MeshLambertMaterial({ color: '#ffe2a0' }), bomb: new THREE.MeshLambertMaterial({ color: '#1b1f2a' }), fuse: new THREE.MeshBasicMaterial({ color: '#ff7a2a' }),
    };
    const { hud, stage, sound } = l;
    hud.poster(false); l.setPaper(false);
    this.card = hud.play(GAMES[id].name, id === 'ice');
    sound.music('goofy');
    if (id === 'draw') { stage.go('gate'); this.stand(RIVALS[0][0]); }
    else {
      l.game = createGame('lofi', 'fud'); const p = l.game.f[0]; if (id === 'ice') this.x = -0.95; p.x = this.x * 1000; p.facing = 1; l.showOnly([0]);
      stage.go(id === 'cut' ? 'market' : 'lake'); if (id === 'ice') this.newBlock();
    }
    l.scene.add(this.group);
  }

  /** What the camera frames. */
  view() { return this.id === 'cut' ? { x: 0.6, y: 1.15, z: 5.6, lookY: 1.12, rate: 9, fov: 36 } : this.id === 'ice' ? { x: 0.25, y: 1.0, z: 4.3, lookY: 1.05, rate: 9, fov: 36 } : { x: 0, y: 0.95, z: 5.6, lookY: 1.1, rate: 9, fov: 36 }; }

  private stand(foe: string) { const { l } = this; l.game = createGame('lofi', foe); l.game.f[0].x = -1500; l.game.f[1].x = 1500; l.showOnly([0, 1]); }

  tick(mask: number) {
    const now = mask & ~this.held; this.held = mask; const g = this.play; if (this.done) return;
    g.tick(!!(now & ATK), !!(now & SPC) && !(now & ATK));
    for (const e of g.events) this.on(e);
    this.card.set(g.score, g.lives, g.left === null ? null : Math.ceil(g.left / 60));
    if (g instanceof IceGame) this.card.mark(g.mark, g.crack, g.wide);
    if (g instanceof CutGame) for (const o of g.things) { const m = this.flying.get(o.n); if (m) { m.position.set(this.x + o.x, this.tall(o.high) + 0.05 * Math.sin(o.x * 3), 0.1); m.rotation.z = o.x * 1.4; if (o.bomb && Math.random() < 0.5) this.l.fx.emit(m.position.clone().add(V(0, 0.34, 0)), 1, new THREE.Color('#ffb04a'), 1.4, 0.12, 0.3, 2); } }
    if (g.over) this.finish();
  }
  private tall(high: boolean) { return high ? 1.62 : 0.46; }

  private on(e: Beat) {
    const { fx, sound, director, post, pose } = this.l;
    switch (this.id + e.type) {
      case 'cutthrow': {
        const o = new THREE.Group();
        if (e.bomb) { o.add(new THREE.Mesh(new THREE.SphereGeometry(0.27, 22, 14), this.mats.bomb), new THREE.Mesh(new THREE.SphereGeometry(0.31, 22, 14), new THREE.MeshBasicMaterial({ color: '#ff5a2a', side: THREE.BackSide }))); const f = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.16, 8), this.mats.fuse); f.position.y = 0.32; o.add(f); }
        else { const m = e.n! % 3 === 2, a = half(m ? this.mats.peach : this.mats.melon, m ? this.mats.yellow : this.mats.red), b = half(m ? this.mats.peach : this.mats.melon, m ? this.mats.yellow : this.mats.red); b.rotation.y = Math.PI; o.add(a, b); }
        this.group.add(o); this.flying.set(e.n!, o); sound.play('swing', { vol: 0.35, rate: e.bomb ? 0.6 : 1.3, pan: 0.6 }); break;
      }
      case 'cutcut': case 'cutmiss': {
        pose(0, e.high ? (this.play.score % 2 ? '5J' : '5JJ') : '2J'); this.skip(e.high ? 4 : 5); sound.swing(false);
        if (e.type === 'miss') break;
        const at = V(this.x + e.x!, this.tall(e.high!)), o = this.flying.get(e.n!)!; this.flying.delete(e.n!); this.group.remove(o);
        [...o.children].forEach((c, i) => { c.position.copy(at); this.group.add(c); this.bits.push({ o: c, v: V(rnd(1, 3.4), rnd(1.5, 4.5) - i * 2, i ? -1.4 : 1.6), w: V(rnd(-7, 7), rnd(-5, 5), rnd(-8, 8)), life: 1.1 }); });
        const juice = e.n! % 3 === 2 ? '#ffc060' : '#ff5a6a', streak = (this.play as CutGame).streak;
        fx.emit(at, 26, new THREE.Color(juice), 6, 0.17, 0.6, 9, 1.2, 0.8, 0.3); fx.ink('slash', at, 3.4, 0.6, e.high ? 0.25 : -0.12, 0.2, '#ffffff'); fx.ink('splash', at, 1.1, 1.1, rnd(0, 6), 0.3, juice);
        sound.play('cut', { vol: 0.9, rate: 1 + Math.min(12, streak) * 0.04 }); sound.play('water', { vol: 0.35, rate: 1.6 }); director.shake(0.22); if (streak && streak % 10 === 0) { this.card.call(`${streak} IN A ROW`); sound.rank(3); }
        break;
      }
      case 'cutbomb': case 'cuthurt': {
        const o = this.flying.get(e.n!); if (o) this.group.remove(o); this.flying.delete(e.n!); const at = V(this.x + Math.max(0.2, e.x!), this.tall(!!e.high));
        if (e.type === 'bomb') { fx.columns('fire', at.x, 1, 3, 1, 1.8, 0.4); post.blow(this.l.onScreen(at), 1); sound.fire(1); sound.quake(); } else { fx.ink('splash', at, 2.2, 2.2, rnd(0, 6), 0.4, '#ff5a6a'); sound.play('punch', { vol: 1 }); sound.play('water', { vol: 0.8 }); }
        director.shake(0.8); this.l.viewOf(0).hitFlash(1); this.l.viewOf(0).bend(0.8); this.card.hurt(); break;
      }
      case 'cutdodge': { const o = this.flying.get(e.n!); this.flying.delete(e.n!); if (o) this.bits.push({ o, v: V(-6, -1, 0), w: V(0, 0, 6), life: 0.8 }); sound.play('swing', { vol: 0.3, rate: 0.7 }); break; }

      case 'icemiss': pose(0, '5J'); this.skip(4); sound.guard(false); director.shake(0.5); fx.block(V(0.25, 1), 1); this.card.hurt(); break;
      case 'icecrack': case 'icebreak': {
        const broke = e.type === 'break'; pose(0, broke ? '5K' : '5JJ'); this.skip(broke ? 12 : 5);
        const at = V(0.75, 1.05); fx.ink('slash', at, broke ? 6 : 3.6, broke ? 1 : 0.6, rnd(-0.7, 0.7), 0.3, '#ffffff'); fx.frost(at, broke ? 50 : 20); sound.play('cut', { vol: 0.8 }); sound.ice(1, broke ? 0.7 : 1.2); director.shake(broke ? 0.9 : 0.45);
        if (this.iceMat) this.iceMat.uniforms.uHurt!.value = 1;
        if (!broke) break;
        sound.slam(1, 0.8); post.blow(this.l.onScreen(at), 0.8); director.kick({ z: -0.5, roll: rnd(-0.04, 0.04) }); fx.cracks(0.9, 6); if (e.bomb) { this.card.call('CLEAN'); post.cut(this.l.onScreen(at), rnd(-1, 1), 0.7); }
        if (this.ice) { this.group.remove(this.ice); this.ice = null; }
        for (let i = 0; i < 26; i++) { const s = rnd(0.08, 0.34), geo = new THREE.TetrahedronGeometry(s), m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: i % 3 ? '#9fdcf5' : '#ecfaff', flatShading: true })); this.spare.push(geo); m.position.set(0.9 + rnd(-0.6, 0.6), rnd(0.2, 1.9), rnd(-0.4, 0.4)); this.group.add(m); this.bits.push({ o: m, v: V(rnd(0.5, 6), rnd(1, 6), rnd(-2, 3)), w: V(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)), life: 1.2 }); }
        this.l.later(0.42, () => { if (!this.done) this.newBlock(); });
        break;
      }

      case 'drawface': this.stand(RIVALS[e.n!]![0]); sound.play('dash', { vol: 0.5, rate: 0.5 }); this.card.call(ROSTER[RIVALS[e.n!]![0]]!.name); this.l.director.play([{ eye: [0, 0.2, 7], eye2: [0, -0.2, 5.6], look: [0, 1.1, 0], look2: [0, 1.1, 0], fov: 36, secs: 0.9, ease: 'out' }], 0, 1); break;
      // something moves, but it is not the signal
      case 'drawtrick':
        if (e.n === 0) { sound.play('step', { vol: 0.8, rate: 0.6 }); fx.dust(V(1.5, 0.05), 14, 0); this.l.viewOf(1).bend(0.9); }
        // the hand goes to the weapon, and stays there
        else if (e.n === 1) { pose(1, '5J', 3); sound.play('blade', { vol: 0.7, rate: 1.2, pan: 0.3 }); this.l.later(0.32, () => { if (!this.done && this.l.posing(1)?.hold === 3) this.l.unpose(1); }); }
        else { this.card.signal(true, '?'); sound.play('chime', { vol: 0.7, rate: 0.8 }); director.shake(0.15); this.l.later(0.34, () => this.card.signal(false, '?')); }
        break;
      case 'drawsignal': this.card.signal(true); sound.bell(1); sound.slam(1, 1.4); director.kick({ z: -0.4 }); director.shake(0.3); break;
      case 'drawearly': this.card.signal(false); this.card.call('TOO EARLY'); this.strike(1); this.card.hurt(); break;
      case 'drawlost': this.card.signal(false); this.card.call('TOO SLOW'); this.strike(1); this.card.hurt(); break;
      case 'drawwon': this.card.signal(false); this.card.call(`${e.ms} MS`); this.strike(0); break;
    }
  }
  /** One cut, both on the other side of it, and then the loser drops. */
  private strike(who: 0 | 1) {
    const { fx, sound, director, post, pose, silhouette, game, viewOf } = this.l, d = who ? -1 : 1;
    [game.f[0].x, game.f[1].x] = who ? [-1500, -2300] : [2300, 1500];
    if (who) game.f[1].facing = -1;
    pose(who, '5J'); this.skip(9, who); silhouette(0.75, '#d8431c', true);
    fx.ink('slash', V(0.4 * d, 1.1, 0.3), 11, 1.1, 0.05 * d, 0.45, '#ffffff'); post.cut(new THREE.Vector2(0.5, 0.5), 0.06, 1); sound.play('cut', { vol: 1, rate: 0.8 }); sound.clash(); director.shake(0.7);
    this.l.later(0.75, () => { if (this.done) return; const v = viewOf(1 - who); v.hitFlash(1); v.bend(0.55); fx.hit(V(who ? -1.5 : 1.5, 1), '#ffffff', true, d); sound.hit(true); director.shake(0.9); });
  }
  /** Start a swing where the blade is already moving: a press has to show at once. */
  private skip(frame: number, i = 0) { const s = this.l.posing(i); if (s) s.frame = frame; }

  private newBlock() {
    if (this.ice) this.group.remove(this.ice);
    const g = new THREE.Group(), geo = new THREE.BoxGeometry(1.15, 1.95, 0.9, 6, 9, 5), p = geo.attributes.position!; this.spare.push(geo);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = Math.sin(x * 9 + y * 5) * Math.cos(z * 7 - y * 6); p.setXYZ(i, x * (1 + n * 0.09), y, z * (1 + n * 0.12)); }
    geo.computeVertexNormals();
    this.iceMat = new THREE.ShaderMaterial({
      uniforms: { uHurt: { value: 0 }, uSeed: { value: Math.random() * 30 } },
      vertexShader: 'varying vec3 vN, vP; void main() { vN = normalize(normalMatrix * normal); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vN, vP; uniform float uHurt, uSeed;
        vec2 h(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5); }
        float crack(vec2 p) { vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); float d = length(g + h(i + g) - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; }
        void main() {
          vec3 n = normalize(vN); float l = n.y * 0.5 + n.x * 0.35 + 0.45, rim = pow(1.0 - abs(n.z), 2.0);
          vec3 c = mix(vec3(0.05, 0.22, 0.36), vec3(0.24, 0.58, 0.78), step(0.42, l)); c = mix(c, vec3(0.72, 0.93, 1.0), step(0.78, l));
          // what is inside it, seen through
          c = mix(c, vec3(0.55, 0.85, 0.96), smoothstep(0.05, 0.0, abs(fract(vP.x * 0.9 + vP.y * 0.6 + uSeed) - 0.5) - 0.03) * 0.6); c += rim * 0.35;
          c = mix(c, vec3(1.0), smoothstep(0.07, 0.03, crack(vP.xy * 3.2 + uSeed)) * uHurt);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const line = new THREE.Mesh(geo, INK); line.scale.set(1.06, 1.035, 1.08); g.add(new THREE.Mesh(geo, this.iceMat), line); g.position.set(0.95, 4.4, 0); this.group.add(g); this.ice = g;
    this.l.sound.play('dash', { vol: 0.5, rate: 0.6 });
  }

  /** Runs with the picture: things in the air, and the next block coming down. */
  draw(dt: number) {
    for (const b of [...this.bits]) { b.life -= dt; b.v.y -= 14 * dt; b.o.position.addScaledVector(b.v, dt); b.o.rotation.x += b.w.x * dt; b.o.rotation.y += b.w.y * dt; b.o.rotation.z += b.w.z * dt; if (b.o.position.y < 0.08 && b.v.y < 0) { b.v.y *= -0.35; b.v.x *= 0.6; } b.o.scale.setScalar(Math.min(1, b.life * 4)); if (b.life <= 0) { this.group.remove(b.o); this.bits.splice(this.bits.indexOf(b), 1); } }
    if (this.ice && this.ice.position.y > 0.98) { this.ice.position.y = Math.max(0.98, this.ice.position.y - dt * 17); if (this.ice.position.y === 0.98) { this.l.sound.slam(0.9, 0.7); this.l.director.shake(0.4); this.l.fx.dust(V(0.95, 0.05), 18, 0); } }
  }
  private finish() {
    this.done = true; this.l.sound.ko(); this.l.director.shake(0.6); this.card.call('DONE');
    this.l.later(1.3, () => this.end(this.play.score));
  }
  dispose() { this.done = true; this.l.scene.remove(this.group); for (const g of this.spare) g.dispose(); }
}
