import { personTo } from '../../app/overlay';
import { WindowLink } from '../../app/WindowLink';
import type { PersonRef } from '../../shared/tmdb/map';
import { PersonPhoto } from '../../shared/ui/PersonPhoto';
import { CardFrame, PICTURE } from './CardFrame';
import { cx } from '../../shared/lib/cx';
import { CARD_LINE, CARD_NAME, PEOPLE_SIZES } from '../../shared/ui/grid';

/**
 * Человек в составе или в поиске: фото формой с постер, имя и роль или чем известен;
 * открывает окно человека шагом глубже. Под указателем ведёт себя как карточка записи.
 */
export function PersonCard(props: { person: PersonRef }) {
  const { person } = props;
  return (
    <WindowLink
      to={personTo(person.id)}
      className="group flex min-w-0 flex-col gap-2 text-left outline-none"
    >
      <CardFrame>
        <PersonPhoto
          person={person}
          sizes={PEOPLE_SIZES}
          className="isolate w-full"
          imgClassName={PICTURE}
        />
      </CardFrame>{' '}
      <span className={CARD_NAME}>{person.name}</span>
      {person.sub && (
        <>
          {' '}
          <span className={cx('-mt-1 line-clamp-2', CARD_LINE)}>
            {person.sub}
          </span>
        </>
      )}
    </WindowLink>
  );
}
