import type { ReactNode } from 'react';

/** Крупное сообщение по центру на месте списка или страницы; над ним может стоять значок. */
export function EmptyState(props: {
  icon?: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-[460px] px-4 py-12 text-center text-mauve-400">
      {props.icon && (
        <div className="mb-4 flex justify-center text-mauve-600">
          {props.icon}
        </div>
      )}
      <strong className="mb-2 block font-display text-xl leading-tight text-mauve-100">
        {props.title}
      </strong>
      <p className="m-0">{props.children}</p>
    </div>
  );
}
