import { useCatalog, useCatalogPlace } from '../../app/context';
import { kindCounts } from '../../shared/domain/filters';
import { KIND_FILTERS } from '../../shared/domain/labels';
import { pickTop } from '../../shared/domain/place';
import { useTopCounts } from '../../shared/memory/queries';
import { PlaceLink } from './PlaceLink';
import type { Place } from './usePlace';

/** The caption of a group in the left column; there is none on a phone. */
export const GROUP_LABEL =
  'm-0 hidden px-3 pb-1 text-xs font-semibold tracking-wide text-mauve-400 uppercase lg:block';

/** A filter: a short tab on a phone, a full-width row in the left column. */
export const FILTER_BUTTON =
  'flex h-[34px] flex-none items-center gap-1 px-3 text-sm font-semibold text-mauve-400 active:scale-[0.97] motion-safe:transition-transform lg:h-10 lg:w-full lg:gap-3 lg:rounded-lg lg:text-left lg:text-[15px] lg:text-mauve-300 lg:not-current:hover:bg-mauve-900';

/**
 * The label and the count of a filter button: side by side on a phone, apart in a row.
 * An accent count marks the chosen type. No count: the label alone.
 */
export function FilterLabel(props: {
  name: string;
  count?: number;
  accent?: boolean;
}) {
  if (props.count === undefined) {
    return (
      <span className="lg:min-w-0 lg:flex-1 lg:truncate">{props.name}</span>
    );
  }
  return (
    <>
      <span className="lg:min-w-0 lg:flex-1 lg:truncate">{props.name}</span>{' '}
      <span
        className={
          props.accent
            ? 'text-accent lg:text-sm'
            : 'opacity-60 lg:text-sm lg:text-mauve-400 lg:opacity-100'
        }
      >
        {props.count}
      </span>
    </>
  );
}

/**
 * Types with how many titles each would show in the list, the search or its recent titles.
 * In a top the same type picks the top, with how many titles that top holds.
 */
export function KindTabs(props: { place: Place }) {
  const { catalog } = useCatalog();
  const here = useCatalogPlace();
  const { view, top } = here;
  const { q, extra, searching } = props.place;
  const counts = kindCounts(catalog, view, q, extra, searching);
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
          to={top ? pickTop(here, kd) : { ...here, view: { ...view, kd } }}
          current={view.kd === kd}
          className={`${FILTER_BUTTON} rounded-[10px] current:bg-accent/20 current:text-accent`}
        >
          <FilterLabel
            name={name}
            count={top ? topCounts?.[kd] : counts[kd]}
            accent={view.kd === kd}
          />
        </PlaceLink>
      ))}
    </div>
  );
}
