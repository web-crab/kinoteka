import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Status } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { SECTION_HEAD } from '../../shared/ui/Block';

/** Слова и пробелы между ними. После дефиса строка переносится, поэтому «из-за» — два куска. */
const pieces = (text: string) => text.match(/\s+|[^\s-]*-+|[^\s-]+/g) ?? [];

/**
 * Сюжет закрашен, чтобы не выдать лишнего; нажатие его открывает. Вид «Маркер» — выбор
 * пользователя 29.12.2026: плашка на каждом слове, и слово открывается ровно на её месте. Обратно
 * не прячет: иначе открытый текст было бы не выделить. Другому тексту (сезон, соседний фильм)
 * ставят свой `key`: он снова спрятан. В «Топчике» и «Смотрено» сюжет уже известен и виден сразу;
 * брошенное не досмотрели.
 */
export function Plot(props: {
  text: string;
  /** Список, в котором лежит запись. */
  status: Status | null | undefined;
  className: string;
  /** Заголовок раздела: рядом с ним, пока сюжет спрятан, стоит «Показать». */
  head?: string;
  /** Обрезка, пока спрятан: открытый виден весь. */
  cut?: string;
}) {
  const [open, setOpen] = useState(false);
  const text = useRef<HTMLParagraphElement>(null);
  const shown = open || props.status === 'liked' || props.status === 'watched';
  // Кнопка исчезает вместе с фокусом: он переходит на открытый текст, и пульт идёт оттуда.
  const show = () => {
    flushSync(() => setOpen(true));
    text.current?.focus({ preventScroll: true });
  };
  return (
    <>
      {props.head && (
        <h3 className={SECTION_HEAD}>
          {props.head}
          {/* Для указателя и пальца: пульт, Tab и чтение с экрана берут сам сюжет. */}
          {!shown && (
            <button
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              onClick={show}
              className="-my-1 rounded-lg px-2 py-1 text-sm font-medium text-mauve-400 hover:text-mauve-100"
            >
              Показать
            </button>
          )}
        </h3>
      )}
      {shown ? (
        <p
          ref={text}
          tabIndex={-1}
          className={cx('m-0 outline-none', props.className)}
        >
          {props.text}
        </p>
      ) : (
        <button
          type="button"
          aria-label="Показать описание"
          onClick={show}
          className="group pointer-events-auto -m-2 block rounded-lg p-2 text-left select-none"
        >
          {/* Плашка — под словом, а не вместо него: переносы строк те же, что у открытого. */}
          <span className={cx(props.className, props.cut, 'text-transparent!')}>
            {pieces(props.text).map((piece, i) =>
              piece.trim() ? (
                <span
                  key={i}
                  className="relative before:absolute before:inset-x-0 before:bottom-[0.18em] before:h-[0.8em] before:rounded-[0.25em] before:bg-mauve-100/14 group-hover:before:bg-mauve-100/22"
                >
                  {piece}
                </span>
              ) : (
                ' '
              ),
            )}
          </span>
        </button>
      )}
    </>
  );
}
