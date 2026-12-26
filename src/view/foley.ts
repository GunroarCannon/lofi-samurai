// What a scene sounds like, besides steps and the place itself: one entry for every picture of it, in the same order as the acts in
// scenes.ts. A null is a picture that already says enough. Voices are wordless: the words are on the screen.
import type { Scene } from './scenes';

type Heard = ((s: Scene) => void) | null;
const HERE = -0.25, THERE = 0.25;   // where they stand, as the ears have it
const say = (s: Scene, at: number, name: string, vol: number, rate = 1, pan = 0) => s.later(at, () => s.l.sound.play(name, { vol, rate, pan }));
const voice = (s: Scene, at: number, who: 0 | 1, kind: 'go' | 'ow' | 'big' | 'hm', vol = 0.7, rate = 1) => s.later(at, () => s.l.cry(who, kind, vol, rate, 0));
const creaks = (s: Scene, times: number[], vol = 0.3) => { for (const t of times) say(s, t, 'ice', vol * (0.7 + Math.random() * 0.5), 0.35 + Math.random() * 0.25, HERE); };
const drops = (s: Scene, secs: number, vol = 0.22) => { for (let t = 0.3; t < secs; t += 0.35 + Math.random() * 0.6) say(s, t, 'bubble', vol, 1.5 + Math.random() * 0.8, HERE); };
/** Something heavy sets its foot down and the small things on the ground know it. */
const stomp = (s: Scene, at: number, pan = THERE, vol = 0.8) => { say(s, at, 'thud', vol, 0.5, pan); say(s, at + 0.03, 'boom', vol * 0.5, 0.6, pan); say(s, at + 0.08, 'rubble', vol * 0.35, 0.9, pan); };

