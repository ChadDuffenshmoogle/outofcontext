/**
 * Data for the looping example replay (FixyPreview), shown in the lobby and on the game list.
 *
 * The words live in the locale file: `preview.examples.eN` is example N's pieces, in reading order,
 * and `preview.names.eN` its four players (A, B and C names, then always Toby). This file holds the
 * structure: which round wrote each piece, and who writes each round. Keep the two in step; the
 * test beside this file checks they line up and that the writing rules below hold.
 *
 * The rules every example follows are written up in docs/fixy-raconteur.md.
 */

/** The round of each piece of each example, in the same order as `preview.examples.eN`. */
export const EXAMPLE_ROUNDS: number[][] = [
  [0, 1, 2, 1, 0, 2, 0, 0, 3, 0],
  [0, 2, 0, 1, 0, 0, 1, 3, 0],
  [0, 1, 2, 1, 0, 3, 0, 1, 0, 0, 2, 0, 1, 2, 1, 3, 0, 1, 2, 1, 0, 3, 0, 3],
  [0, 1, 0, 2, 0, 0, 1, 0, 3],
  [0, 1, 0, 0, 2, 0, 3, 0],
  [0, 1, 2, 1, 0, 2, 0, 3],
  [0, 1, 0, 2, 0, 0, 3],
  [0, 1, 0, 2, 0, 0, 3, 0],
  [0, 2, 0, 0, 1, 3, 0, 3],
  [1, 0, 1, 0, 1, 0, 3, 1, 0, 1, 2, 0, 1, 0, 1, 0, 1, 0, 1, 0, 3, 1, 0, 1, 2, 0, 3, 1, 0, 1, 0, 1, 0, 1, 3, 0, 1, 2, 1, 2, 3, 2, 1, 0, 1, 0, 1, 0, 1, 3, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 2, 0, 1, 0, 1, 2, 0, 1, 2, 0, 2, 1, 2, 0, 1, 2, 0, 2, 1, 2, 1, 0, 1, 2, 0, 1, 0, 1, 0, 2, 1, 2, 1, 0, 1, 0, 1, 3, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 3, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 2, 3, 2, 3, 2],
  [0, 1, 0, 1, 0, 2, 0, 3],
  [0, 1, 0, 1, 0, 2, 0, 3, 0],
  [0, 2, 0, 1, 0, 1, 0, 2, 0, 3, 0],
  [0, 1, 0, 1, 0, 2, 0, 3],
  [0, 1, 0, 2, 0, 1, 0, 1, 3, 0],
];

/** Who writes each round: 0-2 = the A, B and C players, 3 = Toby. */
export const DEFAULT_WRITERS = [0, 1, 2, 3];

/**
 * Examples with a different writing order. Example 10 (index 9) is the keyboard-mash story: Toby
 * opens with nonsense and A, B and C work through it.
 */
export const EXAMPLE_WRITERS: Record<number, number[]> = { 9: [3, 0, 1, 2] };

/**
 * Examples whose A, B and C rounds type at roughly real typing speed, because the edits are too
 * intricate to follow at the normal pace. Toby's own round stays quick.
 */
export const REAL_TIME_EXAMPLES = new Set([9]);
export const REAL_TIME_MS_PER_CHAR = 110;

/** Extra time to take in Toby's keyboard-mash before anyone starts fixing it, and at the end. */
export const MASH_PAUSE_MS = 4000;

/** The writers of each round of example `index`. */
export function writersOf(index: number): number[] {
  return EXAMPLE_WRITERS[index] ?? DEFAULT_WRITERS;
}
