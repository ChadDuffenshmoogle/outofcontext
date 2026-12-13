import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Divider } from '@/components/ui/Divider/Divider';
import { Icon } from '@/components/ui/Icon/Icon';
import type { FixyAuthoredSegment } from '@shared/games/fixy';
import { AnimatedStory } from './AnimatedStory';
import {
  EXAMPLE_ROUNDS,
  MASH_PAUSE_MS,
  REAL_TIME_EXAMPLES,
  REAL_TIME_MS_PER_CHAR,
  writersOf,
} from './previewExamples';

const HOLD_MS = 3500;
const TICK_MS = 100;
const TOBY = 3;

function pickExample(previous: number): number {
  if (EXAMPLE_ROUNDS.length < 2) return 0;
  let next = previous;
  while (next === previous) next = Math.floor(Math.random() * EXAMPLE_ROUNDS.length);
  return next;
}

/**
 * A looping example of the end-of-game replay, shown in the lobby and on the game list: four made-up
 * players build one of the example stories over four rounds, then a new random one starts. Two
 * small buttons pause it and skip to another example. Runs entirely on this screen; nothing is sent to the server. The data is in
 * previewExamples.ts and the locale file; the rules the examples follow are in
 * docs/fixy-raconteur.md.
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
  const writers = writersOf(example);

  const segments: FixyAuthoredSegment[] = useMemo(
    () =>
      EXAMPLE_ROUNDS[example].map((round, i) => ({
        text: texts[i] ?? '',
        author: `preview-${writers[round]}`,
        round,
      })),
    [example, texts, writers],
  );
  const nameTable = useMemo(
    () => Object.fromEntries(names.map((n, i) => [`preview-${i}`, n])),
    [names],
  );
  const lastRound = Math.max(0, ...segments.map((s) => s.round));

  const [round, setRound] = useState(0);
  const [loop, setLoop] = useState(0);
  const [paused, setPaused] = useState(false);

  // Same pacing as the real replay: longer rounds get longer steps, so big turns don't rush. The
  // keyboard-mash example types A, B and C at about real speed, and leaves extra time to take in
  // Toby's mash before anyone starts on it, and to read the finished story.
  const roundChars = segments
    .filter((s) => s.round === round)
    .reduce((n, s) => n + s.text.length, 0);
  const isMashExample = REAL_TIME_EXAMPLES.has(example);
  const realTime = isMashExample && writers[round] !== TOBY;
  const msPerChar = realTime ? REAL_TIME_MS_PER_CHAR : undefined;
  let stepMs = realTime
    ? roundChars * REAL_TIME_MS_PER_CHAR + 2500
    : Math.min(10000, Math.max(2500, 1500 + roundChars * 35));
  if (isMashExample && writers[round] === TOBY) stepMs += MASH_PAUSE_MS;
  const waitMs =
    round === lastRound ? stepMs + HOLD_MS + (isMashExample ? MASH_PAUSE_MS : 0) : stepMs;

  // Step through the rounds, hold the finished story, then start over with another example. Time
  // counts in ticks so that pausing simply stops the count.
  const [stepElapsed, setStepElapsed] = useState(0);
  useEffect(() => {
    if (paused) return;
    if (stepElapsed < waitMs) {
      const id = setTimeout(() => setStepElapsed((e) => e + TICK_MS), TICK_MS);
      return () => clearTimeout(id);
    }
    setStepElapsed(0);
    if (round >= lastRound) {
      setRound(0);
      setLoop((n) => n + 1);
      setExample((e) => pickExample(e));
    } else {
      setRound(round + 1);
    }
  }, [paused, stepElapsed, waitMs, round, lastRound]);

  // Skip straight to another random example.
  const next = () => {
    setStepElapsed(0);
    setRound(0);
    setLoop((n) => n + 1);
    setExample((e) => pickExample(e));
  };

  const controlClass =
    'flex size-6 items-center justify-center rounded-full text-text-muted opacity-60 transition-opacity hover:opacity-100 focus-visible:opacity-100';

  return (
    <div className="text-left">
      <Divider>{t('preview.title')}</Divider>
      <div className="mb-3 flex items-center justify-center gap-2">
        <p className="caption m-0 text-text-muted">
          {t('preview.caption')} - {t('revealRound', { round: round + 1 })}
        </p>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? t('preview.resume') : t('preview.pause')}
          title={paused ? t('preview.resume') : t('preview.pause')}
          className={controlClass}
        >
          {paused ? (
            <Icon name="play" size="sm" />
          ) : (
            <span aria-hidden className="flex gap-[3px]">
              <span className="block h-3 w-[3px] rounded-sm bg-current" />
              <span className="block h-3 w-[3px] rounded-sm bg-current" />
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={next}
          aria-label={t('preview.next')}
          title={t('preview.next')}
          className={`-ml-1 ${controlClass}`}
        >
          <span aria-hidden className="flex items-center">
            <Icon name="play" size="sm" />
            <span className="-ml-0.5 block h-3 w-[2px] rounded-sm bg-current" />
          </span>
        </button>
      </div>
      <AnimatedStory
        segments={segments.filter((s) => s.round <= round)}
        round={round}
        playing
        paused={paused}
        stepMs={stepMs}
        msPerChar={msPerChar}
        stepKey={`${loop}:${round}`}
        nameTable={nameTable}
      />
    </div>
  );
}
