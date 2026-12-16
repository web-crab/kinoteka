import { useCatalog, useViewState } from '../../app/context';
import { tagFacets } from '../../shared/domain/filters';
import { Chip } from '../../shared/ui/Chip';
import { KIND_BUTTON } from './KindTabs';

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
      className="flex gap-1 overflow-x-auto pb-2.5 [scrollbar-width:none]"
    >
      {facets.map((f) => (
        <Chip
          key={f.tag}
          pressed={f.selected}
          count={f.count}
          onClick={() =>
            setView((v) => ({
              ...v,
              tg: v.tg.includes(f.tag)
                ? v.tg.filter((t) => t !== f.tag)
                : [...v.tg, f.tag],
            }))
          }
        >
          {f.tag}
        </Chip>
      ))}
      {view.tg.length > 0 && (
        <button
          type="button"
          className={KIND_BUTTON}
          onClick={() => setView((v) => ({ ...v, tg: [] }))}
        >
          Сбросить
        </button>
      )}
    </div>
  );
}
