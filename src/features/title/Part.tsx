import type { ReactNode } from 'react';
import { SECTION_HEAD } from '../../shared/ui/Block';

/** Место раздела под шапкой. `relative` — выше кадра, который заходит под него. */
export const PART = 'relative mt-8';

/** Раздел страницы: заголовок, а если раздел об одном сезоне — рядом тихо, о каком. */
export function Part(props: {
  name: string;
  season?: number;
  /** Место, если не `PART`. */
  className?: string;
  children: ReactNode;
}) {
  const { name, season, className = PART } = props;
  return (
    <section
      aria-label={season ? `${name}, ${season} сезон` : name}
      className={className}
    >
      <h2 className={SECTION_HEAD}>
        {name}
        {season && <span className="text-mauve-400">{season} сезон</span>}
      </h2>
      {props.children}
    </section>
  );
}
