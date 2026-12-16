import { useId, type ReactNode } from 'react';

/** A labelled part of the title page. */
export function Block(props: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <div className="mt-[18px] mb-2 flex items-center">
        <h3 id={id} className="m-0 text-[13px] font-bold text-violet-300">
          {props.title}
        </h3>
        <span className="flex-1" />
        {props.action}
      </div>
      {props.children}
    </section>
  );
}

/** A row that scrolls sideways: faces and posters. */
export function Strip(props: { children: ReactNode }) {
  return (
    <div className="-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1.5 pl-1 *:flex-[0_0_92px] *:snap-start">
      {props.children}
    </div>
  );
}
