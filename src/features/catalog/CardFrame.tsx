import type { ReactNode } from 'react';
import { cx } from '../../shared/lib/cx';

/**
 * Классы картинки в рамке, самой картинке: под указателем и в фокусе с клавиатуры или пульта
 * она растёт внутри рамки.
 */
export const PICTURE =
  'motion-safe:transition-[scale] motion-safe:duration-200 motion-safe:group-hover:scale-105 motion-safe:group-focus-visible:scale-105';

/**
 * Картинка карточки — постер, фото или кадр — в её ссылке или кнопке (`group`, без своей
 * обводки): волосок внутри края отделяет тёмную картинку от страницы; картинка растёт внутри
 * рамки (`PICTURE`); под нажатием рамка чуть поддаётся, на слое, готовом заранее (`index.css`);
 * в фокусе с клавиатуры или пульта — кольцо 3 px.
 */
export function CardFrame(props: {
  className?: string;
  /**
   * Классы всего, что внутри рамки: приглушение. Обёртка стоит, и пока они пусты: появись она
   * вместе с ними, картинка создавалась бы заново и мигала.
   */
  inner?: string;
  children: ReactNode;
}) {
  const inside = (
    <>
      {props.children}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-mauve-50/8 ring-inset"
      />
    </>
  );
  return (
    <span
      // Отсюда и сюда летит постер на «Назад» (`app/posterBack.ts`).
      data-frame
      className={cx(
        'relative rounded-xl motion-safe:transition-[scale] motion-safe:duration-200 group-focus-visible:ring-3 group-focus-visible:ring-accent group-active:scale-[0.99]',
        props.className,
      )}
    >
      {props.inner === undefined ? (
        inside
      ) : (
        <span className={cx('block', props.inner)}>{inside}</span>
      )}
    </span>
  );
}
