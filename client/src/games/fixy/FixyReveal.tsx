import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { Divider } from '@/components/ui/Divider/Divider';
import type { FixyReveal as FixyRevealData } from '@shared/games/fixy';
import { AnimatedStory } from './AnimatedStory';

export interface FixyRevealProps {
  reveal: FixyRevealData;
  nameTable: Record<string, string>;
  /** This viewer's player id ('' for spectators). */
  myId: string;
  onPlay: () => void;
  onFinish: () => void;
}

/**
 * The replay, one story at a time. Nothing animates until the host presses Play; then the server
 * steps every screen through the same rounds together.
 */
export function FixyReveal({ reveal, nameTable, myId, onPlay, onFinish }: FixyRevealProps) {
  const { t } = useTranslation('game-fixy');
  const { segments, round, stepMs, storyIndex, totalStories, status, host } = reveal;
  const canControl = host ? host === myId : myId !== '';
  const isLast = storyIndex + 1 >= totalStories;

  let caption: string;
  if (status === 'ready') caption = canControl ? t('readyHost') : t('readyWaiting');
  else if (status === 'complete') caption = t('revealComplete');
  else caption = t('revealRound', { round: round + 1 });

  return (
    <div className="my-4 text-left">
      <Divider>{t('revealTitle', { index: storyIndex + 1, total: totalStories })}</Divider>
      <p className="caption mb-3 text-center text-text-muted">{caption}</p>

      {status !== 'ready' && (
        <AnimatedStory
          segments={segments}
          round={round}
          playing={status === 'playing'}
          stepMs={stepMs}
          stepKey={`${storyIndex}:${round}:${status}`}
          nameTable={nameTable}
        />
      )}

      {canControl && status !== 'playing' && (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Button icon="play" onClick={onPlay}>
            {status === 'ready'
              ? t('play')
              : isLast
                ? t('showAllStories')
                : t('playNext', { index: storyIndex + 2 })}
          </Button>
          {!(status === 'complete' && isLast) && (
            <Button variant="secondary" onClick={onFinish}>
              {t('skipToAll')}
            </Button>
          )}
        </div>
      )}
      {!canControl && status === 'complete' && (
        <p className="mt-4 text-center text-sm text-text-muted">{t('waitingForHost')}</p>
      )}
    </div>
  );
}
