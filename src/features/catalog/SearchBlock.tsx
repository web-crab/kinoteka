import type { ReactNode } from 'react';
import { cx } from '../../shared/lib/cx';
import { SECTION_HEAD } from '../../shared/ui/Block';

/** Раздел страницы поиска: до запроса и в выдаче. Отступ — только между разделами. */
export function SearchBlock(props: {
  title: string;
  /** В нём ещё найденное по прежнему запросу: приглушён. */
  stale?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={props.title}
      aria-busy={props.stale}
      className={cx(
        'transition-opacity duration-200 [section+&]:mt-10',
        props.stale && 'opacity-50',
      )}
    >
      <h3 className={SECTION_HEAD}>{props.title}</h3>
      {props.children}
    </section>
  );
}
