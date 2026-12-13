import { useEffect, useMemo, useState } from 'react';
import type { FixyAuthoredSegment } from '@shared/games/fixy';
import { AuthorLegend } from './AuthorLegend';
import { authorsOf, authorTint } from './authorColors';

/** A thin text caret that blinks on and off. */
function Caret() {
  return (
    <span
      aria-hidden
      className="mx-px inline-block h-[1.1em] w-[2px] animate-[ooc-caret-blink_1s_infinite] bg-text align-[-0.2em]"
    />
  );
}

export interface AnimatedStoryProps {
  /** Everything up to and including `round`. */
  segments: FixyAuthoredSegment[];
  /** The round whose text is typed in. Earlier rounds are already on screen. */
  round: number;
  /** False shows the whole story at once, with nothing typing. */
  playing: boolean;
  /** How long this step lasts; typing always finishes well inside it. */
  stepMs: number;
  /** Changes whenever a new step starts, which restarts the typing. */
  stepKey: string;
  nameTable: Record<string, string>;
}

/**
 * A story with each author's text tinted in their colour. While playing, the step's new text is
 * typed out in reading order, wherever in the story it was inserted.
 */
export function AnimatedStory({
  segments,
  round,
  playing,
  stepMs,
  stepKey,
  nameTable,
}: AnimatedStoryProps) {
  const newChars = useMemo(
    () =>
      playing
        ? segments.filter((s) => s.round === round).reduce((n, s) => n + s.text.length, 0)
        : 0,
    [segments, round, playing],
  );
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

  // The caret sits where typing is happening: in the first new piece not fully typed yet, or after
  // the last new piece once everything is typed. It keeps blinking there until the step ends.
  const newIndices = segments.flatMap((s, i) => (playing && s.round === round ? [i] : []));
  let caretAt = -1;
  let remaining = typed;
  for (const i of newIndices) {
    if (remaining < segments[i].text.length) {
      caretAt = i;
      break;
    }
    remaining -= segments[i].text.length;
  }
  if (caretAt < 0 && newIndices.length) caretAt = newIndices[newIndices.length - 1];

  let budget = typed;
  const pieces = segments.map((s, i) => {
    const isNew = playing && s.round === round;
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
        {i === caretAt && <Caret />}
      </span>
    );
  });

  return (
    <>
      <div className="story-body whitespace-pre-wrap break-words rounded-md border border-border bg-surface p-4 text-[18px] leading-[1.65] [overflow-wrap:anywhere]">
        {pieces}
      </div>
      <AuthorLegend authors={authors} nameTable={nameTable} />
    </>
  );
}
