import { useEffect, useMemo, useState } from 'react';
import type { FixyAuthoredSegment } from '@shared/games/fixy';
import { AuthorLegend } from './AuthorLegend';
import { authorsOf, authorTint, colorOrder } from './authorColors';

/**
 * A thin text caret that blinks on and off. It takes up no width, so it never pushes text apart or
 * leaves a notch in the highlight when it blinks off.
 */
function Caret() {
  return (
    <span aria-hidden className="relative inline-block w-0 align-baseline">
      <span className="absolute -left-px -top-[0.95em] h-[1.15em] w-[2px] animate-[ooc-caret-blink_1s_infinite] bg-text" />
    </span>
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
  /** Type at this fixed pace instead of fitting the typing into the step (for near-real-time replays). */
  msPerChar?: number;
  /** Freeze the typing where it is (the example's pause button). */
  paused?: boolean;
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
  msPerChar,
  paused = false,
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
  const typingMs = msPerChar
    ? Math.max(600, newChars * msPerChar)
    : Math.max(600, Math.min(newChars * 30, stepMs * 0.6));

  // Typing time counts in small ticks rather than from a start timestamp, so it can simply stop
  // counting while paused and carry on from the same spot.
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => setElapsed(0), [stepKey]);
  useEffect(() => {
    if (!newChars || paused || elapsed > typingMs) return;
    const id = setTimeout(() => setElapsed((e) => e + 30), 30);
    return () => clearTimeout(id);
  }, [newChars, paused, elapsed, typingMs]);

  const typed = newChars ? Math.min(newChars, Math.floor((elapsed / typingMs) * newChars)) : 0;
  const authors = authorsOf(segments);
  const order = colorOrder(nameTable, segments);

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
    // Nothing at all for an insertion that has not started typing, and no rounded corners or
    // outlines anywhere: a break in the highlight would give away where text is about to appear.
    if (!text && i !== caretAt) return null;
    const authorIndex = s.author ? order.indexOf(s.author) : -1;
    return (
      <span
        key={i}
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
      <AuthorLegend authors={authors} order={order} nameTable={nameTable} />
    </>
  );
}
