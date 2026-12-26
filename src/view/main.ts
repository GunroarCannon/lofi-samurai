// The game loop: a fixed 60 Hz sim, drawn as often as the screen allows. The sim's events drive effects, camera, HUD and sound.
import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import './ui.css';
import { Drill, PARTNER, partner } from '../dojo';
import { Lesson, STEPS } from '../lesson';
import { SEEN, CpuBrain, cpuInput, newBrain } from '../sim/cpu';
import { Fighter, Game, GameEvent, QTE_BEAT, STAGE_HALF, WAY_OUT, createGame, moveOf, step } from '../sim/game';
import { ATK } from '../sim/input';
import { ROSTER, moveLength } from '../sim/moves';
import { GAMES, GameId, RIVALS } from '../sim/games';
import { BoardId, loadScores, rank, sendScore } from '../net/scores';
import { Link, asCode, newCode } from '../net/link';
import { openLobby } from '../net/lobby';
import { Lockstep, print as fingerprint } from '../net/lockstep';
import { FAUCET, PurseError, brief, connect, disconnect, isAddress, kept, plainName, prepare, wallets } from '../net/purse';
import { Memory, ghostLevel, learn, loadLocal, loadWalrus, saveLocal, saveWalrus } from '../net/memory';
import { canKeep, install, isInstalled, isWhole, listen, onInstalled, save, way } from '../offline';
import { Line, STORY } from '../story';
import { Sound, type Cry, type TuneName } from './audio';
import { Backdrop } from './backdrop';
import { P, canvas as sheet } from './brush';
import { BLOW_SHOTS, Director, Follow, KO_SHOTS, PARRY_SHOT, WIN_SHOTS, DANCE_SHOTS } from './camera';
import { Controls } from './controls';
import { clock as playedFor, count, readStats, short } from '../stats';
import { Edges, ROPE } from './edge';
import { Exit } from './exit';
import { Capsule, Pillow } from './setpieces';
import { Picture } from './picture';
import { Pyre } from './pyre';
import { Actor, DummyView } from './dummy';
import { FighterView, LOOKS, isTwin, toneOf } from './fighter';
import { NINE } from './dance';
import { both } from './pads';
import { MiniGame } from './minigames';
import { HOME, PLACES } from './places';
import { PRINT, burst } from './print';
import { Act, ENDING, IGNITE, LEAVING, MARKET, OPENING, PROLOGUE, SINKING, Scene } from './scenes';
import { Effects, SlashTrail, StageWord, twinTone } from './fx';
import { Hud, Item, TOUCH, TRAITS, TWIN, spell } from './hud';
import { inkLogo } from './logo';
import { tipFor } from '../tips';
import { Post } from './post';
import { Select } from './select';
import { Stage } from './stage';
import { rocketModel } from './toys';
import { Staging } from './staging';
import { candleModel } from './ticker';
import { SKY, SNOW, Wipe, WipeKind } from './wipe';

const BASE = import.meta.env.BASE_URL;
const CAST = ['lofi', 'fud', 'blub', 'sudeng', 'walrus', 'blast', 'bear', 'tryhard'] as const;
/** The same body in another temper. They turn up in the story; nobody can choose them. */
const FORMS: Record<string, string> = { fud: 'fomo', blub: 'deep', sudeng: 'lava', walrus: 'backup', tryhard: 'harder' };
const STEP = 1 / 60;
type Mode = 'ready' | 'where' | 'play' | 'wall' | 'rite' | 'loading' | 'title' | 'menu' | 'pick' | 'talk' | 'vs' | 'fight' | 'result' | 'end' | 'lab';
/** One fight and what it is for. */
interface Bout { kind: 'versus' | 'story' | 'lesson' | 'dojo' | 'demo' | 'arcade' | 'local' | 'online'; seed?: number; you: string; foe: string; level: number; bars?: number; ghost?: boolean; chapter?: number; /** Both are alight from the first moment. */ ablaze?: boolean; /** Full aura, agreed on over the network. */ glow?: boolean; /** Where, when it is not at the rival's own place. */ place?: string; then?: () => void }

const params = new URLSearchParams(location.search);
/** ?demo: the CPU plays both sides, straight into the fight. /dev or ?dev: the lab. */
const DEMO = params.has('demo'), LAB = params.has('dev') || /\/dev\/?$/.test(location.pathname);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.domElement.className = 'stage';
/** Pixels per screen pixel. It steps down by itself when frames come late. */
let sharp = Math.min(devicePixelRatio, 1.5);
renderer.setPixelRatio(sharp);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 900);
const stage = new Stage(scene);
const openSky = scene.background;
const fx = new Effects(); scene.add(fx.group);
/** What the end of each place sounds like when somebody runs into it. */
const END_SOUND: Record<string, [Parameters<typeof sound.play>[0], number, number]> = { river: ['swish', 0.5, 0.7], road: ['wood', 0.45, 0.8], market: ['swish', 0.45, 0.9], bamboo: ['wood', 0.4, 1.35], lake: ['ice', 0.4, 1.1], cave: ['steel', 0.35, 0.6], gate: ['fire', 0.45, 0.9] };
const edges = new Edges(), exit = new Exit(); stage.group.add(edges.group); scene.add(exit.group);
/** The ice and the pillow of the story. */
const capsule = new Capsule(), pillow = new Pillow(), picture = new Picture(), pyre = new Pyre(); scene.add(capsule.group, pillow.mesh, picture.group, pyre.group);
/** How black each of them is in a scene that is not black: a shape in front of a fire (0 to 1). */
const veil: [number, number] = [0, 0];
const backdrop = new Backdrop(); scene.add(backdrop.mesh);
const post = new Post(renderer);
const director = new Director(camera);
const sound = new Sound(BASE);
const hud = new Hud();
const controls = new Controls();
const words = [new StageWord(), new StageWord(), new StageWord()];
for (const w of words) scene.add(w.mesh);

const views = new Map<string, Actor>();
const trails = new Map<string, SlashTrail>();
const shadows: THREE.Mesh[] = [];
const viewOf = (i: number) => views.get(game.f[i as 0 | 1]!.char + i)!;

let mode: Mode = 'loading';
let game: Game = createGame('lofi', 'fud');
let bout: Bout = { kind: 'versus', you: 'lofi', foe: 'fud', level: 4 };
/** Which side is yours. Only the guest of a room stands on the right. */
let you: 0 | 1 = 0;
let brains: CpuBrain[] = [newBrain(5), newBrain(4)];
let lesson: Lesson | null = null;
let advance = false, acc = 0, clock = 0, bestCombo = 0;
/** Slow motion: seconds left, and how slow. */
let slow = 0, slowRate = 0.28;
/** Seconds the fight stays a frame of silhouettes on one flat colour. */
let print = 0, sincePrint = 9;
const printColor = new THREE.Color(SKY);
let posterOn = false, paused = false, stopped = false, sinceShot = 9, screenAge = 0;
const strode = [0, 0];

/** Small things kept on this device. */
const keep = { get: (k: string) => { try { return localStorage.getItem(`lofi-samurai.${k}`); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(`lofi-samurai.${k}`, v); } catch { /* private window */ } } };
let memory: Memory = loadLocal();
/** Someone else's way of fighting, opened from a link. */
let ghost: Memory | null = null;
const ghostId = params.get('ghost');
if (ghostId) loadWalrus(ghostId).then((m) => { ghost = m; if (mode === 'menu') toMenu(); }).catch(() => { /* offline: no ghost today */ });

const narrow = () => Math.max(1, 1.55 / camera.aspect);
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); addEventListener('resize', () => hud.fit()); addEventListener('orientationchange', () => setTimeout(resize, 250)); resize();

/** The picture on screen right now, for transitions that break it. */
function grab() { draw(); const [c, x] = sheet(renderer.domElement.width, renderer.domElement.height); x.drawImage(renderer.domElement, 0, 0); return c; }
const wipe = new Wipe(grab);
const WIPE_SOUND: Record<WipeKind, () => void> = {
  cut: () => { sound.swing(true); sound.play('steel', { vol: 0.8, rate: 1.4 }); }, shatter: () => sound.ice(1, 0.8),
  brush: () => { sound.swing(true); sound.play('swing', { vol: 0.5, rate: 0.7, delay: 0.12 }); sound.play('swing', { vol: 0.5, rate: 0.8, delay: 0.6 }); }, dive: () => { sound.play('dash', { vol: 0.9, rate: 0.8 }); sound.slam(0.8, 0.7); },
};
function go(kind: WipeKind, swap: () => void, at?: P) { if (wipe.busy) return; WIPE_SOUND[kind](); controls.reset(); advance = false; wipe.run(kind, () => { swap(); controls.reset(); advance = false; screenAge = 0; }, at); }

function setPaper(on: boolean, color = SKY) {
  if (on) printColor.set(color);
  if (on === posterOn && !on) return;
  posterOn = on;
  stage.group.visible = !on;
  scene.background = on ? printColor : openSky;
  for (const s of shadows) s.visible = !on;
}
/** Hold the fight as black figures on one colour. Kept rare: at least half a second apart. */
function silhouette(seconds: number, color = SKY, always = false) { if (!always && (sincePrint < 0.55 || post.calm)) return; print = seconds; sincePrint = 0; printColor.set(color); }

function makeShadow() {
  const [c, x] = sheet(64, 64), g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(6,8,12,.9)'); g.addColorStop(0.5, 'rgba(6,8,12,.5)'); g.addColorStop(1, 'rgba(6,8,12,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.9), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.012; m.renderOrder = 1;
  scene.add(m);
  return m;
}

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
/** Fighters come in one by one: the first two before the title, the rest while nobody is looking. */
const arriving = new Map<string, Promise<void>>(), here = new Set<string>();
function ensure(id: string): Promise<void> {
  let p = arriving.get(id);
  if (!p) { p = fetchFighter(id).then(() => { here.add(id); void sound.throat(LOOKS[id]?.body ?? id); if (mode !== 'loading' && game.f.some((f) => f.char === id)) showOnly(shown); }); arriving.set(id, p); }
  return p;
}
const bodies = new Map<string, Promise<[GLTF, ConstructorParameters<typeof FighterView>[2]]>>();
/** The model and motions a fighter wears; second forms wear someone else's. */
function bodyOf(id: string) {
  const file = LOOKS[id]!.body ?? id; let p = bodies.get(file);
  // the file may come in at any time; taking it apart is what holds up the picture
  if (!p) { p = Promise.all([fetch(`${BASE}fighters/${file}.glb`).then((r) => { if (!r.ok) throw new Error(file); return r.arrayBuffer(); }).then(async (b) => { await calm(); return loader.parseAsync(b, `${BASE}fighters/`); }).then(TOUCH ? lighter : (g) => g), fetch(`${BASE}fighters/${file}.json`).then((q) => q.json())]); bodies.set(file, p); }
  return p;
}
/** A phone has little memory for pictures and a small screen: half the size is a quarter of the memory. */
function lighter(g: GLTF) {
  const seen = new Map<THREE.Texture, THREE.Texture>();
  g.scene.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (!m?.map) return;
    const was = m.map, img = was.image as ImageBitmap; if (img.width <= 1024) return;
    let t = seen.get(was);
    if (!t) { const [c, x] = sheet(1024, 1024); x.drawImage(img, 0, 0, 1024, 1024); t = was.clone(); t.source = new THREE.TextureSource(c); t.needsUpdate = true; seen.set(was, t); img.close?.(); was.dispose(); }
    m.map = t;
  });
  return g;
}
async function fetchFighter(id: string) {
  const made: Actor[] = [];
  if (id === 'dummy') { const g = await loader.loadAsync(`${BASE}props/dummy.glb`); made.push(new DummyView(g), new DummyView(g)); }
  else {
    const [gltf, clips] = await bodyOf(id);
    // one body for each side, so anyone can meet a copy of themselves
    for (const _ of [0, 1]) { void _; await calm(); const v = new FighterView(gltf, id, clips); await v.arm(loader, BASE); if (v.wave) scene.add(v.wave.mesh); made.push(v); }
  }
  await calm();
  made.forEach((v, slot) => {
    const k = id + slot, t = new SlashTrail(LOOKS[id]!.trail);
    views.set(k, v); trails.set(k, t); scene.add(v.root, v.ghosts.group, t.mesh); v.root.visible = false; if (v instanceof FighterView && v.wave) v.wave.mesh.visible = false;
  });
  portrait(id);
}
/** Heavy work waits until no fight is on, and until the logo has been painted. */
async function calm() { while (mode === 'fight' || (mode === 'title' && !!opening && !opening.done())) await new Promise((r) => setTimeout(r, 400)); await new Promise((r) => setTimeout(r)); }
/** Run this once these fighters are in, with the loading ring up if they are late. */
function withThem(ids: string[], then: () => void) {
  if (ids.every((i) => here.has(i))) { then(); return; }
  blank(); mode = 'loading'; const p = hud.loading(); p(0.3);
  void Promise.all(ids.map(ensure)).then(() => { p(1); then(); }).catch(() => hud.error('Loading failed. Reload the page.'));
}

async function load() {
  const progress = hud.loading();
  let done = 0;
  const tick = () => progress(++done / 6);
  await Promise.all([
    Promise.all([document.fonts.load('40px Anton'), document.fonts.load('600 40px "Barlow Condensed"')]).then(tick),
    sound.load().then(tick),
    fx.load(loader, BASE, ['katana', 'cane', 'hammer', 'trident', 'glove']).then(() => { fx.solid('rocket', () => rocketModel(0.006), 5); fx.solid('candle', candleModel, 5); }).then(tick),
    stage.props(loader, BASE).then(tick),
    ensure('lofi').then(tick), ensure('fud').then(tick),
  ]);
  shadows.push(makeShadow(), makeShadow());
  // everything is drawn once while the loading screen covers it, so nothing is built in the middle of a fight
  fx.warm(true); staging.warm(true); backdrop.show(true); capsule.set(0); pillow.put(0, 1, 0); edges.update(0.016, 'shrine', true, [], () => {}); for (const v of views.values()) { v.ghosts.warm(true); v.root.visible = true; } for (const t of trails.values()) t.mesh.visible = true;
  for (const place of [...Object.keys(PLACES).filter((p) => p !== 'shrine'), 'shrine']) { stage.go(place); renderer.compile(scene, camera); }
  await renderer.compileAsync(scene, camera);
  renderer.render(scene, camera);
  capsule.clear(); pillow.clear(); fx.warm(false); staging.warm(false); backdrop.show(false); for (const v of views.values()) v.ghosts.warm(false); for (const t of trails.values()) t.mesh.visible = false;
  post.warm();
}
/** A phone only takes the second forms when they are really met. */
async function loadTheRest() { for (const id of ['dummy', 'blub', 'sudeng', 'walrus', 'blast', 'bear', 'tryhard', ...(TOUCH ? [] : Object.values(FORMS))]) { try { await calm(); await ensure(id); } catch (e) { console.error(id, e); } } }

/** A close picture of one fighter, taken off screen: the whole head, its middle at [across, down] of the picture, looking `turn` radians to the right. */
function still(i: number, w: number, h: number, room: number, at: [number, number], turn = 0.6, page: string | null = null) {
  const c0 = new THREE.Vector3(), cam = new THREE.PerspectiveCamera(30, camera.aspect, 0.05, 900), v = viewOf(i), p = game.f[i as 0 | 1]!, k = LOOKS[p.char]!.head, was = shown;
  showOnly([i]); v.ink(0, 0); if (v instanceof FighterView) v.twin(isTwin(game.f, i));
  for (let n = 0; n < 16; n++) v.sync(p, 0.05, false);
  v.turnFace(turn); v.skull(c0);
  cam.position.set(c0.x, c0.y - 0.04, c0.z + k * 2.65 * room); cam.lookAt(c0);
  // printed: flat colour and dots, on rays of ink that come out from behind the head
  const back = page ? burst(page, i * 7 + 3) : null, air = stage.air.visible, ground = stage.group.visible;
  if (back) { PRINT.uPrint.value = 1; PRINT.uDot.value = renderer.domElement.height / 92; back.position.copy(c0).add(v3.set(0, 0, -2.2)); back.lookAt(cam.position); scene.add(back); stage.air.visible = stage.group.visible = false; }
  renderer.render(scene, cam);
  if (back) { PRINT.uPrint.value = 0; scene.remove(back); back.geometry.dispose(); back.material.dispose(); stage.air.visible = air; stage.group.visible = ground; }
  const [c, x] = sheet(w, h), H = renderer.domElement.height, W = renderer.domElement.width, s = Math.min(W / w, H / h) * 0.94;
  const sx = Math.max(0, Math.min(W - w * s, W / 2 - at[0] * w * s)), sy = Math.max(0, Math.min(H - h * s, H / 2 - at[1] * h * s));
  x.drawImage(renderer.domElement, sx, sy, w * s, h * s, 0, 0, w, h);
  showOnly(was);
  return c;
}
/** The face beside the health bar. Whatever is on screen is put back before anyone can see it. */
/** Fighters who came in while a fight was on: taking their picture then would put out everybody's aura and give back lost helmets. */
const unseen = new Set<string>();
function portrait(id: string, now = false, twin = false) {
  if (!now && mode === 'fight') { unseen.add(id); return; }
  const g = game, was = shown, paper = posterOn, tone = '#' + printColor.getHexString(), far = backdrop.mesh.visible, pic = picture.aside(true), ice = capsule.group.visible, soft = pillow.mesh.visible; capsule.group.visible = pillow.mesh.visible = false;
  const place = stage.place; if (place !== 'shrine') stage.go('shrine'); // everybody in the same light
  backdrop.show(false); setPaper(true, LOOKS[id]!.element === 'fire' ? '#d8431c' : '#2f97dd');
  game = createGame(id, twin ? id : id === 'fud' ? 'lofi' : 'fud'); game.f[0].x = game.f[1].x = 0; game.f[1].facing = 1;
  hud.faces[twin ? id + TWIN : id] = still(twin ? 1 : 0, 320, 320, 1.15, [0.5, 0.5]).toDataURL('image/webp', 0.9);
  if (place !== 'shrine') stage.go(place);
  game = g; if (paper) setPaper(true, tone); else setPaper(false); if (far) backdrop.show(true); showOnly(was); if (pic) picture.aside(false); capsule.group.visible = ice; pillow.mesh.visible = soft; picking?.page.faces();
}

/** Two of the same are about to stand there: the second one gets a picture in the other colours. */
function twinFace(a: string, b: string) { if (a === b && a !== 'dummy' && !hud.faces[a + TWIN] && views.has(a + '1') && here.has(a)) portrait(a, true, true); }

let shown: number[] = [];
function showOnly(sides: number[]) {
  shown = sides;
  const on = new Set(sides.map((i) => game.f[i as 0 | 1]!.char + i));
  for (const [k, v] of views) { v.root.visible = on.has(k); v.ghosts.clear(); if (v instanceof FighterView && v.wave) v.wave.mesh.visible = on.has(k); v.depth = 0; v.poster(0); if (v instanceof FighterView) { v.heading = null; v.shut = false; v.hat?.wear(); v.blaze = 0; v.lit = false; v.stroll = v.afoot = false; v.gait = null; v.whirl = 0; v.hair?.settle(); } if (!on.has(k)) trails.get(k)!.mesh.visible = false; }
}
/** Looking for a stranger, on the page for two players. Any other page ends it. */
let looking: (() => void) | null = null;
/** A stranger has been found and the question is up: the answer. */
let spar: ((yes: boolean) => void) | null = null;
function blank() { looking?.(); looking = null; acting?.quiet(); acting = null; staging.clear(); picture.clear(); pyre.clear(); veil[0] = veil[1] = 0; capsule.clear(); pillow.clear(); director.plain = post.plain = false; backdrop.show(false); hud.close(); hud.lesson(null); hud.showFight(false); for (const w of words) w.mesh.visible = false; fx.clear(); post.clear(); director.stop(); timers.length = 0; show[0] = show[1] = null; lesson = null; slow = print = 0; paused = black = controls.two = false; hud.wait(''); hud.hold(''); picking = null; playing?.dispose(); playing = null; document.body.classList.remove('playing'); for (const id of [...unseen]) { unseen.delete(id); portrait(id, true); } }

