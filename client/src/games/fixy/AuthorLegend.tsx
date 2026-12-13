import { useTranslation } from 'react-i18next';
import { authorSwatch } from './authorColors';

export interface AuthorLegendProps {
  /** The authors to list. */
  authors: string[];
  /** Every player's colour slot, from colorOrder(); a dot's colour is its author's slot. */
  order: string[];
  nameTable: Record<string, string>;
}

/** A row of coloured dots with names, matching the tints behind each author's text. */
export function AuthorLegend({ authors, order, nameTable }: AuthorLegendProps) {
  const { t } = useTranslation('game-fixy');
  if (!authors.length) return null;
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-text-muted">
      {[...authors].sort((a, b) => order.indexOf(a) - order.indexOf(b)).map((a) => (
        <li key={a} className="flex items-center gap-1.5">
          <span className="inline-block size-3 rounded-full" style={{ background: authorSwatch(order.indexOf(a)) }} />
          {nameTable[a] ?? t('anonymous')}
        </li>
      ))}
    </ul>
  );
}
