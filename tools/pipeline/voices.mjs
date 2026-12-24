// The grunts and cries of the fighters (made with ElevenLabs, no words in them). One recording holds several shouts: they are cut
// apart at the silences, levelled, and laid one after the other into a single small file per fighter, with a table of where each one is.
// Words that somebody else spoke (WORDS) come after the cries: they are marked in the table and are never bitten off while they play.
// Usage: node tools/pipeline/voices.mjs [fighter ...]   (needs ffmpeg; reads assets/source/voices/<fighter>-<go|ow|big|hm>[2].mp3)
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const RATE = 44100, src = process.env.VOICES ?? 'assets/source/voices', out = 'public/audio', STEP = RATE / 100;
const ffmpeg = process.env.FFMPEG ?? [join(homedir(), 'Downloads/yt-dlp interface/ffmpeg.exe'), 'ffmpeg'].find((p) => p === 'ffmpeg' || existsSync(p));
/** Longest a shout may be, by what it is for. */
const LONGEST = { go: 0.62, ow: 0.8, big: 2.1, hm: 1.5 };
const read = (f) => { const b = spawnSync(ffmpeg, ['-loglevel', 'error', '-i', f, '-af', 'highpass=f=70', '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }).stdout; return new Float32Array(b.buffer, b.byteOffset, b.length >> 2); };

/** Pieces of a recording with words in it: where each begins and ends in the file, in seconds. "Japanese Female Alien/Robot Vocal SFX" by RUOK (CC0).
 *  What is said, as a speech recogniser heard it. Blows taken stay cries: nobody speaks a sentence while being hit. */
const WORDS = { blast: { file: join(homedir(), 'Downloads/japanesefemalealienrobotvocalsfxpack.wav'), pieces: {
  go: [[26.18, 26.8], [39.4, 40.26], [38.05, 38.8]],     // ikuzo: here I go; kore o kurae: take this; nigerarenai: no escape
  big: [[24.29, 25.76], [40.78, 42.0], [36.46, 37.56]],  // pawaa o kaihou suru: I release the power; ikari o kanjiro: feel my anger; shi o kakugo shiro: prepare to die
  hm: [[49.66, 50.45], [44.28, 45.02]],                  // hajimeyou: let's begin; arienai: impossible
} } };

/** Where somebody is shouting: [first sample, last sample], from the loudness of every hundredth of a second. */
function shouts(a, kind, take) {
  const n = Math.floor(a.length / STEP), loud = Array.from({ length: n }, (_, i) => { let s = 0; for (let k = 0; k < STEP; k++) s += a[i * STEP + k] ** 2; return Math.sqrt(s / STEP); });
  const top = Math.max(...loud), on = top * 0.05, join = kind === 'big' ? (take ? 22 : 40) : kind === 'hm' ? 16 : 9, spans = [];
  for (let i = 0; i < n; i++) if (loud[i] > on) { const last = spans.at(-1); if (last && i - last[1] <= join) last[1] = i; else spans.push([i, i]); }
  return spans.filter(([p, q]) => q - p >= 5 && Math.max(...loud.slice(p, q + 1)) > top * 0.22).map(([p, q]) => [Math.max(0, p * STEP - 0.012 * RATE), Math.min(a.length, (q + 1) * STEP + 0.05 * RATE)].map(Math.round));
}

const only = process.argv.slice(2), table = only.length ? JSON.parse(readFileSync(`${out}/voices.json`, 'utf8')) : {}; let bytes = 0;
for (const who of new Set(readdirSync(src).map((f) => f.split('-')[0]))) {
  if (only.length && !only.includes(who)) continue;
  const parts = []; let at = Math.round(0.05 * RATE); const gap = Math.round(0.08 * RATE); parts.push(new Float32Array(at)); table[who] = {};
  const spoken = WORDS[who] && read(WORDS[who].file);
  for (const kind of ['go', 'ow', 'big', 'hm']) for (const take of ['', '2', 'words']) {
    const words = take === 'words', f = `${src}/${who}-${kind}${take}.mp3`; if (words ? !WORDS[who]?.pieces[kind] : !existsSync(f)) continue; const a = words ? spoken : read(f); table[who][kind] ??= [];
    for (const [p, q0] of words ? WORDS[who].pieces[kind].map((t) => t.map((s) => Math.round(s * RATE))) : shouts(a, kind, take)) {
      const q = words ? q0 : Math.min(q0, p + LONGEST[kind] * RATE), s = a.slice(p, q); let peak = 0, sum = 0; for (const v of s) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
      // as loud as the others to the ear, and never over the top
      const k = Math.min(0.9 / peak, 0.17 / Math.sqrt(sum / s.length)), tail = Math.min(s.length, Math.round(0.06 * RATE)); for (let i = 0; i < s.length; i++) s[i] *= k * Math.min(1, i / 60, (s.length - i) / tail);
      table[who][kind].push([+(at / RATE).toFixed(3), +(s.length / RATE).toFixed(3), ...(words ? [1] : [])]); parts.push(s, new Float32Array(gap)); at += s.length + gap;
    }
  }
  const all = Buffer.concat(parts.map((p) => Buffer.from(p.buffer, p.byteOffset, p.byteLength))), file = `${out}/voice-${who}.mp3`;
  execFileSync(ffmpeg, ['-loglevel', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-', '-b:a', '80k', '-map_metadata', '-1', file], { input: all });
  bytes += statSync(file).size; console.log(who.padEnd(8), Object.entries(table[who]).map(([k, v]) => `${k} ${v.length} [${v.map((x) => x[1].toFixed(2)).join(' ')}]`).join('  '));
}
writeFileSync(`${out}/voices.json`, JSON.stringify(table)); console.log(`${Math.round(bytes / 1024)} KB`);
