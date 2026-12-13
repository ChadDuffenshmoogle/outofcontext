import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Divider } from '@/components/ui/Divider/Divider';
import type { FixyAuthoredSegment } from '@shared/games/fixy';
import { AnimatedStory } from './AnimatedStory';

interface PreviewSegment {
  text: string;
  author: number;
  round: number;
}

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
  const raw = t('preview.segments', { returnObjects: true }) as PreviewSegment[];

  const segments: FixyAuthoredSegment[] = useMemo(
    () => raw.map((s) => ({ text: s.text, author: `preview-${s.author}`, round: s.round })),
    [raw],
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
