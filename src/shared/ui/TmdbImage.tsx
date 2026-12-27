import { type ReactNode, useState } from 'react';

/** The icon in place of a picture: centred, a quarter of the width, 14 to 48 px. */
export const NO_PICTURE = 'h-auto w-1/4 min-w-3.5 max-w-12';

/**
 * A TMDB picture: lazy, decorative, with CORS so the service worker can keep it, and never a
 * broken picture. TMDB's CDN answers with Access-Control-Allow-Origin only a request that has
 * Origin and says no Vary: Origin, for a year: a picture once loaded without CORS (the old
 * site's posters at w342 and w185, its people at w185) fails with CORS from the browser's
 * cache. So a picture that fails loads once more without CORS; failing again, it gives way to
 * `fallback`.
 */
export function TmdbImage(props: {
  src: string;
  srcSet: string;
  sizes: string;
  className: string;
  fallback: ReactNode;
}) {
  // Failures count for one address: another picture starts over.
  const [failed, setFailed] = useState({ src: '', times: 0 });
  const times = failed.src === props.src ? failed.times : 0;
  if (times > 1) return props.fallback;
  return (
    <img
      // A new element for the second try: a fresh request, not the failed one.
      key={times}
      src={props.src}
      srcSet={props.srcSet}
      sizes={props.sizes}
      alt=""
      loading="lazy"
      decoding="async"
      crossOrigin={times === 0 ? 'anonymous' : undefined}
      onError={() => setFailed({ src: props.src, times: times + 1 })}
      className={props.className}
    />
  );
}