// ---------------------------------------------------------------- screens
/** Everyone on this page is a black shape. */
let black = false;
let opening: { done: () => boolean; skip: () => void; dark: () => boolean } | null = null;
/** How a poster is framed: the face on the crossing of the right and upper third lines. */
function thirds(dist: number, fov: number, face: number) { const hh = dist * Math.tan((fov * Math.PI) / 360), wide = camera.aspect > 1.15; return { x: wide ? (hh * camera.aspect) / 3 : 0, look: face - hh / 3 }; }
let frameDist = 1.9;
const FACE = 1.52;

function hero(char: string, dist: number) {
  game = createGame(char, char === 'fud' ? 'lofi' : 'fud');
  frameDist = dist; aside = 0;
  // the light of the last place does not follow anyone onto paper
  stage.go('shrine'); showOnly([0]); hud.poster(true); setPaper(true, SKY); backdrop.show(true);
  const f = game.f[0]; f.facing = -1; f.x = Math.round(thirds(dist * Math.min(narrow(), 1.5), 36, FACE).x * 1000);
}
/** The title pushes him further right: the name needs the room. */
let aside = 0;

/** Loaded, and black: the first press lets the sound in, and only then does anything begin. */
let onReady: () => void = () => {};
function toReady(then: () => void) { inkLogo(); sound.warm('menu'); blank(); mode = 'ready'; hud.ready(); onReady = then; }
function toTitle(quick = false) {
  blank(); mode = 'title'; hero('lofi', 2.15); black = true; if (camera.aspect > 1.15) { aside = 0.3; game.f[0].x += 300; }
  sound.music('menu');
  opening = hud.title({
    pen: () => sound.play('swing', { vol: 0.35, rate: 1.7 }), brush: () => { sound.swing(true); sound.play('dash', { vol: 0.7, rate: 0.6 }); },
    stamp: () => { sound.slam(1, 0.6); sound.play('boom', { vol: 1, rate: 0.6 }); sound.quake(); director.shake(1); const x = game.f[0].x / 1000; if (!quick) { const f = follow(); director.play([{ eye: [0.05, 1.2, 0.62], eye2: [-x, f.y, f.z], look: [0.02, 1.2, 0], look2: [-x, f.lookY, 0], fov: 46, fov2: 36, roll: -0.3, roll2: 0, secs: 0.85, ease: 'out' }], x, 1); } },
    // the last letter lands, he cuts, and stops dead
    letter: (i) => { sound.play('cut', { vol: 0.8, rate: 0.9 + i * 0.06 }); sound.slam(0.6, 1 + i * 0.05); director.shake(0.34); if (i === 5) { pose(0, '5K', 10); sound.swing(true); } },
  }, quick);
}

/** The move Lofi freezes on for each choice. */
const MENU_POSE: [string, number][] = [['REPLY', 5], ['5J', 7], ['5K', 18], ['4J', 9], ['8J', 9]];
/** And on the pages where a fighter is picked: [as yourself, as the rival]. */
const PICK_POSE: Record<string, [[string, number], [string, number]]> = { lofi: [['8J', 9], ['5K', 18]], fud: [['REPLY', 5], ['8J', 9]], tryhard: [['4J', 9], ['5JJJ', 14]], blub: [['REPLY', 7], ['5JJ', 8]], sudeng: [['REPLY', 5], ['5J', 8]], walrus: [['REPLY', 7], ['5JJ', 8]], blast: [['REPLY', 7], ['5K', 18]], bear: [['REPLY', 7], ['5JJ', 9]] };
/** How far the poster camera stands off each of them: everyone fills the frame, whatever their size. */
const BULK: Record<string, number> = { fud: 2.0, blub: 2.45, sudeng: 2.85, walrus: 2.4, bear: 3.75 };
const bulk = (c: string) => BULK[c] ?? 2.25;
/** The first page: five things, and INSTALL until that is done. `at` is the line to stand on; 'YOU' is the logo. */
function toMenu(at = '') {
  leave(); blank(); mode = 'menu'; opening = null; hero('lofi', 2.25); black = true;
  sound.music('menu');
  const ch = chapterNow(), g = ghost, lead = () => (champ ? `${champ.n} leads with ${champ.s}` : 'The wall everyone signs');
  const list: Item[] = [
    { label: 'STORY', note: ch >= STORY.length ? 'Finished. Play it again.' : `Chapter ${ch + 1} of ${STORY.length}`, run: () => { sound.pick(); go('cut', openStory); } },
    { label: 'FIGHT', note: 'Alone, or with a friend', run: () => { sound.pick(); go('cut', () => toFights()); } },
    { label: 'SCORES', note: lead(), run: () => { sound.pick(); go('cut', () => toWall(undefined, null, true)); } },
    { label: 'TRAINING', note: 'Learn the controls, or try moves', run: () => { sound.pick(); go('cut', () => toTraining()); } },
    { label: 'CONTROLS', note: 'Every button and every move', run: openPads },
  ];
  if (canKeep && !g && !isInstalled() && !keep.get('offline')) list.push({ label: 'INSTALL', note: 'Keep it here and play offline', run: () => { sound.pick(); go('cut', toInstall); } });
  if (g) list.unshift({ label: 'GHOST', note: 'Fight a copy of the player who sent you here', run: () => { sound.pick(); go('cut', () => taught(() => toVs({ kind: 'versus', you: 'lofi', foe: g.char, level: ghostLevel(g), ghost: true }))); } });
  hud.main(list, posing(0), at === 'YOU' ? -1 : Math.max(0, list.findIndex((l) => l.label === at)), { label: 'You', note: 'Your stats and settings', run: () => { sound.pick(); go('cut', toMe); } });
  if (!champ) void loadScores().then((all) => { champ = rank(all).run[0] ?? null; if (champ && mode === 'menu') hud.remark('SCORES', lead()); }).catch(() => {});
}
/** He strikes a pose for every line of a list. */
const posing = (from: number) => (i: number) => { const [m, f] = MENU_POSE[(i + from) % MENU_POSE.length]!; pose(0, m, f); sound.swing(true); director.kick({ z: -0.25, roll: 0.03 }); };
/** Where the way back leads from the page that is open. */
let up = () => toMenu();
/** Every way to fight somebody. */
function toFights(at = '') {
  leave(); blank(); mode = 'pick'; hero('lofi', 2.25); black = true; sound.music('menu'); up = () => toMenu('FIGHT');
  const list: Item[] = [
    { label: 'ARCADE', note: keep.get('best.run') ? `One life. Best ${keep.get('best.run')}` : 'One life. How far can you go?', run: () => { sound.pick(); against = 'arcade'; go('cut', () => toSelect()); } },
    { label: 'VERSUS', note: 'One fight, against anyone', run: () => { sound.pick(); against = 'cpu'; go('cut', () => toSelect()); } },
    { label: 'TWO PLAYERS', note: 'Here, or over the network', run: () => { sound.pick(); go('cut', () => toFriends()); } },
    { label: 'BACK', run: () => { sound.pick(); go('brush', up); } },
  ];
  if (ALL_GAMES.some(met) || bestOf('run')) list.splice(3, 0, { label: 'GAMES', note: 'Nobody gets hit in these', run: () => { sound.pick(); go('cut', () => toGames()); } });
  hud.sheet('FIGHT', list, posing(1), Math.max(0, list.findIndex((l) => l.label === at)));
}
/** The lesson, and a room to try things in. */
function toTraining(at = '') {
  leave(); blank(); mode = 'pick'; hero('lofi', 2.25); black = true; sound.music('menu'); up = () => toMenu('TRAINING');
  const list: Item[] = [
    { label: 'TUTORIAL', note: 'Every button, one at a time', run: () => { sound.pick(); go('cut', () => startLesson(() => toTraining('TUTORIAL'))); } },
    { label: 'DOJO', note: 'Pick two. Pause to choose what they do.', run: () => { sound.pick(); against = 'dojo'; go('cut', () => toSelect()); } },
    { label: 'BACK', run: () => { sound.pick(); go('brush', up); } },
  ];
  hud.sheet('TRAINING', list, posing(2), Math.max(0, list.findIndex((l) => l.label === at)));
}
/** Who leads the arcade, once the network has said so. */
let champ: { n: string; s: number } | null = null;

/** Behind the logo: what he has done so far, and how the game is set. */
const SETTING = [{ word: 'ON', v: 1 }, { word: 'LOW', v: 0.4 }, { word: 'OFF', v: 0 }], setTo = (k: string) => Math.max(0, SETTING.findIndex((s) => s.word === keep.get(k)));
function settle() { sound.balance({ music: SETTING[setTo('music')]!.v, sfx: SETTING[setTo('sfx')]!.v }); director.calm = keep.get('shake') === 'OFF' ? 0 : steady; }
const steady = director.calm; settle();
/** Counted while he plays, written down now and then. */
const stats = readStats(keep.get('stats')); let unsaved = 0;
/** The same, of this fight alone: a ghost is made as good as its player was. */
let tally = readStats(null);
/** Fights lost in this visit; each one is answered with something to try. */
let beaten = 0;
const advice = (g: Game) => { const h = g.f[you]!.habits; return tipFor(h.blocked ?? 0, h.parry ?? 0, beaten++); };
const jot = () => { unsaved = 0; keep.set('stats', JSON.stringify({ ...stats, time: Math.round(stats.time) })); };
addEventListener('pagehide', jot);
function toMe() {
  jot();
  blank(); mode = 'result'; hero('lofi', 2.2); black = true; game.wins = [1, 0]; pose(0, 'REPLY', 5); sound.music('menu');
  const ch = Math.min(chapterNow(), STORY.length), m = memory, most = Object.entries(m.moves).filter(([id]) => ROSTER[m.char]?.names[id]).sort((a, b) => b[1] - a[1])[0];
  hud.result(true, [
    ['time played', playedFor(stats.time)], ['strokes made', short(stats.strokes)], ['hits landed', short(stats.hits)], ['damage dealt', short(stats.dealt)],
    ['fights', short(m.fights)], ['won', `${m.fights ? Math.round((m.wins / m.fights) * 100) : 0}%`], ['knockouts', short(stats.kos)], ['parries', short(stats.parries)],
    ['supers', short(stats.supers)], ['best combo', keep.get('combo') ?? '0'], ['best arcade', short(bestOf('run'))], ['story', `${ch}/${STORY.length}`],
  ], [
    { label: 'SEND YOUR GHOST', locked: !m.fights, note: !m.fights ? 'It learns from your fights. Have one first.' : `It fights the way you do, and as well: ${ghostLevel(m).toFixed(1)} of 10.${most ? ` Its favourite: ${ROSTER[m.char]!.names[most[0]]}.` : ''}`, run: () => { sound.pick(); go('cut', () => rite(m.char)); } },
    { label: purse() ? `WALLET ${brief(purse()!.a)}` : 'WALLET', note: purse() ? 'What is written down in your name' : 'Only if you want one', run: () => { sound.pick(); go('cut', toPurse); } },
    { label: 'SETTINGS', run: () => { sound.pick(); go('cut', toSettings); } },
    { label: 'BACK', run: () => { sound.pick(); go('brush', () => toMenu('YOU')); } },
  ], 'YOU');
  hud.thanks(`${BASE}audio/CREDITS.txt`);
}

function toSettings() {
  const turn = (i: number, key: string, label: string, list: string[]) => ({ label: `${label}: ${list.includes(keep.get(key) ?? '') ? keep.get(key) : list[0]}`, run: () => { const next = list[(list.indexOf(keep.get(key) ?? list[0]!) + 1) % list.length]!; keep.set(key, next); settle(); hud.relabel(i, `${label}: ${next}`); sound.pick(); if (key === 'shake') director.shake(0.7); } });
  page('SETTINGS', '', [
    turn(0, 'music', 'MUSIC', ['ON', 'LOW', 'OFF']), turn(1, 'sfx', 'SOUND', ['ON', 'LOW', 'OFF']), turn(2, 'shake', 'CAMERA SHAKE', ['ON', 'OFF']),
    ...(canKeep ? [{ label: 'PLAY OFFLINE', run: () => { sound.pick(); go('cut', toInstall); } }] : []),
    toYou,
  ]);
}

/** An icon of his own, and every file on the device. The page counts along while they come in. */
function toInstall() {
  const how = way(), app = isInstalled(), back: Item = { label: 'BACK', run: () => { sound.pick(); go('brush', () => toMenu('INSTALL')); } };
  const text = app ? 'It lives on this device.' : how === 'ask' ? 'Lofi gets his own icon and plays with no internet. About 50 MB.' : how === 'iphone' ? 'Tap Share, then Add to Home Screen. Open it from there once while you are online.' : 'Save it (about 50 MB) and this page opens with no internet. Your browser menu may have Install too.';
  const list: Item[] = [];
  if (!app && how === 'ask') list.push({ label: 'INSTALL', run: () => { sound.pick(); void install().then((yes) => { if (yes) keepIt(true); }).catch(() => hud.retell('Press it with the mouse or a finger.')); } });
  if (app || how !== 'iphone') list.push({ label: 'SAVE IT', run: () => { sound.pick(); keepIt(true); } });
  page('OFFLINE', text, [...list, back]);
  void isWhole().then((yes) => { if (yes && mode === 'rite') hud.retell('Everything is saved. It plays with no internet.'); });
}
/** Fetches what is missing. `loud`: somebody asked for it and is looking at the page. */
function keepIt(loud = false) {
  keep.set('offline', '1'); const mb = (n: number) => Math.round(n / 1e6), first = !keep.get('saved');
  if (loud) hud.retell('Saving...');
  void save(loud ? (d, a) => hud.count(`Saving ${mb(d)} of ${mb(a)} MB`) : undefined).catch(() => false).then((ok) => {
    if (ok) keep.set('saved', '1');
    if (loud && hud.counting) hud.retell(ok ? 'Saved. It plays with no internet now.' : 'The connection broke off. What came in is kept: press again to go on.');
    else if (ok && first && mode !== 'fight') hud.toast('READY TO PLAY OFFLINE');
  });
}
onInstalled(() => keepIt(mode === 'rite' && hud.counting));

/** Easy to sword saint: only how well the rival thinks (added to what he brings, out of ten). Blows cost the same on every one. Remembered. */
const HARD = [{ label: 'EASY', note: 'They forget to block.', level: -1, spark: false }, { label: 'NORMAL', note: 'They know how to fight.', level: 0, spark: false }, { label: 'HARD', note: 'They read you, and they juggle.', level: 3.1, spark: false }, { label: 'SWORD SAINT', note: 'No mistakes. No mercy.', level: 10, spark: false, saint: true }, { label: 'FULL AURA', note: 'Everyone burns. A little harder than Hard.', level: 4.2, spark: true }];
const SAINT = 3, AURA = 4;
// full aura used to be the fourth of them
if (!keep.get('hard5')) { keep.set('hard5', '1'); if (keep.get('hard') === '3') keep.set('hard', String(AURA)); }
/** Nobody starts with it: it opens when the story has been told to the end, once. */
const auraOpen = () => lab.aura || Number(keep.get(TOLD) ?? 0) >= STORY.length, LOCKED = 'Finish the story first.';
/** The difficulty that was chosen last, as far as it may be chosen here. */
const hardness = (story: boolean) => Math.min(Number(keep.get('hard') ?? 1), story && auraOpen() ? AURA : AURA - 1), aglowNow = () => auraOpen() && keep.get('glow') === '1';
/** Full aura belongs to the story; everywhere else it is a switch on the page where the fighters are chosen. */
const hard = (story: boolean) => HARD[hardness(story)] ?? HARD[1]!;
const glows = (b: Bout) => (b.kind === 'story' ? hardness(true) === AURA : b.kind === 'online' ? !!b.glow : ['versus', 'arcade', 'local', 'dojo'].includes(b.kind) && aglowNow());
/** How much harder the blows land on the other one, in percent: a little on EASY, and a little in the first three fights of the story, less each time. */
function softness(b: Bout) {
  if (b.kind !== 'story' && b.kind !== 'versus') return 100;
  const nth = b.kind === 'story' ? STORY.slice(0, b.chapter).filter((c) => c.foe).length : 9;
  return 100 + Math.max(hard(b.kind === 'story') === HARD[0] ? 20 : 0, [25, 18, 12][nth] ?? 0);
}
function askHard(next: () => void, story = false, back = openStory) {
  up = back; blank(); mode = 'pick'; hero('lofi', 2.25); black = true;
  hud.sheet('DIFFICULTY', HARD.slice(0, story ? AURA + 1 : AURA).map((h, i) => ({ label: h.label, note: i === AURA && !auraOpen() ? LOCKED : h.note, spark: h.spark && auraOpen(), saint: 'saint' in h, locked: i === AURA && !auraOpen(), run: () => {
    const on = () => { keep.set('hard', String(i)); sound.pick(); sound.slam(1, 1.1 - i * 0.16); go('shatter', () => taught(next), [0.7, 0.4]); }, stay = () => { hud.resume(); controls.reset(); sound.page(); };
    if (i !== SAINT || keep.get('saint.warned')) { on(); return; }
    // once, and never again
    keep.set('saint.warned', '1'); sound.slam(1, 0.6); director.shake(0.5);
    hud.pause([{ label: 'PROCEED', run: () => { hud.resume(); controls.reset(); on(); } }, { label: 'NOT YET', run: stay }], 'WARNING', 'Sword Saint does not make mistakes, and it does not hold back. Proceed?');
  } })), (i) => { pose(0, ...([['4J', 9], ['5J', 7], ['REPLY', 5], ['5K', 18], ['8J', 9]] as [string, number][])[i]!); sound.swing(true); director.shake(0.15 + i * 0.2); }, hardness(story));
}

/** The tutorial comes first, once. */
function taught(next: () => void) { if (keep.get('taught')) next(); else startLesson(next); }
/** Learnt with whoever was chosen last. */
function startLesson(next: () => void) { const you = CAST.find((c) => c === keep.get('who')) ?? 'lofi'; bout = { kind: 'lesson', you, foe: 'dummy', level: 0, then: () => { keep.set('taught', '1'); next(); } }; withThem([you, 'dummy'], toFight); }

