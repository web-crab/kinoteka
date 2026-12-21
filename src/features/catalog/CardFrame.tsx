import type { ReactNode } from 'react';
import { cx } from '../../shared/lib/cx';

/**
 * The classes of the picture in a frame, given to the image itself: it grows inside its frame
 * under the pointer and with the focus from the keyboard or a remote.
 */
export const PICTURE =
  'transition-[scale] duration-200 ease-in-out group-hover:scale-105 group-focus-visible:scale-105';

/**
 * The picture of a card, a poster, a photo or a still, in its link or button (the `group`,
 * without an outline of its own): a hairline inside the edge keeps a dark picture apart from
 * the page; the picture grows inside the frame (`PICTURE` on the image); pressed, the frame
 * gives a little, on a layer made beforehand (`index.css`); focused from the keyboard or a
 * remote, a 3 px ring in the accent.
 */
export function CardFrame(props: { className?: string; children: ReactNode }) {
  return (
    <span
      className={cx(
        'relative rounded-xl transition-[scale] duration-200 ease-in-out group-focus-visible:ring-3 group-focus-visible:ring-accent group-active:scale-[0.99]',
        props.className,
      )}
    >
      {props.children}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-mauve-50/8 ring-inset"
      />
    </span>
  );
}
