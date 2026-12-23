// Recorded sounds for the game, borrowed from the owner's other projects: trimmed so the hit is on the first sample,
// levelled to the same peak, written to public/audio. Usage: node tools/pipeline/sounds.mjs   (needs ffmpeg)
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const home = homedir(), out = 'public/audio';
const ffmpeg = process.env.FFMPEG ?? [join(home, 'Downloads/yt-dlp interface/ffmpeg.exe'), 'ffmpeg'].find((p) => p === 'ffmpeg' || existsSync(p));
const brawl = join(home, 'once-upon-a-brawl/public/audio'), raw = join(home, 'fowl-play/assets/music_raw'), air = join(home, 'fowl-play/assets/sounds/fire');
const cc0 = join(raw, 'downloaded'), cozy = join(raw, 'sounds/cozy-sfx-sampler');
const n2 = (n) => String(n).padStart(2, '0');

/** name: the takes to choose from; [takes, seconds kept] when a sound should be cut short. */
const SFX = {
  swing: [`${cozy}/rpg/sword-swing-1.wav`, `${air}/whoosh_03.ogg`, `${air}/whoosh_06.ogg`],
  heavyswing: [`${brawl}/sfx/metal/metal_swing1.ogg`, `${air}/whoosh_06.ogg`],
  dash: [`${air}/whoosh_03.ogg`],
  cut: ['sword_1a', 'sword_1b', 'sword_arm_2a', 'sword_arm_2b', 'piercing_1a', 'piercing_1b'].map((f) => `${brawl}/sfx/fleshy/${f}.ogg`),
  hit: [1, 2, 3, 5, 9, 12, 18, 25].map((n) => `${brawl}/sfx/hits/hit${n2(n)}.ogg`),
  heavy: [4, 7, 8, 16, 20, 24].map((n) => `${brawl}/sfx/hits/hit${n2(n)}.ogg`),
  steel: [1, 2, 3, 4, 5].map((n) => `${cc0}/oga_wood_metal/metal_hit_${n2(n)}.ogg`),
  ring: [`${cc0}/oga_wood_metal/metal_spring_01.ogg`, `${cc0}/oga_wood_metal/metal_spring_02.ogg`],
  block: [`${brawl}/sfx/metal/metal_interaction1.ogg`, `${brawl}/sfx/metal/metal_interaction2.ogg`, `${cc0}/oga_breaking_falling/bfh1_metal_hit_04.ogg`],
  punch: ['punch_1a', 'punch_1b', 'punch_alt_2a', 'punch_alt_2b'].map((f) => `${brawl}/sfx/fleshy/${f}.ogg`),
  water: [1, 2, 3, 5, 8, 12].map((n) => `${cc0}/oga_water_slime/splash_${n2(n)}.ogg`),
  swish: [`${cozy}/beach/wave-small.wav`],
  fire: ['whoosh_01', 'whoosh_02', 'whoosh_04', 'whoosh_05', 'flame_01', 'flame_03'].map((f) => `${home}/fowl-play/assets/sounds/fire/${f}.ogg`),
  bell: [1, 2].map((n) => `${home}/fowl-play/assets/sounds/impact/bell_${n2(n)}.ogg`),
  ice: [1, 2, 3, 4, 5, 6].map((n) => `${cc0}/oga_breaking_falling/bfh1_glass_breaking_${n2(n)}.ogg`),
  chime: [`${cc0}/oga_breaking_falling/bfh1_glass_hit_01.ogg`, `${cc0}/oga_breaking_falling/bfh1_glass_hit_02.ogg`],
  quake: [1, 2, 3].map((n) => `${cc0}/oga_breaking_falling/bfh1_rock_breaking_${n2(n)}.ogg`),
  boom: [1, 2, 3].map((n) => `${cc0}/oga_bangs/cannon_${n2(n)}.ogg`),
  slam: [1, 2, 3, 4].map((n) => `${cc0}/oga_wood_metal/wood_slam_${n2(n)}.ogg`),
  thunder: [`${cc0}/oga_bangs/cannon_05.ogg`],
  step: [`${cozy}/footsteps/step-snow-1.wav`],
  // what the ground sounds like (view/air.ts)
  stone: [`${cozy}/footsteps/step-stone-1.wav`, `${cc0}/oga_wood_metal/wood_hit_01.ogg`], gravel: [`${cozy}/footsteps/step-gravel-1.wav`], grass: [`${cozy}/footsteps/step-grass-1.wav`],
  wood: [`${cozy}/footsteps/step-wood-1.wav`], puddle: [`${cozy}/footsteps/step-water-1.wav`],
  thud: [2, 4, 6, 9, 11].map((n) => `${cc0}/oga_breaking_falling/bfh1_hit_${n2(n)}.ogg`),
  rubble: [1, 2, 3, 4].map((n) => `${cc0}/oga_breaking_falling/bfh1_rock_falling_${n2(n)}.ogg`), shards: [1, 2, 3, 4].map((n) => `${cc0}/oga_breaking_falling/bfh1_glass_falling_${n2(n)}.ogg`),
  bubble: [1, 2, 3].map((n) => `${cc0}/oga_water_slime/bubble_${n2(n)}.ogg`), splash: [4, 6, 7, 9, 10, 11].map((n) => `${cc0}/oga_water_slime/splash_${n2(n)}.ogg`),
  blade: [1, 2, 3].map((n) => `${cc0}/oga_wood_metal/metal_sheet_${n2(n)}.ogg`), plank: [`${cc0}/oga_wood_metal/wood_breaking_01.ogg`, `${cozy}/spooky/door-creak.wav`],
  owl: [`${cozy}/spooky/owl-hoot.wav`], gull: [`${cozy}/beach/seagull-1.wav`], sizzle: [`${cozy}/cafe/sizzle.wav`], shopbell: [`${cozy}/cafe/door-bell.wav`], coins: [`${cozy}/farm/sell-coins.wav`],
  tick: [`${brawl}/sfx/metal/metal_button_press1.ogg`],
  pick: [`${brawl}/sfx/metal/metal_button_press2.ogg`],
  page: [`${cozy}/story/page-turn-1.wav`],
};
const MUSIC = { title: `${brawl}/music/fight/loop_pack_2/gentle_one.ogg`, fight: `${brawl}/music/fight/loop_pack_2/withstand.ogg` };

