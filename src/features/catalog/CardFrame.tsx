import type { ReactNode } from 'react';
import { cx } from '../../shared/lib/cx';

/**
 * The picture of a card, a poster or a photo, in its link (the `group`, without an outline of
 * its own). Under the pointer it lifts 2.5 px with a ring around it, the picture grows inside its
 * frame; pressed, it gives a little; focused from a remote, the ring is the accent.
 */
export function CardFrame(props: { className?: string; children: ReactNode }) {
  return (
    <span
      className={cx(
        'relative rounded-xl transition-[translate,scale] duration-[175ms] ease-in-out group-hover:-translate-y-[2.5px] group-active:scale-[0.99] [&_img]:transition-[scale] [&_img]:duration-[175ms] [&_img]:ease-in-out group-hover:[&_img]:scale-105',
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
