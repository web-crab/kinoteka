import type { ReactNode } from 'react';

/** A tag toggle with an optional count. */
export function Chip(props: {
  pressed: boolean;
  onClick(): void;
  children: ReactNode;
  count?: number;
}) {
  return (
    <button
      type="button"
      aria-pressed={props.pressed}
      onClick={props.onClick}
      className="h-[34px] flex-none rounded-full border active:scale-[0.97] motion-safe:transition-transform border-mauve-800 px-3 text-sm font-semibold text-mauve-400 aria-pressed:border-mauve-100 aria-pressed:bg-mauve-100 aria-pressed:text-mauve-950"
    >
      {props.children}
      {props.count !== undefined && (
        <>
          {' '}
          <b className="font-semibold opacity-70">{props.count}</b>
        </>
      )}
    </button>
  );
}
