import { useServices } from '../../app/context';
import type { ImageSize } from '../../backend/types';
import type { Item } from '../domain/types';
import { cx } from '../lib/cx';
import { Placeholder } from './Placeholder';
import { TmdbImage } from './TmdbImage';

/**
 * Размеры и ширина, которой каждый подписан. w500 — с запасом: карточке телефона нужно 522
 * точки, и Safari, который берёт первый размер не меньше места, брал бы w780 — в памяти он
 * вдвое с лишним больше, а на глаз тот же. w780 — большим экранам с плотными пикселями.
 */
const SIZES: readonly [ImageSize, number][] = [
  ['w185', 185],
  ['w342', 342],
  ['w500', 540],
  ['w780', 780],
];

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
            ([size, width]) => `${backend.imageUrl(poster, size)} ${width}w`,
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
