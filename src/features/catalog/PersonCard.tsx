import { personTo } from '../../app/overlay';
import { WindowLink } from '../../app/WindowLink';
import type { PersonRef } from '../../shared/tmdb/map';
import { PersonPhoto } from '../../shared/ui/PersonPhoto';
import { CARD_LINK, CardFrame, PICTURE } from './CardFrame';
import { PEOPLE_SIZES } from '../../shared/ui/grid';

/**
 * A person in the cast or the search, in the grid of people: a photo the shape of a poster, the
 * name and the role or what they are known for; opens the person one sheet deeper. Under the pointer, as a title card.
 */
export function PersonCard(props: { person: PersonRef }) {
  const { person } = props;
  return (
    <WindowLink
      to={personTo(person.id)}
      className={`group flex min-w-0 flex-col gap-1.5 p-0 text-left outline-none ${CARD_LINK}`}
    >
      <CardFrame>
        <PersonPhoto
          person={person}
          sizes={PEOPLE_SIZES}
          className="isolate w-full"
          imgClassName={PICTURE}
        />
      </CardFrame>{' '}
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
    </WindowLink>
  );
}