// ---------------------------------------------------------------- both fighters, chosen on one page
/** Whose turn it is to be chosen, and who the marker is on for each side. */
let picking: { side: 0 | 1; at: [number, number]; page: Select; /** Chosen; the rest is up to somebody else. */ done?: boolean } | null = null;
let lastPick: [number, number] = [0, 1];
function toSelect(side: 0 | 1 = 0) {
  blank(); mode = 'pick'; stage.go('shrine'); hud.poster(true); setPaper(true, SKY); backdrop.show(true); sound.music('select');
  picking = { side, at: [lastPick[0], against === 'online' && room ? room.look : lastPick[1]], page: null! };
  picking.page = new Select(hud, CAST, { focus: (i) => pickMove(i), choose: () => pickThis() }, against === 'online' ? { ask: ['', ''], stamp: ['YOU', 'THEM'] } : against === 'local' ? { ask: ['PLAYER 1, CHOOSE', 'PLAYER 2, CHOOSE'], stamp: ['P1', 'P2'] } : against === 'dojo' ? { ask: ['CHOOSE A FIGHTER', 'WHO STANDS STILL?'], stamp: ['YOU', 'STILL'] } : { ask: ['CHOOSE A FIGHTER', 'CHOOSE A RIVAL'], stamp: ['YOU', 'RIVAL'] },
    // over the network the one who made the room decides
    against === 'online' && !room?.link.host ? null : { on: aglowNow(), locked: !auraOpen(), refuse: () => { sound.play('block', { vol: 0.6, rate: 0.7 }); director.shake(0.2); }, flip: (on) => { keep.set('glow', on ? '1' : '0'); sound.pick(); if (on) { sound.fire(0.7, 1.2); director.shake(0.4); } else sound.swing(true); } }, against === 'online');
  if (against === 'online' && room) { room.mine = null; room.link.send({ t: 'look', i: picking.at[0] }); }
  lineUp(); if (side) picking.page.lock(0, picking.at[0]);
  showPick(side, picking.at[side]);
  if (against === 'online') { picking.page.show(1, picking.at[1]); standing(); }
}
/** What the line on top says about the two of you, and who is ready. */
function standing() {
  const s = picking, r = room; if (!s || !r) return;
  s.page.ready(0, !!r.mine, s.at[0]); s.page.ready(1, !!r.theirs, s.at[1]);
  s.page.says(r.link.away ? 'THEY ARE AWAY. WAITING' : r.mine && r.theirs ? 'HERE WE GO' : r.mine ? 'READY. WAITING FOR THEM' : r.theirs ? 'THEY ARE READY. YOUR TURN' : 'CHOOSE, THEN PRESS READY');
}
/** The other one has moved along the fighters, or made up their mind. */
function theyLook() {
  const s = picking, r = room; if (!s || !r || against !== 'online') return;
  if (s.at[1] !== r.look) { s.at[1] = r.look; lineUp(1); s.page.show(1, r.look); sound.tick(); }
  if (r.theirs) { pose(1, 'REPLY', 5); sound.slam(0.7, 1); } standing();
}
/** Stand the two of them on the page, whoever is chosen so far. */
function lineUp(turn: 0 | 1 = picking!.side) {
  const s = picking!, ids = s.at.map((k) => CAST[k]!) as [string, string];
  game = createGame(ids[0], ids[1]); const x = Math.round(0.2 * PICK_DIST() * Math.min(1.1, camera.aspect / 1.6) * 1000);
  game.f[0].x = -x; game.f[1].x = x;
  // both stand there from the start; whoever is not chosen yet is only a shape
  showOnly([0, 1]); for (const id of ids) void ensure(id);
  // a flourish, and then they stand and breathe
  show[1 - turn] = null; pose(turn, '5JJ');
}
const PICK_DIST = () => 4.75 * Math.min(narrow(), 1.6);
/** The page, once this side has moved. */
function showPick(side: 0 | 1, i: number) { const s = picking!; if (side && against !== 'online') twinFace(CAST[s.at[0]]!, CAST[i]!); s.page.show(side, i); }
function pickMove(i: number) { const s = picking; if (!s || s.done || s.at[s.side] === i) return; s.at[s.side] = i; lineUp(); showPick(s.side, i); if (against === 'online') room?.link.send({ t: 'look', i }); sound.swing(true); sound.tick(); director.shake(0.26); director.kick({ z: -0.2, roll: s.side ? -0.03 : 0.03 }); }
function pickThis() {
  const s = picking; if (!s || wipe.busy) return;
  // over the network: ready, and not ready after all, until both are
  if (against === 'online' && room) {
    if (!room.picks || (room.mine && room.theirs)) return; s.done = !room.mine; room.mine = s.done ? CAST[s.at[0]]! : null; sound.pick();
    if (s.done) { lastPick = [...s.at]; keep.set('who', CAST[s.at[0]]!); sound.slam(1, 0.8); director.shake(0.7); viewOf(0)?.hitFlash(1); pose(0, 'REPLY', 5); } else sound.swing(true);
    room.link.send({ t: 'me', char: room.mine }); standing(); pair(); return;
  }
  if (s.done) return;
  lastPick = [...s.at]; keep.set('who', CAST[s.at[0]]!);
  sound.pick(); sound.slam(1, 0.8); director.shake(0.7); s.page.lock(s.side, s.at[s.side]); viewOf(s.side)?.hitFlash(1);
  if (against === 'arcade') { s.done = true; pose(0, 'REPLY', 5); const c = CAST[s.at[0]]!; later(0.45, () => go('cut', () => taught(() => startArcade(c)))); return; }
  if (s.side === 0) { s.side = 1; lineUp(); pose(0, 'REPLY', 5); showPick(1, s.at[1]); return; }
  if (s.at.some((k) => k < 0)) return;
  const [you, who] = s.at.map((k) => CAST[k]!) as [string, string]; pose(1, 'REPLY', 5); s.done = true;
  if (against === 'dojo') { later(0.5, () => go('cut', () => { bout = { kind: 'dojo', you, foe: who, level: 0 }; withThem([you, who], toFight); })); return; }
  later(0.5, () => { const places = () => askPlace((place) => { if (against === 'local') toVs({ kind: 'local', you, foe: who, level: 0, place }); else askHard(() => toVs({ kind: 'versus', you, foe: who, level: 1.4, place }), false, places); }); go('cut', places); });
}
function pickKey(code: string) {
  const s = picking!; if (wipe.busy) return;
  const n = CAST.length, x = ['ArrowLeft', 'KeyA'].includes(code) ? -1 : ['ArrowRight', 'KeyD'].includes(code) ? 1 : 0;
  if (['ArrowUp', 'KeyW', 'ArrowDown', 'KeyS'].includes(code)) s.page.flip(); else if (x) pickMove((s.at[s.side] + x + n) % n); else if (['Enter', 'Space', 'KeyJ', 'KeyK'].includes(code)) pickThis();
}

/** Where to fight: the place itself is the picture. */
const PLACE_NAME: Record<string, string> = { shrine: 'SHRINE', river: 'RIVER', road: 'OLD ROAD', ring: 'THE RING', gate: 'BURNING GATE', market: 'NIGHT MARKET', bamboo: 'BAMBOO', lake: 'FROZEN LAKE', cave: 'ICE CAVE' };
const anywhere = () => { const all = Object.keys(PLACES).filter((p) => p !== lastPlace); return all[Math.floor(Math.random() * all.length)]!; };
function askPlace(next: (place: string) => void) {
  blank(); mode = 'where'; setPaper(false); hud.poster(false); showOnly([]); sound.music('select');
  // ANYWHERE cuts from place to place until it is taken or left. Under three cuts a second: faster full-screen flashes can hurt people.
  let turn = 0, bag: string[] = [];
  const roam = (mine: number) => {
    if (mine !== turn || mode !== 'where') return;
    if (!bag.length) { bag = Object.keys(PLACE_NAME); for (let i = bag.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [bag[i], bag[k]] = [bag[k]!, bag[i]!]; } }
    let p = bag.pop()!; if (p === stage.place) { bag.unshift(p); p = bag.pop()!; }
    stage.go(p); later(post.calm ? 1.4 : 0.36, () => roam(mine));
  };
  const all = Object.keys(PLACE_NAME), take = (p: string) => { if (wipe.busy) return; turn++; stage.go(p); sound.pick(); sound.slam(1, 0.9); director.shake(0.5); go('cut', () => next(p)); }, at = Math.max(0, all.indexOf(lastPlace) + 1);
  hud.sheet('WHERE', [{ label: 'ANYWHERE', run: () => take(anywhere()) }, ...all.map((p): Item => ({ label: PLACE_NAME[p]!, run: () => take(p) }))], (i) => { turn++; if (i) stage.go(all[i - 1]!); else roam(turn); sound.swing(true); director.kick({ z: -0.5, roll: 0.03 }); }, at, undefined, 'dark');
}

// ---------------------------------------------------------------- arcade: the whole cast, one life
let run: { you: string; order: string[]; at: number; score: number; hp: number; /** Seconds since everybody was last beaten. */ time: number } | null = null;
function startArcade(who: string) {
  const o = CAST.filter((c) => c !== who && c !== 'tryhard'); for (let i = o.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [o[i], o[k]] = [o[k]!, o[i]!]; }
  if (who !== 'tryhard') o.push('tryhard'); run = { you: who, order: o, at: 0, score: 0, hp: ROSTER[who]!.hp, time: 0 }; nextRun();
}
/** Every fight they think a little better. After the last of them it starts over, and they come with frost. */
function nextRun() { const r = run!, n = r.at, k = r.order.length; toVs({ kind: 'arcade', you: r.you, foe: r.order[n % k]!, level: Math.min(8, 0.3 + n * 0.4), bars: Math.min(3, Math.floor(n / k)), place: anywhere() }); }
function runResult(g: Game, won: boolean) {
  const r = run!, max = ROSTER[r.you]!.hp; r.time += clock;
  if (won) { r.score += Math.round((500 + (500 * g.f[0].hp) / max + Math.floor(g.timer / 60) * 5 + bestCombo * 20) * (1 + r.at * 0.2)); r.hp = Math.min(max, g.f[0].hp + Math.round(max * 0.35)); r.at++; if (r.at % r.order.length === 0) { const t = Math.max(1, Math.round(r.time)); keep.set('clear', String(unwritten() ? Math.min(unwritten(), t) : t)); r.time = 0; } nextRun(); return; }
  const best = bestOf('run'), record = r.score > best; if (record) keep.set('best.run', String(r.score));
  blank(); mode = 'result'; hero(r.you, 2.2); backdrop.show(true, !record); game.wins = record ? [1, 0] : [0, 1]; pose(0, 'REPLY', record && LOOKS[r.you]!.dances ? undefined : 5); sound.music(record ? 'menu' : 'lost');
  const list: Item[] = [{ label: 'AGAIN', run: () => { sound.pick(); go('brush', () => startArcade(r.you)); } }, { label: 'FIGHTERS', run: () => { sound.pick(); against = 'arcade'; go('shatter', () => toSelect()); } }, { label: 'MAIN MENU', run: () => { sound.pick(); go('shatter', () => toMenu(), [0.7, 0.4]); } }];
  if (r.score > 0) list.splice(1, 0, { label: 'SIGN THE WALL', note: 'Your three letters, where every player can see them.', run: () => { sound.pick(); go('cut', () => toSign('run', r.score, null)); } });
  if (r.at >= r.order.length && unwritten()) list.splice(-1, 0, { label: 'KEEP THE CLEAR', note: 'In a wallet of your own, if you want one.', run: () => { sound.pick(); go('cut', toPurse); } });
  hud.result(record, [['score', String(r.score)], ['beaten', String(r.at)], [record ? 'was the best' : 'best', String(best)]], list, record ? 'BEST' : 'LOSE', record ? undefined : advice(g));
}

// ---------------------------------------------------------------- two players
/** Who the next fight is against. */
let against: 'cpu' | 'arcade' | 'local' | 'online' | 'dojo' = 'cpu';
/** The two games must be the same game. */
const RULES = fingerprint(JSON.stringify([ROSTER, 'eight drills and no more, heavies in the air, a late parry, guards cost nothing, no leash, full aura, a parry is a later swing, numbered rematches, up and a cut may come a little apart, the host says how far ahead, both choose in sight of each other, a key at the end of an ultimate counts from the moment it is shown, eight light cuts and no more, a short throw, up held goes after them']));
interface Room { link: Link; code: string; lock: Lockstep | null; mine: string | null; theirs: string | null; /** Where they are looking on the fighter page, and whether the two of you are on it. */ look: number; picks: boolean; /** With a stranger from the lobby: nobody else knows this room. */ chance: boolean; again: [boolean, boolean]; /** Which match this is: both count along. */ n: number }
let room: Room | null = null;
function leave() { room?.link.close(); room = null; next = null; you = 0; against = 'cpu'; }
/** A change of screen that does not come from a press waits for the one that is running. */
/** What the other side brings about can fall into a change of picture. It waits here and not among the timers: a new page clears those. */
let next: { kind: WipeKind; to: () => void } | null = null;
function soon(kind: WipeKind, to: () => void) { if (wipe.busy) next = { kind, to }; else { next = null; go(kind, to); } }
/** Is there somebody, or a room others know the letters of, that one wrong key would leave? */
const bound = () => !!room && ((room.link.host && !room.chance) || room.link.opened);
function askLeave() {
  if (hud.overlayOpen || !room) return; sound.swing(true);
  const stay = () => { hud.resume(); controls.reset(); sound.swing(); };
  hud.pause([{ label: 'STAY', run: stay }, { label: 'LEAVE', run: () => { sound.pick(); hud.resume(); go('brush', () => toMenu('FIGHT')); } }], 'LEAVE?');
}
// closing the page or a stray swipe back should not throw the other one out either
addEventListener('beforeunload', (e) => { if (bound()) e.preventDefault(); });
addEventListener('popstate', () => { if (!bound()) return; history.pushState(null, ''); if (mode === 'fight') pause(); else askLeave(); });
const calls = document.title; document.addEventListener('visibilitychange', () => { if (!document.hidden) document.title = calls; });
function page(head: string, sub: string, list: Item[], even = false, busy: string[] = []) { blank(); mode = 'rite'; hud.poster(false); setPaper(false); stage.go('shrine'); showOnly([]); sound.music('menu'); hud.rite(head, sub, list, even, busy); }
const home: Item = { label: 'MAIN MENU', run: () => { if (bound()) { askLeave(); return; } sound.pick(); go('brush', () => toMenu('FIGHT')); } };
function toFriends() {
  leave(); blank(); mode = 'pick'; hero('lofi', 2.25); black = true; sound.music('menu'); up = () => toFights('TWO PLAYERS');
  hud.sheet('TWO PLAYERS', [
    { label: 'HERE', note: 'One keyboard, a gamepad, or two', run: () => { sound.pick(); against = 'local'; go('cut', () => page('TWO HANDS EACH', KEYS_FOR_TWO, [{ label: 'CHOOSE FIGHTERS', run: () => { sound.pick(); go('cut', () => toSelect()); } }, home])); } },
    { label: 'MAKE A ROOM', note: 'Send the link to a friend', run: () => { sound.pick(); go('cut', () => toRoom(true, newCode())); } },
    { label: 'JOIN A ROOM', note: 'With four letters', run: () => { sound.pick(); go('cut', () => { blank(); mode = 'wall'; setPaper(true, SKY); backdrop.show(true); hud.poster(true); showOnly([]); hud.initials({ head: 'ROOM', corner: '', text: 'The four letters on the other screen.', go: 'JOIN' }, '    ', (c) => { sound.pick(); go('cut', () => toRoom(false, c)); }, () => { sound.pick(); go('brush', () => toFriends()); }); }); } },
    { label: 'BACK', run: () => { sound.pick(); go('brush', up); } },
  ], posing(2));
  // meanwhile, anybody else who is on this page will do
  const show = hud.looking(); let asked = 0, both = false;
  // a press that was meant for the menu must not answer a question that has just jumped up
  const ask = (yes: boolean) => { if (yes && performance.now() - asked < 600) return; spar = null; hud.resume(); controls.reset(); lobby.answer(yes); if (yes) { if (both) return; spar = () => { spar = null; hud.resume(); controls.reset(); lobby.answer(false); sound.swing(); }; hud.pause([{ label: 'NEVER MIND', run: () => spar?.(false) }], 'ASKED', 'Waiting for their answer.'); sound.pick(); } else sound.swing(); };
  const shut = () => { if (!spar) return; spar = null; hud.resume(); controls.reset(); };
  const lobby = openLobby(RULES, () => !document.hidden && !wipe.busy && !hud.overlayOpen, {
    count: (n, reached) => show(reached ? 'LOOKING FOR A RIVAL' : 'CONNECTING', reached ? (n > 1 ? `${n} online here` : 'Only you here so far') : ''),
    spar: (yes) => { if (wipe.busy && !spar) { lobby.answer(false); return; } if (spar && !yes) return; if (hud.asked === 'ASKED') return; if (!spar) asked = performance.now(); spar = ask; if (document.hidden) document.title = 'SPAR?'; hud.pause([{ label: 'SPAR', run: () => ask(true) }, { label: 'NOT NOW', run: () => ask(false) }], 'SPAR?', yes ? 'A stranger wants to spar with you.' : 'You found a stranger online. Want to spar?'); sound.slam(1, 1.1); director.shake(0.5); },
    over: (w) => { shut(); hud.toast(w === 'no' ? 'THEY SAID NOT NOW' : w === 'gone' ? 'THEY LEFT' : 'NO ANSWER'); },
    found: (host, code) => { both = true; shut(); show('FOUND ONE', ''); sound.slam(1, 1.1); soon('cut', () => toRoom(host, code, true)); },
  });
  looking = () => { shut(); lobby.close(); };
}
const KEYS_FOR_TWO = 'Left: <b class="k">W</b><b class="k">A</b><b class="k">S</b><b class="k">D</b> <b class="k">F</b> light <b class="k">G</b> heavy<br>Right: <b class="k">←</b><b class="k">↑</b><b class="k">↓</b><b class="k">→</b> <b class="k">K</b> light <b class="k">L</b> heavy<br>One gamepad: that is the right player, and the left one has the whole keyboard<br>Double tap to dash';
function toRoom(host: boolean, code: string, chance = false) {
  leave(); against = 'online';
  const link = new Link(host, code), r: Room = room = { link, code, lock: null, mine: null, theirs: null, look: 0, picks: false, chance, again: [false, false], n: 0 }, url = `${location.origin}${location.pathname}?room=${code}`;
  history.pushState(null, '');
  const send = TOUCH && typeof navigator.share === 'function';
  if (chance) { page('FOUND ONE', 'Meeting them now.', [{ label: 'BACK', run: () => { sound.pick(); go('brush', () => toFriends()); } }], false, ['Meeting']); setTimeout(() => { if (room === r && !link.opened) { leave(); soon('cut', () => toFriends()); } }, 30000); }
  else if (host) page(code, 'Send the link, or read them the letters. The room stays open while you are in another app.', [{ label: send ? 'SEND THE LINK' : 'COPY THE LINK', run: () => { if (send) { void navigator.share({ url }).catch(() => {}); return; } void navigator.clipboard?.writeText(url).then(() => { sound.slam(); director.shake(0.5); }).catch(() => {}); } }, home], true, ['Waiting for a friend']);
  else page('KNOCKING', `Looking for room ${code}.`, [home], false, ['Knocking', 'Still knocking', 'They may be in another app. Still knocking']);
  const mine = () => room === r;
  link.onFail = (w) => { if (!mine()) return; if (chance) { leave(); soon('cut', () => toFriends()); return; } if (w === 'taken') { toRoom(true, newCode()); return; } leave(); soon('cut', () => page(w === 'nobody' ? 'NOBODY THERE' : w === 'full' ? 'ROOM IS FULL' : 'NO ANSWER', w === 'nobody' ? 'That room is empty. Check the letters.' : w === 'full' ? 'Two people are already in that room.' : 'The network did not reply.', [{ label: 'TRY AGAIN', run: () => { sound.pick(); go('cut', () => toRoom(host, host ? newCode() : code)); } }, home])); };
  link.onOpen = () => { document.documentElement.dataset.road = link.road; if (!mine()) return; if (document.hidden) document.title = 'THEY ARE HERE'; link.send({ t: 'hi', v: RULES, look: lastPick[0] }); };
  link.onClose = (e) => { if (mine()) gone('THEY LEFT', e === 'bye' ? 'They closed the room.' : 'Nothing has come from them for a minute and a half.'); };
  link.onData = (d) => { if (mine() && d && typeof d === 'object') hear(r, d as Record<string, unknown>); };
}
function gone(head: string, sub: string) { leave(); hud.resume(); hud.wait(''); hud.hold(''); soon('shatter', () => page(head, sub, [{ label: 'FIND ANOTHER', run: () => { sound.pick(); go('brush', () => toFriends()); } }, home])); }
const sees = (i: unknown) => Number.isInteger(i) && Number(i) >= 0 && Number(i) < CAST.length;
const inCast = (c: unknown) => (CAST as readonly unknown[]).includes(c);
/** What the other side says is checked before it is believed. */
function hear(r: Room, m: Record<string, unknown>) {
  switch (m.t) {
    case 'i': case 'sum': r.lock?.take(m); return;
    case 'hi': if (m.v !== RULES) { gone('NOT THE SAME GAME', 'One of you has an older version. Reload the page on both sides.'); return; } you = r.link.host ? 0 : 1; r.picks = true; if (sees(m.look)) r.look = Number(m.look); if (hud.overlayOpen) hud.resume(); sound.slam(1, 0.9); soon('cut', () => toSelect()); return;
    case 'look': if (sees(m.i)) { r.look = Number(m.i); theyLook(); } return;
    case 'me': if (!r.picks) return; // it crossed with the start of the match
      if (m.char === null) r.theirs = null; else if (inCast(m.char)) { r.theirs = String(m.char); r.look = CAST.indexOf(r.theirs as typeof CAST[number]); } else return;
      theyLook(); pair(); return;
    case 'again': if (m.n !== r.n) return; r.again[1 - you as 0 | 1] = true; rematch(); return; // a second tap belongs to the match before
    case 'change': r.theirs = null; r.lock = null; if (r.picks) { theyLook(); return; } r.mine = null; r.picks = true; if (hud.overlayOpen) hud.resume(); soon('cut', () => toSelect()); return;
    case 'go': if (r.link.host || !inCast(m.a) || !inCast(m.b) || !(String(m.place) in PLACES) || !Number.isInteger(m.seed) || !Number.isInteger(m.ahead) || Number(m.ahead) < 4 || Number(m.ahead) > 18) return; begin(r, Number(m.seed), String(m.place), String(m.a), String(m.b), m.glow === true, Number(m.ahead)); return;
  }
}
/** The host waits for both choices, throws the dice and says go. */
function pair() { const r = room; if (!r || !r.mine || !r.theirs) return; if (r.link.host) setTimeout(() => { if (room === r && r.picks && r.mine && r.theirs) deal(r); }, 900); }
function rematch() { const r = room; if (r?.link.host && r.again[0] && r.again[1]) deal(r); }
function deal(r: Room) { const seed = 1 + Math.floor(Math.random() * 65000), place = anywhere(), glow = aglowNow(), ahead = r.link.delay; r.link.send({ t: 'go', seed, place, a: r.mine, b: r.theirs, glow, ahead }); begin(r, seed, place, r.mine!, r.theirs!, glow, ahead); }
function begin(r: Room, seed: number, place: string, a: string, b: string, glow: boolean, ahead: number) {
  r.lock = new Lockstep(you, (p) => r.link.send(p), ahead); r.again = [false, false]; r.n++; r.picks = false; if (picking) picking.done = true; if (hud.overlayOpen) hud.resume(); hud.wait(''); [r.mine, r.theirs] = you ? [b, a] : [a, b];
  soon('cut', () => toVs({ kind: 'online', you: a, foe: b, level: 0, seed, place, glow }));
}
/** One frame over the line. The world stands still while the other side is late. */
function onlineFrame() {
  const k = room?.lock; if (!k) return;
  if (k.needs) k.press(hud.overlayOpen ? 0 : controls.read());
  const v = k.next(); if (!v) { if (k.waited >= 25 && game.phase !== 'over') hud.hold(room!.link.away ? 'THEY ARE AWAY' : 'WAITING FOR THEM'); return; }
  hud.hold(''); step(game, v); k.check(game); afterStep();
  if (k.apart) gone('OUT OF STEP', 'The two games stopped agreeing. This one does not count.');
}

