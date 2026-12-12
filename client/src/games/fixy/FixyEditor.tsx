import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { Header } from '@/components/ui/Header/Header';
import { Icon } from '@/components/ui/Icon/Icon';
import type { FixyEditSegment, FixyInsert } from '@shared/games/fixy';
import { addedText, applyChange, emptyDraft, toInserts, wordsAdded, type Draft } from './editMask';

export interface FixyEditorProps {
  segments: FixyEditSegment[];
  round: number;
  numRounds: number;
  /** When the turn ends on the server's clock (ms), or 0 when untimed. */
  deadline: number;
  serverNow: number;
  charLimit: number;
  wordLimit: number;
  onSubmit: (inserts: FixyInsert[]) => void;
}

/** Shared by the highlight layer and the textarea on top of it, so their text lines up exactly. */
const TEXT =
  'story-body m-0 block w-full whitespace-pre-wrap break-words p-4 text-[18px] leading-[1.65] [overflow-wrap:anywhere]';

/**
 * The turn editor. The whole story sits in one textarea: type anywhere to add to it. Other people's
 * text cannot be deleted (the edit is refused), while your own additions can be changed freely
 * until you submit. A layer behind the textarea highlights text that is new since you last saw this
 * story, and your own additions.
 */
export function FixyEditor({
  segments,
  round,
  numRounds,
  deadline,
  serverNow,
  charLimit,
  wordLimit,
  onSubmit,
}: FixyEditorProps) {
  const { t } = useTranslation('game-fixy');
  const original = useMemo(() => segments.map((s) => s.text).join(''), [segments]);
  const freshMask = useMemo(
    () => segments.flatMap((s) => Array.from(s.text, () => s.fresh)),
    [segments],
  );
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(original));
  const [warning, setWarning] = useState<'locked' | 'chars' | 'words' | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const selection = useRef<[number, number]>([original.length, original.length]);
  const submitted = useRef(false);

  const chars = addedText(draft).length;
  const words = wordsAdded(draft);
  const isOpening = original.length === 0;
  const canSubmit = !isOpening || addedText(draft).trim().length > 0;

  const submit = () => {
    if (submitted.current) return;
    submitted.current = true;
    onSubmit(toInserts(draft));
  };

  // Countdown, corrected for the difference between this device's clock and the server's.
  const offset = useMemo(() => serverNow - Date.now(), [serverNow]);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!deadline) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [deadline]);
  const secondsLeft = deadline ? Math.max(0, Math.ceil((deadline - now - offset) / 1000)) : null;

  // Time's up: send whatever is written so far.
  const draftRef = useRef(draft);
  draftRef.current = draft;
  useEffect(() => {
    if (secondsLeft !== 0 || submitted.current) return;
    submitted.current = true;
    onSubmit(toInserts(draftRef.current));
  }, [secondsLeft, onSubmit]);

  const restoreSelection = () => {
    const [start, end] = selection.current;
    requestAnimationFrame(() => textRef.current?.setSelectionRange(start, end));
  };

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const result = applyChange(draft, event.target.value, event.target.selectionStart);
    if (!result.ok) {
      setWarning('locked');
      restoreSelection();
      return;
    }
    const next = result.draft;
    const nextChars = addedText(next).length;
    const nextWords = wordsAdded(next);
    // Over a limit: refuse the change unless it brings the count down.
    if (nextChars > charLimit && nextChars > chars) {
      setWarning('chars');
      restoreSelection();
      return;
    }
    if (wordLimit && nextWords > wordLimit && nextWords > words) {
      setWarning('words');
      restoreSelection();
      return;
    }
    setWarning(null);
    setDraft(next);
  };

  const trackSelection = () => {
    const el = textRef.current;
    if (el) selection.current = [el.selectionStart, el.selectionEnd];
  };

  // The highlight layer: same text, transparent, with coloured backgrounds behind the runs.
  const layer: ReactNode[] = [];
  let originalIndex = 0;
  let run = '';
  let runKind = '';
  const flush = (key: number) => {
    if (!run) return;
    const cls =
      runKind === 'mine'
        ? 'rounded-sm bg-positive/30'
        : runKind === 'fresh'
          ? 'rounded-sm bg-warning/30'
          : '';
    layer.push(
      <span key={key} className={cls}>
        {run}
      </span>,
    );
    run = '';
  };
  for (let i = 0; i < draft.value.length; i++) {
    const kind = draft.mine[i] ? 'mine' : freshMask[originalIndex++] ? 'fresh' : 'old';
    if (kind !== runKind) flush(i);
    runKind = kind;
    run += draft.value[i];
  }
  flush(draft.value.length);

  const hasFresh = freshMask.some(Boolean);

  return (
    <div className="my-4 text-left">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Header as="h4" icon={<Icon name="pencil" />} className="m-0">
          {isOpening ? t('startStory') : t('addAnywhere')}
        </Header>
        <span className="caption text-text-muted">
          {t('roundOf', { round: round + 1, total: numRounds })}
          {secondsLeft !== null && (
            <span className={secondsLeft <= 10 ? 'ml-3 text-negative' : 'ml-3'}>
              {t('secondsLeft', { count: secondsLeft })}
            </span>
          )}
        </span>
      </div>

      {!isOpening && (
        <p className="mb-2 text-sm text-text-muted">
          {hasFresh && <span className="mr-1 rounded-sm bg-warning/30 px-1">{t('freshKey')}</span>}
          <span className="mr-1 rounded-sm bg-positive/30 px-1">{t('mineKey')}</span>
          {t('noDeleting')}
        </p>
      )}

      <div className="relative rounded-md border border-border bg-surface">
        <div aria-hidden className={`${TEXT} pointer-events-none text-transparent`}>
          {layer}
          {'\n​'}
        </div>
        <textarea
          ref={textRef}
          aria-label={t('storyLabel')}
          className={`${TEXT} absolute inset-0 h-full resize-none overflow-hidden border-0 bg-transparent text-text caret-text outline-none`}
          value={draft.value}
          placeholder={isOpening ? t('openingPlaceholder') : undefined}
          spellCheck
          onChange={handleChange}
          onSelect={trackSelection}
          onKeyUp={trackSelection}
          onMouseUp={trackSelection}
        />
      </div>

      <div className="mt-2 flex flex-wrap justify-between gap-2 text-sm">
        <span className={warning ? 'text-negative' : 'text-text-muted'}>
          {warning ? t(`warning.${warning}`) : ' '}
        </span>
        <span className="text-text-muted">
          {t('charCount', { count: chars, limit: charLimit })}
          {wordLimit > 0 && ` · ${t('wordCount', { count: words, limit: wordLimit })}`}
        </span>
      </div>

      <div className="mt-3 flex justify-center">
        <Button
          variant={chars > 0 ? 'primary' : 'secondary'}
          disabled={!canSubmit}
          onClick={submit}
          className="w-full sm:w-auto"
        >
          {chars > 0 ? t('submit') : t('pass')}
        </Button>
      </div>
    </div>
  );
}
