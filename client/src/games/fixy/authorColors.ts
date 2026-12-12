import type { FixyAuthoredSegment } from '@shared/games/fixy';

/** Authors in the order they first appear, so colours stay the same through the replay and results. */
export function authorsOf(segments: FixyAuthoredSegment[]): string[] {
  const seen: string[] = [];
  for (const s of segments) if (s.author && !seen.includes(s.author)) seen.push(s.author);
  return seen;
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
