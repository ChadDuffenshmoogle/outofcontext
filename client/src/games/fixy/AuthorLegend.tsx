import { useTranslation } from 'react-i18next';
import { authorSwatch } from './authorColors';

export interface AuthorLegendProps {
  /** Authors in colour order, as returned by authorsOf(). */
  authors: string[];
  nameTable: Record<string, string>;
}

/** A row of coloured dots with names, matching the tints behind each author's text. */
export function AuthorLegend({ authors, nameTable }: AuthorLegendProps) {
  const { t } = useTranslation('game-fixy');
  if (!authors.length) return null;
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-text-muted">
      {authors.map((a, i) => (
        <li key={a} className="flex items-center gap-1.5">
          <span className="inline-block size-3 rounded-full" style={{ background: authorSwatch(i) }} />
          {nameTable[a] ?? t('anonymous')}
        </li>
      ))}
    </ul>
  );
}
