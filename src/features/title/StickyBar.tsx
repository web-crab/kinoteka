import type { ReactNode } from 'react';
import { cx } from '../../shared/lib/cx';
import { PAGE } from '../../shared/ui/grid';

/**
 * Тонкая полоса у верха страницы, когда её шапка прокручена: название в одну строку и списки
 * (`children`). Она есть, только пока видна.
 */
export function StickyBar(props: {
  shown: boolean;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="sticky top-0 z-[6] h-0">
      {props.shown && (
        <div
          role="toolbar"
          aria-label="Шапка фильма"
          className="page-bar absolute inset-x-0 top-0 border-b border-mauve-800 bg-mauve-950/95 pt-[env(safe-area-inset-top)]"
        >
          <div
            className={cx(
              PAGE,
              'flex h-14 items-center gap-2.5 lg:gap-3 tv:h-16',
            )}
          >
            <span
              aria-hidden="true"
              className="min-w-0 flex-1 truncate font-display text-base font-bold tracking-[-0.01em] text-mauve-50 lg:text-lg tv:text-[22px]"
            >
              {props.title}
            </span>
            {props.children}
          </div>
        </div>
      )}
    </div>
  );
}
