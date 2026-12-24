// Recorded sounds only (tools/pipeline/sounds.mjs builds the set, songs.py the music; public/audio/CREDITS.txt names the sources).
// Every event layers a few takes at slightly different speeds, so no two hits sound the same.
import { AIR, type Air } from './air';

type Take = { vol?: number; rate?: number; delay?: number; pan?: number };

/** Voices that are worked on while they play. `deep`: speed and pitch of the recording. `chest`: dB of low end. `rasp`: how rough. `under`: a second voice far below. */
const TONE: Record<string, { deep: number; chest: number; rasp: number; under: number; free?: number; air?: number; even?: Partial<Record<Cry, number[]>> }> = {
  lofi: { deep: 0.82, chest: 6, rasp: 0.2, under: 0.42 },
  // hers is light and stays where it is. `free`: how much of the chance in every sound she gets. `air`: dB of brightness.
  // `even`: the recordings themselves lie far apart (166 to 457 Hz), so each has its own speed that brings it to the same height; the last ones are words
  blast: { deep: 1.12, chest: -7, rasp: 0, under: 0, free: 0.2, air: 3, even: { go: [1.12, 1.16, 1, 1.08, 1.04, 1.13, 1.06, 1], ow: [1.38, 1.5, 1.1, 1.24, 1.3], big: [1, 1.12, 1.12, 1.16, 1.18, 1.18, 1.12], hm: [1.3, 1.08, 1.3, 1.12, 1.34, 0.95, 1.18, 1.13] } },
};

/** The songs (tools/pipeline/songs.py makes them, all equally loud). `loop`: where a round begins and how long it is, in seconds; it is gone round twice.
 *  A song without one is played once and has its own end. */
const SONGS: Record<string, { loop?: [number, number] }> = {
  samurai: {}, airyluvs: {}, nights: { loop: [2.72, 48] }, dojo: { loop: [8, 64] }, blackmoor: {}, notebook: {}, death: {},
  taiko: { loop: [0.1, 54.857] }, champloo: { loop: [0.1, 32.914] }, dance: { loop: [0.1, 64] },
};
export const SONG_NAMES = Object.keys(SONGS);
/** They take turns, over all fights. */
const BATTLE = ['samurai', 'airyluvs', 'nights', 'dojo'];
/** What is played where. `first` opens (`once`: only the first time in a visit), then `songs` follow one another for as long as it lasts. */
interface Tune { songs: string[]; first?: string; once?: boolean; vol?: number }
export type TuneName = 'menu' | 'select' | 'fight' | 'rival' | 'final' | 'romp' | 'goofy' | 'story' | 'doom' | 'lost' | 'fallen';
export const TUNES: Record<TuneName, Tune> = {
  menu: { first: 'blackmoor', once: true, songs: ['notebook', 'blackmoor'] },
  select: { songs: ['taiko', 'notebook'] },
  fight: { songs: BATTLE },
  // the two fights against Try-Hard, and a fight nobody can take seriously
  rival: { first: 'notebook', songs: BATTLE }, final: { first: 'blackmoor', songs: BATTLE }, romp: { first: 'dance', songs: BATTLE },
  // the silly chapters and the small games; people talking; the two moments that are no joke
  goofy: { songs: ['dance', 'champloo'], vol: 0.85 }, story: { songs: ['champloo', 'notebook'], vol: 0.7 }, doom: { first: 'death', songs: ['champloo', 'notebook'], vol: 0.8 },
  // a fight lost, and one lost in the story
  lost: { songs: ['champloo', 'notebook'] }, fallen: { first: 'death', songs: ['champloo', 'notebook'] },
};
/** How loud the music is under everything else. Seconds before its end at which a song hands over; the next one is fetched a while before. */
const MUSIC = 1, HAND = 2.5, FETCH = 14;
/** Everything together. */
const LOUD = 0.85;
interface Song { name: string; src: AudioBufferSourceNode; gain: GainNode; bells: ConstantSourceNode[]; next: { tune: Tune; name: string } | null }

