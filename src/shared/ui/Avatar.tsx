import { useServices } from '../../app/context';
import { useSheetNav } from '../../app/nav';
import type { PersonRef } from '../tmdb/map';

/** A round photo with the name and the role; opens the person one sheet deeper. */
export function Avatar(props: { person: PersonRef }) {
  const { person } = props;
  const { backend } = useServices();
  const nav = useSheetNav();
  return (
    <button
      type="button"
      className="flex flex-col items-center gap-1 p-0 text-center active:scale-[0.97] motion-safe:transition-transform"
      onClick={() => nav.open(`/person/${person.id}`)}
    >
      <span
        aria-hidden="true"
        className="relative grid size-[72px] place-items-center overflow-hidden rounded-full bg-indigo-900 font-bold text-violet-300"
      >
        {person.photo ? (
          <img
            src={backend.imageUrl(person.photo, 'w185')}
            alt=""
            loading="lazy"
            decoding="async"
            crossOrigin="anonymous"
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          (person.name || '?')[0]
        )}
      </span>{' '}
      <span className="text-[13px] leading-tight font-bold">{person.name}</span>
      {person.sub && (
        <>
          {' '}
          <span className="line-clamp-2 text-xs leading-tight text-violet-300">
            {person.sub}
          </span>
        </>
      )}
    </button>
  );
}