/** The colour each of them is printed on. */
const INKS: Record<string, string> = { lofi: '#1a78c2', tryhard: '#c22a12', harder: '#e2700a', fud: '#d9901a', fomo: '#1c9a4c', blub: '#1457b8', deep: '#5a259c', sudeng: '#2a8fb0', lava: '#b8330e', walrus: '#0f8f7a', blast: '#d42a7c', bear: '#b5601a', backup: '#5d6b85' };
/** The music of a fight: they take turns, only the story asks for its own. The lesson leaves the menu's on. */
function tuneOf(b: Bout): TuneName { const c = b.kind === 'story' ? STORY[b.chapter!] : undefined; return b.kind === 'lesson' || b.kind === 'dojo' ? 'menu' : c?.foe === 'tryhard' ? 'rival' : c?.foe === 'harder' ? 'final' : c?.mood === 'goofy' ? 'romp' : 'fight'; }
function toVs(b: Bout) { withThem([b.you, b.foe], () => versus(b)); }
function versus(b: Bout) {
  blank(); mode = 'vs'; bout = b; game = createGame(b.you, b.foe);
  hud.poster(false); setPaper(false); sound.music(tuneOf(b), true);
  // the story has its own places; a plain fight can be anywhere, never the same place twice running
  if (b.kind === 'versus' && !b.place) b.place = anywhere();
  stage.go(lastPlace = b.place ?? HOME[b.foe] ?? 'shrine');
  game.f[0].x = -900; game.f[1].x = 900;
  // each face sits whole in the middle of its own half of the rip
  const a = still(0, 790, 720, 1.5, [0.42, 0.4], 0.62, INKS[b.you] ?? '#1767a8'), c = still(1, 790, 720, 1.5, [0.6, 0.4], -0.62, b.foe === b.you ? '#5a2b8f' : INKS[b.foe] ?? '#a8321c');
  hud.vs(a, c, [ROSTER[b.you]!.name, ROSTER[b.foe]!.name], b.kind === 'story' ? `CHAPTER ${b.chapter! + 1}` : b.ghost ? 'GHOST' : b.kind === 'arcade' ? `FIGHT ${run!.at + 1}` : 'VERSUS', (n) => { if (n < 2) { sound.slam(1, 0.8 + n * 0.1); sound.play('quake', { vol: 0.6 }); } else { sound.clash(); sound.play('boom', { vol: 0.9, rate: 0.6 }); } });
  later(3.4, () => { if (mode === 'vs') go('brush', toFight); });
}

let lastPlace = '';

// ---------------------------------------------------------------- the story
/** Defeats in a row in this chapter: the rival eases off a little after each. */
let lost = 0;
/** How far the story has been told, on this device. A new name since the chapters changed places. */
const TOLD = 'told';
const told = (n: number) => { keep.set(TOLD, String(Math.max(n, Number(keep.get(TOLD) ?? 0)))); keep.set(PAGE, String(n)); };
/** Where the one who is reading is now: starting over goes back to the first page and forgets nothing that was won. */
const PAGE = 'page', chapterNow = () => Math.min(STORY.length, Number(keep.get(PAGE) ?? keep.get(TOLD) ?? 0));
function openStory() {
  const ch = chapterNow(), from = (n: number, before = () => { /* nothing to forget */ }) => askHard(() => { before(); startChapter(n); }, true, ch ? openStory : () => toMenu());
  if (!ch) { from(0); return; }
  const over = ch >= STORY.length, start = { label: over ? 'PLAY AGAIN' : 'START OVER', note: 'From the first chapter', run: () => { sound.pick(); go('cut', () => from(0, () => keep.set(PAGE, '0'))); } };
  blank(); mode = 'pick'; hero('lofi', 2.25); black = true; up = () => toMenu();
  hud.sheet('STORY', over ? [start, { label: 'BACK', note: 'To the menu', run: () => { sound.swing(true); go('cut', () => toMenu()); } }] : [{ label: 'CONTINUE', note: `Chapter ${ch + 1} of ${STORY.length}`, run: () => { sound.pick(); go('cut', () => from(ch)); } }, start], (i) => { pose(0, ...([['REPLY', 5], ['8J', 9]] as [string, number][])[i]!); sound.swing(true); });
}
function startChapter(n: number, drawn = n === 0) {
  if (drawn) { withThem(['lofi', 'tryhard'], () => draw_(PROLOGUE, PAPER, () => go('brush', () => startChapter(n, false)), 'doom')); return; }
  const c = STORY[n]!, foe = c.foe;
  if (!foe) { talk('fud', [], MARKET, () => go('cut', () => { const on = () => { told(n + 1); nextChapter(n); }; if (c.play) toPlay(c.play, () => go('shatter', on)); else on(); }), c.place, [0], c.mood); return; }
  const b: Bout = { kind: 'story', you: 'lofi', foe, level: Math.max(0, c.level - lost * 0.4), bars: c.bars, chapter: n, place: c.place, ablaze: c.ablaze };
  withThem(['lofi', foe], () => talk(c.meets ?? foe, glows(b) && c.lit ? c.lit : c.before, OPENING[c.open ?? foe] ?? null, () => go(c.ablaze ? 'shatter' : 'cut', () => { if (c.ablaze) { bout = b; toFight(); } else toVs(b); }), c.place, [0, 1], c.mood));
}
function nextChapter(n: number) { if (n + 1 < STORY.length) startChapter(n + 1); else toEnd(); }
/** What the two pictures are drawn on. */
const PAPER = '#d9dcd8';
/** A scene in black shapes on plain paper. */
function draw_(acts: Act[], paper: string, then: () => void, tune: TuneName = 'story') {
  blank(); mode = 'talk'; stage.go('shrine'); game = createGame('lofi', 'tryhard'); showOnly([0, 1]); hud.poster(false); setPaper(true, paper); black = true; sound.music(tune);
  director.snap({ x: 0, y: 0.9, z: 7, lookY: 1, rate: 1 }); director.whereIs = (i) => game.f[i].x / 1000;
  acting = new Scene(lab, acts, () => { acting = null; then(); });
}
/** Everything goes black and there is one line. It waits to be read, or for a press. */
let reading: (() => void) | null = null;
function card(text: string, then: () => void) {
  blank(); mode = 'talk'; showOnly([]); sound.slam(0.8, 0.6); const once = () => { if (reading !== once) return; reading = null; then(); }; reading = once;
  hud.card(text); later(1.4 + text.length * 0.07, once);
}
/** Things that happen in the middle of a talk. Each says when the talking may go on. */
const CUES: Record<string, (on: () => void) => void> = {
  // it was yellow. Now it is green
  green: (on) => { power('fomo', '#3be07a'); later(2.6, on); },
  // and out it goes
  calm: (on) => {
    const p = game.f[1], x = p.x / 1000; director.play([{ eye: [1.6, 0.6, 3.4], eye2: [1.3, 0.8, 2.8], look: [0, 1.0, 0], fov: 38, secs: 2, ease: 'both' }, { eye: [1.3, 0.8, 2.8], look: [0, 1.0, 0], fov: 38, secs: 99 }], x, p.facing);
    const v = viewOf(1); for (let k = 0; k < 9; k++) later(k * 0.09, () => { v.hitFlash(k % 2 ? 0 : 0.8 - k * 0.07); v.ghosts.stamp(0.3); fx.emit(v3.set(x, 0.4 + k * 0.12, 0.2).clone(), 7, new THREE.Color('#3be07a'), 1.5, 0.15, 0.8, -3, 0.8); });
    sound.play('chime', { vol: 0.8, rate: 0.6 }); sound.play('swing', { vol: 0.5, rate: 0.45 });
    later(0.85, () => { become('fud'); viewOf(1).hitFlash(0.9); viewOf(1).bend(0.7); fx.dust(v3.set(x, 0.05, 0.1).clone(), 20); sound.play('chime', { vol: 0.6, rate: 0.35 }); }); later(1.9, on);
  },
  // neither of them holds back any more
  both: (on) => act(IGNITE, on),
};
/** The one on the right is somebody else from now on, on the same spot. */
function become(char: string) { const p = game.f[1], x = p.x; game.f[1] = createGame('lofi', char).f[1]; Object.assign(game.f[1], { x, facing: -1 }); const keepers = [0, 1].map((i) => { const v = viewOf(i); return v instanceof FighterView ? v.blaze : 0; }); showOnly([0, 1]); keepers.forEach((b, i) => { const v = viewOf(i); if (v instanceof FighterView) v.blaze = b; }); }
/** Light out of the ground, a storm round the body, and whoever comes out of it is stronger. */
function power(into: string, c: string) {
  const i = 1, p = game.f[i], x = p.x / 1000, d = p.facing, h = viewOf(i).height, up = (y: number) => new THREE.Vector3(x, h * y, 0.1);
  director.play([
    { face: true, eye: [1.0, -0.1, 1.9], eye2: [0.75, 0, 1.35], look: [0.05, -0.02, 0], fov: 38, fov2: 33, roll: -0.1, roll2: 0.02, secs: 1.0 },
    { eye: [1.7, 0.35, 3.4], eye2: [1.4, 0.7, 4.0], look: [0, h * 0.6, 0], fov: 42, fov2: 38, roll: 0.07, roll2: 0, secs: 99 },
  ], x, d);
  sound.superStart(); fx.darken(2.4, c); post.dim(0.7, 0.7); post.lines(0.7, 1.2); pose(i, '8J', 10); sound.fire(1, 0.7);
  for (let k = 0; k < 6; k++) later(0.15 + k * 0.13, () => { fx.emit(up(0.2 + k * 0.1), 14, new THREE.Color(c), 4, 0.17, 0.8, -5, 1); fx.ink('ring', up(0.1), 0.5, 2.6, 0, 0.4, c); viewOf(i).hitFlash(0.5); director.shake(0.2 + k * 0.08); });
  later(0.98, () => { become(into); pose(i, 'REPLY', 5); stage.flash = 0.9; stage.flashColor.set(c); fx.beam(x, 1.8, 0.8, c); fx.storm(up(0.6), 8, 2.6, c, 0.6); fx.glow(up(0.7), c, 46, 2); fx.cracks(x, 6); post.blow(onScreen(up(0.6)), 1); director.shake(0.9); sound.quake(); sound.play('boom', { vol: 1, rate: 0.8 }); viewOf(i).bend(1.25); });
}
let talking: { lines: Line[]; at: number; now: { done: () => boolean; skip: () => void } | null; then: () => void } | null = null;
/** Somebody is on their way: nothing is said until they get there. */
let acting: Scene | null = null;
function talk(foe: string, lines: Line[], acts: Act[] | null, then: () => void, place = HOME[foe] ?? 'shrine', who = [0, 1], tune: TuneName = 'story') { withThem(['lofi', foe], () => talkNow(foe, lines, acts, then, place, who, tune)); }
function talkNow(foe: string, lines: Line[], acts: Act[] | null, then: () => void, place: string, who: number[], tune: TuneName) {
  blank(); mode = 'talk'; stage.go(place); game = createGame('lofi', foe); showOnly(who); hud.poster(false); setPaper(false);
  game.f[0].x = -850; game.f[1].x = 850;
  sound.music(tune);
  talking = { lines, at: -1, now: null, then };
  director.snap({ x: 0, y: 0.5, z: 7, lookY: 1.2, rate: 1 }); director.whereIs = (i) => game.f[i].x / 1000;
  if (acts) act(acts, nextLine); else nextLine();
}
function act(acts: Act[], then: () => void) {
  hud.scene(); acting = new Scene(lab, acts, () => { acting = null; show[0] = show[1] = null; then(); });
}
function nextLine() {
  const t = talking; if (!t) return;
  if (++t.at >= t.lines.length) { talking = null; t.then(); return; }
  if (t.lines[t.at]![0] === '*') { t.now = null; hud.scene(); CUES[t.lines[t.at]![1]]!(() => { if (talking === t) nextLine(); }); return; }
  const [who, text] = t.lines[t.at]!, same = (c: string) => LOOKS[c]?.body ?? c, i = who === game.f[0].char ? 0 : same(who) === same(game.f[1].char) ? 1 : -1, final = t.at === t.lines.length - 1;
  t.now = hud.line(ROSTER[who]!.name, text, i === 0 ? 0 : 1);
  sound.play('swing', { vol: 0.25, rate: 0.9 }); sound.slam(0.25, 1.1);
  // the words are read; what is heard is the mood
  if (i >= 0) cry(i, 'hm', 0.75, 1, 0); else sound.voice(LOOKS[who]?.body ?? who, 'hm', { vol: 0.4, rate: PITCH[who] ?? 1, rest: 0 });
  if (i < 0) { director.play([{ eye: [0.5, 0.45, 4.2], look: [0, 1.0, 0], fov: 38, secs: 99 }], 0, 1); return; }
  const p = game.f[i as 0 | 1]!, odd = t.at % 2, tilt = odd ? 0.03 : -0.02;
  film(i);
  // the speaker stands on a third with room in front of the eyes; nearer for the last line
  // a big head needs more room, and more of it above the face: a crown belongs in the picture
  const big = LOOKS[p.char]!.head / 0.46, back = big ** 0.75, up = Math.max(0, big - 1) * 0.26;
  // in between: over the shoulder of the one who listens, and now and then both of them from low down
  if (!final && t.at % 4 === 0) { const near: [number, number, number] = [2.2, 0.12 + up, 1.2 * back ** 2], look: [number, number, number] = [0.12, up - 0.08, 0]; director.play([{ face: true, eye: [2.55, 0.16 + up, 1.35 * back ** 2], eye2: near, look, fov: 33, fov2: 31, roll: -0.015, secs: 7 }, { face: true, eye: near, look, fov: 31, roll: -0.015, secs: 99 }], p.x / 1000, p.facing); return; }
  if (!final && t.at % 4 === 3) { director.play([{ eye: [0.9, 0.42, 4.7], eye2: [0.35, 0.5, 4.1], look: [0.1, 1.05, 0], fov: 38, secs: 7, pair: true }, { eye: [0.35, 0.5, 4.1], look: [0.1, 1.05, 0], fov: 38, secs: 99, pair: true }], 0, p.facing); return; }
  const d = (final ? 1.25 : odd ? 1.7 : 2.1) * back, eye: [number, number, number] = [0.95, odd ? -0.22 : 0.02, d], look: [number, number, number] = [0.34, up - 0.12, 0];
  director.play([{ face: true, eye: [eye[0] * 1.14, eye[1], d * 1.16], eye2: eye, look, fov: 36, fov2: 34, roll: tilt, secs: final ? 3.2 : 5 }, { face: true, eye, look, fov: 34, roll: tilt, secs: 99 }], p.x / 1000, p.facing);
}

function toFight() {
  const b = bout; if (![b.you, b.foe].every((q) => here.has(q))) { withThem([b.you, b.foe], toFight); return; }
  blank(); mode = 'fight'; stage.go(b.place ?? HOME[b.foe === 'lofi' ? b.you : b.foe] ?? 'shrine');
  game = createGame(b.you, b.foe, b.seed ?? (b.kind === 'demo' ? Number(params.get('seed') ?? 7) : (Date.now() & 0xffff) + 1), b.kind === 'lesson' || b.kind === 'dojo');
  kindling = 0; kindled = answer = false; if (canKindle()) renderer.compile(scene, camera);
  if (b.bars) game.f[1].meter = b.bars * 1000;
  game.take = [100, softness(b)];
  if (b.ablaze) { kindled = true; game.f[0].meter = game.f[1].meter; }
  const h = b.kind === 'versus' || b.kind === 'story' ? hard(b.kind === 'story') : HARD[1]!;
  // full aura: everyone, from the first bell. Who catches fire in the middle of the last fight still has his moment there
  const waits = canKindle() && b.kind === 'story';
  game.glow = glows(b); if (game.glow) { for (const p of game.f) { p.meter = 3000; p.style = 1000; } if (!waits) kindled = true; }
  twinFace(b.you, b.foe); hud.poster(false); setPaper(false); showOnly([0, 1]);
  for (const i of [0, 1]) { const v = viewOf(i); if (v instanceof FighterView && ((b.ablaze && v.look.fuel) || game.glow)) v.blaze = 1; }
  if (b.kind !== 'demo') game.qteFor = b.kind === 'local' || b.kind === 'online' ? 2 : you;
  if (b.kind === 'arcade' && run) { game.need = 1; game.f[0].hp = run.hp; }
  controls.two = b.kind === 'local'; hud.prompts(controls.two ? [controls.names(0), controls.names(1)] : null);
  const saint = !b.ghost && ['versus', 'arcade', 'story'].includes(b.kind) && h === HARD[SAINT], burns = !!game.glow && !saint, more = burns ? Math.max(h.level, HARD[AURA]!.level) : h.level;
  brains = [newBrain(6), newBrain(saint ? 10 : Math.max(0, Math.min(burns ? 11 : 10, b.level + more)), b.ghost || b.kind === 'demo' ? {} : memory.moves, b.ghost ? ghost?.moves : undefined)]; brains[1]!.master = saint;
  bestCombo = 0; clock = 0; acc = 0; tally = readStats(null);
  director.snap(followFight());
  hud.setup(game, b.kind === 'demo' ? -1 : you, b.kind === 'local' ? ['PLAYER 1', 'PLAYER 2'] : b.kind === 'online' ? (you ? ['RIVAL', 'YOU'] : ['YOU', 'RIVAL']) : [undefined, b.ghost ? 'GHOST' : b.kind === 'dojo' ? doing().label : undefined]); drill = null; hud.drill(null);
  hud.showFight(true); hud.enter();
  sound.music(tuneOf(b));
  if (b.kind === 'dojo') { game.phase = 'fight'; game.f[0].x = -900; game.f[1].x = 900; atEase(); }
  if (b.kind === 'lesson') { game.phase = 'fight'; game.open = true; game.f[0].x = -900; game.f[1].x = 900; lesson = new Lesson(); hud.lesson(lesson.step, 0, STEPS.length); }
}

