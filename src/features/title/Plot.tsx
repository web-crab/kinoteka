import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Status } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';

/**
 * Сюжет под размытием, чтобы не выдать лишнего; нажатие его открывает (решение пользователя
 * 29.12.2026). Обратно не прячет: иначе открытый текст было бы не выделить. Другому тексту
 * (сезон, соседний фильм) ставят свой `key`: он снова спрятан. В «Топчике» и «Смотрено» сюжет
 * уже известен и виден сразу; брошенное не досмотрели.
 */
export function Plot(props: {
  text: string;
  /** Список, в котором лежит запись. */
  status: Status | null | undefined;
  className: string;
  /** Обрезка, пока спрятан: открытый виден весь. */
  cut?: string;
}) {
  const [open, setOpen] = useState(false);
  const shown = useRef<HTMLParagraphElement>(null);
  if (open || props.status === 'liked' || props.status === 'watched') {
    return (
      <p
        ref={shown}
        tabIndex={-1}
        className={cx('m-0 outline-none', props.className)}
      >
        {props.text}
      </p>
    );
  }
  // Кнопка исчезает вместе с фокусом: он переходит на открытый текст, и пульт идёт оттуда.
  const show = () => {
    flushSync(() => setOpen(true));
    shown.current?.focus({ preventScroll: true });
  };
  return (
    <button
      type="button"
      aria-label="Показать описание"
      onClick={show}
      className="pointer-events-auto -m-2 block rounded-lg p-2 text-left select-none"
    >
      <span className={cx('blur-[0.4em]', props.className, props.cut)}>
        {props.text}
      </span>
    </button>
  );
}
