import { useId, type ReactNode } from 'react';

/** Заголовок раздела: «В ролях», «Похожее», «Награды», полка главной. Один на весь сайт. */
export const HEAD_TEXT =
  'text-lg leading-7 font-semibold text-mauve-50 lg:text-xl lg:leading-7';
/** Он же с отступами: воздуха над ним больше, чем под ним, — он держится своего раздела. */
export const SECTION_HEAD = `m-0 mb-3 flex items-center gap-2 pt-1 lg:mb-3.5 lg:pt-3 ${HEAD_TEXT}`;

/** Раздел листа с подписью. */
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
