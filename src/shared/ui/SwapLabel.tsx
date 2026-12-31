import type { ReactNode } from 'react';
import { cx } from '../lib/cx';

/**
 * Подпись кнопки, которая меняется: «Ещё» и «Секунду…», «Выйти» и «Точно выйти?». Обе лежат на
 * одном месте, и ширина кнопки прежняя: соседи не сдвигаются, второе нажатие не идёт мимо.
 */
export function SwapLabel(props: {
  children: ReactNode;
  other: string;
  /** Видна другая. */
  swapped: boolean;
}) {
  const { swapped } = props;
  return (
    <span className="grid place-items-center *:[grid-area:1/1]">
      <span
        aria-hidden={swapped}
        className={cx('inline-flex items-center gap-2', swapped && 'invisible')}
      >
        {props.children}
      </span>
      <span aria-hidden={!swapped} className={cx(!swapped && 'invisible')}>
        {props.other}
      </span>
    </span>
  );
}
