import type { ReactNode } from 'react';
import { cx } from '../lib/cx';

// The right branch of a wreath in a box of 24, leaves in pairs along it and one at its end;
// the left one is its mirror.
const LEAVES =
  'M17.05 19.44Q19.69 16.92 21.94 19.78Q19.31 22.31 17.05 19.44ZM17.05 19.44Q15.20 16.83 18.06 15.40Q19.92 18.01 17.05 19.44ZM19.59 16.32Q20.85 12.90 24.14 14.48Q22.88 17.90 19.59 16.32ZM19.59 16.32Q16.78 14.79 18.73 12.25Q21.54 13.78 19.59 16.32ZM20.59 12.32Q20.23 8.69 23.87 8.68Q24.24 12.31 20.59 12.32ZM20.59 12.32Q17.40 12.18 18.03 9.04Q21.23 9.18 20.59 12.32ZM19.92 8.41Q18.05 5.27 21.35 3.72Q23.21 6.85 19.92 8.41ZM19.92 8.41Q16.96 9.62 16.21 6.51Q19.16 5.29 19.92 8.41ZM18.19 5.61Q14.54 5.72 14.78 2.08Q18.43 1.97 18.19 5.61Z';
const STEM = 'M16.04 20.12A8.6 9.2 0 0 0 18.19 5.61';
/** The stem down to the middle, where the wreath's branches meet. */
const LONG_STEM = 'M12 21.2A8.6 9.2 0 0 0 18.19 5.61';

const colour = (nomination?: boolean) =>
  nomination ? 'text-mauve-400' : 'text-accent';

function Branch(props: { left?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="15 0 11 24"
      className={cx(
        'h-[1.35em] w-[0.62em] flex-none',
        props.left && '-scale-x-100',
      )}
    >
      <path d={LEAVES} fill="currentColor" />
      <path
        d={STEM}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.2}
        strokeLinecap="round"
      />
    </svg>
  );
}

/** A number of awards between two laurel branches; the branches grey for nominations. */
export function Laurels(props: { children: ReactNode; nomination?: boolean }) {
  return (
    <span
      className={cx('flex items-center gap-[3px]', colour(props.nomination))}
    >
      <Branch left />
      <span className={props.nomination ? 'text-mauve-300' : 'text-mauve-50'}>
        {props.children}
      </span>
      <Branch />
    </span>
  );
}

const HALF = (
  <>
    <path d={LEAVES} fill="currentColor" />
    <path
      d={LONG_STEM}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.2}
      strokeLinecap="round"
    />
  </>
);

/** The whole wreath, the sign of one award without a number; grey for a nomination. */
export function Wreath(props: { nomination?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="-2 0 28 24"
      className={cx('h-4 w-[19px] flex-none', colour(props.nomination))}
    >
      {HALF}
      <g transform="translate(24 0) scale(-1 1)">{HALF}</g>
    </svg>
  );
}
