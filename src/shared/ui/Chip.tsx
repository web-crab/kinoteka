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
      className="h-[34px] flex-none rounded-full border active:scale-[0.97] motion-safe:transition-transform border-indigo-900 px-3 text-sm font-semibold text-violet-300 aria-pressed:border-pink-600 aria-pressed:bg-pink-600 aria-pressed:text-white"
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
