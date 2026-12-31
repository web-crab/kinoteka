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

/** Кнопка исчезает вместе с фокусом: его берёт открытый текст, и пульт идёт оттуда. */
const takeFocus = (el: HTMLElement) => {
  if (focusLost()) el.focus({ preventScroll: true });
};

const PLATE =
  'relative before:absolute before:inset-x-0 before:bottom-[0.18em] before:h-[0.8em] before:rounded-sm before:bg-current';

/** Столько строк видно, пока текст не развернули. */
const ROWS = 5;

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
  // Больше ли пяти строк, знает только браузер: на телефоне строка вдвое короче.
  const [long, setLong] = useState(false);
  const measure = (el: HTMLElement) => {
    if (typeof ResizeObserver === 'undefined') return;
    const size = new ResizeObserver(() => {
      const row = parseFloat(getComputedStyle(el).lineHeight);
      setLong(el.scrollHeight > (ROWS + 0.5) * row);
    });
    size.observe(el);
    return () => size.disconnect();
  };
  const lines = open ? 'block' : 'line-clamp-5';
  if (open ?? seen) {
    // Видно всё — «Скрыть», только начало — «Показать всё»: просто «Показать» — у закрашенного.
    const whole = open || !long;
    return (
      <>
        {/* Сюжет, видный сразу, фокуса не берёт: пульт начинает с названия. */}
        <p
          ref={(el) => {
            if (!el) return;
            if (open) takeFocus(el);
            return measure(el);
          }}
          tabIndex={-1}
          className={cx('outline-none', lines)}
        >
          {words(text)}
        </p>
        <FoldRow
          open={whole}
          more="Показать всё"
          less="Скрыть"
          quiet
          onClick={() => setOpen(!whole)}
        />
      </>
    );
  }
  const show = () => setOpen(true);
  return (
    // Плашки и «Показать» — одно: куда ни наведи и ни нажми, отвечают оба.
    <div className="group">
      <button
        type="button"
        aria-label={`Показать описание${props.season ? `, ${props.season} сезон` : ''}`}
        onClick={show}
        className="-m-2 block rounded-lg p-2 text-left select-none"
      >
        {/* Плашка — под словом, а не вместо него: переносы строк те же, что у открытого. Цвет один на
            всех, у текста целиком, плашки берут его себе: плавно меняется он, а не каждая. От
            `scale` слова съехали бы. */}
        <span
          className={cx(
            'text-mauve-800 [-webkit-text-fill-color:transparent] group-hover:text-mauve-700 group-active:text-mauve-800 pointer-coarse:group-active:text-mauve-700 motion-safe:transition-colors',
            lines,
          )}
        >
          {words(text, PLATE)}
        </span>
      </button>
      <FoldRow open={false} more="Показать" quiet onClick={show} />
    </div>
  );
}
