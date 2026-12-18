import { personTo } from '../../app/overlay';
import { WindowLink } from '../../app/WindowLink';
import { nameLines } from '../domain/people';
import type { PersonRef } from '../tmdb/map';
import { PersonPhoto } from './PersonPhoto';

/**
 * A director or a creator in a title's window: a 2:3 photo and the name beside it in two
 * lines, no title; a screen reader hears «Режиссёр Лана Вачовски». Opens the person one
 * window deeper.
 */
export function PersonRow(props: { person: PersonRef; role?: string }) {
  const { person } = props;
  const [first, last] = nameLines(person.name);
  return (
    <WindowLink
      to={personTo(person.id)}
      aria-label={`${props.role ?? ''} ${person.name}`.trim()}
      className="flex items-center gap-2.5 p-0 text-left active:scale-[0.98] motion-safe:transition-transform"
    >
      <PersonPhoto
        person={person}
        sizes="48px"
        className="w-10 rounded-[7px]! text-[11px]"
      />
      <span className="min-w-0 text-sm leading-tight font-bold">
        <span className="block">{first}</span>
        {last && <span className="block">{last}</span>}
      </span>
    </WindowLink>
  );
}
