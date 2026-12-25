import { useCatalog, useCatalogPlace } from '../../app/context';
import { kindCounts } from '../../shared/domain/filters';
import { KIND_FILTERS } from '../../shared/domain/labels';
import { pickKind } from '../../shared/domain/place';
import { useTopCounts } from '../../shared/memory/queries';
import { PlaceLink } from './PlaceLink';
import type { Place } from './usePlace';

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
  if (props.count === undefined) {
    return (
      <span className="lg:min-w-0 lg:flex-1 lg:truncate">{props.name}</span>
    );
  }
  return (
    <>
      <span className="lg:min-w-0 lg:flex-1 lg:truncate">{props.name}</span>{' '}
      <span className="tabular-nums opacity-60 lg:text-sm lg:text-mauve-400 lg:opacity-100">
        {props.count}
      </span>
    </>
  );
}

/**
 * Типы со счётчиком: сколько записей покажет каждый в поиске или среди недавно открытых.
 * У топа тот же тип выбирает топ, счётчик — сколько в нём записей. Выбранный отмечен, как
 * открытый список.
 */
export function KindTabs(props: { place: Place }) {
  const { catalog } = useCatalog();
  const here = useCatalogPlace();
  const { view, top } = here;
  const { q, extra } = props.place;
  const counts = kindCounts(catalog, q, extra);
  const topCounts = useTopCounts();
  return (
    <div
      role="group"
      aria-label="Тип"
      className="flex flex-none gap-1 lg:mt-5 lg:flex-col lg:gap-0.5"
    >
      <p className={GROUP_LABEL}>Тип</p>
      {KIND_FILTERS.map(([kd, name]) => (
        <PlaceLink
          key={kd}
          to={pickKind(here, kd)}
          current={view.kd === kd}
          className={`${FILTER_BUTTON} rounded-full current:bg-mauve-800 current:text-mauve-50 lg:rounded-lg`}
        >
          <FilterLabel name={name} count={top ? topCounts?.[kd] : counts[kd]} />
        </PlaceLink>
      ))}
    </div>
  );
}
