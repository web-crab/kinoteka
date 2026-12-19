import { useEffect } from 'react';
import { useCatalogPlace, useServices } from '../../app/context';
import { TOPS } from '../../shared/domain/labels';
import { LAST_TOP, pickTop } from '../../shared/domain/place';
import type { Kind } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { useTopItems } from '../../shared/memory/queries';
import { EmptyState } from '../../shared/ui/EmptyState';
import { GRID, GRID_SIZES } from './CatalogGrid';
import { PlaceLink } from './PlaceLink';
import { PlaceTitle } from './PlaceTitle';
import { TitleCard } from './TitleCard';

/**
 * «Фильмы | Сериалы | Мультфильмы | Мультсериалы» by the title: the tops, each a place of
 * its own (as a person's professions look). On a phone it takes its own line; where the
 * four names do not fit in one, two by two (as the search page's tiles): none hidden.
 */
function TopSwitch(props: { kind: Kind; className?: string }) {
  const place = useCatalogPlace();
  return (
    <nav
      aria-label="Топ-250"
      className={cx(
        'inline-flex flex-none gap-0.5 rounded-xl border border-mauve-800 bg-mauve-950 p-0.5 max-[480px]:grid max-[480px]:grid-cols-2',
        props.className,
      )}
    >
      {TOPS.map(([kind, name]) => (
        <PlaceLink
          key={kind}
          to={pickTop(place, kind)}
          current={kind === props.kind}
          className={cx(
            'inline-flex h-[34px] items-center justify-center rounded-[9px] px-3 text-sm font-bold whitespace-nowrap active:scale-[0.97] motion-safe:transition-transform max-[480px]:text-[13px]',
            kind === props.kind
              ? 'bg-mauve-800 text-mauve-50'
              : 'text-mauve-300 hover:text-mauve-100',
          )}
        >
          {name}
        </PlaceLink>
      ))}
    </nav>
  );
}

const NOTE = 'm-0 text-base leading-tight text-mauve-400';

/**
 * The 250 best of a type as cards, the best first, own titles with their list. Each card
 * stands in a block named by its id: the window's «№ 118 в топ-250» scrolls there. The
 * tops come with the IMDb memory; before its first monthly build, there are none.
 */
export function TopList(props: { kind: Kind }) {
  const top = useTopItems(props.kind);
  const { kv } = useServices();
  useEffect(() => kv.set(LAST_TOP, props.kind), [kv, props.kind]);
  let body;
  if (top.items.length) {
    body = (
      <div className={GRID}>
        {top.items.map((item) => (
          <div key={item.id} id={`tmdb-${item.tmdb}`} className="min-w-0">
            <TitleCard item={item} sizes={GRID_SIZES} showStatus />
          </div>
        ))}
      </div>
    );
  } else if (top.missing) {
    body = (
      <EmptyState title="Топы ещё не собраны">
        Их раз в месяц собирает задача в репозитории с данными.
      </EmptyState>
    );
  } else {
    body = <p className={NOTE}>Загружаю…</p>;
  }
  return (
    <>
      {/*
        The title keeps its margin; the switch, taller, hangs by it, with the title's margin
        below. On a phone it goes under the title. Only classes the CSS has already: its
        budget is full.
      */}
      <div className="flex flex-wrap items-start gap-x-4">
        <PlaceTitle name="Топ-250" />
        <TopSwitch kind={props.kind} className="-mt-3 mb-5" />
      </div>
      {body}
    </>
  );
}
