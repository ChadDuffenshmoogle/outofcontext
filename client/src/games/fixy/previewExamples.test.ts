import { describe, expect, it } from 'vitest';
import en from '../../locales/en/game-fixy.json';
import { EXAMPLE_ROUNDS, writersOf } from './previewExamples';

// Checks the example stories against the rules in docs/fixy-raconteur.md that a script can check.
const examples = en.preview.examples as Record<string, string[]>;
const names = en.preview.names as Record<string, string[]>;
const A = 0;
const B = 1;
const C = 2;
const TOBY = 3;

function stageText(texts: string[], rounds: number[], upTo: number): string {
  return texts.filter((_, i) => rounds[i] <= upTo).join('');
}

describe('Fixy example stories', () => {
  it('has words and names for every example, and nothing else', () => {
    expect(Object.keys(examples)).toHaveLength(EXAMPLE_ROUNDS.length);
    EXAMPLE_ROUNDS.forEach((rounds, i) => {
      expect(examples[`e${i + 1}`]).toHaveLength(rounds.length);
      const four = names[`e${i + 1}`];
      expect(four).toHaveLength(4);
      expect(four[TOBY]).toBe('Toby');
      [A, B, C].forEach((p, k) => expect(four[p][0]).toBe('ABC'[k]));
    });
  });

  it('is plain ASCII', () => {
    for (const texts of Object.values(examples)) {
      for (const t of texts) expect(t).toMatch(/^[\x20-\x7e]*$/);
    }
  });

  EXAMPLE_ROUNDS.forEach((rounds, i) => {
    const texts = examples[`e${i + 1}`];
    const writers = writersOf(i);
    const roundOf = (player: number) => writers.indexOf(player);

    it(`example ${i + 1}: every one of C's insertions really splits a word`, () => {
      const cRound = roundOf(C);
      rounds.forEach((r, k) => {
        if (r !== cRound) return;
        const before = texts.filter((_, j) => j < k && rounds[j] < cRound).join('');
        const after = texts.filter((_, j) => j > k && rounds[j] < cRound).join('');
        const p = before.match(/[A-Za-z]+$/)?.[0];
        const s = after.match(/^[A-Za-z]+/)?.[0];
        expect(p, `C insertion "${texts[k]}" must start inside a word`).toBeTruthy();
        expect(s, `C insertion "${texts[k]}" must end inside a word`).toBeTruthy();
        // Not the same as typing at either edge of the word.
        expect((p! + texts[k]).endsWith(p!), `"${texts[k]}" could be typed before the word`).toBe(
          false,
        );
        expect(texts[k].startsWith(s!), `"${texts[k]}" could be typed after the word`).toBe(false);
      });
    });

    it(`example ${i + 1}: B and C insert inside the story, not only at the end`, () => {
      for (const player of [B, C]) {
        const r = roundOf(player);
        const before = stageText(texts, rounds, r - 1);
        const firstNew = rounds.indexOf(r);
        const offset = texts.slice(0, firstNew).filter((_, j) => rounds[j] < r).join('').length;
        expect(offset, `player ${'ABC'[player]} only appends`).toBeLessThan(before.length);
      }
    });
  });
});
