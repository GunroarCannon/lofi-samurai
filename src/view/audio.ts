// Recorded sounds only (tools/pipeline/sounds.mjs builds the set, public/audio/CREDITS.txt names the sources).
// Every event layers a few takes at slightly different speeds, so no two hits sound the same.
type Take = { vol?: number; rate?: number; delay?: number; pan?: number };

export class Sound {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private musicGain!: GainNode;
  private musicFilter!: BiquadFilterNode;
  private files = new Map<string, ArrayBuffer[]>();
  private takes = new Map<string, AudioBuffer[]>();
  private last = new Map<string, number>();
  private tracks = new Map<string, AudioBuffer>();
  private playing: { name: string; src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private wanted: string | null = null;
  muted = false;
  names: string[] = [];

  constructor(private base: string) {}

  /** Fetch everything while the game loads; decoding waits for the first press. */
  async load() {
    try {
      const list = await (await fetch(`${this.base}audio/sounds.json`)).json() as Record<string, number>;
      this.names = Object.keys(list);
      await Promise.all(Object.entries(list).map(async ([name, n]) => {
        const got = await Promise.all(Array.from({ length: n }, (_, i) => fetch(`${this.base}audio/${name}${i}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)));
        this.files.set(name, got.filter((b): b is ArrayBuffer => !!b));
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
    this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.8;
    this.out.connect(limit).connect(c.destination);
    this.musicFilter = c.createBiquadFilter(); this.musicFilter.type = 'lowpass'; this.musicFilter.frequency.value = 20000;
    this.musicGain = c.createGain(); this.musicGain.gain.value = 0.32;
    this.musicFilter.connect(this.musicGain).connect(this.out);
    for (const [name, bufs] of this.files) {
      this.takes.set(name, []);
      for (const b of bufs) c.decodeAudioData(b.slice(0)).then((d) => this.takes.get(name)!.push(d)).catch(() => {});
    }
    if (this.wanted) { const w = this.wanted; this.wanted = null; this.music(w); }
  }

  setMuted(on: boolean) { this.muted = on; if (this.ctx) this.out.gain.setTargetAtTime(on ? 0 : 0.8, this.ctx.currentTime, 0.02); }

  play(name: string, { vol = 1, rate = 1, delay = 0, pan = 0 }: Take = {}) {
    const c = this.ctx, takes = this.takes.get(name);
    if (!c || !takes?.length) return;
    // never the same take twice in a row
    let i = Math.floor(Math.random() * takes.length);
    if (takes.length > 1 && i === this.last.get(name)) i = (i + 1) % takes.length;
    this.last.set(name, i);
    const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner();
    s.buffer = takes[i]!;
    s.playbackRate.value = rate * (0.94 + Math.random() * 0.12);
    g.gain.value = vol; p.pan.value = Math.max(-0.8, Math.min(0.8, pan));
    s.connect(g).connect(p).connect(this.out);
    s.start(c.currentTime + delay);
  }

  async music(name: string | null) {
    if (this.wanted === name) return;
    this.wanted = name;
    const c = this.ctx;
    if (!c) return;
    if (this.playing) { const p = this.playing; p.gain.gain.setTargetAtTime(0, c.currentTime, 0.25); p.src.stop(c.currentTime + 1.5); this.playing = null; }
    if (!name) return;
    try {
      if (!this.tracks.has(name)) {
        // older iPhones cannot read ogg: they get the same music in the format they know
        const get = async (kind: string) => c.decodeAudioData(await (await fetch(`${this.base}audio/${name}.${kind}`)).arrayBuffer());
        this.tracks.set(name, await get('ogg').catch(() => get('m4a')));
      }
    } catch { return; }
    if (this.wanted !== name || this.playing) return;
    const src = c.createBufferSource(), gain = c.createGain();
    src.buffer = this.tracks.get(name)!; src.loop = true;
    gain.gain.value = 0; gain.gain.setTargetAtTime(1, c.currentTime, 0.3);
    src.connect(gain).connect(this.musicFilter); src.start();
    this.playing = { name, src, gain };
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
  private voices: Promise<Record<string, Record<string, [number, number][]>>> | null = null; private table: Record<string, Record<string, [number, number][]>> = {};
  private throats = new Map<string, ArrayBuffer | AudioBuffer>(); private spoke = new Map<string, number>();
  async throat(who: string) {
    if (this.throats.has(who)) return;
    try {
      this.table = await (this.voices ??= fetch(`${this.base}audio/voices.json`).then((r) => r.json())); if (!this.table[who]) return;
      const r = await fetch(`${this.base}audio/voice-${who}.mp3`); if (r.ok && !this.throats.has(who)) this.throats.set(who, await r.arrayBuffer());
    } catch { /* then they fight in silence */ }
  }
  /** `go` a strike, `ow` a blow taken, `big` everything they have. `rest`: seconds this one keeps quiet before the next sound. */
  voice(who: string, kind: 'go' | 'ow' | 'big', { vol = 1, rate = 1, pan = 0, delay = 0, rest = 0.4, key = who }: Take & { rest?: number; key?: string } = {}) {
    const c = this.ctx, t = this.throats.get(who), list = this.table[who]?.[kind]; if (!c || !t || !list?.length) return;
    if (!(t instanceof AudioBuffer)) { this.throats.set(who, new AudioBuffer({ length: 1, sampleRate: c.sampleRate })); void c.decodeAudioData(t.slice(0)).then((d) => { this.throats.set(who, d); }).catch(() => {}); return; }
    if (t.length < 2 || c.currentTime < (this.spoke.get(key) ?? 0)) return;
    let i = Math.floor(Math.random() * list.length); const id = `${key}${kind}`; if (list.length > 1 && i === this.last.get(id)) i = (i + 1) % list.length; this.last.set(id, i);
    const [from, long] = list[i]!, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), speed = rate * (0.95 + Math.random() * 0.1); this.spoke.set(key, c.currentTime + delay + Math.max(rest, (long / speed) * 0.8));
    s.buffer = t; s.playbackRate.value = speed; g.gain.value = vol * 0.8; p.pan.value = Math.max(-0.7, Math.min(0.7, pan)); s.connect(g).connect(p).connect(this.out); s.start(c.currentTime + delay, from, long + 0.03);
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
  step(heavy = false, pan = 0) { this.play('step', { vol: heavy ? 0.9 : 0.35, rate: heavy ? 0.7 : 1.05, pan }); if (heavy) this.play('slam', { vol: 0.6, rate: 0.75, pan }); }
  tick() { this.play('tick', { vol: 0.5, rate: 1.3 }); this.play('swing', { vol: 0.2, rate: 1.7 }); }
  pick() { this.play('pick', { vol: 0.7 }); this.play('steel', { vol: 0.5, rate: 1.2 }); this.play('swing', { vol: 0.5 }); }
  page() { this.play('page', { vol: 0.8 }); }
}
