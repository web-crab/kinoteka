import { useSheetNav } from '../../app/nav';
import type { PersonRef } from '../tmdb/map';
import { PersonPhoto } from './PersonPhoto';

/** A photo with the name and the role; opens the person one sheet deeper. */
export function Avatar(props: { person: PersonRef }) {
  const { person } = props;
  const nav = useSheetNav();
  return (
    <button
      type="button"
      className="flex flex-col items-center gap-1 p-0 text-center active:scale-[0.97] motion-safe:transition-transform"
      onClick={() => nav.open(`/person/${person.id}`)}
    >
      <PersonPhoto person={person} sizes="92px" className="w-full text-2xl" />{' '}
      <span className="text-[13px] leading-tight font-bold">{person.name}</span>
      {person.sub && (
        <>
          {' '}
          <span className="line-clamp-2 text-xs leading-tight text-mauve-400">
            {person.sub}
          </span>
        </>
      )}
    </button>
  );
}
