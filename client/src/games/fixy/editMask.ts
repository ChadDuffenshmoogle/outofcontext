import type { FixyInsert } from '@shared/games/fixy';

/**
 * The editor's text plus, for every character, whether this player typed it this turn (`mine`).
 * Characters that are not `mine` belong to the story as it was handed over and can never be removed.
 */
export interface Draft {
  value: string;
  mine: boolean[];
}

export type ChangeResult =
  | { ok: true; draft: Draft }
  | { ok: false; reason: 'locked' };

export function emptyDraft(original: string): Draft {
  return { value: original, mine: Array.from(original, () => false) };
}

/**
 * Work out what one textarea change did and apply it to the draft.
 *
 * A browser edit is always one contiguous replacement, and the caret sits at the end of whatever was
 * typed or pasted, so the caret tells us exactly where the new text went. (Plain prefix/suffix
 * matching would guess wrong when, say, you type "c" in front of "cat".) The change is refused if it
 * would remove any character that is not the player's own.
 */
export function applyChange(prev: Draft, next: string, caret: number): ChangeResult {
  const before = prev.value;
  const prevLen = before.length;
  const nextLen = next.length;

  let suffix = Math.max(0, Math.min(nextLen - caret, prevLen));
  if (before.slice(prevLen - suffix) !== next.slice(nextLen - suffix)) {
    suffix = 0;
    while (
      suffix < prevLen &&
      suffix < nextLen &&
      before[prevLen - 1 - suffix] === next[nextLen - 1 - suffix]
    )
      suffix++;
  }
  let prefix = 0;
  const maxPrefix = Math.min(prevLen - suffix, nextLen - suffix);
  while (prefix < maxPrefix && before[prefix] === next[prefix]) prefix++;

  const removedEnd = prevLen - suffix;
  for (let i = prefix; i < removedEnd; i++) {
    if (!prev.mine[i]) return { ok: false, reason: 'locked' };
  }

  const insertedLen = nextLen - suffix - prefix;
  return {
    ok: true,
    draft: {
      value: next,
      mine: [
        ...prev.mine.slice(0, prefix),
        ...Array.from({ length: insertedLen }, () => true),
        ...prev.mine.slice(removedEnd),
      ],
    },
  };
}

/** Turn the draft into insertions, each placed by its position in the original story text. */
export function toInserts(draft: Draft): FixyInsert[] {
  const inserts: FixyInsert[] = [];
  let pos = 0;
  let run = '';
  for (let i = 0; i < draft.value.length; i++) {
    if (draft.mine[i]) {
      run += draft.value[i];
    } else {
      if (run) inserts.push({ pos, text: run });
      run = '';
      pos++;
    }
  }
  if (run) inserts.push({ pos, text: run });
  return inserts;
}

export function addedText(draft: Draft): string {
  return toInserts(draft)
    .map((i) => i.text)
    .join('');
}

export function wordsAdded(draft: Draft): number {
  return toInserts(draft).reduce((n, i) => n + (i.text.match(/\S+/g) ?? []).length, 0);
}
