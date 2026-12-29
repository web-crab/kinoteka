import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Status } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';

/** Слова и пробелы между ними. После дефиса строка переносится, поэтому «из-за» — два куска. */
const pieces = (text: string) => text.match(/\s+|[^\s-]*-+|[^\s-]+/g) ?? [];

/**
 * Текст по словам, и закрытый, и открытый: целиком он переносился бы чуть иначе, и слова съезжали
 * бы со своих плашек. Неразрывные пробелы — обычными: цепочка из них шире телефона.
 */
const words = (text: string, plate?: string) =>
  pieces(text).map((piece, i) =>
    piece.trim() ? (
      <span key={i} className={plate}>
        {piece}
      </span>
    ) : (
      ' '
    ),
  );

const TEXT = 'max-w-[65ch] text-base leading-relaxed text-mauve-100';
/** Под указателем и под пальцем меняется цвет, а не `scale`: слова съехали бы с плашек. */
const PLATE =
  'relative before:absolute before:inset-x-0 before:bottom-[0.18em] before:h-[0.8em] before:rounded-[0.25em] before:bg-mauve-800 group-hover:before:bg-mauve-700 group-active:before:bg-mauve-700';

/**
 * Сюжет закрашен, чтобы не выдать лишнего; нажатие его открывает. Вид «Маркер» — выбор
 * пользователя 29.12.2026: плашка на каждом слове, и слово открывается ровно на её месте. Закрашен
 * весь текст: обрезанный раздвигал бы страницу под пальцем. Обратно не прячет: иначе открытый
 * текст было бы не выделить. Другому тексту (сезон, соседний фильм) ставят свой `key`: он снова
 * спрятан. В «Топчике» и «Смотрено» сюжет уже известен и виден сразу; брошенное не досмотрели.
 */
export function Plot(props: {
  text: string;
  /** Список, в котором лежит запись. */
  status: Status | undefined;
}) {
  const [open, setOpen] = useState(false);
  const text = useRef<HTMLParagraphElement>(null);
  const shown = open || props.status === 'liked' || props.status === 'watched';
  // Кнопка исчезает вместе с фокусом: он переходит на открытый текст, и пульт идёт оттуда.
  const show = () => {
    flushSync(() => setOpen(true));
    text.current?.focus({ preventScroll: true });
  };
  return shown ? (
    <p ref={text} tabIndex={-1} className={cx('m-0 outline-none', TEXT)}>
      {words(props.text)}
    </p>
  ) : (
    <button
      type="button"
      aria-label="Показать описание"
      onClick={show}
      className="group -m-2 block rounded-lg p-2 text-left select-none"
    >
      {/* Плашка — под словом, а не вместо него: переносы строк те же, что у открытого. */}
      <span className={cx('block text-transparent!', TEXT)}>
        {words(props.text, PLATE)}
      </span>
    </button>
  );
}