mkdirSync(out, { recursive: true });
const list = {};
let bytes = 0;
for (const [name, takes] of Object.entries(SFX)) {
  list[name] = 0;
  for (const src of takes) {
    if (!existsSync(src)) { console.log('missing', src); continue; }
    const log = spawnSync(ffmpeg, ['-hide_banner', '-i', src, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
    const peak = Number(/max_volume: (-?[\d.]+) dB/.exec(log)?.[1] ?? 0);
    const file = `${out}/${name}${list[name]}.mp3`;
    execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-af', `silenceremove=start_periods=1:start_threshold=${(peak - 34).toFixed(1)}dB,volume=${(-1.5 - peak).toFixed(1)}dB,atrim=0:2.6`, '-ac', '1', '-ar', '44100', '-b:a', '96k', file]);
    const dur = Number((/time=\S+/.exec(spawnSync(ffmpeg, ['-hide_banner', '-i', file, '-f', 'null', '-'], { encoding: 'utf8' }).stderr)?.[0] ?? '').split(':').pop());
    console.log(`${file}  ${dur.toFixed(2)} s  peak was ${peak} dB`);
    bytes += statSync(file).size;
    list[name]++;
  }
}
for (const [name, src] of Object.entries(MUSIC)) {
  copyFileSync(src, `${out}/${name}.ogg`); bytes += statSync(src).size;
  // iPhones that cannot play ogg get this one
  execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-vn', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', `${out}/${name}.m4a`]);
}
// made out of noise by loops.py
Object.assign(list, { zap: 5, cheer: 1 });
writeFileSync(`${out}/sounds.json`, JSON.stringify(list));
console.log(`${(bytes / 1024).toFixed(0)} KB`);
