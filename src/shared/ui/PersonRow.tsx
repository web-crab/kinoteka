import { useSheetNav } from '../../app/nav';
import { nameLines } from '../domain/people';
import type { PersonRef } from '../tmdb/map';
import { PersonPhoto } from './PersonPhoto';

/**
 * A person in a window: a 2:3 photo and the name beside it; opens the person one window
 * deeper. Cast: the name and the role. Crew (directors, creators): the name in two lines,
 * no title; a screen reader hears «Режиссёр Лана Вачовски».
 */
export function PersonRow(props: {
  person: PersonRef;
  variant: 'cast' | 'crew';
  role?: string;
}) {
  const { person } = props;
  const nav = useSheetNav();
  const open = () => nav.open(`/person/${person.id}`);
  if (props.variant === 'crew') {
    const [first, last] = nameLines(person.name);
    return (
      <button
        type="button"
        aria-label={`${props.role ?? ''} ${person.name}`.trim()}
        onClick={open}
        className="flex items-center gap-2.5 p-0 text-left active:scale-[0.98] motion-safe:transition-transform"
      >
        <PersonPhoto
          person={person}
          sizes="48px"
          className="w-8 rounded-[5px]! text-[11px] lg:rounded-[7px]! lg:max-[1439px]:w-10 min-[1440px]:w-12"
        />
        <span className="min-w-0 text-sm leading-tight font-bold">
          <span className="block">{first}</span>
          {last && <span className="block">{last}</span>}
        </span>
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={open}
      className="flex min-w-0 items-center gap-2.5 p-0 text-left active:scale-[0.98] motion-safe:transition-transform"
    >
      <PersonPhoto
        person={person}
        sizes="38px"
        className="w-[38px] rounded-[7px]! text-[11px]"
      />
      <span className="min-w-0">
        <span className="block truncate text-sm leading-tight font-bold">
          {person.name}
        </span>
        {person.sub && (
          <>
            {' '}
            <span className="block truncate text-[13px] leading-tight text-mauve-400">
              {person.sub}
            </span>
          </>
        )}
      </span>
    </button>
  );
}
