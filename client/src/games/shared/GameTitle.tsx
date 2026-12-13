import { useTranslation } from 'react-i18next';
import { gameCopy } from '@/lib/gameCopy';

export interface GameTitleProps {
  gameKey: string;
}

/**
 * A game's title for headings, followed by its small `titleNote` (e.g. "(name pending)") when the
 * game's locale file has one.
 */
export function GameTitle({ gameKey }: GameTitleProps) {
  const { i18n } = useTranslation();
  const note = gameCopy(i18n, gameKey, 'titleNote');
  return (
    <>
      {gameCopy(i18n, gameKey, 'title')}
      {note && <span className="ml-2 align-middle font-sans text-xs text-text-muted">{note}</span>}
    </>
  );
}