/** In the dojo everything is open: the bars are full, every string is there, and nobody goes down for good. */
let drill: Drill | null = null;
/** What the other one does there: chosen in the pause menu, and remembered. */
const doing = () => PARTNER.find((p) => p.id === keep.get('dojo')) ?? PARTNER[0];
function dojoFoe(mine: number) { const id = doing().id; if (id !== 'drill') { if (drill) { drill = null; hud.drill(null); } return partner(game, id, brains[1]!); } return (drill ??= new Drill()).foe(game, mine); }
function drilled() {
  if (!drill) return; const was = drillBeat, good = drill.watch(game) && drill.view.note === 'Parried', b = drill.view.beat; drillBeat = b;
  if (b && b !== was) sound.play('wood', { vol: b === 3 ? 1 : 0.7, rate: b === 3 ? 1.5 : 1 }); if (good) sound.slam(0.6, 1.2);
  hud.drill(drill.view, controls.names(0)[0]);
}
let drillBeat = 0;
function atEase() { for (const p of game.f) { const max = ROSTER[p.char]!.hp; if (p.hp < max / 2) p.hp = max; if (p.state !== 'attack' && !game.qte) p.meter = 3000; p.style = 1000; p.calm = 0; } }
function toResult() {
  const b = bout, g = game, two = b.kind === 'local' || b.kind === 'online', left = g.wins[0] > g.wins[1], won = b.kind === 'online' ? left === (you === 0) : left;
  if (b.kind === 'demo') { params.set('seed', String((Date.now() & 0xffff) + 1)); toFight(); return; }
  if (b.kind !== 'local' && bestCombo > Number(keep.get('combo') ?? 0)) keep.set('combo', String(bestCombo));
  if (!two) { memory = learn(memory, g.f[you]!.habits, won, String(g.f[you]!.char), { ...tally, level: brains[1]!.level }); saveLocal(memory); ghostLink = ''; }
  if (b.kind === 'arcade') { runResult(g, won); return; }
  if (b.kind === 'story' && won) {
    lost = 0; const n = b.chapter!, c = STORY[n]!; told(n + 1);
    // the last word, he walks on, what is said about it afterwards, a small game, and what comes of that
    const on = () => nextChapter(n), sink = () => talk('fud', [], SINKING, () => go('dive', on), 'lake', [0], 'goofy');
    const small = () => { if (c.play) toPlay(c.play, () => go('shatter', c.falls ? sink : on)); else on(); };
    const done = () => { if (c.card) go('cut', () => card(c.card!, () => go('cut', small))); else go('shatter', small); };
    if (c.straight) { talk(b.foe, c.after, null, on, c.place); return; }
    talk(b.foe, c.after, null, () => { if (n + 1 < STORY.length) act(LEAVING, done); else done(); }, c.place, [0, 1], c.mood === 'goofy' ? 'goofy' : 'story');
    return;
  }
  if (b.kind === 'story') { lost++; b.level = Math.max(0, b.level - 0.4); }
  const f = g.f[left ? 0 : 1]!, time = Math.round(clock), combo = bestCombo;
  blank(); mode = 'result'; hero(f.char, 2.2); backdrop.show(true, !won && b.kind !== 'local');
  game.wins = won || b.kind === 'local' ? [1, 0] : [0, 1]; pose(0, 'REPLY', game.wins[0] && LOOKS[f.char]!.dances ? undefined : 5);
  sound.music(won || b.kind === 'local' ? 'menu' : b.kind === 'story' ? 'fallen' : 'lost');
  const list: Item[] = two ? [
    { label: 'REMATCH', run: () => { sound.pick(); if (b.kind === 'local') { go('brush', toFight); return; } const r = room; if (!r || r.again[you]) return; r.again[you] = true; r.link.send({ t: 'again', n: r.n }); hud.wait('WAITING FOR THEM'); rematch(); } },
    { label: 'FIGHTERS', run: () => { sound.pick(); if (wipe.busy) return; if (room) { room.mine = room.theirs = null; room.lock = null; room.picks = true; room.link.send({ t: 'change' }); } go('shatter', () => toSelect()); } },
    { label: 'MAIN MENU', run: () => { if (bound()) { askLeave(); return; } sound.pick(); go('shatter', () => toMenu(), [0.7, 0.4]); } },
  ] : [
    { label: won ? 'REMATCH' : 'TRY AGAIN', run: () => { sound.pick(); go('brush', toFight); } },
    ...(b.kind === 'story' || b.ghost ? [] : [{ label: 'FIGHTERS', run: () => { sound.pick(); go('shatter', () => toSelect(), [0.7, 0.4]); } }]),
    { label: 'MAIN MENU', run: () => { sound.pick(); go('shatter', () => toMenu(), [0.7, 0.4]); } },
    { label: 'SEND YOUR GHOST', note: 'Whoever opens the link has to fight you.', run: () => { sound.pick(); go('cut', () => rite(f.char === g.f[0].char ? f.char : String(g.f[0].char))); } },
  ];
  hud.result(won, [['rounds', `${g.wins[0]}-${g.wins[1]}`], ['best combo', String(combo)], ['seconds', String(time)]], list, b.kind === 'local' ? (left ? 'PLAYER 1' : 'PLAYER 2') : won ? 'WIN' : 'LOSE', b.kind === 'local' || won ? undefined : advice(g));
}

/** The ghost leaves the body: darkness, his shape torn off him again and again, and a pillar of light that takes it away. */
let ghostLink = '';
function rite(char: string) {
  blank(); mode = 'rite'; hud.poster(false); setPaper(false); stage.go('shrine'); game = createGame(char, char === 'fud' ? 'lofi' : 'fud'); game.f[0].x = 0; game.f[0].facing = -1; showOnly([0]);
  const look = LOOKS[char]!, h = ROSTER[char]!.height / 1000;
  fx.darken(999, look.trail); sound.music(null); sound.superStart(); film(0);
  // he stands on the right third and looks at the words
  director.play([{ eye: [-1.9, 0.35, 4.3], eye2: [-1.25, 0.4, 3.5], look: [-0.95, h * 0.6, 0], fov: 40, fov2: 36, roll: 0.05, secs: 2.4 }, { eye: [-1.25, 0.4, 3.5], look: [-0.95, h * 0.6, 0], fov: 36, roll: 0, secs: 9999 }], 0, 1);
  pose(0, 'REPLY', 5);
  hud.rite('LEAVING', 'Your way of fighting is being written down where nobody can erase it.', [], false, ['Packing up your habits', 'Handing them to the network', 'Waiting for its word', 'Still waiting. It is slow today']);
  let over = false;
  const tear = (n: number) => { if (over || mode !== 'rite') return; const v = viewOf(0); v.ghosts.stamp(1.5); v.hitFlash(0.5); fx.storm(v.chest(at).clone(), 3 + (n % 3), 1.5, look.trail, 0.4); fx.frost(at.setY(h * 0.6), 14); director.shake(0.25 + Math.min(0.4, n * 0.03)); sound.play('chime', { vol: 0.6, rate: 0.5 + n * 0.05 }); sound.play('swing', { vol: 0.4, rate: 0.6 }); later(Math.max(0.28, 0.85 - n * 0.06), () => tear(n + 1)); };
  later(0.5, () => tear(0));
  const least = new Promise<void>((r) => later(3.2, r));
  const back: Item = { label: 'BACK', run: () => { sound.pick(); go('dive', () => toMenu()); } };
  Promise.all([ghostLink ? Promise.resolve(ghostLink) : saveWalrus(memory).then((id) => `${location.origin}${location.pathname}?ghost=${id}`), least]).then(([link]) => {
    if (mode !== 'rite') return;
    over = true; ghostLink = link; fx.beam(0, 3.4, 1.8, look.trail); fx.storm(new THREE.Vector3(0, h * 0.6, 0), 14, 4, look.trail, 1); fx.cracks(0, 12); stage.flash = 1; post.blow(new THREE.Vector2(0.67, 0.5), 1); post.cut(new THREE.Vector2(0.67, 0.5), 1.4, 1); director.shake(1); sound.ko(); sound.thunder(0.8);
    later(2.4, () => sound.music('menu'));
    later(0.5, () => hud.rite('GHOST SENT', `<a href="${link}">${link.replace(/^https?:\/\//, '')}</a>`, [{ label: 'COPY THE LINK', note: 'Whoever opens it has to fight you.', run: () => { void navigator.clipboard?.writeText(link).then(() => { sound.slam(); director.shake(0.5); hud.rite('COPIED', 'Send it to someone.', [back]); }).catch(() => {}); } }, back]));
  }).catch(() => { if (mode !== 'rite') return; over = true; fx.lift(); sound.quake(); sound.music('menu'); hud.rite('NO ANSWER', 'The network did not reply. Nothing was sent.', [{ label: 'TRY AGAIN', run: () => rite(char) }, back]); });
}
// ---------------------------------------------------------------- a wallet, for whoever wants one
/** Which wallet and which account, chosen by the player and remembered here. */
const purse = () => { const [name = '', a] = (keep.get('purse') ?? '').split('|'); return isAddress(a) ? { name, a } : null; };
const lap = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
/** A finished arcade run waits here, in seconds, until it is written down. */
const unwritten = () => Math.max(0, Math.round(Number(keep.get('clear') ?? 0)) || 0);
/** A slow answer must not open its page over another one. */
let errand = 0;
const toYou: Item = { label: 'BACK', run: () => { sound.pick(); go('brush', toMe); } };
/** The same page with something else on it: nothing is wiped, so a press still counts as one when the wallet wants to open its window. */
function tell(head: string, sub: string, list: Item[], busy: string[] = []) { const mine = ++errand; hud.rite(head, sub, list, false, busy); return () => mine === errand && mode === 'rite'; }
function toPurse() {
  const me = purse(), late = unwritten(); page('WALLET', '', [toYou]);
  if (!me) {
    const why = 'Nobody needs one to play. With a Sui wallet, your ghost and the arcade runs you finish are written down in your own name. It is the test network: it costs no real money.';
    const still = tell('WALLET', why, [toYou], ['Looking for wallets']);
    wallets().then((all) => { if (still()) tell('WALLET', why, [...all.slice(0, 4).map((w): Item => ({ label: plainName(w.name).toUpperCase(), note: 'Connect this one', run: () => {
      sound.pick(); const here = tell('CONNECTING', 'The wallet asks you now, in a window of its own.', [toYou], ['Waiting for the wallet']);
      connect(w).then((a) => { keep.set('purse', `${plainName(w.name)}|${a}`); sound.slam(); if (here()) toPurse(); }).catch(() => { if (here()) tell('NOT CONNECTED', 'The wallet said no, or was closed. Nothing has changed.', [{ label: 'TRY AGAIN', run: () => { sound.pick(); toPurse(); } }, toYou]); });
    } })), toYou]); }).catch(() => { if (still()) tell('WALLET', 'No wallet could be found. Everything else works without one.', [toYou]); });
    return;
  }
  const line = `<b class="k">${brief(me.a)}</b>`, still = tell('WALLET', line, [
    ...(late ? [{ label: 'KEEP THE CLEAR', note: `Arcade finished in ${lap(late)}`, run: () => { sound.pick(); void toKeep('clear'); } }] : []),
    ...(memory.fights ? [{ label: 'KEEP MY GHOST', note: 'The way you fight, in your name', run: () => { sound.pick(); void toKeep('ghost'); } }] : []),
    { label: 'DISCONNECT', run: () => { sound.swing(true); keep.set('purse', ''); void disconnect(); toPurse(); } }, toYou,
  ]);
  kept(me.a).then((k) => { if (still()) hud.retell(`${line} ${k.id ? `Arcade clears: ${k.clears}.${k.best ? ` Best: ${lap(k.best)}.` : ''}` : 'Nothing written down yet.'}`); }).catch(() => {});
}
/** Writes one thing down. A clear needs something to stand on: whoever has nothing there yet signs for the ghost first. */
async function toKeep(what: 'ghost' | 'clear') {
  const me = purse(); if (!me) { toPurse(); return; }
  const retry: Item = { label: 'TRY AGAIN', run: () => { sound.pick(); void toKeep(what); } };
  let still = tell('ONE MOMENT', 'Getting it ready.', [toYou], ['Packing it up', 'Handing it to the network', 'Waiting for its word', 'Still waiting. It is slow today']);
  try {
    const have = await kept(me.a), first = what === 'clear' && !have.id, ghostly = what === 'ghost' || first;
    const send = await prepare(ghostly ? { do: 'ghost', blob: await saveWalrus(memory) } : { do: 'clear', seconds: unwritten() }, me.name, me.a); if (!still()) return;
    still = tell('READY', first ? 'Two things to sign the first time: your ghost, then the clear.' : 'Your wallet shows you what it is, and you sign it there.', [{ label: 'SIGN', note: ghostly ? 'Your ghost' : 'Your clear', run: () => {
      sound.pick(); still = tell('SIGNING', 'Look at your wallet.', [toYou], ['Waiting for you', 'Waiting for you', 'Waiting for the network', 'Still waiting']);
      send().then(() => {
        if (!ghostly) keep.set('clear', '0'); if (!still()) return;
        if (first) { void toKeep('clear'); return; }
        sound.slam(1, 0.8); director.shake(0.6); tell('WRITTEN', ghostly ? 'Your ghost is yours now.' : 'Nobody can take that one away.', [toYou]);
      }).catch(fail);
    } }, toYou]);
  } catch (e) { fail(e); }
  function fail(e: unknown) {
    if (!still()) return; const why = e instanceof PurseError ? e.why : 'failed'; sound.quake();
    if (why === 'poor') tell('NO COINS', `Writing costs a little test money, and that is free: <a href="${FAUCET}/?address=${me!.a}" target="_blank" rel="noopener">faucet.sui.io</a>`, [retry, toYou]);
    else if (why === 'refused') tell('NOT SIGNED', 'The wallet said no, or was closed. Nothing was written.', [retry, toYou]);
    else tell('NO ANSWER', 'The network did not reply. Look at your wallet before you try again.', [retry, toYou]);
  }
}
// ---------------------------------------------------------------- the small games and the wall
const ALL_GAMES = Object.keys(GAMES) as GameId[], met = (g: GameId) => keep.get(`met.${g}`) === '1', bestOf = (g: BoardId) => Number(keep.get(`best.${g}`) ?? 0);
picture.onStep = (char, x) => { if (acting) sound.step(false, Math.max(-0.6, Math.min(0.6, x / 6)), 0.2, ROSTER[char]!.half / 260); };
let playing: MiniGame | null = null, played: { id: BoardId; next: (() => void) | null } | null = null;
/** `next` is where the story goes on; without it the game was opened from the menu. */
function toPlay(id: GameId, next: (() => void) | null = null) {
  withThem(id === 'draw' ? ['lofi', ...RIVALS.map(([c]) => c)] : ['lofi', 'fud'], () => {
    blank(); mode = 'play'; sound.music('goofy'); played = { id, next }; keep.set(`met.${id}`, '1'); hud.poster(false); setPaper(false); stage.go(id === 'cut' ? 'market' : id === 'ice' ? 'lake' : 'gate');
    game = createGame('lofi', 'fud'); showOnly([0]);
    // the rules first, on a page of their own, and the game when they are read
    const how = GAMES[id], back: Item = { label: next ? 'SKIP' : 'BACK', run: () => { sound.pick(); if (next) next(); else go('brush', () => toGames()); } };
    hud.rite(how.name, both(spell(how.how), how.touch), [{ label: 'START', run: () => { sound.pick(); sound.slam(); go('cut', () => { blank(); mode = 'play'; document.body.classList.add('playing'); acc = 0; playing = new MiniGame(lab, id, (n) => go('shatter', () => played_(id, n))); director.snap(follow()); }); } }, back]);
  });
}
function played_(id: GameId, score: number) {
  const next = played?.next ?? null, best = bestOf(id), record = score > best; if (record) keep.set(`best.${id}`, String(score));
  blank(); mode = 'wall'; hero('lofi', 2.2); black = true; pose(0, record ? 'REPLY' : '5J', record ? 5 : 7); sound.music('goofy');
  const list: Item[] = [{ label: 'AGAIN', run: () => { sound.pick(); go('cut', () => toPlay(id, next)); } }];
  if (next) list.unshift({ label: 'GO ON', run: () => { sound.pick(); next(); } });
  if (score > 0) list.push({ label: 'SIGN THE WALL', note: 'Your three letters, where every player can see them.', run: () => { sound.pick(); go('cut', () => toSign(id, score, next)); } });
  list.push({ label: 'BACK', run: () => { sound.pick(); go('brush', () => (next ? toMenu() : toGames())); } });
  hud.result(true, [['score', String(score)], [record ? 'was the best' : 'best', String(best)]], list, record ? 'BEST' : 'DONE');
}
const WALL: BoardId[] = ['run', ...ALL_GAMES], wallName = (g: BoardId) => (g === 'run' ? 'ARCADE' : GAMES[g].name);
function toSign(id: BoardId, score: number, next: (() => void) | null) {
  played = { id, next };
  blank(); mode = 'wall'; setPaper(true, SKY); backdrop.show(true); hud.poster(true); showOnly([]);
  const back = () => { sound.pick(); if (next) next(); else go('brush', () => toGames()); };
  let sent = false;
  hud.initials({ head: 'SIGN IT', corner: String(score), text: 'Three letters and the number go on a public wall. Nobody can take them down, you included.', go: 'SIGN' }, /^[A-Z]{3}$/.test(keep.get('initials') ?? '') ? keep.get('initials')! : 'AAA', (n) => {
    if (sent) return; sent = true; keep.set('initials', n); sound.pick(); sound.slam(1, 0.7); director.shake(0.6);
    hud.rite('SIGNING', 'Three letters and a number.', [], false, ['Writing it down', 'Waiting for the network', 'Still waiting. It is slow today']);
    sendScore({ g: id, n, s: score }).then(() => { if (mode !== 'wall') return; sound.slam(1, 0.6); sound.play('boom', { vol: 0.8 }); go('cut', () => toWall({ g: id, n, s: score }, next)); })
      .catch(() => { if (mode !== 'wall') return; sound.quake(); hud.rite('NO ANSWER', 'The network did not reply. Your score is kept on this device.', [{ label: 'TRY AGAIN', run: () => toSign(id, score, next) }, { label: next ? 'GO ON' : 'BACK', run: back }]); });
  }, back);
}
/** Everyone's best, read from the network. The one just signed is shown at once: the network can take a moment to list it. */
function toWall(mine?: { g: BoardId; n: string; s: number }, next: (() => void) | null = null, first = false) {
  blank(); mode = 'wall'; setPaper(true, SKY); backdrop.show(true); hud.poster(true); showOnly([]); sound.music('menu');
  const say = hud.board([{ label: next ? 'GO ON' : 'BACK', run: () => { sound.pick(); if (next) next(); else go('brush', () => (first ? toMenu('SCORES') : toGames())); } }]), me = keep.get('initials');
  loadScores().then((all) => { if (mode !== 'wall') return; const r = rank(mine ? [...all, mine] : all); champ = r.run[0] ?? champ; sound.swing(true); say(WALL.map((g) => ({ name: wallName(g), rows: r[g].map((s): [string, number, boolean] => [s.n, s.s, s.n === me]) }))); })
    .catch(() => say('The network did not reply.'));
}
function toGames(at = 0) {
  blank(); mode = 'pick'; hero('lofi', 2.25); black = true; sound.music('menu'); up = () => toFights('GAMES');
  const list: Item[] = ALL_GAMES.filter(met).map((g) => ({ label: GAMES[g].name, note: bestOf(g) ? `Best ${bestOf(g)}` : 'Not played yet', run: () => { sound.pick(); go('cut', () => toPlay(g)); } }));
  list.push({ label: 'THE WALL', note: 'Everyone who signed', run: () => { sound.pick(); go('cut', () => toWall()); } });
  list.push({ label: 'BACK', run: () => { sound.pick(); go('brush', up); } });
  hud.sheet('GAMES', list, posing(1), at);
}
/** The last picture is the game itself: he sleeps, and the other one goes. */
function toEnd() {
  withThem([...CAST], () => {
    draw_(ENDING, PAPER, () => {}); mode = 'end';
    const news = keep.get('open') !== '1'; keep.set('open', '1');
    later(17, () => { if (mode === 'end') { hud.end('THE END', news ? 'FULL AURA IS OPEN' : ''); sound.slam(1, 0.6); if (news) later(1.1, () => sound.fire(0.8, 0.9)); } });
  });
}

