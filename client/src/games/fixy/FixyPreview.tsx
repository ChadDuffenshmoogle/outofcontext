import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Divider } from '@/components/ui/Divider/Divider';
import type { FixyAuthoredSegment } from '@shared/games/fixy';
import { AnimatedStory } from './AnimatedStory';

/**
 * Who wrote each piece of the example story, and in which round. The words themselves live in the
 * locale file (`preview.segments`, same order); only the structure lives here.
 */
const PREVIEW_SHAPE: { author: number; round: number }[] = [
  { author: 0, round: 0 },
  { author: 2, round: 2 },
  { author: 0, round: 0 },
  { author: 1, round: 1 },
  { author: 3, round: 3 },
  { author: 0, round: 0 },
];

const STEP_MS = 3200;
const HOLD_MS = 3500;

/**
 * A looping example of the end-of-game replay, shown in the lobby: four made-up players build one
 * story over four rounds, including an insertion in the middle of a word. Runs entirely on this
 * screen; nothing is sent to the server.
 */
export function FixyPreview() {
  const { t } = useTranslation('game-fixy');
  const names = t('preview.names', { returnObjects: true }) as string[];
  const texts = t('preview.segments', { returnObjects: true }) as string[];

  const segments: FixyAuthoredSegment[] = useMemo(
    () =>
      PREVIEW_SHAPE.map((shape, i) => ({
        text: texts[i] ?? '',
        author: `preview-${shape.author}`,
        round: shape.round,
      })),
    [texts],
  );
  const nameTable = useMemo(
    () => Object.fromEntries(names.map((n, i) => [`preview-${i}`, n])),
    [names],
  );
  const lastRound = Math.max(0, ...segments.map((s) => s.round));

  // Step through the rounds, hold the finished story, then start over.
  const [round, setRound] = useState(0);
  const [loop, setLoop] = useState(0);
  useEffect(() => {
    const wait = round === lastRound ? STEP_MS + HOLD_MS : STEP_MS;
    const id = setTimeout(() => {
      if (round >= lastRound) {
        setRound(0);
        setLoop((n) => n + 1);
      } else {
        setRound(round + 1);
      }
    }, wait);
    return () => clearTimeout(id);
  }, [round, lastRound]);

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
        stepMs={STEP_MS}
        stepKey={`${loop}:${round}`}
        nameTable={nameTable}
      />
    </div>
  );
}
