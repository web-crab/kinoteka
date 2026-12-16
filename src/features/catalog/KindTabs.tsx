import { useViewState } from '../../app/context';
import { KIND_FILTERS } from '../../shared/domain/labels';

export const KIND_BUTTON =
  'h-[34px] flex-none rounded-[10px] px-3 text-sm font-semibold text-mute aria-pressed:bg-acc2 aria-pressed:text-acc';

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
