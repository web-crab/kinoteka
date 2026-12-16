import { useCatalog, useViewState } from '../../app/context';
import {
  tagFacets,
  untaggedCount,
  withoutTags,
} from '../../shared/domain/filters';
import { FILTER_BUTTON, FilterLabel, GROUP_LABEL } from './KindTabs';
import { usePlaceExtra } from './usePlaceExtra';

const TAG_BUTTON = `${FILTER_BUTTON} rounded-full border border-mauve-800 aria-pressed:border-mauve-100 aria-pressed:bg-mauve-100 aria-pressed:text-mauve-950 lg:border-0 lg:aria-pressed:bg-mauve-800 lg:aria-pressed:text-mauve-50`;

/**
 * Tags of the list or the search, all selected ones must match; or «Без тегов», which
 * excludes any tag.
 */
export function TagFilter(props: { q: string }) {
  const { catalog } = useCatalog();
  const [view, setView] = useViewState();
  const { searching, extra } = usePlaceExtra(props.q);
  const facets = tagFacets(catalog, view, props.q, extra, searching);
  const untagged = untaggedCount(catalog, view, props.q, extra, searching);
  if (!facets.length && !view.nt) return null;
  return (
    <div
      role="group"
      aria-label="Теги"
      className="flex flex-none gap-1 lg:mt-5 lg:flex-col lg:gap-0.5"
    >
      <span className="mt-1.5 mr-1 h-[22px] w-px flex-none bg-mauve-800 lg:hidden" />
      <p className={GROUP_LABEL}>Теги</p>
      {(untagged > 0 || view.nt) && (
        <button
          type="button"
          aria-pressed={view.nt}
          onClick={() =>
            setView((v) =>
              v.nt ? { ...v, nt: false } : { ...v, nt: true, tg: [] },
            )
          }
          className={TAG_BUTTON}
        >
          <FilterLabel name="Без тегов" count={untagged} />
        </button>
      )}
      {facets.map((f) => (
        <button
          key={f.tag}
          type="button"
          aria-pressed={f.selected}
          onClick={() =>
            setView((v) => ({
              ...v,
              nt: false,
              tg: v.tg.includes(f.tag)
                ? v.tg.filter((t) => t !== f.tag)
                : [...v.tg, f.tag],
            }))
          }
          className={TAG_BUTTON}
        >
          <FilterLabel name={f.tag} count={f.count} />
        </button>
      ))}
      {(view.tg.length > 0 || view.nt) && (
        <button
          type="button"
          className={`${FILTER_BUTTON} rounded-[10px]`}
          onClick={() => setView(withoutTags)}
        >
          Сбросить
        </button>
      )}
    </div>
  );
}
