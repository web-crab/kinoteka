import { useCatalog, useViewState } from '../../app/context';
import { countByStatus } from '../../shared/domain/filters';
import { STATUSES } from '../../shared/domain/labels';
import { StatusIcon } from '../../shared/ui/StatusIcon';

/** Status sections with counts; another status drops the selected tags. */
export function StatusTabs(props: { searching: boolean; onPick(): void }) {
  const { catalog } = useCatalog();
  const [view, setView] = useViewState();
  const counts = countByStatus(catalog.items, view.kd);
  return (
    <nav
      aria-label="Статусы"
      className="flex gap-2 overflow-x-auto pb-2.5 [scrollbar-width:none]"
    >
      {STATUSES.map((s) => (
        <button
          key={s.key}
          type="button"
          aria-pressed={!props.searching && view.st === s.key}
          onClick={() => {
            setView((v) => (v.st === s.key ? v : { ...v, st: s.key, tg: [] }));
            props.onPick();
          }}
          className="group flex h-[38px] flex-none active:scale-[0.97] motion-safe:transition-transform items-center gap-[7px] rounded-full border border-indigo-900 bg-indigo-950 px-3.5 text-sm font-semibold aria-pressed:border-indigo-50 aria-pressed:bg-indigo-50 aria-pressed:text-gray-950"
        >
          <StatusIcon status={s.key} color={s.color} size={16} />
          {s.name}{' '}
          <b className="font-semibold text-violet-300 group-aria-pressed:text-inherit group-aria-pressed:opacity-70">
            {counts[s.key]}
          </b>
        </button>
      ))}
    </nav>
  );
}
