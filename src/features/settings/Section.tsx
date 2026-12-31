import type { ReactNode } from 'react';
import { HEAD_TEXT } from '../../shared/ui/Block';

/** Раздел настроек: одно дело со своим названием и строкой, зачем оно; сверху черта. */
export function Section(props: {
  id?: string;
  title: string;
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="mt-8 border-t border-mauve-800 pt-6">
      <h3 id={props.id} className={HEAD_TEXT}>
        {props.title}
      </h3>
      {props.note && (
        <p className="mt-1 text-mauve-400 tv:text-xl">{props.note}</p>
      )}
      {props.children}
    </section>
  );
}
