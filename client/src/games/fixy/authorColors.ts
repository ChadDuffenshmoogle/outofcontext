import type { FixyAuthoredSegment } from '@shared/games/fixy';

/**
 * Authors in the order they first wrote (earliest round first), so each keeps the same colour all the
 * way through a replay, even when a later insertion lands earlier in the text.
 */
export function authorsOf(segments: FixyAuthoredSegment[]): string[] {
  const firstRound = new Map<string, number>();
  for (const s of segments) {
    if (!s.author) continue;
    const seen = firstRound.get(s.author);
    if (seen === undefined || s.round < seen) firstRound.set(s.author, s.round);
  }
  return [...firstRound.keys()].sort((a, b) => firstRound.get(a)! - firstRound.get(b)!);
}

/** A soft background tint per author, spread evenly round the colour wheel. Works in light and dark mode. */
export function authorTint(index: number): string {
  const hue = Math.round((index * 137.508) % 360);
  return `hsla(${hue}, 75%, 55%, 0.24)`;
}

export function authorSwatch(index: number): string {
  const hue = Math.round((index * 137.508) % 360);
  return `hsl(${hue}, 70%, 50%)`;
}
