import type { CSSProperties } from 'react';
import { useCatalog, useViewState } from '../../app/context';
import { countByStatus } from '../../shared/domain/filters';
import { STATUSES } from '../../shared/domain/labels';
import { StatusIcon } from '../../shared/ui/StatusIcon';
import { GROUP_LABEL } from './KindTabs';

/**
 * Status sections with counts; another status drops the selected tags.
 * Phone: a tab bar at the bottom. Computer: rows in the left column.
 */
export function StatusTabs(props: { searching: boolean; onPick(): void }) {
  const { catalog } = useCatalog();
  const [view, setView] = useViewState();
  const counts = countByStatus(catalog.items, view.kd);
  return (
    <nav
      aria-label="Статусы"
      className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-mauve-800 bg-mauve-950/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:static lg:flex lg:flex-col lg:gap-0.5 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none"
    >
      <p className={GROUP_LABEL}>Списки</p>
      {STATUSES.map((s) => (
        <button
          key={s.key}
          type="button"
          aria-pressed={!props.searching && view.st === s.key}
          onClick={() => {
            setView((v) => (v.st === s.key ? v : { ...v, st: s.key, tg: [] }));
            props.onPick();
          }}
          style={{ '--status': s.color } as CSSProperties}
          className="group flex h-[58px] min-w-0 flex-col items-center justify-center gap-1 text-[11px] font-semibold text-mauve-400 active:scale-[0.97] aria-pressed:text-mauve-50 motion-safe:transition-transform lg:h-10 lg:flex-none lg:flex-row lg:justify-start lg:gap-3 lg:rounded-lg lg:px-3 lg:text-[15px] lg:text-mauve-300 lg:aria-pressed:bg-mauve-800 lg:not-aria-pressed:hover:bg-mauve-900"
        >
          <StatusIcon
            status={s.key}
            size={22}
            className="flex-none group-aria-pressed:text-(--status) lg:size-[18px] lg:text-(--status)"
          />
          <span className="flex max-w-full items-baseline gap-1 lg:contents">
            <span className="truncate lg:min-w-0 lg:flex-1 lg:text-left">
              {s.name}
            </span>{' '}
            <span className="opacity-60 lg:text-sm lg:text-mauve-400 lg:opacity-100">
              {counts[s.key]}
            </span>
          </span>
        </button>
      ))}
    </nav>
  );
}
