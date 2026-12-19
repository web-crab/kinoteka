import { useServices } from '../../app/context';
import { cx } from '../lib/cx';
import type { PersonRef } from '../tmdb/map';
import { TmdbImage } from './TmdbImage';

/**
 * A person's photo in the 2:3 shape TMDB gives it, so the whole picture shows. Without a photo,
 * or when it won't load, the first letter of the name. Decorative: the name stands beside it.
 * The caller sets the width.
 */
export function PersonPhoto(props: {
  person: Pick<PersonRef, 'name' | 'photo'>;
  sizes: string;
  className?: string;
}) {
  const { backend } = useServices();
  const { name, photo } = props.person;
  const letter = (name || '?').charAt(0);
  // TMDB sizes of people: 185×278, then 421×632.
  const small = backend.imageUrl(photo, 'w185');
  return (
    <span
      aria-hidden="true"
      data-testid="person-photo"
      className={cx(
        'relative grid aspect-[2/3] place-items-center overflow-hidden rounded-xl bg-mauve-800 font-bold text-mauve-400',
        props.className,
      )}
    >
      {photo ? (
        <TmdbImage
          src={small}
          srcSet={`${small} 185w, ${backend.imageUrl(photo, 'h632')} 421w`}
          sizes={props.sizes}
          fallback={letter}
          className="absolute inset-0 size-full object-contain"
        />
      ) : (
        letter
      )}
    </span>
  );
}
