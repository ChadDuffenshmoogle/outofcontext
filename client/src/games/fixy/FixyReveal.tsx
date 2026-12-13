import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { Divider } from '@/components/ui/Divider/Divider';
import type { FixyReveal as FixyRevealData } from '@shared/games/fixy';
import { AuthorLegend } from './AuthorLegend';
import { authorsOf, authorTint } from './authorColors';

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
 * steps every screen through the same rounds together, and this component types out each round's
 * new text in reading order.
 */
export function FixyReveal({ reveal, nameTable, myId, onPlay, onFinish }: FixyRevealProps) {
  const { t } = useTranslation('game-fixy');
  const { segments, round, stepMs, storyIndex, totalStories, status, host } = reveal;
  const canControl = host ? host === myId : myId !== '';
  const isLast = storyIndex + 1 >= totalStories;
  const stepKey = `${storyIndex}:${round}:${status}`;

  const newChars = useMemo(
    () =>
      status === 'playing'
        ? segments.filter((s) => s.round === round).reduce((n, s) => n + s.text.length, 0)
        : 0,
    [segments, round, status],
  );
  // Type at a steady pace, but always finish well before the step ends.
  const typingMs = Math.max(600, Math.min(newChars * 30, stepMs * 0.6));

  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const start = Date.now();
    setStartedAt(start);
    setNow(start);
    if (!newChars) return;
    const id = setInterval(() => {
      setNow(Date.now());
      if (Date.now() - start > typingMs) clearInterval(id);
    }, 30);
    return () => clearInterval(id);
  }, [stepKey, typingMs, newChars]);

  const typed = newChars
    ? Math.min(newChars, Math.floor(((now - startedAt) / typingMs) * newChars))
    : 0;
  const authors = authorsOf(segments);

  let budget = typed;
  const pieces = segments.map((s, i) => {
    const isNew = status === 'playing' && s.round === round;
    let text = s.text;
    if (isNew) {
      text = s.text.slice(0, Math.max(0, budget));
      budget -= s.text.length;
    }
    const authorIndex = authors.indexOf(s.author);
    return (
      <span
        key={i}
        className={isNew ? 'rounded-sm outline outline-1 outline-text/30' : 'rounded-sm'}
        style={authorIndex >= 0 ? { backgroundColor: authorTint(authorIndex) } : undefined}
      >
        {text}
      </span>
    );
  });

  let caption: string;
  if (status === 'ready') caption = canControl ? t('readyHost') : t('readyWaiting');
  else if (status === 'complete') caption = t('revealComplete');
  else caption = t('revealRound', { round: round + 1 });

  return (
    <div className="my-4 text-left">
      <Divider>{t('revealTitle', { index: storyIndex + 1, total: totalStories })}</Divider>
      <p className="caption mb-3 text-center text-text-muted">{caption}</p>

      {status !== 'ready' && (
        <>
          <div className="story-body whitespace-pre-wrap break-words rounded-md border border-border bg-surface p-4 text-[18px] leading-[1.65] [overflow-wrap:anywhere]">
            {pieces}
            {typed < newChars && <span className="ml-0.5 inline-block h-[1em] w-[0.5em] animate-pulse bg-text/60 align-[-0.15em]" />}
          </div>
          <AuthorLegend authors={authors} nameTable={nameTable} />
        </>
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
