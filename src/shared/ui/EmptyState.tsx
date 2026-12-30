import type { ReactNode } from 'react';

/** Крупное сообщение по центру на месте списка или страницы. */
export function EmptyState(props: {
  title: string;
  children: ReactNode;
  /** Кнопки под текстом. */
  action?: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-[460px] px-4 py-12 text-center text-mauve-400 tv:text-xl">
      <strong className="mb-2 block font-display text-xl leading-tight text-balance text-mauve-50 tv:text-2xl">
        {props.title}
      </strong>
      <p className="m-0 text-balance">{props.children}</p>
      {props.action && (
        // Без полей текста: на телефоне две кнопки встают в ряд.
        <div className="-mx-4 mt-6 flex flex-wrap justify-center gap-2">
          {props.action}
        </div>
      )}
    </div>
  );
}
