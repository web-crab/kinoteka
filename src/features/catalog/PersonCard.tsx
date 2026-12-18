import { useOpen } from '../../app/overlay';
import type { PersonRef } from '../../shared/tmdb/map';
import { PersonPhoto } from '../../shared/ui/PersonPhoto';
import { GRID_SIZES } from './CatalogGrid';

/**
 * A person in the search: a photo the shape of a poster and as wide as a title card, the name and
 * what they are known for; opens the person one sheet deeper.
 */
export function PersonCard(props: { person: PersonRef }) {
  const { person } = props;
  const open = useOpen();
  return (
    <button
      type="button"
      className="group flex min-w-0 flex-col gap-1.5 p-0 text-left active:scale-[0.98] motion-safe:transition-transform"
      onClick={() => open({ to: '/person/$id', params: { id: person.id } })}
    >
      <PersonPhoto
        person={person}
        sizes={GRID_SIZES}
        className="w-full text-3xl group-hover:outline-2 group-hover:outline-offset-2 group-hover:outline-mauve-400"
      />{' '}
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
