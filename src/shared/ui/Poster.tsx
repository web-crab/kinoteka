import { useServices } from '../../app/context';
import type { ImageSize } from '../../backend/types';
import type { Item } from '../domain/types';
import { cx } from '../lib/cx';

/** w780 only goes to big screens with dense pixels: a TV, a 4K monitor. */
const SIZES: readonly ImageSize[] = ['w185', 'w342', 'w500', 'w780'];

/**
 * A 2:3 poster; without a picture, the title in its place. Decorative: the card
 * names the title. The caller sets the width.
 */
export function Poster(props: {
  item: Pick<Item, 'poster' | 'title'>;
  sizes: string;
  className?: string;
  imgClassName?: string;
  testId?: string;
}) {
  const { backend } = useServices();
  const { poster, title } = props.item;
  return (
    <span
      aria-hidden="true"
      data-testid={props.testId}
      className={cx(
        'relative grid aspect-[2/3] place-items-center overflow-hidden rounded-xl bg-mauve-800 p-1.5 text-center text-[13px] text-mauve-400',
        props.className,
      )}
    >
      {poster ? (
        <img
          src={backend.imageUrl(poster, 'w342')}
          srcSet={SIZES.map(
            (size) => `${backend.imageUrl(poster, size)} ${size.slice(1)}w`,
          ).join(', ')}
          sizes={props.sizes}
          alt=""
          loading="lazy"
          decoding="async"
          crossOrigin="anonymous"
          className={cx(
            'absolute inset-0 size-full object-cover',
            props.imgClassName,
          )}
        />
      ) : (
        title
      )}
    </span>
  );
}
