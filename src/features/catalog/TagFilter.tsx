import { useCatalog, useCatalogPlace } from '../../app/context';
import {
  isTagged,
  tagFacets,
  tagLists,
  untaggedCount,
  withoutTags,
} from '../../shared/domain/filters';
import { pickTag, pickUntagged } from '../../shared/domain/place';
import { FILTER_BUTTON, FilterLabel, GROUP_LABEL } from './KindTabs';
import { PlaceLink } from './PlaceLink';
import type { Place } from './usePlace';

const TAG_BUTTON = `${FILTER_BUTTON} rounded-full border border-mauve-800 current:border-mauve-100 current:bg-mauve-100 current:text-mauve-950 lg:border-0 lg:current:bg-mauve-800 lg:current:text-mauve-50`;

/**
 * The tags. A tag is a list of its own: it shows its titles of every list, and counts them
 * all, whatever the list on screen; a list then narrows it. All selected ones must match;
 * «Без тегов» excludes any tag. In the search they are the tags of what it found.
 */
export function TagFilter(props: { place: Place; alone?: boolean }) {
  const { catalog } = useCatalog();
  const here = useCatalogPlace();
  const { view } = here;
  const { q, extra, searching } = props.place;
  const { tags, untagged } = searching
    ? {
        tags: tagFacets(catalog, view, q, extra, searching),
        untagged: untaggedCount(catalog, view, q, extra, searching),
      }
    : tagLists(catalog, view);
  if (!tags.length && !view.nt) return null;
  return (
    <div
      role="group"
      aria-label="Теги"
      className="flex flex-none gap-1 lg:mt-5 lg:flex-col lg:gap-0.5"
    >
      {!props.alone && (
        <span className="mt-1.5 mr-1 h-[22px] w-px flex-none bg-mauve-800 lg:hidden" />
      )}
      <p className={GROUP_LABEL}>Теги</p>
      {(untagged > 0 || view.nt) && (
        <PlaceLink
          to={pickUntagged(here)}
          current={view.nt}
          className={TAG_BUTTON}
        >
          <FilterLabel name="Без тегов" count={untagged} />
        </PlaceLink>
      )}
      {tags.map((f) => (
        <PlaceLink
          key={f.tag}
          to={pickTag(here, f.tag)}
          current={f.selected}
          className={TAG_BUTTON}
        >
          <FilterLabel name={f.tag} count={f.count} />
        </PlaceLink>
      ))}
      {isTagged(view) && (
        <PlaceLink
          to={{ ...here, view: withoutTags(view) }}
          className={`${FILTER_BUTTON} rounded-[10px]`}
        >
          Сбросить
        </PlaceLink>
      )}
    </div>
  );
}
