import { useViewState } from '../../app/context';
import { KIND_FILTERS } from '../../shared/domain/labels';

/** The caption of a group in the left column; there is none on a phone. */
export const GROUP_LABEL =
  'm-0 hidden px-3 pb-1 text-xs font-semibold tracking-wide text-mauve-400 uppercase lg:block';

/** A filter button: a short tab on a phone, a full-width row in the left column. */
export const FILTER_BUTTON =
  'h-[34px] flex-none px-3 text-sm font-semibold text-mauve-400 active:scale-[0.97] motion-safe:transition-transform lg:flex lg:h-10 lg:w-full lg:items-center lg:gap-3 lg:rounded-lg lg:text-left lg:text-[15px] lg:text-mauve-300 lg:not-aria-pressed:hover:bg-mauve-900';

export function KindTabs() {
  const [view, setView] = useViewState();
  return (
    <div
      role="group"
      aria-label="Тип"
      className="flex flex-none gap-1 lg:flex-col lg:gap-0.5"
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
          {name}
        </button>
      ))}
    </div>
  );
}
