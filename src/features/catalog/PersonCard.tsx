import { Link } from '@tanstack/react-router';
import type { Awards } from '../../shared/domain/awards';
import type { PersonRef } from '../../shared/tmdb/map';
import { PersonPhoto } from '../../shared/ui/PersonPhoto';
import { CardFrame, PICTURE } from './CardFrame';
import { AwardsChip } from './PosterInfo';
import { cx } from '../../shared/lib/cx';
import { CARD_LINE, CARD_NAME, PEOPLE_SIZES } from '../../shared/ui/grid';

/**
 * Человек в составе или в поиске: фото формой с постер, на нём награды, имя и роль или чем
 * известен; открывает страницу человека и передаёт ей себя: имя и фото там сразу. Под
 * указателем ведёт себя как карточка записи.
 */
export function PersonCard(props: {
  person: PersonRef;
  awards: Awards | null;
  /** Роль — одной строкой (актёры), а не двумя (создатели: «Режиссёр, сценарист»). */
  short: boolean;
}) {
  const { person, awards, short } = props;
  return (
    <Link
      to="/person/$id"
      params={{ id: person.id }}
      state={{ person }}
      preload="intent"
      draggable={false}
      className="group flex min-w-0 flex-col gap-2 text-left outline-none"
    >
      <CardFrame>
        <PersonPhoto
          person={person}
          sizes={PEOPLE_SIZES}
          className="isolate w-full"
          imgClassName={PICTURE}
        />
        {awards && <AwardsChip awards={awards} />}
      </CardFrame>{' '}
      {/* Карточка узкая, и фамилия — как раз то, что обрезалось бы: имени две строки. */}
      <span className={cx(CARD_NAME, 'line-clamp-2 whitespace-normal!')}>
        {person.name}
      </span>
      {person.sub && (
        <>
          {' '}
          <span
            className={cx(
              '-mt-1',
              short ? 'truncate' : 'line-clamp-2',
              CARD_LINE,
            )}
          >
            {person.sub}
          </span>
        </>
      )}
      {awards && <span className="sr-only"> {awards.text}</span>}
    </Link>
  );
}
