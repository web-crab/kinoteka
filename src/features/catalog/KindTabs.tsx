import { useCatalog, useViewState } from '../../app/context';
import { kindCounts } from '../../shared/domain/filters';
import { KIND_FILTERS } from '../../shared/domain/labels';
import { usePlaceExtra } from './usePlaceExtra';

/** The caption of a group in the left column; there is none on a phone. */
export const GROUP_LABEL =
  'm-0 hidden px-3 pb-1 text-xs font-semibold tracking-wide text-mauve-400 uppercase lg:block';

/** A filter button: a short tab on a phone, a full-width row in the left column. */
export const FILTER_BUTTON =
  'h-[34px] flex-none px-3 text-sm font-semibold text-mauve-400 active:scale-[0.97] motion-safe:transition-transform lg:flex lg:h-10 lg:w-full lg:items-center lg:gap-3 lg:rounded-lg lg:text-left lg:text-[15px] lg:text-mauve-300 lg:not-aria-pressed:hover:bg-mauve-900';

/**
 * The label and the count of a filter button: side by side on a phone, apart in a row.
 * An accent count marks the chosen type.
 */
export function FilterLabel(props: {
  name: string;
  count: number;
  accent?: boolean;
}) {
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

/** Types with how many titles each would show in the list, the search or its recent titles. */
export function KindTabs(props: { q: string }) {
  const { catalog } = useCatalog();
  const [view, setView] = useViewState();
  const { searching, extra } = usePlaceExtra(props.q);
  const counts = kindCounts(catalog, view, props.q, extra, searching);
  return (
    <div
      role="group"
      aria-label="Тип"
      className="flex flex-none gap-1 lg:mt-5 lg:flex-col lg:gap-0.5"
    >
      <p className={GROUP_LABEL}>Тип</p>
      {KIND_FILTERS.map(([kd, name]) => (
        <button
          key={kd}
          type="button"
          aria-pressed={view.kd === kd}
          onClick={() => setView((v) => ({ ...v, kd }))}
          className={`${FILTER_BUTTON} rounded-[10px] aria-pressed:bg-accent/20 aria-pressed:text-accent`}
        >
          <FilterLabel name={name} count={counts[kd]} accent={view.kd === kd} />
        </button>
      ))}
    </div>
  );
}
