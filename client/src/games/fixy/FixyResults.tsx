import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { DoneReadingButton } from '@/games/shared/DoneReadingButton';
import { ResultsViewer } from '@/games/shared/ResultsViewer';
import type { FixyResultStory } from '@shared/games/fixy';
import { authorsOf, authorTint } from './authorColors';

export interface FixyResultsProps {
  stories: FixyResultStory[];
  nameTable: Record<string, string>;
  /** False for spectators, who have no Done button. */
  isPlayer: boolean;
  isDone: boolean;
  onToggleDone: () => void;
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Every finished story as plain text with a Copy button, plus Copy All. Author colours are optional. */
export function FixyResults({ stories, nameTable, isPlayer, isDone, onToggleDone }: FixyResultsProps) {
  const { t } = useTranslation('game-fixy');
  const [copied, setCopied] = useState<number | 'all' | null>(null);
  const [showAuthors, setShowAuthors] = useState(false);
  const anyAuthors = stories.some((s) => s.segments.some((seg) => seg.author));

  const copy = async (key: number | 'all', text: string) => {
    if (await copyText(text)) {
      setCopied(key);
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 1500);
    }
  };

  const allText = stories
    .map((s, i) => `${t('storyNumber', { number: i + 1 })}\n\n${s.text}`)
    .join('\n\n---\n\n');

  return (
    <>
      <div className="mb-3 flex flex-wrap justify-center gap-2">
        <Button icon="copy" onClick={() => copy('all', allText)}>
          {copied === 'all' ? t('copied') : t('copyAll')}
        </Button>
        {anyAuthors && (
          <Button variant="secondary" icon="users" onClick={() => setShowAuthors((v) => !v)}>
            {showAuthors ? t('hideAuthors') : t('showAuthors')}
          </Button>
        )}
      </div>
      <ResultsViewer title={t('storiesTitle')}>
        {stories.map((story, i) => {
          const authors = authorsOf(story.segments);
          return (
            <div key={i} className="mb-5 rounded-md border border-border bg-surface p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="caption text-text-muted">{t('storyNumber', { number: i + 1 })}</span>
                <Button size="sm" variant="secondary" icon="copy" onClick={() => copy(i, story.text)}>
                  {copied === i ? t('copied') : t('copy')}
                </Button>
              </div>
              <p className="story-body m-0 whitespace-pre-wrap break-words text-[18px] leading-[1.65] [overflow-wrap:anywhere]">
                {showAuthors
                  ? story.segments.map((seg, j) => (
                      <span
                        key={j}
                        title={nameTable[seg.author] ?? ''}
                        className="rounded-sm"
                        style={{ backgroundColor: authorTint(authors.indexOf(seg.author)) }}
                      >
                        {seg.text}
                      </span>
                    ))
                  : story.text}
              </p>
              {showAuthors && authors.length > 0 && (
                <p className="mt-2 text-sm text-text-muted">
                  {authors.map((a) => nameTable[a] ?? t('anonymous')).join(', ')}
                </p>
              )}
            </div>
          );
        })}
      </ResultsViewer>
      {isPlayer && (
        <div className="mt-4">
          <DoneReadingButton isDone={isDone} onClick={onToggleDone} />
        </div>
      )}
    </>
  );
}
