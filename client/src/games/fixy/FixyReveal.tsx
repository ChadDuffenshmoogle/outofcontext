import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Divider } from '@/components/ui/Divider/Divider';
import type { FixyReveal as FixyRevealData } from '@shared/games/fixy';
import { authorsOf, authorSwatch, authorTint } from './authorColors';

export interface FixyRevealProps {
  reveal: FixyRevealData;
  nameTable: Record<string, string>;
}

/**
 * The final replay. The server steps every client through the same story and round at the same
 * time; this component types out the step's new text (in reading order) so everyone watches the
 * story grow together.
 */
export function FixyReveal({ reveal, nameTable }: FixyRevealProps) {
  const { t } = useTranslation('game-fixy');
  const { segments, round, stepMs, storyIndex, totalStories, complete } = reveal;
  const stepKey = `${storyIndex}:${round}`;

  const newChars = useMemo(
    () => segments.filter((s) => s.round === round).reduce((n, s) => n + s.text.length, 0),
    [segments, round],
  );
  // Type at a steady pace, but always finish well before the step ends.
  const typingMs = Math.max(600, Math.min(newChars * 30, stepMs * 0.6));

  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const start = Date.now();
    setStartedAt(start);
    setNow(start);
    const id = setInterval(() => {
      setNow(Date.now());
      if (Date.now() - start > typingMs) clearInterval(id);
    }, 30);
    return () => clearInterval(id);
  }, [stepKey, typingMs]);

  const typed = Math.min(newChars, Math.floor(((now - startedAt) / typingMs) * newChars));
  const authors = authorsOf(segments);

  let budget = typed;
  const pieces = segments.map((s, i) => {
    let text = s.text;
    const isNew = s.round === round;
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

  return (
    <div className="my-4 text-left">
      <Divider>{t('revealTitle', { index: storyIndex + 1, total: totalStories })}</Divider>
      <p className="caption mb-3 text-center text-text-muted">
        {complete && typed >= newChars ? t('revealComplete') : t('revealRound', { round: round + 1 })}
      </p>
      <div className="story-body whitespace-pre-wrap break-words rounded-md border border-border bg-surface p-4 text-[18px] leading-[1.65] [overflow-wrap:anywhere]">
        {pieces}
        {typed < newChars && <span className="animate-pulse">▍</span>}
      </div>
      {authors.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-text-muted">
          {authors.map((a, i) => (
            <li key={a} className="flex items-center gap-1.5">
              <span className="inline-block size-3 rounded-full" style={{ background: authorSwatch(i) }} />
              {nameTable[a] ?? t('anonymous')}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
