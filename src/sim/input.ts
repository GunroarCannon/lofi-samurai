// One frame of one player is a small integer of bits, so inputs are cheap to store, send and replay.
export const UP = 1, DOWN = 2, LEFT = 4, RIGHT = 8, ATK = 16, SPC = 32, SUP = 64, DSH = 128, PAR = 256;

/** Attack direction relative to facing: neutral, forward, back, up, down. */
export type Dir = 'n' | 'f' | 'b' | 'u' | 'd';

/** A direction pressed this long ago still counts for an attack pressed now (about 100 ms). */
export const DIR_MEMORY = 6;

export function dirOf(input: number, facing: 1 | -1): Dir {
  if (input & DOWN) return 'd';
  if (input & UP) return 'u';
  const x = (input & RIGHT ? 1 : 0) - (input & LEFT ? 1 : 0);
  if (x === 0) return 'n';
  return x === facing ? 'f' : 'b';
}

/** Is the player holding away from the opponent (a stand block when hit)? */
export const holdsBack = (input: number, facing: 1 | -1) => ((input & RIGHT ? 1 : 0) - (input & LEFT ? 1 : 0)) === -facing;
export const holdsForward = (input: number, facing: 1 | -1) => ((input & RIGHT ? 1 : 0) - (input & LEFT ? 1 : 0)) === facing;
