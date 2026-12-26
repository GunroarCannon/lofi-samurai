// What a place sounds like while nobody speaks: beds that run on and on, small things that happen now and then, what the
// ground says to a foot, and how much of everything comes back off the walls. Data only; Sound plays it.
export interface Bed { loop: string; vol: number; rate?: number; /** Nothing above this many hertz: far away, or behind a wall. */ cut?: number }
export interface Air {
  beds: Bed[];
  /** Name, seconds between two of them, loudness, speed. */
  now?: [string, number, number, number][];
  /** What a step is made of: name, loudness, speed. */
  ground: [string, number, number][];
  /** 0..1: how much comes back, and how long it takes to die (seconds). */
  echo: [number, number];
}
export const AIR: Record<string, Air> = {
  shrine: { beds: [{ loop: 'wind', vol: 0.3, cut: 1500 }], now: [['owl', 17, 0.16, 0.85], ['chime', 13, 0.07, 0.6]], ground: [['stone', 0.7, 1], ['step', 0.45, 0.95]], echo: [0.12, 1.3] },
  river: { beds: [{ loop: 'water', vol: 0.36, rate: 0.85 }, { loop: 'wind', vol: 0.12, cut: 900 }], now: [['gull', 11, 0.14, 0.9], ['bubble', 5, 0.14, 0.8], ['splash', 9, 0.1, 0.8]], ground: [['wood', 0.8, 0.9], ['puddle', 0.35, 1]], echo: [0.06, 0.9] },
  road: { beds: [{ loop: 'wind', vol: 0.6 }], now: [['rubble', 14, 0.08, 1.2]], ground: [['gravel', 0.75, 1], ['step', 0.4, 1]], echo: [0.05, 1] },
  ring: { beds: [{ loop: 'crowd', vol: 0.5, rate: 0.92, cut: 1500 }], now: [['cheer', 9, 0.13, 0.95], ['bell', 31, 0.08, 1]], ground: [['thud', 0.34, 0.75], ['wood', 0.3, 0.6]], echo: [0.22, 1.5] },
  market: { beds: [{ loop: 'crowd', vol: 0.26, cut: 1100 }, { loop: 'fire', vol: 0.14 }], now: [['shopbell', 8, 0.16, 1], ['sizzle', 7, 0.14, 1], ['coins', 6, 0.12, 1.05], ['wood', 5, 0.14, 0.7]], ground: [['stone', 0.7, 1]], echo: [0.08, 0.8] },
  bamboo: { beds: [{ loop: 'forest', vol: 0.5 }, { loop: 'wind', vol: 0.2, rate: 1.25 }], now: [['wood', 6, 0.14, 0.55], ['plank', 19, 0.07, 1.2]], ground: [['grass', 0.8, 1], ['gravel', 0.25, 0.9]], echo: [0.07, 0.7] },
  lake: { beds: [{ loop: 'wind', vol: 0.5, rate: 0.8 }], now: [['ice', 9, 0.1, 0.4], ['shards', 12, 0.08, 0.6]], ground: [['step', 0.7, 0.9], ['shards', 0.1, 1.5]], echo: [0.2, 2.2] },
  cave: { beds: [{ loop: 'wind', vol: 0.34, rate: 0.55, cut: 500 }, { loop: 'bubbles', vol: 0.05, rate: 0.6 }], now: [['bubble', 2.6, 0.16, 1.6], ['ice', 11, 0.1, 0.5], ['rubble', 13, 0.1, 0.8]], ground: [['stone', 0.6, 0.85], ['shards', 0.12, 1.2]], echo: [0.42, 2.6] },
  gate: { beds: [{ loop: 'fire', vol: 0.55 }, { loop: 'wind', vol: 0.26, rate: 0.7, cut: 700 }], now: [['fire', 7, 0.16, 0.7], ['plank', 10, 0.14, 0.7], ['rubble', 12, 0.12, 0.7]], ground: [['gravel', 0.6, 0.85], ['stone', 0.35, 0.8]], echo: [0.14, 1.3] },
};
