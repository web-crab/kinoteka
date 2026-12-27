import { Link } from '@tanstack/react-router';
import { useCatalog, useRecent } from '../../app/context';
import { kindCounts } from '../../shared/domain/filters';
import { KIND_FILTERS } from '../../shared/domain/labels';
import {
  kindOf,
  kindSearch,
  type FindSearch,
  type KindSearch,
} from '../../shared/domain/place';
import { recentTitles } from '../../shared/domain/recent';
import type { KindFilter } from '../../shared/domain/types';
import { useTopCounts } from '../../shared/memory/queries';
import { useSearch } from '../../shared/search';

/** Подпись группы в левой колонке; на телефоне её нет. */
export const GROUP_LABEL =
  'm-0 hidden px-3 pb-1 text-xs font-medium tracking-wide text-mauve-400 uppercase lg:block';

/** Фильтр: на телефоне короткая вкладка, в левой колонке строка во всю ширину. */
export const FILTER_BUTTON =
  'flex h-[34px] flex-none items-center gap-1 px-3 text-sm font-medium text-mauve-400 active:scale-[0.97] motion-safe:transition-transform lg:h-10 lg:w-full lg:gap-3 lg:rounded-lg lg:text-left lg:text-[15px] lg:text-mauve-300 lg:not-current:hover:bg-mauve-800/60';

/**
 * Подпись и счётчик фильтра: на телефоне рядом, в строке колонки — по краям. Нет счётчика —
 * одна подпись.
 */
export function FilterLabel(props: { name: string; count?: number }) {
  return (
    <>
      <span className="lg:min-w-0 lg:flex-1 lg:truncate">{props.name}</span>
      {props.count !== undefined && (
        <>
          {' '}
          <span className="tabular-nums opacity-60 lg:text-sm lg:text-mauve-400 lg:opacity-100">
            {props.count}
          </span>
        </>
      )}
    </>
  );
}

/** Типы со счётчиком; выбранный отмечен, как открытый список. */
function KindTabs(props: {
  now: KindFilter;
  counts: Record<KindFilter, number> | null;
  /** Параметры этой же страницы с другим типом. */
  search(kind: KindFilter): KindSearch;
}) {
  return (
    <div
      role="group"
      aria-label="Тип"
      className="flex flex-none gap-1 lg:mt-5 lg:flex-col lg:gap-0.5"
    >
      <p className={GROUP_LABEL}>Тип</p>
      {KIND_FILTERS.map(([kd, name]) => (
        <Link
          key={kd}
          to="."
          search={props.search(kd)}
          replace
          activeOptions={{ exact: true }}
          aria-current={props.now === kd ? 'page' : undefined}
          className={`${FILTER_BUTTON} rounded-full current:bg-mauve-800 current:text-mauve-50`}
        >
          <FilterLabel name={name} count={props.counts?.[kd]} />
        </Link>
      ))}
    </div>
  );
}

/** Типы топа: сколько в каждом записей. */
export function TopKinds(props: { search: KindSearch }) {
  return (
    <KindTabs
      now={kindOf(props.search)}
      counts={useTopCounts()}
      search={kindSearch}
    />
  );
}

/**
 * Типы поиска: сколько записей покажет каждый — найденных, а на первой странице поиска —
 * недавно открытых.
 */
export function SearchKinds(props: { search: FindSearch }) {
  const { catalog } = useCatalog();
  const [recent] = useRecent();
  const { q = '' } = props.search;
  const kind = kindOf(props.search);
  const { items } = useSearch(q, kind);
  const extra = q.trim() ? items : recentTitles(catalog.items, recent.titles);
  return (
    <KindTabs
      now={kind}
      counts={kindCounts(catalog, q, extra)}
      search={(kd) => ({ ...kindSearch(kd), ...(q && { q }) })}
    />
  );
}
