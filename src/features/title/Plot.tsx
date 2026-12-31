import { useState } from 'react';
import { useFold } from '../../app/pages';
import type { Status } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { focusLost } from '../../shared/lib/useFocusBack';
import { FoldRow } from '../../shared/ui/FoldButton';

/** Сколько строк показывает `brief`: три, а рядом с высоким столбцом наград — восемь. */
export type Brief = 3 | 8;
const CLAMP = { 3: 'line-clamp-3', 8: 'line-clamp-8' };
/** Знаков в строке с запасом: в строке компьютера их до 67. Длиннее — показано начало. */
const LINE = 80;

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
const takeFocus = (el: HTMLElement | null) => {
  if (focusLost()) el?.focus({ preventScroll: true });
};

/** Под указателем и под пальцем меняется цвет, а не `scale`: слова съехали бы с плашек. */
const PLATE =
  'relative before:absolute before:inset-x-0 before:bottom-[0.18em] before:h-[0.8em] before:rounded-sm before:bg-mauve-800 group-hover:before:bg-mauve-700 group-active:before:bg-mauve-700';

/**
 * Сюжет закрашен, чтобы не выдать лишнего; нажатие его открывает. Вид «Маркер» — выбор
 * пользователя 29.12.2026: плашка на каждом слове, и слово открывается ровно на её месте. Закрашен
 * весь текст: обрезанный раздвигал бы страницу под пальцем. Обратно не прячет: иначе открытый
 * текст было бы не выделить. Другому тексту (сезон, соседний фильм) ставят свой `key`: он снова
 * спрятан. В «Топчике» и «Смотрено» сюжет уже известен и виден сразу; брошенное не досмотрели.
 * Под закрытым — тихое «Показать»: что плашки нажимаются, видно не всем. У длинного сериала закрыто
 * только начало, и оно открывает весь текст.
 */
export function Plot(props: {
  text: string;
  /** Список, в котором лежит запись. */
  status: Status | undefined;
  /** Описание этого сезона, а не всего сериала. */
  season?: number;
  /** Длинное — столькими строками и «Показать». */
  brief?: Brief;
}) {
  const { text, status } = props;
  // Спрятан, открыт или открыт целиком.
  const [stage, setStage] = useFold<'' | 'open' | 'full'>(
    props.season ? `plot-${props.season}` : 'plot',
    '',
  );
  const open = stage !== '';
  const full = stage === 'full';
  // Показанное из-за списка тоже не прячется обратно: список сняли, а текст уже читают.
  const known = status === 'liked' || status === 'watched';
  const [seen, setSeen] = useState(known);
  if (known && !seen) setSeen(true);
  const shown = open || seen;
  // Место «Показать» остаётся и под открытым: иначе страница прыгнула бы под пальцем.
  const [hid] = useState(!known || open);
  const { brief } = props;
  const long = brief && text.length > brief * LINE;
  const lines = long && !full ? CLAMP[brief] : 'block';
  const plot = shown ? (
    // Сюжет, видный сразу, фокуса не берёт: пульт начинает с названия.
    <p
      ref={open ? takeFocus : undefined}
      tabIndex={-1}
      className={cx('outline-none', lines)}
    >
      {words(text)}
    </p>
  ) : (
    <button
      type="button"
      aria-label={`Показать описание${props.season ? `, ${props.season} сезон` : ''}`}
      onClick={() => setStage('open')}
      className="group -m-2 block rounded-lg p-2 text-left select-none"
    >
      {/* Плашка — под словом, а не вместо него: переносы строк те же, что у открытого. */}
      <span className={cx('text-transparent', lines)}>
        {words(text, PLATE)}
      </span>
    </button>
  );
  return (
    <>
      {plot}
      {long || (hid && !shown) ? (
        <FoldRow
          open={full}
          // Не «Дальше»: сюжет бывает закрашен, а «читать дальше плашки» странно.
          more="Показать"
          quiet
          onClick={() => setStage(long && !full ? 'full' : 'open')}
        />
      ) : (
        hid && <div className="h-11 tv:h-14" />
      )}
    </>
  );
}