/** What rings a note keeps it. */
const STEADY = new Set(['chime', 'bell', 'shopbell', 'ring', 'tick', 'pick', 'page']);
/** Where a cry begins in the file, how long it is, and whether it is words: those are said to the end. */
type Piece = [from: number, secs: number, words?: number];
/** A strike, a blow taken, everything they have, and what they say without words. */
export type Cry = 'go' | 'ow' | 'big' | 'hm';

export class Sound {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  /** Everything that is not music goes through here, and from here a little of it to the walls and back. */
  private sfx!: GainNode; private room!: ConvolverNode; private wet!: GainNode; private bedGain!: GainNode;
  private musicGain!: GainNode;
  private musicFilter!: BiquadFilterNode;
  /** Unpacks recordings before the first press: that needs no sound to be allowed yet. */
  private early: OfflineAudioContext | null = null;
  private takes = new Map<string, AudioBuffer[]>();
  private last = new Map<string, number>();
  /** What is wanted, what is heard, and what is fading out. `turn` counts the changes: a song that arrives after the next change is not played. */
  private tune: TuneName | null = null; private song: Song | null = null; private going: Song | null = null; private turn = 0;
  /** Another one is on its way, and takes over by itself. */
  private coming = false;
  /** The last song that was fetched. Unpacked it is some 30 MB, so there is never more than this one and the one before it. */
  private ready: { name: string; buf: Promise<AudioBuffer | null> } | null = null;
  private round = Math.floor(Math.random() * BATTLE.length); private greeted = new Set<Tune>();
  muted = false;
  names: string[] = [];

  constructor(private base: string) {}

