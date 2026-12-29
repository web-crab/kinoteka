import type { ReactNode } from 'react';
import { SECTION_HEAD } from '../../shared/ui/Block';

/** Раздел страницы поиска: до запроса и в выдаче. */
export function SearchBlock(props: { title: string; children: ReactNode }) {
  return (
    <section aria-label={props.title} className="mt-10 first:mt-0">
      <h3 className={SECTION_HEAD}>{props.title}</h3>
      {props.children}
    </section>
  );
}
