import { useState } from 'react';
import { useFold } from '../../app/pages';
import type { Status } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { focusLost } from '../../shared/lib/useFocusBack';
import { FoldRow } from '../../shared/ui/FoldButton';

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

/** Нажатые плашки исчезают вместе с фокусом: его берёт открытый текст, и пульт идёт оттуда. */
const takeFocus = (el: HTMLElement | null) => {
  if (focusLost()) el?.focus({ preventScroll: true });
};

const PLATE =
  'relative before:absolute before:inset-x-0 before:bottom-[0.18em] before:h-[0.8em] before:rounded-sm before:bg-current';

/**
 * Сюжет закрашен, чтобы не выдать лишнего; нажатие на плашки или «Показать» открывает его целиком,
 * «Скрыть» закрашивает. Вид «Маркер» — выбор пользователя 29.12.2026: плашка на каждом слове, и
 * слово открывается ровно на её месте. Другому тексту (сезон, соседний фильм) ставят свой `key`: он
 * снова спрятан. В «Топчике» и «Смотрено» сюжет уже известен и виден сразу, длинный — первыми
 * строками; брошенное не досмотрели.
 */
export function Plot(props: {
  text: string;
  /** Список, в котором лежит запись. */
  status: Status | undefined;
  /** Описание этого сезона, а не всего сериала. */
  season?: number;
}) {
  const { text, status } = props;
  // null — не нажимали: видно ли, решает список.
  const [open, setOpen] = useFold<boolean | null>(
    props.season ? `plot-${props.season}` : 'plot',
    null,
  );
  // Показанное из-за списка не прячется обратно: список сняли, а текст уже читают.
  const known = status === 'liked' || status === 'watched';
  const [seen, setSeen] = useState(known);
  if (known && !seen) setSeen(true);
  // Поместился ли текст, знает только браузер: на телефоне строка вдвое короче. Меряем до первого
  // кадра (`useColumns`), иначе слово под текстом менялось бы на глазах.
  const [long, setLong] = useState(false);
  const measure = (el: HTMLElement | null) => {
    if (!el || typeof ResizeObserver === 'undefined') return;
    const read = () => setLong(el.scrollHeight > el.clientHeight);
    read();
    const size = new ResizeObserver(read);
    size.observe(el);
    return () => size.disconnect();
  };
  const covered = !(open ?? seen);
  // Видно всё — «Скрыть», закрашено или видно только начало — «Показать».
  const whole = !covered && (open || !long);
  const lines = open ? 'block' : 'line-clamp-5';
  return (
    // Плашки и «Показать» — одно: куда ни наведи и ни нажми, отвечают оба. Обёртка и кнопка те же
    // и у открытого: фокус остаётся на кнопке.
    <div className={covered ? 'group' : undefined}>
      {covered ? (
        // Кнопка лежит поверх текста, а не вокруг него: содержимое кнопки Chrome телевизора (132)
        // раскладывает по-своему, и плашки стояли не вровень с левым краем.
        <div className="relative">
          {/* Плашка — под словом, а не вместо него: переносы строк те же, что у открытого. Цвет один
              на всех, у текста целиком, плашки берут его себе: плавно меняется он, а не каждая. От
              `scale` слова съехали бы. */}
          <p
            aria-hidden="true"
            className={cx(
              'text-mauve-800 select-none [-webkit-text-fill-color:transparent] group-hover:text-mauve-700 group-active:text-mauve-800 pointer-coarse:group-active:text-mauve-700 motion-safe:transition-colors',
              lines,
            )}
          >
            {words(text, PLATE)}
          </p>
          <button
            type="button"
            aria-label={`Показать описание${props.season ? `, ${props.season} сезон` : ''}`}
            onClick={() => setOpen(true)}
            className="absolute -inset-2 rounded-lg"
          />
        </div>
      ) : (
        // Сюжет, видный сразу, фокуса не берёт: пульт начинает с названия.
        <p
          ref={open ? takeFocus : measure}
          tabIndex={-1}
          className={cx('outline-none', lines)}
        >
          {words(text)}
        </p>
      )}
      <FoldRow
        open={whole}
        more="Показать"
        less="Скрыть"
        quiet
        onClick={() => setOpen(!whole)}
      />
    </div>
  );
}