// ---------------------------------------------------------------- pause
function pause() {
  if (mode !== 'fight' || paused || wipe.busy) return;
  // over the network nobody can stop the other one's clock
  const live = bout.kind === 'online';
  paused = !live; sound.duck(Infinity, 260); sound.swing(true); sound.slam(0.8, 0.8);
  const quit = (to: () => void, kind: WipeKind = 'shatter') => { hud.resume(); paused = false; sound.unduck(); go(kind, to); };
  const list: Item[] = [{ label: 'RESUME', run: resume }, { label: 'MOVE LIST', run: () => openMoves(String(game.f[you]!.char)) }, { label: 'CONTROLS', run: openPads }];
  if (bout.kind === 'dojo') { const at = list.length, says = () => `THEY: ${doing().label}`; list.push({ label: says(), run: () => { keep.set('dojo', PARTNER[(PARTNER.indexOf(doing()) + 1) % PARTNER.length]!.id); hud.relabel(at, says()); hud.tag(doing().label); if (doing().id !== 'drill') { drill = null; hud.drill(null); } sound.pick(); } }); }
  if (bout.kind === 'dojo') list.push({ label: 'START OVER', run: () => quit(toFight, 'cut') }, { label: 'FIGHTERS', run: () => quit(() => { against = 'dojo'; toSelect(); }) });
  else if (bout.kind === 'lesson') list.push({ label: 'SKIP TRAINING', run: () => quit(() => bout.then?.()) });
  else if (!live && bout.kind !== 'arcade') list.push({ label: 'RESTART', run: () => quit(toFight) });
  list.push({ label: live ? 'LEAVE' : 'MAIN MENU', run: () => quit(() => toMenu()) });
  hud.pause(list);
}
function resume() { hud.resume(); paused = false; controls.reset(); sound.unduck(); sound.swing(); }
function openMoves(char: string) { sound.page(); hud.moves(char, () => { sound.page(); if (paused) { paused = false; pause(); } else { hud.resume(); controls.reset(); } }); }
function openPads() { sound.page(); hud.pads(() => { sound.page(); if (paused) { paused = false; pause(); } else { hud.resume(); controls.reset(); } }, { at: controls.mode, pick: (m) => { keep.set('touch', m); controls.mode = m; controls.reset(); sound.pick(); }, moves: () => { sound.page(); hud.moves(paused ? String(game.f[you]!.char) : 'lofi', openPads); } }); }
controls.mode = hud.thumb = (['swipe', 'stick', 'dpad'] as const).find((m) => m === keep.get('touch')) ?? 'swipe';
controls.onHands = () => { if (mode === 'fight') hud.prompts([controls.names(0), controls.names(1)]); };
controls.onPad = (s) => hud.toast(`${s === 'ps' ? 'PLAYSTATION' : 'XBOX'} PAD READY`);

controls.onAway = (away) => { hud.away(away); if (away && bout.kind !== 'demo' && bout.kind !== 'online') pause(); };
// a small game is only a game once it runs: its first page is a menu like any other
controls.menus = () => hud.overlayOpen || (mode !== 'fight' && !playing && mode !== 'lab');
controls.anyKey = () => { sound.unlock(); advance = true; };
hud.onTick = () => sound.tick();
let skipAt = -1e9;
function skipTalk() {
  if (mode !== 'talk' || wipe.busy || hud.overlayOpen) return; advance = false; sound.page();
  if (talking) { const t = talking; talking = null; acting = null; t.then(); } else if (acting) acting.leave(); else reading?.();
}
hud.onSkip = skipTalk;
controls.onKey = (code, key) => {
  if (mode === 'lab') return false;
  const over = hud.overlayOpen;
  // where letters are typed, P is a letter
  if (code !== 'Escape' && !over && hud.onCode) { sound.unlock(); if (wipe.busy || hud.onCode(code, key)) return true; }
  if (code === 'Escape' || (code === 'KeyP' && (mode === 'fight' || over))) {
    if (over) { if (paused) resume(); else if (spar) spar(false); else { hud.resume(); controls.reset(); sound.page(); } }
    else if (mode === 'fight') pause();
    else if (bound()) askLeave();
    // one step back, and never further: a page that has a line for it knows best where that is
    else if (!playing && mode !== 'talk' && hud.wayBack('BACK', ...(mode === 'result' && bout.kind !== 'online' ? ['FIGHTERS'] : []))) { if (!wipe.busy) void hud.wayBack('BACK', 'FIGHTERS')!.run(); }
    else if (mode === 'menu') go('dive', () => toTitle(true)); else if (mode === 'pick') { if (picking?.side) go('cut', () => toSelect(0)); else if (picking) { const from = { cpu: 'VERSUS', arcade: 'ARCADE', local: 'TWO PLAYERS', online: 'TWO PLAYERS', dojo: '' }[against]; go('brush', () => (from ? toFights(from) : toTraining('DOJO'))); } else go('brush', up); } else if (mode === 'where') go('brush', () => toSelect(1));
    else if (mode === 'play' || mode === 'wall') { const next = played?.next; playing = (playing?.dispose(), null); if (next) go('shatter', next); else go('brush', () => toGames()); }
    else if (mode === 'talk' && talking) { const t = talking; talking = null; acting = null; t.then(); }
    else if (mode === 'talk' && acting) acting.skip();
    else if (mode === 'rite' && hud.wayBack('MAIN MENU')) go('brush', () => toFriends());
    else if (mode === 'result' || mode === 'rite') go('brush', () => toMenu());
    return true;
  }
  // twice the heavy one, quickly: enough talking
  if (mode === 'talk' && !over && (code === 'KeyK' || code === 'PadHeavy')) { const now = performance.now(); if (now - skipAt < 500) { skipAt = -1e9; skipTalk(); return true; } skipAt = now; return false; }
  if (!over && picking) { sound.unlock(); pickKey(code); return true; }
  if (playing) return false;
  if (over || mode === 'where' || mode === 'menu' || mode === 'pick' || mode === 'result' || mode === 'rite' || mode === 'wall' || mode === 'play') {
    const way = ['ArrowUp', 'KeyW', 'ArrowLeft', 'KeyA'].includes(code) ? -1 : ['ArrowDown', 'KeyS', 'ArrowRight', 'KeyD'].includes(code) ? 1 : 0;
    if (way) { sound.unlock(); if (!wipe.busy) hud.nav(way); return true; }
    if (['Enter', 'Space', 'KeyJ', 'KeyK'].includes(code)) { sound.unlock(); if (!wipe.busy) hud.nav(0); return true; }
    return over;
  }
  return false;
};
// an iPhone only lets sound start when the finger comes up again, and takes it back after a call
for (const e of ['pointerup', 'touchend', 'click'] as const) addEventListener(e, () => sound.unlock(), { passive: true });
/** On a phone the first tap also takes the whole screen, sideways, where the phone allows it. */
if (TOUCH && !params.has('dev')) addEventListener('click', () => { const r = document.documentElement; if (document.fullscreenElement || !r.requestFullscreen) return; void r.requestFullscreen({ navigationUI: 'hide' }).then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => { /* not here */ }); }, { once: true });
document.addEventListener('visibilitychange', () => sound.hush(document.hidden));
document.addEventListener('visibilitychange', () => { if (document.hidden && bout.kind !== 'demo' && bout.kind !== 'online') pause(); });

// ---------------------------------------------------------------- what happens when something happens
const at = new THREE.Vector3(), v2 = new THREE.Vector2(), v3 = new THREE.Vector3(), faceNow = new THREE.Vector3();
const onScreen = (p: THREE.Vector3) => { v3.copy(p).project(camera); return v2.set(v3.x * 0.5 + 0.5, v3.y * 0.5 + 0.5); };
const panOf = (x: number) => (x - camera.position.x) / 3;
const TRAIL_ANGLE: Record<string, number> = { h: 0.2, rise: 1.0, low: 0.06, thrust: 0.02, slam: -0.9, back: -0.3, spin: 0.45, none: 0.2 };
/** Close shots follow this fighter's face. */
function film(i: number) { director.faceAt = () => viewOf(i).face(faceNow); }

/** A blow that takes the hat off: a heavy one once they are worn down, and always the last. */
function loseHat(i: number, dir: number, power = 1) {
  const v = viewOf(i); if (!(v instanceof FighterView) || !v.hat || !v.hat.knock(scene, dir, power)) return;
  v.hat.onLand = (x, z) => { fx.dust(v3.set(x, 0.05, z).clone(), 6); sound.step(false, panOf(x)); };
  sound.play('swing', { vol: 0.5, rate: 1.5 });
}

// ---------------------------------------------------------------- Try-Hard catches fire, and Lofi wakes up
/** Seconds the fight waits while he does, and whether he already has. */
let kindling = 0, kindled = false;
/** Only as the boss: the last chapter, and the last fight of an arcade run. */
const canKindle = () => mode === 'fight' && ((bout.kind === 'story' && bout.foe === 'harder' && !bout.ablaze) || (bout.kind === 'arcade' && bout.foe === 'tryhard'));
/** Lofi answers it in the last chapter; and in the arcade, once the story is over. */
const canWake = () => game.f[0].char === 'lofi' && (bout.kind === 'story' || Number(keep.get(TOLD) ?? 0) >= STORY.length);
let answer = false;
function kindle(i = 1) {
  const v = viewOf(i); if (!(v instanceof FighterView) || !v.look.fuel) return;
  kindled = true; kindling = 1.75; answer = i === 1 && canKindle() && canWake(); const cold = v.look.fuel === 'ice';
  const p = game.f[i as 0 | 1]!, x = p.x / 1000, d = p.facing, h = v.height, c = cold ? '#58b8ff' : '#ff8a1c', up = (y: number) => new THREE.Vector3(x, h * y, 0.1);
  director.plain = post.plain = false; pose(i, '8J', 10); film(i);
  hud.cutin(cold ? 'WIDE AWAKE' : 'TRY-HARDEST', i); sound.superStart(); fx.darken(2.2, c); post.dim(0.7, 0.7); post.lines(0.7, 1.2);
  director.play([
    { face: true, eye: [1.0, -0.12, 1.7], eye2: [0.72, 0.02, 1.2], look: [0.05, -0.02, 0], fov: 38, fov2: 32, roll: -0.12, roll2: -0.03, secs: 0.95 },
    { eye: [2.0, 0.4, 3.6], eye2: [1.6, 0.7, 4.3], look: [0, h * 0.62, 0], fov: 40, fov2: 36, roll: 0.09, roll2: 0.02, secs: 0.8 },
  ], x, d);
  // from the feet to the crown while the camera is on his face
  let k = 0; const already = v.blaze;
  const climb = () => { k = Math.min(1, k + 0.05); v.blaze = Math.max(k, already); if (k < 1) later(0.03, climb); };
  later(0.16, climb); if (cold) { sound.ice(1, 0.6); sound.thunder(0.7); } else sound.fire(1, 0.7);
  // he has slept for three hundred years, and now he has not: everything he has is there at once
  if (cold) { p.meter = 3000; p.style = 1000; p.calm = 0; p.hp = Math.max(p.hp, Math.round(ROSTER[p.char]!.hp * 0.5)); later(0.5, () => loseHat(i, -d, 1.7)); }
  later(0.95, () => { if (cold) { for (let n = 0; n < 5; n++) { const a = x + (n - 2) * 0.55; fx.bolt(new THREE.Vector3(a + 0.6, 7, -0.6), new THREE.Vector3(a, 0, -0.3), 0.2, 0.5); } fx.spikes(x + 0.5, 1, 6, 1.9, 1.5, 0.6); fx.spikes(x - 0.5, -1, 6, 1.9, 1.5, 0.6); fx.frost(up(0.6), 50); sound.thunder(1); sound.ice(1, 0.8); } else { fx.columns('fire', x + 0.7, 1, 4, 1.8, 1.7, 0.5); fx.columns('fire', x - 0.7, -1, 4, 1.8, 1.7, 0.5); sound.fire(1); } stage.flash = 0.8; stage.flashColor.set(c); fx.storm(up(0.6), 7, 2.6, c, 0.6); fx.glow(up(0.7), c, 46, 2); fx.beam(x, 1.7, 0.7, c); fx.cracks(x, 6); director.shake(0.9); post.blow(onScreen(up(0.6)), 1); sound.quake(); v.bend(1.25); });
}

