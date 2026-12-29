import type { ReactNode } from 'react';
import { SECTION_HEAD } from '../../shared/ui/Block';

/** Раздел страницы поиска: до запроса и в выдаче. Отступ — только между разделами. */
export function SearchBlock(props: { title: string; children: ReactNode }) {
  return (
    <section aria-label={props.title} className="[section+&]:mt-10">
      <h3 className={SECTION_HEAD}>{props.title}</h3>
      {props.children}
    </section>
  );
}