export const FOLEY: Record<string, Heard[]> = {
  fud: [
    (s) => { creaks(s, [0.6, 1.9, 3.2]); drops(s, 4.2); },
    (s) => { drops(s, 3.2, 0.3); voice(s, 0.35, 0, 'hm', 0.3, 0.75); voice(s, 1.95, 0, 'ow', 0.4, 0.8); for (const t of [1.0, 2.0, 2.85]) say(s, t, 'thud', 0.45, 0.6, HERE); },
    (s) => { say(s, 0, 'shards', 1, 0.8, HERE); say(s, 0.12, 'shards', 0.7, 1.1, 0); say(s, 0.4, 'shards', 0.4, 1.3, 0.2); say(s, 0.05, 'splash', 0.5, 0.8, HERE); voice(s, 0.15, 0, 'big', 0.9); voice(s, 2.1, 1, 'ow', 0.6); s.bed('water', 0.12, 0.7, 900); },
  ],
  blub: [
    null,
    (s) => { for (const t of [0.5, 1.4, 2.2]) say(s, t, 'plank', 0.1, 0.7, HERE); },
    (s) => { say(s, 0.9, 'bubble', 0.35, 0.6, 0.4); say(s, 1.7, 'bubble', 0.5, 0.5, 0.4); voice(s, 2.3, 0, 'hm', 0.5); },
    (s) => { say(s, 0, 'bubble', 0.7, 0.5, THERE); say(s, 0.45, 'splash', 1, 0.7, THERE); say(s, 0.55, 'water', 0.8, 0.7, THERE); say(s, 1.0, 'splash', 0.5, 1, 0); voice(s, 0.85, 1, 'big', 0.9); s.bed('water', 0.4, 0.9); },
  ],
  sudeng: [
    (s) => { for (const t of [1.2, 3.0]) stomp(s, t, 0.4, 0.3); },
    (s) => { stomp(s, 0.35); voice(s, 1.3, 1, 'hm', 0.9, 0.85); stomp(s, 2.2, THERE, 0.6); },
  ],
  walrus: [
    (s) => { for (const [t, v] of [[0.5, 0.4], [0.72, 0.4], [1.2, 0.6]] as const) { say(s, t, 'punch', v, 1.1, THERE); say(s, t, 'thud', v * 0.6, 1.3, THERE); } voice(s, 1.5, 1, 'go', 0.7); say(s, 0.2, 'cheer', 0.5, 1); say(s, 1.7, 'cheer', 0.4, 0.9); },
    (s) => { say(s, 0, 'rubble', 0.8, 0.8, HERE); say(s, 0.1, 'shards', 0.7, 0.8, HERE); voice(s, 0.12, 0, 'ow', 0.8); s.later(0.62, () => s.l.sound.fall(HERE, 1.4)); say(s, 0.7, 'shards', 0.6, 1.1, HERE); say(s, 1.1, 'rubble', 0.3, 1.2, HERE); say(s, 1.5, 'cheer', 0.7, 0.85); voice(s, 1.9, 0, 'hm', 0.6); },
  ],
  blast: [
    (s) => { creaks(s, [0.1, 0.4], 0.5); say(s, 0.65, 'splash', 1, 0.8, HERE); say(s, 0.7, 'shards', 0.8, 0.9, HERE); voice(s, 0.9, 0, 'big', 0.8); drops(s, 2.4, 0.3); },
    (s) => { drops(s, 2.2, 0.2); voice(s, 1.2, 1, 'hm', 0.8); say(s, 1.9, 'blade', 0.3, 1.5, THERE); },
  ],
  bear: [
    (s) => { for (const t of [0.7, 2.4]) { voice(s, t, 1, 'hm', 0.45, 0.72); say(s, t + 0.7, 'rubble', 0.2, 0.7, 0.4); } },
    (s) => { voice(s, 0.35, 1, 'big', 1, 0.85); stomp(s, 0.9, THERE, 1); say(s, 0.6, 'rubble', 0.5, 0.7, 0); say(s, 1.3, 'shards', 0.4, 0.7, -0.4); s.later(0.4, () => s.l.director.shake(0.35)); },
  ],
  again: [null, (s) => { say(s, 0, 'blade', 0.9, 0.9, THERE); voice(s, 0.5, 1, 'hm', 0.7); }],
  tryhard: [
    (s) => { s.bed('fire', 0.3, 0.8); for (const [k, t] of [0.5, 1.45, 2.4, 3.35].entries()) { voice(s, t, 1, 'go', 0.55 + k * 0.1); say(s, t + 0.12, 'fire', 0.3, 1.2, THERE); say(s, t + 0.2, 'blade', 0.35, 1.1, THERE); } },
    (s) => { s.bed('fire', 0.25, 0.8); voice(s, 2.4, 0, 'hm', 0.6); },
    (s) => { s.bed('fire', 0.4, 0.8); voice(s, 0.35, 1, 'hm', 0.8); },
  ],
  harder: [
    (s) => { s.bed('fire', 0.4, 0.8); voice(s, 0.7, 0, 'hm', 0.5); },
    (s) => { s.bed('fire', 0.55, 0.75); voice(s, 0.3, 1, 'hm', 0.8, 0.85); say(s, 0.75, 'blade', 0.6, 0.9, -0.3); },
    (s) => { s.bed('fire', 0.55, 0.75); voice(s, 0.2, 1, 'big', 1); say(s, 0.24, 'fire', 0.8, 1.2, -0.4); say(s, 1.2, 'fire', 1, 0.7, THERE); say(s, 1.26, 'rubble', 0.8, 0.8, THERE); voice(s, 1.32, 0, 'ow', 0.5, 1.1); },
    (s) => { s.bed('fire', 0.6, 0.75); say(s, 0.2, 'rubble', 0.35, 1.1, 0.2); voice(s, 0.6, 1, 'hm', 0.8, 0.85); },
  ],
  ignite: [(s) => { s.bed('fire', 0.8, 0.65); say(s, 0, 'fire', 0.9, 0.8, THERE); say(s, 0.45, 'fire', 0.9, 0.6, THERE); say(s, 0.9, 'dash', 0.8, 0.5, THERE); say(s, 2.9, 'blade', 0.4, 0.6, THERE); voice(s, 4.5, 1, 'hm', 0.9, 0.85); voice(s, 5.4, 1, 'big', 1, 0.9); voice(s, 6.5, 0, 'big', 1); say(s, 7.4, 'plank', 0.35, 0.6, -0.4); }],
  market: [(s) => { say(s, 0.4, 'shopbell', 0.35, 1, -0.5); say(s, 1.2, 'sizzle', 0.4, 1, 0.2); say(s, 2.1, 'coins', 0.35, 1, 0.5); say(s, 2.9, 'wood', 0.3, 0.7, -0.2); voice(s, 3.0, 0, 'hm', 0.55); say(s, 3.8, 'shopbell', 0.25, 0.85, 0.6); }],
  sinking: [
    (s) => { creaks(s, [0.1, 0.7, 1.2], 0.6); voice(s, 1.1, 0, 'hm', 0.7, 1.05); say(s, 1.55, 'shards', 0.5, 0.8, HERE); },
    (s) => { say(s, 0.1, 'shards', 0.9, 0.8, HERE); say(s, 0.16, 'splash', 1, 0.7, HERE); voice(s, 0.05, 0, 'ow', 0.9); for (const [t, r] of [[0.7, 0.9], [1.0, 1.1], [1.25, 0.8], [1.6, 1.3]] as const) say(s, t, 'bubble', 0.5, r, HERE); },
  ],
  prologue: [
    (s) => { s.bed('wind', 0.16, 0.7, 700); voice(s, 0.8, 0, 'hm', 0.35, 0.72); voice(s, 3.0, 0, 'hm', 0.35, 0.7); for (const t of [1.0, 2.0, 3.0]) voice(s, t, 1, 'go', 0.4); },
    (s) => { voice(s, 1.55, 1, 'go', 0.8); say(s, 1.95, 'thud', 0.8, 0.8); say(s, 2.3, 'shards', 0.4, 0.7, HERE); },
    (s) => { voice(s, 0.1, 1, 'ow', 0.6); },
    (s) => { s.bed('wind', 0.45, 0.8); creaks(s, [0.7, 2.0, 3.4], 0.35); },
    (s) => { s.bed('wind', 0.3, 0.8); for (const t of [0.8, 1.7, 2.4]) say(s, t, 'thud', 0.5, 0.6, HERE); voice(s, 1.72, 0, 'ow', 0.35, 0.8); voice(s, 2.9, 0, 'big', 0.9); say(s, 2.9, 'shards', 1, 0.8, HERE); say(s, 3.15, 'shards', 0.6, 1.1, 0.1); },
    (s) => { say(s, 0.45, 'blade', 0.8, 0.9); voice(s, 1.0, 0, 'hm', 0.7); },
    (s) => { for (const t of [0.4, 1.4, 2.4, 3.4]) voice(s, t, 1, 'go', 0.5); s.bed('fire', 0.12, 0.8); },
    null,
  ],
  ending: [
    (s) => { s.bed('wind', 0.12, 0.7, 700); for (let t = 0.8; t < 21; t += 3.7) voice(s, t, 1, 'hm', 0.4, 0.75); say(s, 9.2, 'plank', 0.14, 1.1, 0.1); say(s, 15.6, 'coins', 0.1, 1.2, -0.2); },
    (s) => { s.bed('wind', 0.12, 0.7, 700); for (let t = 1.6; t < 90; t += 4.1) voice(s, t, 1, 'hm', 0.34, 0.72); },
  ],
  leaving: [(s) => { voice(s, 0.5, 1, 'hm', 0.4, 0.95); }, null],
};