/** A second form has the first one's throat, deeper or tighter. */
const PITCH: Record<string, number> = { fomo: 1.13, deep: 0.8, lava: 0.82, backup: 0.9, harder: 0.88 };
function cry(i: number, kind: Cry, vol = 1, rate = 1, rest?: number) { const c = game.f[i as 0 | 1]!.char; sound.voice(LOOKS[c]?.body ?? c, kind, { vol, rate: rate * (PITCH[c] ?? 1), pan: panOf(game.f[i as 0 | 1]!.x / 1000), key: `${c}${i}`, ...(rest === undefined ? {} : { rest }) }); }
/** A foot of this one, on this ground. Who floats, or rides, has none. */
function tread(i: number, vol = 0.5, heavy = false) { const p = game.f[i as 0 | 1]!, l = LOOKS[p.char]!, pan = panOf(p.x / 1000); if (l.hover) sound.play('splash', { vol: vol * 0.5, pan }); else if (!l.float) sound.step(heavy, pan, vol, ROSTER[p.char]!.half / 260, (l.body ?? p.char) === 'lofi'); }
/** What runs on as long as something is so: water under Blub, fire on whoever burns, the hum of full aura, her rocket. */
const lay = [false, false];
function hum() {
  const on = !paused && !black && (mode === 'fight' || mode === 'lab' || mode === 'talk'), talkative = mode === 'talk' ? 0.6 : 1;
  sound.air(mode === 'fight' || mode === 'lab' || mode === 'talk' || mode === 'play' ? stage.place : null, mode === 'talk' ? 1 : mode === 'play' ? 0.6 : 0.42); sound.still(paused);
  game.f.forEach((p, i) => {
    const v = viewOf(i), l = LOOKS[p.char]!, here = on && v.root.visible && p.y > -1000, fast = Math.min(1, Math.abs(p.vx) / 200), hot = v instanceof FighterView && v.blaze > 0.4, fire = l.burning || (hot && (v as FighterView).look.fuel === 'fire'), m = moveOf(p);
    sound.loop(`water${i}`, 'water', here && l.hover ? (0.14 + 0.4 * fast) * talkative : 0, 0.9 + 0.35 * fast);
    sound.loop(`fire${i}`, 'fire', here && fire ? (0.2 + 0.2 * fast) * talkative : 0, 1 + 0.2 * fast);
    sound.loop(`aura${i}`, 'aura', here && hot && !fire ? (0.1 + 0.08 * fast) * talkative : 0, 0.85 + i * 0.12 + 0.2 * fast);
    sound.loop(`ride${i}`, 'fire', here && p.state === 'attack' && m?.fx === 'ride' ? 0.6 : 0, 1.7, 5000, 0.06);
    // and the moment a body meets the ground
    const lying = p.state === 'down' || (p.state === 'ko' && p.y <= 0 && p.frame > 4); if (lying && !lay[i] && mode === 'fight') sound.fall(panOf(p.x / 1000), ROSTER[p.char]!.half / 260); lay[i] = lying;
  });
}
function onEvent(e: GameEvent) {
  at.set(e.x / 1000, e.y / 1000, 0.25);
  const actor = game.f[e.who as 0 | 1], x = e.x / 1000, pan = panOf(x);
  switch (e.type) {
    case 'round': {
      for (const i of [0, 1]) { const v = viewOf(i); if (v instanceof FighterView) v.hat?.wear(); }
      hud.clearCombos();
      const last = game.wins[0] === 1 && game.wins[1] === 1;
      hud.call(last ? 'final' : 'round', last ? '' : String(bout.kind === 'arcade' && run ? run.at + 1 : e.who));
      sound.slam(1, 0.8); sound.play('swing', { vol: 0.5, rate: 0.8, delay: 0.42 }); sound.play('boom', { vol: 0.8, rate: 0.8, delay: 1.08 }); sound.play('dash', { vol: 0.8, rate: 0.7, delay: 1.3 });
      const [a, b] = game.f, h = (p: Fighter) => ROSTER[p.char]!.height / 1000;
      director.play([
        { eye: [1.5, 0.35, 1.9], eye2: [1.15, 0.6, 1.6], look: [0, h(a) * 0.72, 0], fov: 36, fov2: 30, roll: 0.12, roll2: 0.04, secs: 0.52 },
        { eye: [2.8 - 1.5, 0.35, 1.9], eye2: [2.8 - 1.15, 0.6, 1.6], look: [2.8, h(b) * 0.72, 0], fov: 36, fov2: 30, roll: -0.12, roll2: -0.04, secs: 0.52 },
        { eye: [1.4, 0.5, 3.4], eye2: [1.4, 1.0, 5.6], look: [1.4, 1.1, 0], look2: [1.4, 1.02, 0], fov: 50, fov2: 34, secs: 0.6 },
      ], a.x / 1000, 1);
      pose(0, 'REPLY', undefined, 18); pose(1, 'REPLY', undefined, 18);
      break;
    }
    case 'fight': hud.call('fight'); sound.slam(1, 1); sound.clash(); post.lines(0.7); director.kick({ z: -0.8, fov: 8 }); director.shake(0.5); break;
    case 'wait': if (e.who === you && bout.kind !== 'demo') { hud.early(e.who); sound.play('tick', { vol: 0.35, rate: 0.6 }); } break;
    case 'rank': hud.rank(e.who, Number(e.move), !!e.heavy); if (e.heavy) { viewOf(e.who).ghosts.stamp(0.6); fx.glow(viewOf(e.who).chest(at), toneOf(game.f, e.who), 16, 4); if (e.who === you) sound.rank(Number(e.move)); } break;
    case 'start': {
      const def = ROSTER[actor!.char]!, m = def.moves[e.move!]!, name = def.strings.find((q) => q.move === e.move)?.name ?? def.names[e.move!];
      if (name && !m.cost) hud.say(e.who, name);
      // not with every cut: a fight is not a conversation
      if (!m.cost && Math.random() < (m.fx || m.damage > 60 ? 0.8 : 0.34)) cry(e.who, 'go', m.fx ? 0.85 : 0.6);
      // a slow blade says so before it comes: a star on its tip and a ring, and whoever answers it now turns it aside
      if (!m.cost && !m.travel && !m.counter && m.startup >= SEEN && game.f[e.who as 0 | 1].y === 0 && Math.abs(game.f[0].x - game.f[1].x) < 3400) {
        const v = viewOf(e.who); later(0.03, () => { if (mode !== 'fight') return; const tip = v.bladeTip.clone(); tip.z += 0.3; for (const [w, h, turn] of [[2.1, 0.2, 0.2], [0.2, 1.7, 0.12], [0.8, 0.8, 0]] as const) fx.ink(turn ? 'slash' : 'ring', tip, w, h, turn, 0.26, '#ffffff'); fx.glow(tip, '#ffffff', 26, 6); });
        if (e.who !== you || bout.kind === 'local') sound.play('chime', { vol: 0.55, rate: 1.9, pan });
      }
      if (m.fx && !m.cost) { viewOf(e.who).ghosts.stamp(0.35); viewOf(e.who).bend(0.86); }
      break;
    }
    case 'whiff': staging.release(e.who, e.move!); break;
    // out of breath: he stands there and pants, and the other one turns over in the air and is gone
    case 'spent': { const d = e.dir ?? 1, pant = (n: number) => { if (mode !== 'fight' || n > 2) return; const v = viewOf(e.who); fx.ink('puff', v.face(at).clone().add(v3.set(d * 0.42, -0.1, 0.45)), 1.5, 1, n * 2, 0.5, '#ffffff', { vx: d * 1.3 }); v.bend(0.94); later(0.24, () => pant(n + 1)); }; later(0.52, () => { cry(e.who, 'hm', 0.9, 0.86, 0); pant(1); }); sound.play('swing', { vol: 0.6, rate: 1.4, pan }); break; }
    case 'hit': {
      const look = LOOKS[actor!.char]!, victim = 1 - e.who, m = ROSTER[actor!.char]!.moves[e.move!]!, heavy = !!e.heavy, ko = game.f[victim as 0 | 1]!.hp <= 0, special = !!m.fx;
      fx.hit(at, toneOf(game.f, e.who), heavy && special, e.dir ?? 1, e.trail, look.blunt);
      viewOf(victim).hitFlash(heavy ? 1 : 0.75); viewOf(victim).bend(heavy ? 0.72 : 0.88); viewOf(e.who).bend(1.07);
      sound.hit(heavy, pan, look.blunt); sound.play('thud', { vol: heavy ? 0.6 : 0.26, rate: heavy ? 0.85 : 1.2, pan }); if (stage.place === 'ring' && heavy && Math.random() < 0.4) sound.play('cheer', { vol: 0.3, delay: 0.1 }); hud.struck(victim, heavy);
      if (ko) cry(victim, 'ow', 1, 0.74, 0); else if (heavy || Math.random() < 0.3) cry(victim, 'ow', heavy ? 0.9 : 0.6, 1, 0.55);
      if (ko || (heavy && game.f[victim as 0 | 1]!.hp < ROSTER[game.f[victim as 0 | 1]!.char]!.hp * 0.65)) loseHat(victim, e.dir ?? 1, ko ? 1.5 : 1);
      director.shake(heavy ? 0.78 : 0.36); director.kick({ x: (e.dir ?? 1) * (heavy ? 0.34 : 0.1), z: heavy ? -0.9 : -0.2, roll: (e.dir ?? 1) * (heavy ? -0.07 : -0.015), fov: heavy ? -5 : 0 });
      if (heavy) {
        post.blow(onScreen(at), special ? 1 : 0.6);
        if (special && !ko) {
          // the drawn frame is for the end of a long string, and never twice in a row
          if (!m.cost && actor!.tier >= 2 && actor!.combo >= 5 && sinceShot > 6) { sinceShot = 0; silhouette(0.085, game.frame % 2 ? SNOW : SKY); }
          post.lines(0.55); if (m.cost) fx.storm(at, 4, 1.2, toneOf(game.f, e.who), 0.28);
          if (m.fx === 'cut' && !look.blunt) { post.cut(onScreen(at), (TRAIL_ANGLE[m.trail] ?? 0.2) + (Math.random() - 0.5) * 0.3, 0.9); sound.play('steel', { vol: 0.8, rate: 1.5 }); }
          else if (look.element === 'ice') { post.frost(0.6, 1.4); sound.ice(0.7, 1.2); } else if (look.element === 'fire') sound.fire(0.7); else if (look.element === 'water') sound.water(0.7);
        }
      }
      break;
    }
    case 'block': {
      // steel on a raised guard: the blade stops, rings and flies back
      const big = !!e.heavy, d = e.dir ?? 1; fx.block(at, d, big); sound.guard(big, pan); trails.get(actor!.char + e.who)?.wipe();
      director.shake(big ? 0.6 : 0.42); director.kick({ x: -d * (big ? 0.2 : 0.12), z: -0.25, roll: d * 0.03 }); if (big) post.blow(onScreen(at), 0.4);
      viewOf(1 - e.who).bend(0.88); viewOf(1 - e.who).hitFlash(0.35); viewOf(e.who).bend(1.1); hud.guarded(1 - e.who);
      break;
    }
    case 'broke': {
      const c = toneOf(game.f, e.who), d = e.dir ?? 1;
      fx.clash(at, c); fx.storm(at.clone(), e.heavy ? 9 : 6, 2.4, '#ffffff', 0.5); fx.cracks(at.x, 6); stage.flash = 1; stage.flashColor.set('#ffffff'); post.blow(onScreen(at), 1); post.lines(1, 0.6); post.dim(0.6, 1.1); director.shake(1); viewOf(1 - e.who).hitFlash(1);
      director.play([{ eye: [0.5, at.y - 0.2, 2.7], eye2: [0.2, at.y, 2.2], look: [0, at.y, 0], fov: 38, fov2: 31, roll: -0.13, roll2: 0.05, secs: 0.7 }], at.x, d as 1 | -1);
      slow = 0.4; slowRate = 0.35; sound.ice(1, 0.6); sound.clash(); sound.play('boom', { vol: 0.8, rate: 0.8 }); hud.say(e.who, 'Super broken', 'parry');
      break;
    }
    case 'clash':
      fx.clash(at, '#6fd0ff'); stage.flash = 0.6; stage.flashColor.set('#9fd8ff'); post.blow(onScreen(at), 1); post.ink('snow', 0.08); post.lines(0.8); director.shake(0.7); sound.clash();
      director.play([{ eye: [0, at.y - 0.3, 2.6], eye2: [0.25, at.y - 0.2, 2.1], look: [0, at.y, 0], fov: 36, fov2: 30, roll: 0.12, roll2: -0.05, secs: 0.55 }], at.x, 1);
      hud.say(0, 'Clash', 'parry'); hud.say(1, 'Clash', 'parry');
      break;
    case 'parry': {
      const other = 1 - e.who;
      trails.get(game.f[other as 0 | 1]!.char + other)!.wipe();
      fx.parry(at, toneOf(game.f, e.who)); viewOf(e.who).bend(1.12); viewOf(e.who).hitFlash(0.8); viewOf(e.who).ghosts.stamp(0.6);
      post.blow(onScreen(at), 1); post.dim(0.55, 1.8); stage.flash = 0.8; stage.flashColor.set('#ffffff'); director.shake(0.7);
      slow = 0.3; slowRate = 0.45; sound.parry(); hud.say(e.who, 'Parry', 'parry');
      break;
    }
    case 'counter':
      fx.parry(at, toneOf(game.f, e.who)); fx.hit(at, toneOf(game.f, e.who), true, actor!.facing, 'slam'); viewOf(1 - e.who).hitFlash(1); post.blow(onScreen(at), 1);
      director.play([BLOW_SHOTS[1]!(1)], at.x, actor!.facing); director.shake(0.8); sound.parry(); sound.hit(true); hud.struck(1 - e.who, true); hud.say(e.who, 'Counter', 'parry');
      break;
    case 'qte': staging.key(e.who, game.qte?.hits ?? 0, e.move!); if (e.move === 'start') sound.play('chime', { vol: 0.9, rate: 0.7 }); if (e.move === 'all') hud.say(e.who, 'Finished', 'parry'); break;
    case 'super': staging.superStart(e.who, e.move!); cry(e.who, 'big', 1, 1, 0); break;
    case 'ko':
      if (game.timer === 0) { hud.call('time'); sound.slam(1, 0.7); sound.play('boom', { vol: 1, rate: 0.6 }); break; }
      hud.call('ko', toneOf(game.f, e.who)); later(1.0, () => { slow = 1.1; slowRate = 0.26; }); silhouette(0.2, SNOW, true); sound.ko(); fx.lift();
      post.blow(onScreen(at), 1); post.lines(1, 1.4); if (stage.place === 'ring') sound.play('cheer', { vol: 1, delay: 0.5 }); post.cut(onScreen(at), -0.5 + Math.random(), 1);
      director.play(KO_SHOTS(Math.max(0.8, at.y + 0.6)), at.x, actor!.facing); director.shake(1);
      later(0.27, () => { post.ink('night', 0.1, true); post.blow(v2.set(0.5, 0.5), 0.8); sound.slam(1, 0.6); });
      later(0.54, () => { silhouette(0.1, SKY, true); post.lines(0.8); sound.slam(1, 0.5); director.shake(0.6); });
      break;
    case 'wall': fx.dust(at, 26, e.dir); fx.ink('splash', at, 2.8, 2.8, 0, 0.5, '#cfe6ee'); fx.ink('ring', at, 1.8, 4.2, 0, 0.5, '#cfe6ee'); post.blow(onScreen(at), 0.9); director.shake(0.8); director.kick({ x: -(e.dir ?? 1) * 0.5, roll: (e.dir ?? 1) * 0.09 }); sound.quake(); sound.play('rubble', { vol: 0.6, pan, delay: 0.05 }); viewOf(e.who).bend(1.25); break;
    case 'bounce': fx.cracks(x, 5); fx.dust(at.setY(0.05), 28); post.blow(onScreen(at), 0.6); director.shake(0.7); director.kick({ y: -0.25 }); sound.quake(); sound.play('rubble', { vol: 0.5, pan, delay: 0.05 }); viewOf(e.who).bend(0.62); break;
    case 'land': fx.dust(at.setY(0.05), e.heavy ? 22 : 8); if (LOOKS[actor!.char]!.hover && !e.heavy) sound.swish(1, pan); else if (LOOKS[actor!.char]!.float && !e.heavy) sound.play('swing', { vol: 0.25, rate: 0.6, pan }); else tread(e.who, 1, !!e.heavy); viewOf(e.who).bend(e.heavy ? 0.7 : 0.8); if (e.heavy) { director.shake(0.45); fx.cracks(x, 3); } break;
    case 'jump': {
      // the second one kicks off the air itself; the high one leaves a mark on the ground
      const v = viewOf(e.who), up = e.y > 0;
      if (up) { fx.ink('ring', at.setY(e.y / 1000 + 0.05), 1.5, 0.42, 0, 0.32, toneOf(game.f, e.who)); v.ghosts.stamp(0.35); v.ghosts.stamp(0.3); } else fx.dust(at.setY(0.05), e.heavy ? 26 : 9);
      if (e.heavy) { v.ghosts.stamp(0.4); director.shake(0.22); sound.play('dash', { vol: 0.5, rate: 1.25, pan }); }
      v.bend(up ? 1.16 : e.heavy ? 1.42 : 1.22); sound.play('swing', { vol: up ? 0.4 : 0.25, rate: up ? 1.75 : 1.4, pan }); if (!up) tread(e.who, 0.9); break;
    }
    case 'dash': fx.dust(at.setY(Math.max(0.05, at.y)), 16, e.dir); sound.dash(pan); if (at.y < 0.1) tread(e.who, 1); viewOf(e.who).bend(0.86); viewOf(e.who).ghosts.stamp(0.3); director.kick({ x: -(e.dir ?? 1) * 0.16, fov: 3.5 }); break;
  }
}

const timers: { left: number; run: () => void }[] = [];
/** Later in real seconds, whatever the fight's clock is doing. */
function later(seconds: number, run: () => void) { timers.push({ left: seconds, run }); }

/** Put a fighter through one move for show. With `hold` it stops dead on that frame and stays there. */
const show: ({ move: string; frame: number; hold?: number } | null)[] = [null, null];
function pose(i: number, move: string, hold?: number, wait = 0) { show[i] = { move, frame: -wait, hold }; }

/** For testing the story: 1 2 3 4 6 7 8 typed quickly. Nothing hurts him, everything is charged, four blows win a round. */
let blitz = false, typed = '', typedAt = 0;
if (import.meta.env.DEV) addEventListener('keydown', (e) => {
  if (e.repeat || !/^(Digit|Numpad)\d$/.test(e.code)) return;
  const now = performance.now(); typed = (now - typedAt > 900 ? '' : typed).slice(-8) + e.code.slice(-1); typedAt = now;
  if (!/12345?678$/.test(typed)) return;
  typed = ''; blitz = !blitz; sound.superStart(); director.shake(0.7); stage.flash = 1; if (mode === 'fight') hud.say(0, blitz ? 'POWER ON' : 'POWER OFF');
});
function overpower() {
  const [p, o] = game.f, full = ROSTER[p.char]!.hp;
  if (game.phase !== 'fight') return;
  p.hp = full; p.meter = 3000; p.style = 1000; p.calm = 0; game.timer = Math.max(game.timer, 600);
  if (o.hp > 0 && game.events.some((e) => e.type === 'hit' && e.who === 0)) o.hp = Math.max(1, o.hp - Math.round(ROSTER[o.char]!.hp * 0.3));
}

function tickSim() {
  // the last moment of a round is broken like ice, and the next one is behind it
  if (game.phase === 'ko' && game.phaseFrame === 199) {
    if (Math.max(...game.wins) >= game.need) { acc = 0; if (!wipe.busy) go('cut', toResult); return; }
    if (!wipe.busy) { WIPE_SOUND.shatter(); wipe.run('shatter', () => {}, [0.5, 0.5]); director.stop(); fx.lift(); for (const w of words) w.mesh.visible = false; }
  }
  if (bout.kind === 'online') { onlineFrame(); return; }
  if (bout.kind === 'local') { step(game, [controls.read(), controls.read2()]); afterStep(); return; }
  const mine = bout.kind === 'demo' ? cpuInput(game, 0, brains[0]!) : controls.read();
  step(game, [mine, lesson ? lesson.foe(game) : bout.kind === 'dojo' ? dojoFoe(mine) : cpuInput(game, 1, brains[1]!)]);
  if (bout.kind === 'dojo') { atEase(); drilled(); }
  if (blitz && bout.kind === 'story') overpower();
  if (lesson) {
    const now = lesson.step, w = lesson.watch(game); hud.lessonFaces(game.f[0].facing, leaving());
    // holding away is how he blocks: while that is being learnt it does not lead out of the door
    if (!leaving()) game.open = lesson.step?.foe !== 'swing';
    if (walkedOff()) { const next = bout.then; sound.swing(true); go('brush', () => next?.()); }
    if (w === 'done') { hud.lessonDone(now?.praise, now?.settle); sound.slam(1, 1); sound.ice(0.6, 1.3); director.shake(0.3); }
    else if (w === 'next') { hud.lesson(lesson.step, lesson.at, STEPS.length); sound.swing(true); }
    else if (w === 'end') { const next = bout.then; go('brush', () => next?.()); }
  }
  afterStep();
}

/** Everything the view does after one frame of the sim. The lab calls it too. */
function afterStep() {
  // the camera and the picture only join in for what is rare: a round's start and end, an ultimate and its keys
  const big = game.phase !== 'fight' || game.freeze > 0 || !!game.qte || game.f.some((p) => p.state === 'attack' && !!moveOf(p)?.cost);
  director.plain = post.plain = !big;
  const q = game.qte; hud.keys(q && !q.over ? { at: q.at, total: q.keys.length, light: q.keys[q.at] === ATK, left: 1 - Math.max(0, q.t) / QTE_BEAT, hits: q.hits, names: controls.names(q.who) } : null);
  bestCombo = Math.max(bestCombo, game.f[you]!.combo);
  if (game.phase === 'fight') clock += STEP;
  for (const e of game.events) onEvent(e);
  if (mode === 'fight' && bout.kind !== 'demo') { count(stats, game.events, you); count(tally, game.events, you); }
  if (!kindled && canKindle() && game.phase === 'fight' && game.freeze === 0 && game.hitstop === 0 && !game.qte && game.f[1].hp > 0 && game.f[1].hp <= ROSTER[game.f[1].char]!.hp / 2) kindle();
  game.f.forEach((p, i) => {
    staging.beat(i, STEP);
    const v = viewOf(i), m = moveOf(p), quiet = game.hitstop > 0 || game.freeze > 0 || (!!game.qte && !game.qte.over);
    if (!quiet && game.frame % 3 === 0 && (p.state === 'dash' || p.state === 'airdash' || p.state === 'backdash' || (m?.fx && m.fx !== 'ride' && p.frame > m.startup - 5 && p.frame < m.startup + m.active + 3))) v.ghosts.stamp(0.26);
    if (!quiet && (p.state === 'walkF' || p.state === 'walkB')) { const l = LOOKS[p.char]!; strode[i]! += Math.abs(p.vx); if ((l.hover || l.float) && strode[i]! > 1500) { strode[i] = 0; if (l.hover) sound.swish(0.5, panOf(p.x / 1000)); else sound.play('swing', { vol: 0.12, rate: 0.55, pan: panOf(p.x / 1000) }); } }
    if (p.state === 'win' && p.frame === 1) {
      film(i); director.play((LOOKS[p.char]!.dances ? DANCE_SHOTS : WIN_SHOTS)(ROSTER[p.char]!.height / 1000), p.x / 1000, p.facing); sound.slam(1, 0.7); sound.play('dash', { vol: 0.8, rate: 0.7 });
      words[2]!.show(ROSTER[p.char]!.name, new THREE.Vector3(p.x / 1000 - p.facing * 0.7, 1.6, -1.6), 2.2, 60, { alpha: 0.95, color: '#f4fcff', turn: 0.07 * p.facing });
    }
    // the count of a combo stands in the stage behind them
    if (p.combo >= 2) { const w = words[i]!, o = game.f[1 - i as 0 | 1]!; if (w.mesh.userData.n !== p.combo) { w.mesh.userData.n = p.combo; w.show(String(p.combo), new THREE.Vector3((p.x + o.x) / 2000 + p.facing * 0.5, 1.75, -1.5), Math.min(4.2, 2 + p.combo * 0.18), 0.9, { alpha: 0.42, turn: (p.combo % 2 ? 1 : -1) * (0.03 + (p.combo % 3) * 0.04) }); } } else words[i]!.mesh.userData.n = 0;
  });
}

/** Screens that go on with any press. */
function presses(dt: number) {
  screenAge += dt; controls.read();
  const any = advance; advance = false;
  if (!any || wipe.busy || hud.overlayOpen) return;
  if (mode === 'ready') { sound.pick(); onReady(); }
  else if (mode === 'title' && opening) { if (opening.done()) go('dive', () => toMenu(), hud.logoAt()); else opening.skip(); }
  else if (mode === 'talk' && reading) { if (screenAge > 0.5) reading(); }
  else if (mode === 'talk' && acting) acting.skip();
  else if (mode === 'talk' && talking) { if (talking.now?.done()) nextLine(); else talking.now?.skip(); }
  else if (mode === 'vs' && screenAge > 0.6) { timers.length = 0; go('brush', toFight); }
  else if (mode === 'end' && screenAge > 6) go('dive', () => toTitle(true));
}

/** In the training he may walk past either end. The camera stays behind and lets him go. */
const leaving = () => game.open && mode === 'fight' && Math.abs(game.f[0].x) > STAGE_HALF;
const walkedOff = () => leaving() && (Math.abs(game.f[0].x) >= STAGE_HALF + WAY_OUT || Math.abs(game.f[0].x / 1000 - camera.position.x) > camera.position.z * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect + 0.45);
function followFight(): Follow {
  if (leaving()) return { x: Math.sign(game.f[0].x) * (STAGE_HALF / 1000 - 0.4), y: 0.9, z: 5 * narrow() ** 0.8, lookY: 1.08, rate: 4, fov: 36 };
  const [a, b] = game.f, k = narrow() ** 0.8, gap = Math.abs(a.x - b.x) / 1000, high = Math.max(a.y, b.y) / 1000;
  // it leans the way they run and drops lower the closer they are
  const lead = ((a.vx + b.vx) / 2000) * 0.8;
  const z = Math.min(9.6, Math.max(5.0, 4.0 + gap * 0.92) + high * 0.95) * k * (slow > 0 ? 0.9 : 1);
  // near an end the camera stops and lets them walk up to it: the side of the picture never goes further out than just past the ropes
  // (in the training there is a sign to be seen out there)
  const far = Math.max(0, STAGE_HALF / 1000 + (game.open ? 2.2 : 1.05) - z * Math.tan((36 * Math.PI) / 360) * camera.aspect * 0.96);
  return { x: Math.max(-far, Math.min(far, (a.x + b.x) / 2000 + lead)), y: 0.86 + gap * 0.05 + high * 0.6, z, lookY: 1.06 + high * 0.74, rate: slow > 0 ? 5 : 8, fov: 36 };
}
function follow(): Follow {
  if (picking) return { x: 0, y: 0.8, z: PICK_DIST(), lookY: 0.66 * Math.min(1.3, PICK_DIST() / 4.75), rate: 30, fov: 36 };
  if (playing) { const v = playing.view(); return { ...v, z: v.z * narrow() ** 0.8 }; }
  if (mode === 'play') { const x = game.f[0].x / 1000; return { x: x - 1.75, y: 0.95, z: 4.6 * narrow() ** 0.8, lookY: 0.95, rate: 30, fov: 36 }; }
  if (mode === 'where') return { x: 0, y: 1.3, z: 6.4 * narrow() ** 0.6, lookY: 1.5, rate: 30, fov: 42 };
  if (mode === 'title' || mode === 'menu' || mode === 'pick' || mode === 'result' || mode === 'wall') { const d = frameDist * Math.min(narrow(), 1.5), t = thirds(d, 36, FACE * (ROSTER[game.f[0].char]!.height / 1750) * (mode === 'title' || mode === 'menu' ? 1 : 0.97)); return { x: 0, y: t.look - 0.1, z: d, lookY: t.look, rate: 30, fov: 36 }; }
  return followFight();
}

