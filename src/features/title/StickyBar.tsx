import type { ReactNode } from 'react';
import { cx } from '../../shared/lib/cx';
import { PAGE } from '../../shared/ui/grid';

/**
 * The thin bar that stays at the window's top once its header is scrolled away: the
 * title in one line and what `children` give (the lists, the arrows). It is there only
 * while shown: a screen reader and the remote meet the lists once.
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
          aria-label="Шапка окна"
          className="window-bar absolute inset-x-0 top-0 border-b border-mauve-800 bg-mauve-950/95 pt-[env(safe-area-inset-top)]"
        >
          <div className={cx(PAGE, 'flex h-14 items-center gap-2.5 lg:gap-3')}>
            <span
              aria-hidden="true"
              className="min-w-0 flex-1 truncate font-display text-base font-bold tracking-[-0.01em] lg:text-lg"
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
