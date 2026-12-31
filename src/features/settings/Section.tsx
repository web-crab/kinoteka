import type { ReactNode } from 'react';
import { cx } from '../../shared/lib/cx';
import { HEAD_TEXT } from '../../shared/ui/Block';

/** Раздел настроек: одно дело со своим названием и строкой, зачем оно. */
export function Section(props: {
  id?: string;
  /** Сверху черта: ниже «Сохранить» у каждого раздела своя кнопка. */
  line?: boolean;
  title: string;
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      className={cx(
        'mt-8 first:mt-0',
        props.line && 'border-t border-mauve-800 pt-6',
      )}
    >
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