let last = performance.now(), late = 0, watched = 0;
function frame(now: number) {
  if (stopped) return;
  requestAnimationFrame(frame);
  const real = now - last;
  render(Math.max(0, Math.min(0.05, real / 1000)));
  last = now;
  // frames that keep coming late cost pixels, never smoothness
  if (mode === 'fight' && !paused && real < 200) { watched++; late += real; if (watched === 100) { if (late / 100 > 18.4 && sharp > 0.62) { sharp *= 0.86; renderer.setPixelRatio(sharp); resize(); } watched = late = 0; } }
}

// ESC for fingers: only on pages that do not say BACK themselves
const outBtn = document.createElement('button'); outBtn.className = 'outbtn'; outBtn.textContent = 'BACK'; document.body.append(outBtn);
outBtn.addEventListener('click', (e) => { e.stopPropagation(); if (!wipe.busy && outBtn.classList.contains('on')) { sound.pick(); controls.onKey?.('Escape'); } });
let absent = false, /** How fast the world runs: 1 outside the dev room. */ pace = 1;
function render(dt: number) {
  if (mode === 'loading') return;
  outBtn.classList.toggle('low', !!picking); outBtn.classList.toggle('on', (mode === 'pick' || mode === 'where') && (!picking?.done || against === 'online') && !hud.goesBack && !hud.overlayOpen && !wipe.busy);
  controls.poll();
  if (next && !wipe.busy) { const n = next; next = null; go(n.kind, n.to); }
  if (picking) for (const i of [0, 1] as const) picking.page.getting(i, !viewOf(i) && (i === picking.side || against === 'online'));
  if (room?.link.opened && mode !== 'fight') { const a = room.link.away > 0; if (a !== absent) { absent = a; if (picking) standing(); else hud.wait(a ? 'THEY ARE AWAY. WAITING' : room.again[you] ? 'WAITING FOR THEM' : ''); } }
  if (paused) dt = 0;
  if (LAB && mode !== 'lab' && mode !== 'fight') { dt = lab.held && !lab.once ? 0 : dt * lab.speed; lab.once = false; }
  pace = LAB && mode !== 'lab' && mode !== 'fight' ? 1 : lab.speed;
  if (bout.kind !== 'demo' || mode !== 'fight') { stats.time += dt; if ((unsaved += dt) > 20) jot(); }
  for (const t of [...timers]) { t.left -= dt; if (t.left <= 0 && timers.includes(t)) { timers.splice(timers.indexOf(t), 1); t.run(); } }
  sinceShot += dt; sincePrint += dt;
  const speed = pace * (slow > 0 ? slowRate : 1);
  if (mode === 'fight' || mode === 'lab') {
    advance = false;
    slow = Math.max(0, slow - dt);
    acc += dt * speed;
    while (acc >= STEP && (mode === 'fight' || mode === 'lab')) { acc -= STEP; if (kindling > 0) { kindling -= STEP; if (kindling <= 0 && answer) { answer = false; kindle(0); } continue; } if (mode === 'lab') lab.tick(); else tickSim(); }
    if (mode === 'fight' || mode === 'lab') { hud.update(game, dt); print = Math.max(0, print - dt); setPaper(print > 0, '#' + printColor.getHexString()); }
  } else if (playing) {
    advance = false; print = Math.max(0, print - dt); setPaper(print > 0, '#' + printColor.getHexString());
    // print is a frame held still: the rules wait for it too
    acc += dt; while (acc >= STEP && playing) { acc -= STEP; playing.tick(controls.read()); }
    playing?.draw(dt);
  } else { presses(dt); acting?.update(dt); picture.update(dt); }
  if (mode === 'ready' || (mode === 'title' && opening?.dark())) return;
  // the other side is late: everything stands still with the rules, sparks, cloth and camera too
  const stuck = mode === 'fight' && bout.kind === 'online' && game.phase !== 'over' && (room?.lock?.waited ?? 0) > 5; if (stuck) dt = 0;
  draw(dt, dt * speed); hum(); sound.breathe(dt);
  // over your own head, while there is a fight to follow
  const mark = mode === 'fight' && bout.kind !== 'demo' && bout.kind !== 'local' && game.phase === 'fight' && !director.busy && game.freeze === 0 && !game.qte && !wipe.busy;
  if (mark) { const p = game.f[you]!, c = onScreen(viewOf(you).skull(at)); hud.you({ x: c.x * innerWidth, y: (1 - c.y) * innerHeight - innerHeight * 0.1 }, toneOf(game.f, you)); } else hud.you(null);
}

/** Some of them dance: when they have won, when they are looked at, over somebody on the floor, and when nothing happens. */
const bored = [0, 0], turns = [0, 0];
function groove(i: number, p: Game['f'][0], dt: number): number | null {
  const o = game.f[1 - i as 0 | 1]!, was = bored[i]!;
  if (p.state === 'win') return NINE;
  if (lab.wish !== null && mode === 'lab' && i === 0 && p.state === 'idle') return lab.wish;
  if (acting || p.state !== 'idle' || (mode === 'fight' && game.phase !== 'fight')) { bored[i] = 0; return null; }
  bored[i] = was + dt;
  const on = mode === 'pick' ? !!picking && !(i === 1 && picking.side === 0 && against !== 'online') : mode === 'result' ? game.wins[i as 0 | 1] > game.wins[1 - i as 0 | 1] : mode === 'fight' || mode === 'lab' ? bored[i]! > 2.4 || (o.state === 'down' && bored[i]! > 0.05) : false;
  if (!on) return null;
  if (mode === 'fight' && was <= 0.07) turns[i]!++;
  // on the page after a win she does all of it, from the top, for as long as anybody is looking
  return mode === 'fight' || mode === 'lab' ? turns[i]! : mode === 'result' ? NINE : 0;
}

/** Full aura is not only for fights: whoever chose it sees it on every page, and in the scenes of a story told that way. */
/** Where fighters are chosen, and on the way in and out of a fight, only that fight counts, whatever the story was last told like. */
const alight = () => (picking || mode === 'where' ? (against === 'online' && !room?.link.host ? false : aglowNow()) : mode === 'vs' || mode === 'result' ? glows(bout) : hardness(true) === AURA || (!acting && mode !== 'talk' && aglowNow()));
/** At the very end nobody burns any more, whatever it was like before: he sleeps, they go home. */
const burning = () => mode !== 'end' && (game.glow || (mode !== 'fight' && mode !== 'lab' && mode !== 'play' && alight()));
const aglow = new Set<FighterView>();
function draw(dt = 0, slowDt = 0) {
  const flat = mode !== 'fight' && mode !== 'lab';
  if (flat && !acting) for (const p of game.f) { p.state = 'idle'; p.vx = 0; }
  game.f.forEach((p, i) => {
    const k = p.char + i, v = views.get(k), trail = trails.get(k);
    if (!v || !trail || !v.root.visible) return;
    let frozen = game.hitstop > 0 || (!!game.qte && !game.qte.over) || (game.freeze > 0 && game.freezeOwner !== i) || (kindling > 0 && !show[i]), held = false, q = p;
    // moves shown off on posters and before a round never touch the real fight
    const s = show[i];
    if (s && (flat || game.phase === 'intro' || kindling > 0)) {
      const before = s.frame; s.frame += dt * 60;
      if (s.hold !== undefined && s.frame >= s.hold) { s.frame = s.hold; held = before >= s.hold; if (!held) { director.shake(0.28); fx.glow(v.bladeTip, toneOf(game.f, i), 14, 5); } }
      const m = ROSTER[p.char]!.moves[s.move]!;
      if (s.frame >= moveLength(m)) show[i] = null;
      else if (s.frame > 0) q = { ...p, state: 'attack', move: s.move, frame: Math.floor(s.frame), extra: 0 };
    } else if (s) show[i] = null;
    // struck a pose: the body stops dead, only the cloth still moves
    frozen ||= i === 0 && capsule.holds;
    if (v instanceof FighterView) {
      v.lit = burning() || (blitz && i === you); v.halo = v.lit && flat; v.grounded = (black && !v.lit) || v.afoot;
      if (flat && burning()) { v.blaze = 1; aglow.add(v); } else if (flat && aglow.delete(v)) v.blaze = 0;
    }
    if (v instanceof FighterView && v.look.dances) v.dancing = groove(i, q, slowDt);
    v.sync(q, slowDt, frozen || held, held); if (picture.on && !capsule.on) picture.settle(v);
    // a step is heard when that foot comes down, here and in the scenes
    if (v.footfall() && !frozen && print <= 0) { if (acting) acting.foot(i); else if (mode === 'fight' || mode === 'lab') { tread(i, 0.5); fx.dust(v3.set(p.x / 1000, 0.05, 0.1).clone(), 2); } }
    if (game.hitstop > 0 && ['hit', 'airHit', 'ko'].includes(p.state)) v.root.position.x += (game.hitstop % 2 ? 1 : -1) * Math.min(0.06, 0.014 + game.hitstop * 0.0014);
    const printed = mode === 'result' && game.wins[0] < game.wins[1];
    if (v instanceof FighterView) v.twin(isTwin(game.f, i)); trail.tint(toneOf(game.f, i));
    v.poster(printed ? 1 : 0); const shape = black || (!!picking && i === 1 && picking.side === 0 && against !== 'online'); if (veil[i as 0 | 1] > 0 && !shape) v.ink(veil[i as 0 | 1], 0, true); else v.ink(print > 0 || shape ? 1 : 0, dt, shape);
    if ((LOOKS[p.char]!.burning || (v instanceof FighterView && v.blaze > 0.4 && v.look.fuel !== 'ice')) && !shape && veil[i as 0 | 1] < 0.4 && !frozen && print <= 0) burn(v, slowDt, v instanceof FighterView && (!v.look.fuel || isTwin(game.f, i)) ? inTone(toneOf(game.f, i)) : FLAME);
    if (v instanceof FighterView && v.blaze > 0.6 && (v.look.fuel === 'ice' || game.glow) && !shape && veil[i as 0 | 1] < 0.4 && !frozen && print <= 0) electric(v, i, slowDt);
    const m = moveOf(q), live = !!m && m.trail !== 'none' && !LOOKS[p.char]!.fists && q.frame >= m.startup - 4 && q.frame <= m.startup + m.active + 4;
    trail.reach = m?.fx ? 0.75 : 0.28; frozen ||= held;
    if (!frozen) trail.update(slowDt, v.bladeBase, v.bladeTip, live); else if (held) trail.update(slowDt, v.bladeBase, v.bladeTip, false);
    const sh = shadows[i];
    if (sh) { sh.position.setX(p.x / 1000); sh.position.z = v.depth; sh.scale.setScalar(Math.max(0.4, 1 - p.y / 3500)); }
  });
  for (const w of words) w.update(dt);
  fx.update(dt * (slow > 0 ? 0.55 : 1) * pace, camera); staging.update(dt * (slow > 0 ? 0.55 : 1) * pace);
  stage.update(slowDt); capsule.update(dt); pyre.update(dt, camera);
  exit.update(dt, mode === 'fight' && game.open && !posterOn, game.f[0].combo > 0 || game.freeze > 0 || !!game.qte, game.f[0].x / 1000, camera);
  edges.update(dt, stage.place, (mode === 'fight' && !game.open) || mode === 'lab', game.f.map((p) => ({ x: p.x / 1000, out: Math.sign(p.vx) === Math.sign(p.x) && p.vx !== 0 })), (side) => { const [s, vol, rate] = END_SOUND[stage.place] ?? ['block', 0.3, 0.7]; sound.play(s, { vol, rate, pan: panOf(side * ROPE) }); fx.dust(new THREE.Vector3(side * (ROPE - 0.35), 0.05, 0.1), 12, -side); fx.ink('ring', new THREE.Vector3(side * ROPE, 0.95, 0.1), 0.5, 1.5, 0, 0.35, '#dff6ff'); });
  director.update(dt * (mode === 'lab' ? lab.speed : 1), follow(), narrow());
  backdrop.follow(camera);
  if (lab.quick) { post.render(dt * pace, true); return; }
  renderer.render(scene, camera);
  post.render(dt * pace);
}
/** Flames that come off him wherever he goes. */
let heat = 0; const FLAME = [new THREE.Color('#ff5a14'), new THREE.Color('#ffb030'), new THREE.Color('#ffe6a0')];
/** And whoever is wide awake: lightning that breaks out of him in bursts, climbs past his head, runs off the blade, and finds the ground. */
const live = [{ rest: 0, left: 0, ground: 0.8 }, { rest: 0.4, left: 0, ground: 1.6 }], OUT = ['Head', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftHand', 'RightHand', 'Spine2', 'Hips', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot'] as const;
const j0 = new THREE.Vector3(), j1 = new THREE.Vector3(), any = (a: number, b: number) => a + Math.random() * (b - a);
function electric(v: FighterView, i: number, dt: number) {
  const s = live[i as 0 | 1]!, own = v.look.fuel === 'ice', tone = own ? (isTwin(game.f, i) ? twinTone('#2f9bff') : '#2f9bff') : toneOf(game.f, i), big = v.height / 1.7, pan = panOf(v.root.position.x), c = v.chest(at).clone(), z = c.z + 0.36 * big;
  s.rest -= dt; s.ground -= dt;
  if (s.rest <= 0) {
    if (s.left <= 0) { s.left = own ? 3 + Math.floor(Math.random() * 3) : 2 + Math.floor(Math.random() * 2); if (Math.random() < 0.6) sound.zap(own ? 0.16 : 0.1, pan); }
    // out of a joint and away from the middle of him, always a little upwards
    if (own && Math.random() < 0.2) { j0.copy(v.bladeBase); j1.copy(v.bladeTip).lerp(v.bladeBase, -0.35); j0.z = j1.z = z; }
    else if (v.joint(OUT[Math.floor(Math.random() * OUT.length)]!, j0)) {
      const d = Math.abs(j0.x - c.x) > 0.06 ? Math.sign(j0.x - c.x) : Math.random() < 0.5 ? -1 : 1, a = any(-0.15, 1.25) + (j0.y > c.y ? 0.25 : 0), r = any(0.5, 0.95) * big; j0.z = z; j1.set(j0.x + d * Math.cos(a) * r, Math.max(0.03, j0.y + Math.sin(a) * r), z);
    }
    fx.arcs.strike(j0, j1, (own ? any(0.07, 0.11) : any(0.05, 0.075)) * big, any(0.16, 0.26), tone, { forks: 0.75, bow: any(-0.22, 0.22) });
    s.left--; s.rest = s.left > 0 ? any(0.03, 0.07) : own ? any(0.12, 0.45) : any(0.4, 1.1);
  }
  if (s.ground > 0) return; s.ground = (own ? 0.9 : 1.8) + Math.random() * 1.6;
  // the ground is always the shortest way out
  const d = Math.random() < 0.5 ? -1 : 1; j0.set(c.x + d * 0.2 * big, c.y * any(0.9, 1.25), z); j1.set(c.x + d * any(0.8, 1.35) * big, 0.02, z + any(0, 0.3));
  fx.arcs.strike(j0, j1, (own ? 0.13 : 0.1) * big, 0.32, tone, { forks: 1, bow: -d * 0.2 }); fx.emit(j1, 12, new THREE.Color(tone), 4.2, 0.08, 0.4, 8, 1.8); fx.glow(j1, tone, own ? 12 : 8, 8); sound.zap(own ? 0.42 : 0.28, pan);
}
const TONES = new Map<string, THREE.Color[]>();
function inTone(c: string) { let t = TONES.get(c); if (!t) { const o = new THREE.Color(c); TONES.set(c, t = [o, o.clone().lerp(new THREE.Color('#ffffff'), 0.35), o.clone().lerp(new THREE.Color('#ffffff'), 0.7)]); } return t; }
function burn(v: Actor, dt: number, colors: THREE.Color[]) { heat += dt * 70; while (heat > 1) { heat--; const h = v.height; fx.emit(v.chest(at).add(v3.set((Math.random() - 0.5) * 0.6, (Math.random() - 0.35) * h * 0.75, (Math.random() - 0.5) * 0.3)), 1, colors[Math.floor(Math.random() * 3)]!, 0.7, 0.16 + Math.random() * 0.22, 0.45, -4.5, 1.2); } }
fx.onBreak = (n) => sound.ice(Math.min(0.7, 0.15 + n * 0.05), 1.5);

/** Everything the lab needs to show any part of the game by itself. */
const lab = {
  /** Checks only: run the fight forward without drawing it. */
  quick: false,
  /** The lab asks for a dance: which entrance (see dance.ts). */
  wish: null as number | null,
  speed: 1, /** Stopped, and one more picture please. */ held: false, once: false, /** Full aura without finishing the story, for looking at it. */ aura: false, keep, act, scenes: { LEAVING, SINKING, MARKET, PROLOGUE, OPENING, ENDING, IGNITE },
  tick: () => {}, capsule, pillow, picture, pyre, veil, become, edges, card,
  THREE, renderer, scene, camera, stage, fx, post, director, sound, hud, controls, words, views, trails, wipe, CAST, FORMS, ensure, rite, askHard, openStory, still, get picking() { return picking; },
  get game() { return game; }, set game(g: Game) { game = g; },
  get mode() { return mode; }, set mode(m: Mode) { mode = m; },
  get bout() { return bout; }, set bout(b: Bout) { bout = b; }, get lesson() { return lesson; }, get sharp() { return sharp; },
  get you() { return you; }, get room() { return room; }, viewOf, showOnly, afterStep, setPaper, silhouette, onScreen, go, blank, cry, toTitle, toMenu, toSelect, toVs, toFight, toResult, toEnd, startChapter, startLesson, talk, later, pose, film, toFriends, toRoom, askPlace, startArcade, kindle, loseHat, toPlay, toWall, toSign, toGames, posing: (i: number) => show[i], unpose(i: number) { show[i] = null; }, get playing() { return playing; },
  slowmo(s: number, r: number) { slow = s; slowRate = r; },
};
export type Lab = typeof lab;
const staging = new Staging(lab);
/** Both of them stay in the picture, whatever the camera is doing. */
director.both = () => ((mode === 'fight' && !leaving()) || mode === 'lab' ? game.f.map((p) => ({ x: p.x / 1000, y: p.y / 1000, half: ROSTER[p.char]!.half / 1000 + (Math.abs(p.x) > 4600 ? 0.35 : 0), tall: ROSTER[p.char]!.height / 1000 })) : null);

load().then(async () => {
  if (LAB) { const { startLab } = await import('./lab'); startLab(lab); }
  else if (DEMO) { bout = { kind: 'demo', you: params.get('a') ?? 'lofi', foe: params.get('b') ?? 'fud', level: 6 }; toFight(); }
  else { const c = asCode(params.get('room')); toReady(() => { if (c) toRoom(false, c); else toTitle(); }); }
  void loadTheRest();
  if (!LAB) void listen().then(() => { if (isInstalled() || keep.get('offline')) keepIt(); }).catch(() => { /* then it needs the internet, as before */ });
  requestAnimationFrame((t) => { last = t; frame(t); });
}).catch((e) => { console.error(e); hud.error('Loading failed. Reload the page.'); });

if (import.meta.env.DEV) {
  // stepping by hand for checks: stop, then advance n frames and draw one picture
  Object.assign(window, { __lofi: Object.assign(lab, { thinks: () => ({ level: brains[1]!.level, master: !!brains[1]!.master, aura: !!game.glow }),
    stop() { stopped = true; }, start() { if (stopped) { stopped = false; last = performance.now(); requestAnimationFrame(frame); } },
    advance(n = 1) { const q = lab.quick; lab.quick = true; for (let i = 1; i < n; i++) render(STEP); lab.quick = q; render(STEP); }, pauseGame: pause, still,
  }) });
}
