import { useViewState } from '../../app/context';
import { KIND_FILTERS } from '../../shared/domain/labels';

export const KIND_BUTTON =
  'h-[34px] flex-none rounded-[10px] active:scale-[0.97] motion-safe:transition-transform px-3 text-sm font-semibold text-mauve-400 aria-pressed:bg-red-400/20 aria-pressed:text-red-400';

export function KindTabs() {
  const [view, setView] = useViewState();
  return (
    <div
      role="group"
      aria-label="Что это"
      className="flex gap-1 overflow-x-auto pb-2.5 [scrollbar-width:none]"
    >
      {KIND_FILTERS.map(([kd, name]) => (
        <button
          key={kd}
          type="button"
          aria-pressed={view.kd === kd}
          onClick={() => setView((v) => ({ ...v, kd }))}
          className={KIND_BUTTON}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
