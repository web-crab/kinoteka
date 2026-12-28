import { useEffect, useRef } from 'react';
import { cx } from '../../shared/lib/cx';
import { focusLost } from '../../shared/lib/useFocusBack';

/**
 * Крупное название над карточками: список или часть выдачи поиска, и сколько в нём записей.
 * Размер и шрифт — логотипа; на компьютере первое стоит на строке логотипа (pt-5 у main —
 * это py-5 левой колонки).
 */
export function PlaceTitle(props: {
  name: string;
  count?: number;
  id?: string;
  className?: string;
  /** Страница открылась, и фокус потерян — его берёт название (как `WindowTitle`). */
  takesFocus?: boolean;
}) {
  const { takesFocus } = props;
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (takesFocus && focusLost()) ref.current?.focus({ preventScroll: true });
  }, [takesFocus]);
  return (
    <h2
      ref={ref}
      tabIndex={takesFocus ? -1 : undefined}
      id={props.id}
      className={cx(
        'm-0 mb-5 font-display text-2xl leading-[1.05] font-bold tracking-[-0.01em]',
        takesFocus && 'outline-none',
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
