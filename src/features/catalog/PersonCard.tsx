import { useServices } from '../../app/context';
import { useSheetNav } from '../../app/nav';
import type { PersonRef } from '../../shared/tmdb/map';
import { GRID_SIZES } from './CatalogGrid';

/**
 * A person in the search: a square photo as wide as a title card, the name and what they are
 * known for; opens the person one sheet deeper. The photo keeps its top: the head stays whole.
 * Without a photo, the first letter of the name.
 */
export function PersonCard(props: { person: PersonRef }) {
  const { person } = props;
  const { backend } = useServices();
  const nav = useSheetNav();
  return (
    <button
      type="button"
      className="group flex min-w-0 flex-col gap-1.5 p-0 text-left active:scale-[0.98] motion-safe:transition-transform"
      onClick={() => nav.open(`/person/${person.id}`)}
    >
      <span
        aria-hidden="true"
        className="relative grid aspect-square w-full place-items-center overflow-hidden rounded-xl bg-mauve-800 text-3xl font-bold text-mauve-400 group-hover:outline-2 group-hover:outline-offset-2 group-hover:outline-mauve-400"
      >
        {person.photo ? (
          <img
            src={backend.imageUrl(person.photo, 'w185')}
            srcSet={`${backend.imageUrl(person.photo, 'w185')} 185w, ${backend.imageUrl(person.photo, 'h632')} 421w`}
            sizes={GRID_SIZES}
            alt=""
            loading="lazy"
            decoding="async"
            crossOrigin="anonymous"
            className="absolute inset-0 size-full object-cover object-top"
          />
        ) : (
          (person.name || '?')[0]
        )}
      </span>{' '}
      <span className="truncate text-sm leading-tight font-bold">
        {person.name}
      </span>
      {person.sub && (
        <>
          {' '}
          <span className="-mt-0.5 truncate text-sm leading-tight text-mauve-400">
            {person.sub}
          </span>
        </>
      )}
    </button>
  );
}
