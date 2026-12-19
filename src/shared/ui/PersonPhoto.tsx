import { useState } from 'react';
import { useServices } from '../../app/context';
import { cx } from '../lib/cx';
import type { PersonRef } from '../tmdb/map';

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
  const { name, photo } = props.person;
  const letter = (name || '?').charAt(0);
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
        <Photo key={photo} photo={photo} sizes={props.sizes} letter={letter} />
      ) : (
        letter
      )}
    </span>
  );
}

/**
 * The picture goes with CORS, so the service worker can keep it. TMDB's CDN answers with
 * Access-Control-Allow-Origin only a request that has Origin and says no Vary: Origin, for a
 * year: a picture once loaded without CORS (the old site's people at w185) fails with CORS
 * from the browser's cache. So a picture that fails loads once more without CORS; failing
 * again, it gives way to the letter: never a broken picture.
 */
function Photo(props: { photo: string; sizes: string; letter: string }) {
  const { backend } = useServices();
  const [failures, setFailures] = useState(0);
  if (failures > 1) return props.letter;
  // TMDB sizes of people: 185×278, then 421×632.
  const small = backend.imageUrl(props.photo, 'w185');
  return (
    <img
      // A new element for the second try: a fresh request, not the failed one.
      key={failures}
      src={small}
      srcSet={`${small} 185w, ${backend.imageUrl(props.photo, 'h632')} 421w`}
      sizes={props.sizes}
      alt=""
      loading="lazy"
      decoding="async"
      crossOrigin={failures === 0 ? 'anonymous' : undefined}
      onError={() => setFailures(failures + 1)}
      className="absolute inset-0 size-full object-contain"
    />
  );
}
