import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Divider } from '@/components/ui/Divider/Divider';
import type { FixyAuthoredSegment } from '@shared/games/fixy';
import { AnimatedStory } from './AnimatedStory';

/**
 * The round of each piece of each example story, in order. EXAMPLE_WRITERS says who writes each
 * round. The words live in the locale file (`preview.examples.e1` ... `e10`, same order).
 */
const EXAMPLE_ROUNDS: number[][] = [
  [0, 1, 2, 1, 0, 2, 0, 0, 3, 0],
  [0, 2, 0, 1, 0, 0, 1, 3, 0],
  [0, 1, 2, 1, 0, 3, 0, 1, 0, 0, 2, 0, 1, 2, 1, 3, 0, 1, 2, 1, 0, 3, 0, 3],
  [0, 1, 0, 2, 0, 0, 1, 0, 3],
  [0, 1, 0, 0, 2, 0, 3, 0],
  [0, 1, 2, 1, 0, 2, 0, 3],
  [0, 1, 0, 2, 0, 0, 3],
  [0, 1, 0, 2, 0, 0, 3, 0],
  [0, 2, 0, 0, 1, 3, 0, 3],
  [
    1, 0, 1, 0, 1, 0, 3, 1, 0, 1, 2, 0, 1, 0, 1, 0, 1, 0, 1, 0, 3, 1, 0, 1, 2, 0, 3, 1, 0, 1, 0, 1,
    0, 1, 3, 0, 1, 2, 1, 2, 3, 2, 1, 0, 1, 0, 1, 0, 1, 3, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1,
    0, 1, 0, 2, 0, 1, 0, 1, 2, 0, 1, 2, 0, 2, 1, 2, 0, 1, 2, 0, 2, 1, 2, 1, 0, 1, 2, 0, 1, 0, 1, 0,
    2, 1, 2, 1, 0, 1, 0, 1, 3, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 3, 1, 0, 1, 0, 1, 0, 1,
    0, 1, 0, 1, 0, 1, 0, 2, 3, 2, 3, 2,
  ],
];

/**
 * Who writes each round, by example (player 0-2 = the A, B and C names, 3 = Toby). Normally players
 * go in order; in the last example Toby opens with a long keyboard-mash of nonsense and punctuation, and the
 * other three insert around every character of it until it reads as a real story.
 */
const DEFAULT_WRITERS = [0, 1, 2, 3];
const EXAMPLE_WRITERS: Record<number, number[]> = { 9: [3, 0, 1, 2] };

function pickExample(previous: number): number {
  if (EXAMPLE_ROUNDS.length < 2) return 0;
  let next = previous;
  while (next === previous) next = Math.floor(Math.random() * EXAMPLE_ROUNDS.length);
  return next;
}

const HOLD_MS = 3500;
/**
 * Examples whose rounds by A, B and C type at roughly real typing speed, because the edits are too
 * intricate to follow at the normal pace (the nonsense story). Toby's own round stays quick.
 */
const REAL_TIME_EXAMPLES = new Set([9]);
const REAL_TIME_MS_PER_CHAR = 110;

/**
 * A looping example of the end-of-game replay, shown in the lobby and on the game list: four made-up
 * players build one of ten short stories over four rounds. Each writes in a slightly different
 * professional voice: A plain and spare, B rich in sensory detail, C lyrical; Toby is Toby. Nothing is a plain append: the second
 * player inserts mid-sentence, every insertion by the third
 * splits a word apart (so the same result could not be made by typing at a word edge), sometimes
 * several at once, and the fourth (always Toby) adds his messy,
 * cheerful asides, mostly near the end. Players sometimes make several insertions in one
 * turn; in the ferry story every player after the first makes four. Runs entirely on this
 * screen; nothing is sent to the server.
 */
export function FixyPreview() {
  const { t } = useTranslation('game-fixy');
  // A random example on every loop, never the same one twice in a row.
  const [example, setExample] = useState(() => pickExample(-1));
  const texts = t(`preview.examples.e${example + 1}` as 'preview.examples.e1', {
    returnObjects: true,
  }) as string[];
  // Each example has its own A, B and C players; the fourth is always Toby.
  const names = t(`preview.names.e${example + 1}` as 'preview.names.e1', {
    returnObjects: true,
  }) as string[];

  const segments: FixyAuthoredSegment[] = useMemo(
    () =>
      EXAMPLE_ROUNDS[example].map((round, i) => ({
        text: texts[i] ?? '',
        author: `preview-${(EXAMPLE_WRITERS[example] ?? DEFAULT_WRITERS)[round]}`,
        round,
      })),
    [example, texts],
  );
  const nameTable = useMemo(
    () => Object.fromEntries(names.map((n, i) => [`preview-${i}`, n])),
    [names],
  );
  const lastRound = Math.max(0, ...segments.map((s) => s.round));

  // Step through the rounds, hold the finished story, then start over.
  const [round, setRound] = useState(0);
  const [loop, setLoop] = useState(0);
  // Same pacing as the real replay: longer rounds get longer steps, so big turns don't rush.
  const roundChars = segments
    .filter((s) => s.round === round)
    .reduce((n, s) => n + s.text.length, 0);
  const writer = (EXAMPLE_WRITERS[example] ?? DEFAULT_WRITERS)[round];
  const realTime = REAL_TIME_EXAMPLES.has(example) && writer !== 3;
  const msPerChar = realTime ? REAL_TIME_MS_PER_CHAR : undefined;
  const stepMs = realTime
    ? roundChars * REAL_TIME_MS_PER_CHAR + 2500
    : Math.min(10000, Math.max(2500, 1500 + roundChars * 35));

  useEffect(() => {
    const wait = round === lastRound ? stepMs + HOLD_MS : stepMs;
    const id = setTimeout(() => {
      if (round >= lastRound) {
        setRound(0);
        setLoop((n) => n + 1);
        setExample((e) => pickExample(e));
      } else {
        setRound(round + 1);
      }
    }, wait);
    return () => clearTimeout(id);
  }, [round, lastRound, stepMs]);

  return (
    <div className="text-left">
      <Divider>{t('preview.title')}</Divider>
      <p className="caption mb-3 text-center text-text-muted">
        {t('preview.caption')} - {t('revealRound', { round: round + 1 })}
      </p>
      <AnimatedStory
        segments={segments.filter((s) => s.round <= round)}
        round={round}
        playing
        stepMs={stepMs}
        msPerChar={msPerChar}
        stepKey={`${loop}:${round}`}
        nameTable={nameTable}
      />
    </div>
  );
}
