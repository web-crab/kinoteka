import { useCatalog, useViewState } from '../../app/context';
import { tagFacets } from '../../shared/domain/filters';
import { FILTER_BUTTON, GROUP_LABEL } from './KindTabs';

/** Tags of the current section; all selected tags must match. */
export function TagFilter() {
  const { catalog } = useCatalog();
  const [view, setView] = useViewState();
  const facets = tagFacets(catalog, view);
  if (!facets.length) return null;
  return (
    <div
      role="group"
      aria-label="Теги"
      className="flex flex-none gap-1 lg:flex-col lg:gap-0.5"
    >
      <span className="mt-1.5 mr-1 h-[22px] w-px flex-none bg-mauve-800 lg:hidden" />
      <p className={GROUP_LABEL}>Теги</p>
      {facets.map((f) => (
        <button
          key={f.tag}
          type="button"
          aria-pressed={f.selected}
          onClick={() =>
            setView((v) => ({
              ...v,
              tg: v.tg.includes(f.tag)
                ? v.tg.filter((t) => t !== f.tag)
                : [...v.tg, f.tag],
            }))
          }
          className={`${FILTER_BUTTON} rounded-full border border-mauve-800 aria-pressed:border-mauve-100 aria-pressed:bg-mauve-100 aria-pressed:text-mauve-950 lg:border-0 lg:aria-pressed:bg-mauve-800 lg:aria-pressed:text-mauve-50`}
        >
          <span className="lg:min-w-0 lg:flex-1 lg:truncate">{f.tag}</span>{' '}
          <b className="font-semibold opacity-70 lg:text-sm lg:text-mauve-400 lg:opacity-100">
            {f.count}
          </b>
        </button>
      ))}
      {view.tg.length > 0 && (
        <button
          type="button"
          className={`${FILTER_BUTTON} rounded-[10px]`}
          onClick={() => setView((v) => ({ ...v, tg: [] }))}
        >
          Сбросить
        </button>
      )}
    </div>
  );
}
