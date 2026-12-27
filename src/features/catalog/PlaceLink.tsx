import { Link } from '@tanstack/react-router';
import type { CSSProperties, ReactNode } from 'react';
import { toSearch, type CatalogPlace } from '../../shared/domain/place';

/** Строка левой колонки под списками: «Ждётся» и «Топ-250». */
export const SIDE_ROW =
  'flex h-10 min-w-0 items-center gap-3 rounded-lg px-3 text-[15px] font-medium text-mauve-300 active:scale-[0.97] current:bg-mauve-800 current:text-mauve-50 not-current:hover:bg-mauve-800/60 motion-safe:transition-transform';

/** Ячейка нижней полосы телефона: списки и «Ждётся». */
export const BAR_TAB =
  'group flex h-[58px] min-w-0 flex-col items-center justify-center gap-1 text-[11px] font-medium text-mauve-400 active:scale-[0.97] current:text-mauve-50 motion-safe:transition-transform';

/** A place of the catalog as a link; going there replaces the address: no step of history. */
export function PlaceLink(props: {
  to: CatalogPlace;
  current?: boolean;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <Link
      to="/"
      search={toSearch(props.to)}
      replace
      // The link marks itself: to the router a bare address, which shows the last list,
      // is no list at all. Only an exact match may mark it as well.
      activeOptions={{ exact: true }}
      aria-current={props.current ? 'page' : undefined}
      className={props.className}
      style={props.style}
    >
      {props.children}
    </Link>
  );
}
