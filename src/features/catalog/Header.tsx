import { Settings } from 'lucide-react';
import { useCatalogPlace, useServices } from '../../app/context';
import { UpdateCard } from '../../app/Notices';
import { Logo } from '../../app/Logo';
import { useRouter } from '@tanstack/react-router';
import { toCatalog, useOpen } from '../../app/overlay';
import { Dice } from './Dice';
import { KindTabs } from './KindTabs';
import { pickHome } from '../../shared/domain/place';
import { PlaceLink } from './PlaceLink';
import { SearchBox } from './SearchBox';
import { StatusTabs } from './StatusTabs';
import { TopLink } from './TopLink';
import { TagFilter } from './TagFilter';
import type { Place } from './usePlace';

/**
 * The catalog's navigation, one set of controls laid out twice by CSS.
 * Phone: logo, search and gear on top, tags under them, lists in a bar at the bottom.
 * Computer (lg): a column on the left — logo, search, lists, tags, the gear at the bottom;
 * under it, held at the bottom while the rest scrolls, the new version's card.
 * The search and a top have their type here too, before the tags.
 */
export function Header(props: { place: Place; inert?: boolean }) {
  const { backend } = useServices();
  const place = useCatalogPlace();
  const { top, home } = place;
  const typed = Boolean(top) || props.place.searching;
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
      <div className="flex h-16 items-center gap-2 lg:contents">
        <div className="flex flex-none flex-col items-start gap-2 lg:mb-5 lg:pl-3">
          <div className="flex items-center lg:w-full lg:gap-1">
            {/* The logo is the way home. */}
            <PlaceLink
              to={pickHome(place)}
              current={home}
              className="inline-flex rounded-md text-mauve-50 no-underline active:scale-[0.97] motion-safe:transition-transform"
            >
              <Logo />
            </PlaceLink>
            <Dice className="-my-2 max-lg:w-9 lg:ml-auto" />
          </div>
          {backend.mode === 'fake' && (
            <span className="hidden rounded-full bg-mauve-800 px-2 py-0.5 text-xs font-bold whitespace-nowrap text-mauve-300 lg:inline">
              Тестовые данные
            </span>
          )}
        </div>
        <SearchBox />
        <div className="flex flex-none items-center gap-2 lg:order-last lg:mt-auto lg:pt-5 lg:pl-3">
          <button
            type="button"
            aria-label="Настройки"
            className="grid size-10 flex-none place-items-center rounded-xl text-mauve-300 hover:bg-mauve-800 hover:text-mauve-100 active:scale-[0.94] motion-safe:transition-transform lg:ml-auto"
            onClick={() => open({ to: '/settings' })}
          >
            <Settings aria-hidden="true" size={20} />
          </button>
        </div>
      </div>
      <StatusTabs />
      <TopLink />
      {/* A list has its type over its grid; the search and a top still choose it here.
          A top's titles, from the memory, have no tags. The home page shows every type and tag. */}
      {!home && (
        <div className="flex items-start gap-2 overflow-x-auto pb-2.5 [scrollbar-width:none] empty:hidden lg:contents">
          {typed && <KindTabs place={props.place} />}
          {!top && <TagFilter place={props.place} alone={!typed} />}
        </div>
      )}
      <UpdateCard />
    </header>
  );
}