  /** Fetch and unpack everything while the game loads, so that nothing is left to do when the music starts. */
  async load() {
    try {
      const c = this.early = new OfflineAudioContext(1, 1, 48000), list = await (await fetch(`${this.base}audio/sounds.json`)).json() as Record<string, number>;
      this.names = Object.keys(list);
      await Promise.all(Object.entries(list).map(async ([name, n]) => {
        const got = await Promise.all(Array.from({ length: n }, (_, i) => fetch(`${this.base}audio/${name}${i}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)));
        this.takes.set(name, (await Promise.all(got.map((b) => b && c.decodeAudioData(b).catch(() => null)))).filter((b): b is AudioBuffer => !!b));
      }));
    } catch { /* no sound is better than no game */ }
  }

  /** Browsers only allow sound after a press: call this from one. */
  /** The phone is in a pocket, or another page is on top. */
  hush(on: boolean) { if (this.ctx) void (on ? this.ctx.suspend() : this.ctx.resume()); }
  unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running') void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext({ latencyHint: 'interactive' }); } catch { return; }
    const c = this.ctx, limit = c.createDynamicsCompressor();
    limit.threshold.value = -10; limit.ratio.value = 10; limit.attack.value = 0.002; limit.release.value = 0.12;
    // what hits hard is held down by itself, so a blow no longer pushes the music away; the last one only catches what is too loud together
    const hits = c.createGain(), last = c.createDynamicsCompressor(); hits.gain.value = 0.8; hits.connect(limit);
    last.threshold.value = -3; last.knee.value = 3; last.ratio.value = 20; last.attack.value = 0.001; last.release.value = 0.1;
    this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : LOUD; limit.connect(this.out).connect(last).connect(c.destination);
    this.musicFilter = c.createBiquadFilter(); this.musicFilter.type = 'lowpass'; this.musicFilter.frequency.value = 20000;
    this.musicGain = c.createGain(); this.musicGain.gain.value = MUSIC;
    // the songs are equally loud as a whole, but some of them whisper for half a minute: the quiet parts are brought up to the loud ones
    const even = c.createDynamicsCompressor(); even.threshold.value = -26; even.knee.value = 10; even.ratio.value = 3; even.attack.value = 0.03; even.release.value = 0.45;
    this.musicFilter.connect(even).connect(this.musicGain).connect(this.out);
    this.sfx = c.createGain(); this.bedOut = c.createGain(); this.bedOut.connect(hits); this.sfx.connect(hits); this.room = c.createConvolver(); this.wet = c.createGain(); this.wet.gain.value = 0; this.sfx.connect(this.room).connect(this.wet).connect(hits);
    this.bedGain = c.createGain(); this.bedGain.connect(this.bedOut); this.balance(this.loud);
    this.furnish();
    if (this.tune) this.change();
  }

  /** How loud the music is and how loud everything else, 0 to 1 each. */
  private loud = { music: 1, sfx: 1 }; private bedOut!: GainNode;
  balance(v: Partial<Sound['loud']>) { Object.assign(this.loud, v); const c = this.ctx; if (!c) return; this.musicGain.gain.setTargetAtTime(MUSIC * this.loud.music, c.currentTime, 0.03); for (const g of [this.sfx, this.bedOut]) g.gain.setTargetAtTime(this.loud.sfx, c.currentTime, 0.03); }
  setMuted(on: boolean) { this.muted = on; if (this.ctx) this.out.gain.setTargetAtTime(on ? 0 : LOUD, this.ctx.currentTime, 0.02); }

  play(name: string, { vol = 1, rate = 1, delay = 0, pan = 0 }: Take = {}) {
    const c = this.ctx, takes = this.takes.get(name);
    if (!c || !takes?.length) return;
    // never the same take twice in a row
    let i = Math.floor(Math.random() * takes.length);
    if (takes.length > 1 && i === this.last.get(name)) i = (i + 1) % takes.length;
    this.last.set(name, i);
    const free = STEADY.has(name) ? 0.03 : 0.16;
    // and never twice the same: pitch, a small slide, loudness and how bright it is are thrown again every time
    const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), top = c.createBiquadFilter(), at = c.currentTime + delay, pitch = rate * 2 ** ((Math.random() * 2 - 1) * free), lasts = takes[i]!.duration / pitch;
    s.buffer = takes[i]!; s.playbackRate.setValueAtTime(pitch, at); s.playbackRate.linearRampToValueAtTime(pitch * (free < 0.1 ? 1 : 0.93 + Math.random() * 0.12), at + lasts);
    g.gain.value = vol * (0.86 + Math.random() * 0.2); p.pan.value = Math.max(-0.8, Math.min(0.8, pan + (Math.random() - 0.5) * 0.08)); top.type = 'highshelf'; top.frequency.value = 3000; top.gain.value = 2 - Math.random() * 7;
    s.connect(top).connect(g).connect(p).connect(this.sfx);
    s.start(at);
  }

  /** What this moment sounds like. Asking again for the same changes nothing, unless it is `fresh`: another fight, another song. */
  music(name: TuneName | null, fresh = false) {
    if (this.tune === name && !fresh) return;
    this.tune = name; if (this.ctx) this.change();
  }
  /** One song by itself, for the lab. */
  hear(name: string) { this.tune = null; if (!this.ctx) return; this.leave(0.8); void this.bring(name); }
  /** Which song comes after this one; without one, which opens. */
  private choose(t: Tune, after: string | null) {
    if (!after && t.first && !(t.once && this.greeted.has(t))) { this.greeted.add(t); return t.first; }
    if (t.songs === BATTLE) return BATTLE[this.round = (this.round + 1) % BATTLE.length]!;
    return t.songs[(after ? t.songs.indexOf(after) + 1 : 0) % t.songs.length]!;
  }
  private change() {
    const t = this.tune && TUNES[this.tune], name = t && this.choose(t, null);
    // it is on already: it goes on, as loud as it should be here
    if (t && this.song && this.song.name === name) { this.turn++; this.coming = false; this.song.gain.gain.setTargetAtTime(t.vol ?? 1, this.ctx!.currentTime, 0.4); return; }
    // the old one stays until the new one is unpacked: on a slow computer that takes seconds, and they would be silent ones
    if (!name) this.leave(1.6); void this.bring(name, 0, 1.6);
  }
  /** Whatever is on fades out. With 0 it is left to its own end. */
  private leave(secs: number) {
    const s = this.song, t = this.ctx!.currentTime; if (!s) return;
    const out = (o: Song, d: number) => { o.gain.gain.setTargetAtTime(0, t, d / 5); o.src.stop(t + d); };
    if (this.going) out(this.going, 0.2); // two at once is enough
    for (const b of s.bells) { b.onended = null; b.stop(); b.disconnect(); }
    this.going = s; this.song = null; if (secs) out(s, secs);
  }
  /** Fetch it, and play it if it is still wanted by then. One that cannot be had is passed over. */
  private async bring(name: string | null, tries = 0, out = 0) {
    this.coming = !!name; const turn = ++this.turn, b = name ? await this.unpack(name) : (this.ready = null), c = this.ctx; if (turn !== this.turn || !name || !c) return;
    this.coming = false;
    const t = this.tune && TUNES[this.tune]; if (!b) { if (t && tries < 3) void this.bring(this.choose(t, name), tries + 1, out); else if (out) this.leave(out); return; }
    if (out) this.leave(out);
    const src = c.createBufferSource(), gain = c.createGain(), at = c.currentTime + 0.02, loop = SONGS[name]?.loop; src.buffer = b;
    if (loop) { src.loop = true; src.loopStart = loop[0]; src.loopEnd = loop[0] + loop[1]; }
    gain.gain.value = 0; gain.gain.setTargetAtTime(t ? t.vol ?? 1 : 1, at, 0.3); src.connect(gain).connect(this.musicFilter); src.start(at);
    const ends = at + (loop ? loop[0] + loop[1] * 2 : Math.max(1, b.duration - HAND)), s: Song = this.song = { name, src, gain, bells: [], next: null };
    src.onended = () => { gain.disconnect(); if (this.going === s) this.going = null; };
    s.bells = [this.alarm(Math.max(at, ends - FETCH), () => { const w = this.tune && TUNES[this.tune]; if (w) { s.next = { tune: w, name: this.choose(w, name) }; void this.unpack(s.next.name); } }), this.alarm(ends, () => this.onward())];
  }
  /** On to the next one: what goes round fades out while it does, what has an end of its own is left to it. */
  onward() {
    const s = this.song, t = this.tune && TUNES[this.tune]; if (!s || this.coming) return;
    this.leave(SONGS[s.name]?.loop ? 3.5 : 0); if (t) void this.bring(s.next?.tune === t ? s.next.name : this.choose(t, s.name));
  }
  /** Something that happens at a moment of the audio clock: a timer of the page is late when nobody looks, and goes on when the sound is stopped. */
  private alarm(at: number, then: () => void) { const b = this.ctx!.createConstantSource(); b.offset.value = 0; b.connect(this.out); b.onended = () => { b.disconnect(); then(); }; b.start(); b.stop(at); return b; }
  /** The song a page opens with, made ready before it is wanted. */
  warm(tune: TuneName) { const t = TUNES[tune]; if (this.early) void this.unpack(t.first ?? t.songs[0]!); }
  private unpack(name: string) {
    if (this.ready?.name === name) return this.ready.buf;
    // older iPhones cannot read ogg: they get the same music in the format they know
    const c = (this.ctx ?? this.early)!, get = async (kind: string) => { const r = await fetch(`${this.base}audio/${name}.${kind}`); if (!r.ok) throw new Error(name); return c.decodeAudioData(await r.arrayBuffer()); };
    const buf: Promise<AudioBuffer | null> = get('ogg').catch(() => get('m4a')).catch(() => { if (this.ready?.buf === buf) this.ready = null; return null; });
    this.ready = { name, buf }; return buf;
  }

  /** Push the music under water for a moment: supers, parries, the last blow, the pause menu. */
  duck(seconds: number, freq = 320) {
    const c = this.ctx;
    if (!c) return;
    const f = this.musicFilter.frequency, t = c.currentTime;
    f.cancelScheduledValues(t); f.setTargetAtTime(freq, t, 0.02);
    if (Number.isFinite(seconds)) f.setTargetAtTime(20000, t + seconds, 0.18);
  }
  unduck() { if (this.ctx) this.musicFilter.frequency.setTargetAtTime(20000, this.ctx.currentTime, 0.12); }

  // ---- what the game asks for ----
  swing(heavy = false, pan = 0) { if (heavy) { this.play('heavyswing', { vol: 0.75, rate: 0.85, pan }); this.play('swing', { vol: 0.5, rate: 0.8, pan }); } else this.play('swing', { vol: 0.5, rate: 1.15, pan }); }
  /** The fighters' own voices (tools/pipeline/voices.mjs): one file each, fetched when somebody is about to fight. */
  private voices: Promise<Record<string, Record<string, Piece[]>>> | null = null; private table: Record<string, Record<string, Piece[]>> = {};
  private rasp: Float32Array<ArrayBuffer> | null = null;
  private throats = new Map<string, ArrayBuffer | AudioBuffer>(); private spoke = new Map<string, number>();
  async throat(who: string) {
    if (this.throats.has(who)) return;
    try {
      this.table = await (this.voices ??= fetch(`${this.base}audio/voices.json`).then((r) => r.json())); if (!this.table[who]) return;
      const r = await fetch(`${this.base}audio/voice-${who}.mp3`); if (r.ok && !this.throats.has(who)) this.throats.set(who, await r.arrayBuffer());
    } catch { /* then they fight in silence */ }
  }
  /** `go` a strike, `ow` a blow taken, `big` everything they have. `rest`: seconds this one keeps quiet before the next sound. */
  voice(who: string, kind: Cry, { vol = 1, rate = 1, pan = 0, delay = 0, rest = 0.4, key = who }: Take & { rest?: number; key?: string } = {}) {
    const c = this.ctx, t = this.throats.get(who), list = this.table[who]?.[kind]; if (!c || !t || !list?.length) return;
    if (!(t instanceof AudioBuffer)) { this.throats.set(who, new AudioBuffer({ length: 1, sampleRate: c.sampleRate })); void c.decodeAudioData(t.slice(0)).then((d) => { this.throats.set(who, d); }).catch(() => {}); return; }
    if (t.length < 2 || c.currentTime < (this.spoke.get(key) ?? 0)) return;
    let i = Math.floor(Math.random() * list.length); const id = `${key}${kind}`; if (list.length > 1 && i === this.last.get(id)) i = (i + 1) % list.length; this.last.set(id, i);
    // the same throat never does the same thing twice: higher or lower, bitten off or drawn out, falling or turning up at the end, now and then in two goes
    const [from, whole, words] = list[i]!, tone = TONE[who], any = (lo: number, hi: number) => lo + Math.random() * (hi - lo), talk = kind === 'hm';
    const free = tone?.free ?? 1, near = (lo: number, hi: number) => 1 + (any(lo, hi) - 1) * free;
    const speed = rate * (tone?.deep ?? 1) * (tone?.even?.[kind]?.[i] ?? 1) * 2 ** (any(-0.2, 0.2) * free), long = talk || words || kind === 'big' ? whole : whole * any(0.72, 1), at = c.currentTime + delay, lasts = long / speed, head = near(1, 1.16), tail = kind === 'ow' ? near(0.72, 0.96) : talk ? near(0.92, 1.12) : near(0.8, 1.06);
    this.spoke.set(key, at + Math.max(rest, lasts * 0.8));
    const p = c.createStereoPanner(), chest = c.createBiquadFilter(), top = c.createBiquadFilter(); p.pan.value = Math.max(-0.7, Math.min(0.7, pan)); p.connect(this.sfx);
    chest.type = 'lowshelf'; chest.frequency.value = 230; chest.gain.value = (tone?.chest ?? 0) + any(-1, 3); top.type = 'highshelf'; top.frequency.value = 3200; top.gain.value = tone?.air !== undefined ? tone.air + any(-1, 1) : any(-6, 1) - (tone ? 3 : 0); chest.connect(top).connect(p);
    const say = (pitch: number, loud: number, into: AudioNode, late = 0, part = 1) => {
      const s = c.createBufferSource(), g = c.createGain(), t0 = at + late, len = (long * part) / (speed * pitch); s.buffer = t; s.connect(g).connect(into);
      g.gain.setValueAtTime(vol * loud, t0); g.gain.setValueAtTime(vol * loud, t0 + len * 0.86); g.gain.linearRampToValueAtTime(0.0001, t0 + len);
      const r = s.playbackRate; r.setValueAtTime(speed * pitch * head, t0); r.linearRampToValueAtTime(speed * pitch, t0 + Math.min(0.09, len * 0.3)); r.linearRampToValueAtTime(speed * pitch * tail, t0 + len);
      s.start(t0, from, long * part + 0.05); s.stop(t0 + len + 0.02);
    };
    const twice = !talk && !words && kind !== 'big' && Math.random() < 0.16 ? 0.085 : 0; if (twice) say(1.1, 0.5, chest, 0, 0.28);
    if (!tone?.rasp) { say(1, 0.8, chest, twice); return; }
    // a throat that rasps when it is pushed, and a second voice far below the first
    const rasp = c.createWaveShaper(), dirt = c.createGain(), growl = c.createBiquadFilter();
    rasp.curve = this.rasp ??= Float32Array.from({ length: 513 }, (_, k) => Math.tanh((k / 256 - 1) * 7)); growl.type = 'bandpass'; growl.frequency.value = any(480, 800); growl.Q.value = 0.6; dirt.gain.value = tone.rasp * vol * (talk ? 0.35 : any(0.5, 1.5)); rasp.connect(growl).connect(dirt).connect(p);
    say(1, 0.78, chest, twice); say(1, 0.7, rasp, twice); say(any(0.58, 0.68), tone.under * (talk ? 0.7 : 1), chest, twice + 0.012);
  }
  hit(heavy = false, pan = 0, blunt = false) {
    this.play(blunt ? 'punch' : 'cut', { vol: heavy ? 1 : 0.8, rate: blunt && heavy ? 0.8 : 1, pan });
    this.play('hit', { vol: 0.7, rate: heavy ? 0.85 : 1.1, pan });
    if (heavy) { this.play('heavy', { vol: 1, rate: 0.8, pan }); this.play('boom', { vol: 0.4, rate: 1.1 }); }
  }
  /** A guard that held: loud, metal, and lower the harder it was. */
  guard(big = false, pan = 0) { this.play('block', { vol: 1, rate: big ? 0.72 : 1, pan }); this.play('steel', { vol: 1, rate: big ? 0.6 : 0.85, pan }); this.play('steel', { vol: 0.6, rate: 1.6, delay: 0.015, pan }); this.play('slam', { vol: big ? 1 : 0.7, rate: 1.2, pan }); this.play('ring', { vol: 0.5, rate: big ? 0.8 : 1.1, delay: 0.03 }); this.duck(0.25, 900); }
  /** Water carried along under someone. */
  swish(vol = 0.5, pan = 0) { this.play('swish', { vol: vol * 0.7, rate: 1.1, pan }); }
  bell(n = 1) { for (let i = 0; i < n; i++) this.play('bell', { vol: 1, delay: i * 0.24 }); }
  /** One more mark of style. */
  rank(n: number) { this.play('steel', { vol: 0.7, rate: 1 + n * 0.22 }); this.play('chime', { vol: 0.6, rate: 0.8 + n * 0.2, delay: 0.03 }); this.play('slam', { vol: 0.4, rate: 1.3 }); }
  clash() { this.play('steel', { vol: 1, rate: 1.1 }); this.play('steel', { vol: 0.8, rate: 0.7, delay: 0.02 }); this.play('ring', { vol: 0.6, rate: 1.3 }); this.play('boom', { vol: 0.5 }); this.duck(0.5); }
  parry() { this.play('steel', { vol: 1, rate: 1.5 }); this.play('ring', { vol: 0.9, rate: 1.6 }); this.play('chime', { vol: 0.8, rate: 0.7, delay: 0.03 }); this.play('ice', { vol: 0.45, rate: 1.4, delay: 0.06 }); this.duck(0.7, 220); }
  ice(vol = 0.8, rate = 1) { this.play('ice', { vol, rate }); this.play('chime', { vol: vol * 0.5, rate, delay: 0.04 }); }
  fire(vol = 0.8, rate = 1) { this.play('fire', { vol, rate }); this.play('boom', { vol: vol * 0.45, rate: 0.7 * rate }); }
  water(vol = 0.8, rate = 1) { this.play('dash', { vol: vol * 0.7, rate: 0.75 * rate }); this.play('water', { vol, rate }); }
  quake() { this.play('quake', { vol: 1, rate: 0.8 }); this.play('boom', { vol: 0.8, rate: 0.8 }); }
  superStart() { this.play('chime', { vol: 1, rate: 0.5 }); this.play('ring', { vol: 0.6, rate: 0.6 }); this.play('dash', { vol: 1, rate: 0.6, delay: 0.1 }); this.play('boom', { vol: 0.7, rate: 0.6 }); this.duck(1.4, 180); }
  thunder(vol = 1) { this.play('thunder', { vol, rate: 1.1 }); this.play('boom', { vol: vol * 0.7 }); }
  ko() { this.hit(true); this.play('ice', { vol: 1, rate: 0.6 }); this.play('quake', { vol: 0.8, rate: 0.6 }); this.play('boom', { vol: 1, rate: 0.55 }); this.duck(2, 160); }
  slam(vol = 0.9, rate = 1) { this.play('slam', { vol, rate }); this.play('boom', { vol: vol * 0.35, rate: 1.3 * rate }); }
  dash(pan = 0) { this.play('dash', { vol: 0.65, rate: 1.4, pan }); }
  /** A foot on whatever this place is made of. `size` 1 is a man; `clogs`: wood under it. */
  step(heavy = false, pan = 0, vol = 0.5, size = 1, clogs = false) {
    for (const [name, v, rate] of (AIR[this.where ?? ''] ?? AIR.shrine!).ground) this.play(name, { vol: v * vol * (heavy ? 1.7 : 1), rate: (rate * (heavy ? 0.75 : 1)) / size ** 0.4, pan });
    if (clogs) this.play('wood', { vol: vol * 0.4, rate: 1.5, pan }); if (heavy) this.play('slam', { vol: 0.6, rate: 0.75, pan }); else if (size > 1.3) this.play('thud', { vol: vol * 0.55, rate: 0.6, pan });
  }
  /** A whole body on the ground. */
  fall(pan = 0, size = 1) { this.play('thud', { vol: 0.9, rate: 0.75 / size ** 0.3, pan }); this.play('slam', { vol: 0.4, rate: 0.7, pan }); this.step(false, pan, 0.7, size); }
  /** Lightning you could reach out and touch. */
  zap(vol = 0.5, pan = 0) { this.play('zap', { vol, rate: 0.8 + Math.random() * 0.6, pan }); }

  // ---- what never stops ----
  private where: string | null = null; private level = 1; private due: number[] = []; private seams = new Map<string, Promise<AudioBuffer | null>>();
  private loops = new Map<string, { file: string; vol: number; rate: number; src: AudioBufferSourceNode | null; gain: GainNode; cut: BiquadFilterNode; idle: number }>();
  /** The place they are in; null on a page. `level`: under a fight it steps back. */
  air(place: string | null, level = 1) { if (this.where === place && this.level === level) return; this.where = place; this.level = level; this.furnish(); }
  private furnish() {
    const c = this.ctx; if (!c) return; const a: Air | undefined = AIR[this.where ?? ''];
    for (const [id, l] of this.loops) if (id.startsWith('air:') && !a?.beds.some((b) => id === `air:${b.loop}`)) this.loop(id, l.file, 0);
    this.due = a?.now?.map((n) => n[1] * (0.3 + Math.random() * 0.7)) ?? [];
    this.wet.gain.setTargetAtTime(a?.echo[0] ?? 0, c.currentTime, 0.1); if (!a) return;
    for (const b of a.beds) this.loop(`air:${b.loop}`, b.loop, b.vol * this.level, b.rate, b.cut);
    // the walls: noise that dies away
    const n = Math.round(a.echo[1] * c.sampleRate), ir = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let low = 0; for (let i = 0; i < n; i++) { const u = i / n; low += (Math.random() * 2 - 1 - low) * (0.75 - 0.6 * u); d[i] = low * (1 - u) ** 3.2; } } this.room.buffer = ir;
  }
  /** Something that runs until its loudness is 0 again: the wind, a fire, water under somebody. Call it as often as you like. */
  loop(id: string, file: string, vol: number, rate = 1, cut = 18000, pull = 0.25) {
    const c = this.ctx; if (!c) return; let l = this.loops.get(id);
    if (!l) { if (vol <= 0) return; l = { file, vol: -1, rate, src: null, gain: c.createGain(), cut: c.createBiquadFilter(), idle: 0 }; l.gain.gain.value = 0; l.cut.type = 'lowpass'; l.cut.frequency.value = cut; l.cut.connect(l.gain).connect(this.bedGain); this.loops.set(id, l); const made = l; void this.seamless(file).then((b) => { if (!b || this.loops.get(id) !== made) return; const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = made.rate; s.connect(made.cut); s.start(0, Math.random() * b.duration); made.src = s; }); }
    if (Math.abs(l.vol - vol) > 0.008 || (vol === 0 && l.vol !== 0)) { l.vol = vol; l.gain.gain.setTargetAtTime(vol, c.currentTime, pull); }
    if (Math.abs(l.rate - rate) > 0.01) { l.rate = rate; l.src?.playbackRate.setTargetAtTime(rate, c.currentTime, 0.1); }
  }
  /** The end of a recording laid over its beginning, so that nobody hears it go round. */
  private seamless(file: string) {
    let p = this.seams.get(file); const c = this.ctx!;
    if (!p) this.seams.set(file, p = fetch(`${this.base}audio/loop-${file}.mp3`).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).then((b) => {
      const f = Math.round(Math.min(0.8, b.duration * 0.2) * b.sampleRate), n = b.length - f, out = c.createBuffer(1, n, b.sampleRate), a = b.getChannelData(0), d = out.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = i < f ? a[i]! * Math.sqrt(i / f) + a[n + i]! * Math.sqrt(1 - i / f) : a[i]!; return out;
    }).catch(() => { this.seams.delete(file); return null; }));
    return p;
  }
  /** Behind a menu everything goes on, further away. */
  private hushed = false;
  still(on: boolean) { if (this.ctx && this.hushed !== on) { this.hushed = on; this.bedGain.gain.setTargetAtTime(on ? 0.2 : 1, this.ctx.currentTime, 0.15); } }
  /** Now and then an owl. */
  breathe(dt: number) {
    const now = AIR[this.where ?? '']?.now; if (now && this.ctx) now.forEach(([name, every, vol, rate], i) => { if ((this.due[i] = (this.due[i] ?? every) - dt) > 0) return; this.due[i] = every * (0.5 + Math.random()); this.play(name, { vol: vol * this.level, rate, pan: Math.random() * 1.6 - 0.8 }); });
    for (const [id, l] of this.loops) { l.idle = l.vol <= 0 ? l.idle + dt : 0; if (l.idle > 2) { try { l.src?.stop(); } catch { /* it never began */ } l.gain.disconnect(); this.loops.delete(id); } }
  }
  tick() { this.play('tick', { vol: 0.5, rate: 1.3 }); this.play('swing', { vol: 0.2, rate: 1.7 }); }
  pick() { this.play('pick', { vol: 0.7 }); this.play('steel', { vol: 0.5, rate: 1.2 }); this.play('swing', { vol: 0.5 }); }
  page() { this.play('page', { vol: 0.8 }); }
}
