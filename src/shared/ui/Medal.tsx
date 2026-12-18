import { cx } from '../lib/cx';

/** A medal on a ribbon, filled and slightly rounded like the star; outlined for a nomination. */
export function Medal(props: { className?: string; outline?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill={props.outline ? 'none' : 'currentColor'}
      stroke="currentColor"
      strokeWidth={props.outline ? 2 : 1}
      strokeLinejoin="round"
      className={cx(
        'flex-none',
        props.outline ? 'text-mauve-400' : 'text-accent',
        props.className,
      )}
    >
      <path d="M8.3 14.2 7 21.5l5-2.6 5 2.6-1.3-7.3" />
      <circle cx="12" cy="9" r="6.5" />
    </svg>
  );
}
