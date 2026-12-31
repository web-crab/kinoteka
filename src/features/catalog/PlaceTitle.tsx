import type { ReactNode, RefObject } from 'react';
import { cx } from '../../shared/lib/cx';

/**
 * Крупное название страницы: список, поиск, топ, и сколько в нём записей. Размер и шрифт —
 * логотипа; на компьютере стоит на строке логотипа (pt-5 у main — это py-5 левой колонки).
 */
export function PlaceTitle(props: {
  name: ReactNode;
  count?: number;
  id?: string;
  className?: string;
  /** Название берёт фокус открывшейся страницы (`usePageFocus`). */
  ref?: RefObject<HTMLHeadingElement | null>;
}) {
  const { ref } = props;
  return (
    <h2
      ref={ref}
      tabIndex={ref ? -1 : undefined}
      id={props.id}
      className={cx(
        'm-0 mb-5 min-w-0 font-display text-2xl leading-[1.05] font-bold tracking-[-0.01em] break-words text-mauve-50 outline-none',
        props.className,
      )}
    >
      {props.name}
      {props.count !== undefined && (
        <>
          {' '}
          <span className="text-accent">{props.count}</span>
        </>
      )}
    </h2>
  );
}
