import { cx } from '../lib/cx';

// The film reel seen from the side and the base under it: both statuettes stand on them.
const BASE = (
  <>
    <rect x="8.6" y="17.8" width="6.8" height="1.9" rx=".95" />
    <rect x="6.8" y="20.4" width="10.4" height="2.6" rx=".7" />
  </>
);

/** Each statuette in a narrow box, as it is tall: the box's left edge and width, the figure. */
const FIGURES = {
  // A knight with the arms crossed on a sword: the chest broad above the narrow legs.
  oscar: {
    x: 5,
    width: 14,
    body: (
      <>
        <circle cx="12" cy="3.3" r="2.2" />
        <path d="M12 6.5c2.4 0 4 .8 4 2.6 0 1.2-.9 2-1.7 2.5l-.7 5.2h-3.2l-.7-5.2C8.9 11.1 8 10.3 8 9.1c0-1.8 1.6-2.6 4-2.6Z" />
      </>
    ),
  },
  // A winged woman holding an atom above her head.
  emmy: {
    x: 4,
    width: 16,
    body: (
      <>
        <circle cx="12" cy="3" r="2.1" />
        <path d="M11.2 12.8C8.4 12 5.7 9 4.5 3.8c2.6 2.3 4.9 3.5 6.7 4Z" />
        <path d="M12.8 12.8c2.8-.8 5.5-3.8 6.7-9-2.6 2.3-4.9 3.5-6.7 4Z" />
        <path d="M10.9 6.4h2.2l.6 10.4h-3.4Z" />
      </>
    ),
  },
} as const;

/**
 * The statuette of an Oscar or an Emmy, filled in the accent colour; grey for a nomination.
 * `size` is its height (px, or a length such as «1.1em»); the width follows the figure.
 */
export function Statuette(props: {
  award: 'oscar' | 'emmy';
  size: number | string;
  nomination?: boolean;
}) {
  const figure = FIGURES[props.award];
  return (
    <svg
      aria-hidden="true"
      viewBox={`${figure.x} 0 ${figure.width} 24`}
      width={`${(figure.width / 24).toFixed(4)}em`}
      height="1em"
      fill="currentColor"
      style={{ fontSize: props.size }}
      className={cx(
        'flex-none',
        props.nomination ? 'text-mauve-400' : 'text-accent',
      )}
    >
      {figure.body}
      {BASE}
    </svg>
  );
}
