import type { ReactNode } from 'react';
import { cx } from '../../shared/lib/cx';

/**
 * The classes of the picture in a frame, given to the image itself: it scales up under the
 * pointer. The same words as the stills in a window, so the stylesheet holds them once.
 */
export const PICTURE =
  'transition-[scale] duration-[175ms] ease-in-out group-hover:scale-105';

/**
 * The classes of the link around a frame: it clips 8 px out of its box, beyond the lift and the
 * ring. While a card moves, Chrome cannot tell where it goes and puts all that is drawn after it,
 * the rest of the grid, into layers of their own for the time of the move: on a TV's weak
 * graphics every press stuttered. Where `overflow-clip-margin` is missing (Safari), no clip: it
 * would cut the ring.
 */
export const CARD_LINK =
  'supports-[overflow-clip-margin:8px]:overflow-clip supports-[overflow-clip-margin:8px]:[overflow-clip-margin:8px]';

/**
 * The picture of a card, a poster or a photo, in its link (the `group`, without an outline of
 * its own). Under the pointer it lifts 2.5 px with a ring around it, the picture grows inside its
 * frame (`PICTURE` on the image); pressed, it gives a little, on a layer made beforehand
 * (`index.css`) in a link that clips (`CARD_LINK`); focused from a remote, the ring is the accent.
 */
export function CardFrame(props: { className?: string; children: ReactNode }) {
  return (
    <span
      className={cx(
        'relative rounded-xl transition-[translate,scale] duration-[175ms] ease-in-out group-hover:-translate-y-[2.5px] group-active:scale-[0.99]',
        props.className,
      )}
    >
      {props.children}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-xl opacity-0 ring-[2.5px] ring-mauve-600 transition-opacity duration-[175ms] ease-in-out group-hover:opacity-100 group-focus-visible:opacity-100 group-focus-visible:ring-accent/80"
      />
    </span>
  );
}
