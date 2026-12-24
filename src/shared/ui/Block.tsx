import { useId, type ReactNode } from 'react';

/** The letters of a heading of a part of a window: «В ролях», «Похожее», «Награды». */
export const HEAD_TEXT = 'text-base leading-6 font-medium text-mauve-400';
/** The heading of a part of a window, with its gap to what follows. */
export const SECTION_HEAD = `m-0 mb-3 flex items-center gap-2 ${HEAD_TEXT}`;

/** A labelled part of the title page. */
export function Block(props: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <div className="mt-8 mb-3 flex items-center">
        <h3 id={id} className={`m-0 ${HEAD_TEXT}`}>
          {props.title}
        </h3>
        <span className="flex-1" />
        {props.action}
      </div>
      {props.children}
    </section>
  );
}
