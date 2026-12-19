import { UserRound } from 'lucide-react';
import { useServices } from '../../app/context';
import { cx } from '../lib/cx';
import type { PersonRef } from '../tmdb/map';
import { NO_PICTURE, TmdbImage } from './TmdbImage';

/**
 * A person's photo in the 2:3 shape TMDB gives it, so the whole picture shows. Without a photo,
 * or when it won't load, a person's icon in its place. Decorative: the name stands beside it.
 * The caller sets the width.
 */
export function PersonPhoto(props: {
  person: Pick<PersonRef, 'photo'>;
  sizes: string;
  className?: string;
  imgClassName?: string;
}) {
  const { backend } = useServices();
  const { photo } = props.person;
  const none = <UserRound strokeWidth={2.2} className={NO_PICTURE} />;
  // TMDB sizes of people: 185×278, then 421×632.
  const small = backend.imageUrl(photo, 'w185');
  return (
    <span
      aria-hidden="true"
      data-testid="person-photo"
      className={cx(
        'relative grid aspect-[2/3] place-items-center overflow-hidden rounded-xl bg-mauve-800 text-mauve-400',
        props.className,
      )}
    >
      {photo ? (
        <TmdbImage
          src={small}
          srcSet={`${small} 185w, ${backend.imageUrl(photo, 'h632')} 421w`}
          sizes={props.sizes}
          fallback={none}
          className={cx(
            'absolute inset-0 size-full object-contain',
            props.imgClassName,
          )}
        />
      ) : (
        none
      )}
    </span>
  );
}
