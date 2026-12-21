import { Settings } from 'lucide-react';
import { useCatalog, useCatalogPlace, useServices } from '../../app/context';
import { Logo } from '../../app/Logo';
import { useRouter } from '@tanstack/react-router';
import { toCatalog, useOpen } from '../../app/overlay';
import { cx } from '../../shared/lib/cx';
import { useOnline } from '../../shared/lib/useOnline';
import {
  SYNC_NAMES,
  syncStatus,
  type SyncStatus,
} from '../../shared/sync/status';
import { KindTabs } from './KindTabs';
import { SearchBox } from './SearchBox';
import { StatusTabs } from './StatusTabs';
import { TopLink } from './TopLink';
import { TagFilter } from './TagFilter';
import type { Place } from './usePlace';

const DOT: Record<SyncStatus, string> = {
  saved: 'bg-emerald-500',
  busy: 'bg-amber-400 motion-safe:animate-pulse',
  error: 'bg-accent',
  offline: 'bg-mauve-500',
};

/** The state of the sync, always there: a dot on the gear's corner. */
function SyncDot() {
  const status = syncStatus(useCatalog(), useOnline());
  return (
    <span
      // Not a status: its changes are not read aloud, the toast and the notice speak.
      role="img"
      aria-label={`Синхронизация: ${SYNC_NAMES[status].toLowerCase()}`}
      title={SYNC_NAMES[status]}
      className={cx(
        'pointer-events-none absolute top-1.5 right-1.5 size-2.5 rounded-full ring-2 ring-mauve-950',
        DOT[status],
      )}
    />
  );
}

/**
 * The catalog's navigation, one set of controls laid out twice by CSS.
 * Phone: logo, search and gear on top, type and tags under them, lists in a bar at the bottom.
 * Computer (lg): a column on the left — logo, search, lists, type, tags, the gear at the bottom.
 */
export function Header(props: { place: Place; inert?: boolean }) {
  const { backend } = useServices();
  const { top } = useCatalogPlace();
  const router = useRouter();
  const open = useOpen();
  return (
    // The blur sits on ::before: a backdrop-filter on the header itself would pin the
    // fixed bottom bar inside it.
    <header
      inert={props.inert}
      // A click here while a window is open first goes to the catalog (a step of its own, so
      // «Назад» brings the window back), then happens again on the list.
      onClickCapture={(e) => {
        if (router.state.location.pathname === '/') return;
        const target = (e.target as Element).closest<HTMLElement>(
          'button, a, input, select, label',
        );
        if (!target) return;
        e.preventDefault();
        e.stopPropagation();
        void toCatalog(router).then(() => {
          target.focus({ preventScroll: true });
          target.click();
        });
      }}
      className="sticky top-0 z-10 border-b border-mauve-800 px-4 before:absolute before:inset-0 before:-z-10 before:bg-mauve-950/92 before:backdrop-blur-md lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto lg:scrollbar-none lg:border-r lg:border-b-0 lg:px-3 lg:py-5 lg:before:hidden"
    >
      <div className="flex h-16 items-center gap-3 lg:contents">
        <div className="flex flex-none flex-col items-start gap-2 lg:mb-5 lg:px-3">
          <Logo />
          {backend.mode === 'fake' && (
            <span className="hidden rounded-full bg-mauve-800 px-2 py-0.5 text-xs font-bold whitespace-nowrap text-mauve-300 lg:inline">
              Тестовые данные
            </span>
          )}
        </div>
        <SearchBox />
        {/* The gear and the sync's dot stay in sight under a long list of tags. */}
        <div className="flex flex-none items-center gap-2 lg:sticky lg:-bottom-5 lg:order-last lg:mt-auto lg:-mb-5 lg:bg-mauve-950 lg:pt-3 lg:pb-5 lg:pl-3">
          <div className="relative flex-none lg:ml-auto">
            <button
              type="button"
              aria-label="Настройки"
              className="grid size-10 place-items-center rounded-xl text-mauve-300 hover:bg-mauve-800 hover:text-mauve-100 active:scale-[0.94] motion-safe:transition-transform"
              onClick={() => open({ to: '/settings' })}
            >
              <Settings aria-hidden="true" size={20} />
            </button>
            <SyncDot />
          </div>
        </div>
      </div>
      <StatusTabs />
      <TopLink />
      {/* A top's type is chosen here too; its titles, from the memory, have no tags. */}
      <div className="flex items-start gap-2 overflow-x-auto pb-2.5 [scrollbar-width:none] lg:contents">
        <KindTabs place={props.place} />
        {!top && <TagFilter place={props.place} />}
      </div>
    </header>
  );
}
