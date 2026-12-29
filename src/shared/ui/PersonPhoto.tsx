import { useServices } from '../../app/context';
import { cx } from '../lib/cx';
import type { PersonRef } from '../tmdb/map';
import { Placeholder } from './Placeholder';
import { TmdbImage } from './TmdbImage';

/**
 * Фото человека 2:3, как его даёт TMDB, поэтому видно целиком. Нет фото или оно не
 * загрузилось — на его месте заглушка по полу. Украшение: имя стоит рядом. Ширину задаёт
 * тот, кто вызывает.
 */
export function PersonPhoto(props: {
  person: Pick<PersonRef, 'photo' | 'sex'>;
  sizes: string;
  className?: string;
  imgClassName?: string;
  /** Пока качается крупный файл, под ним стоит мелкий: у карточки он уже загружен. */
  smallFirst?: boolean;
}) {
  const { backend } = useServices();
  const { photo, sex } = props.person;
  const none = (
    <Placeholder of={sex ?? 'person'} className={props.imgClassName} />
  );
  // Размеры людей у TMDB: 185×278, затем 421×632.
  const small = backend.imageUrl(photo, 'w185');
  const picture = cx(
    'absolute inset-0 size-full object-contain',
    props.imgClassName,
  );
  return (
    <span
      aria-hidden="true"
      data-testid="person-photo"
      className={cx(
        'relative block aspect-[2/3] overflow-hidden rounded-xl bg-mauve-800',
        props.className,
      )}
    >
      {photo ? (
        <>
          {props.smallFirst && (
            <img
              src={small}
              alt=""
              crossOrigin="anonymous"
              className={picture}
            />
          )}
          <TmdbImage
            src={small}
            srcSet={`${small} 185w, ${backend.imageUrl(photo, 'h632')} 421w`}
            sizes={props.sizes}
            fallback={none}
            className={picture}
          />
        </>
      ) : (
        none
      )}
    </span>
  );
}
