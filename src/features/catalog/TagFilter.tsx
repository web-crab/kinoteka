import { useCatalog, useCatalogPlace } from '../../app/context';
import { tagLabel, tagLists } from '../../shared/domain/filters';
import { pickTag, tagOf } from '../../shared/domain/place';
import { FILTER_BUTTON, FilterLabel, GROUP_LABEL } from './KindTabs';
import { PlaceLink } from './PlaceLink';

const TAG_BUTTON = `${FILTER_BUTTON} rounded-full border border-mauve-800 current:border-mauve-100 current:bg-mauve-100 current:text-mauve-950 lg:border-0 lg:current:bg-mauve-800 lg:current:text-mauve-50`;

/**
 * The tags: lists like the others, one at a time, each of the titles that carry it,
 * whatever their list, with how many there are. `alone`: nothing stands before them in
 * the phone's row.
 */
export function TagFilter(props: { alone?: boolean }) {
  const { catalog } = useCatalog();
  const here = useCatalogPlace();
  const tags = tagLists(catalog);
  const current = tagOf(here);
  if (!tags.length) return null;
  return (
    <nav
      aria-label="Теги"
      className="flex flex-none gap-1 lg:mt-5 lg:flex-col lg:gap-0.5"
    >
      {!props.alone && (
        <span className="mt-1.5 mr-1 h-[22px] w-px flex-none bg-mauve-800 lg:hidden" />
      )}
      <p className={GROUP_LABEL}>Теги</p>
      {tags.map((f) => (
        <PlaceLink
          key={f.tag}
          to={pickTag(here, f.tag)}
          current={f.tag === current}
          className={TAG_BUTTON}
        >
          <FilterLabel name={tagLabel(f.tag)} count={f.count} />
        </PlaceLink>
      ))}
    </nav>
  );
}
