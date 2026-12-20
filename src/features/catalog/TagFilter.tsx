import { useCatalog, useCatalogPlace } from '../../app/context';
import {
  tagFacets,
  untaggedCount,
  withoutTags,
} from '../../shared/domain/filters';
import type { View } from '../../shared/domain/types';
import { FILTER_BUTTON, FilterLabel, GROUP_LABEL } from './KindTabs';
import { PlaceLink } from './PlaceLink';
import type { Place } from './usePlace';

const TAG_BUTTON = `${FILTER_BUTTON} rounded-full border border-mauve-800 current:border-mauve-100 current:bg-mauve-100 current:text-mauve-950 lg:border-0 lg:current:bg-mauve-800 lg:current:text-mauve-50`;

/**
 * Tags of the list or the search, all selected ones must match; or «Без тегов», which
 * excludes any tag.
 */
export function TagFilter(props: { place: Place }) {
  const { catalog } = useCatalog();
  const here = useCatalogPlace();
  const { view } = here;
  const to = (next: View) => ({ ...here, view: next });
  const { q, extra, searching } = props.place;
  const facets = tagFacets(catalog, view, q, extra, searching);
  const untagged = untaggedCount(catalog, view, q, extra, searching);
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
        <PlaceLink
          to={to(
            view.nt ? { ...view, nt: false } : { ...view, nt: true, tg: [] },
          )}
          current={view.nt}
          className={TAG_BUTTON}
        >
          <FilterLabel name="Без тегов" count={untagged} />
        </PlaceLink>
      )}
      {facets.map((f) => (
        <PlaceLink
          key={f.tag}
          to={to({
            ...view,
            nt: false,
            tg: f.selected
              ? view.tg.filter((t) => t !== f.tag)
              : [...view.tg, f.tag],
          })}
          current={f.selected}
          className={TAG_BUTTON}
        >
          <FilterLabel name={f.tag} count={f.count} />
        </PlaceLink>
      ))}
      {(view.tg.length > 0 || view.nt) && (
        <PlaceLink
          to={to(withoutTags(view))}
          className={`${FILTER_BUTTON} rounded-[10px]`}
        >
          Сбросить
        </PlaceLink>
      )}
    </div>
  );
}
