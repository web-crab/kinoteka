import type { RefObject } from 'react';
import { cx } from '../../shared/lib/cx';

/**
 * Крупное название страницы: список, поиск, топ, и сколько в нём записей. Размер и шрифт —
 * логотипа; на компьютере стоит на строке логотипа (pt-5 у main — это py-5 левой колонки).
 * Слово длиннее экрана телефона переносится: имя тега бывает и в 30 букв без пробелов.
 */
export function PlaceTitle(props: {
  name: string;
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
        'm-0 mb-5 min-w-0 break-words font-display text-2xl leading-[1.05] font-bold tracking-[-0.01em] outline-none',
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
