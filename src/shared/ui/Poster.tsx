import { useServices } from '../../app/context';
import type { ImageSize } from '../../backend/types';
import type { Item } from '../domain/types';
import { cx } from '../lib/cx';
import { Placeholder } from './Placeholder';
import { TmdbImage } from './TmdbImage';

/** w780 достаётся только большим экранам с плотными пикселями: телевизору, монитору 4K. */
const SIZES: readonly ImageSize[] = ['w185', 'w342', 'w500', 'w780'];

/**
 * Постер 2:3; нет картинки или она не загрузилась — на её месте заглушка по типу записи:
 * название и так стоит рядом. Украшение: запись называет карточка. Ширину задаёт тот, кто
 * вызывает.
 */
export function Poster(props: {
  item: Pick<Item, 'poster' | 'kind'>;
  sizes: string;
  className?: string;
  imgClassName?: string;
  /** Грузится сразу (`TmdbImage`). */
  eager?: boolean;
  testId?: string;
}) {
  const { backend } = useServices();
  const { poster, kind } = props.item;
  const none = <Placeholder of={kind} className={props.imgClassName} />;
  return (
    <span
      aria-hidden="true"
      data-testid={props.testId}
      className={cx(
        'relative block aspect-[2/3] overflow-hidden rounded-xl bg-mauve-800',
        props.className,
      )}
    >
      {poster ? (
        <TmdbImage
          src={backend.imageUrl(poster, 'w342')}
          srcSet={SIZES.map(
            (size) => `${backend.imageUrl(poster, size)} ${size.slice(1)}w`,
          ).join(', ')}
          sizes={props.sizes}
          fallback={none}
          eager={props.eager}
          className={cx(
            'absolute inset-0 size-full object-cover',
            props.imgClassName,
          )}
        />
      ) : (
        none
      )}
    </span>
  );
}
