import type { ReactNode } from 'react';

/** A big centred message in place of a list or a page. */
export function EmptyState(props: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-[460px] px-4 py-12 text-center text-violet-300">
      <strong className="mb-2 block font-display text-xl leading-tight text-indigo-50">
        {props.title}
      </strong>
      <p className="m-0">{props.children}</p>
    </div>
  );
}
