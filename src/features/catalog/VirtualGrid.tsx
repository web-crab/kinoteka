import { useElementScrollRestoration, useRouter } from '@tanstack/react-router';
import {
  defaultRangeExtractor,
  useWindowVirtualizer,
  type Range,
  type Virtualizer,
} from '@tanstack/react-virtual';
import {
  Fragment,
  memo,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { cx } from '../../shared/lib/cx';
import { columnsOf, rowsToDraw } from '../../shared/lib/gridRows';

/**
 * Ряды за каждым краем экрана: следующий ряд пульта уже нарисован. Хватает одного: прокрутка
 * рисует новые ряды раньше, чем её кадр.
 */
const OVERSCAN = 1;

/** Раскладка сетки на её ширине: карточки ряда одной высоты. */
interface Geometry {
  cols: number;
  /** Высота ряда: карточка, под ней название и строка сведений, по одной строке. */
  row: number;
  /** Зазор между рядами. */
  gap: number;
}

/**
 * Последняя раскладка сетки на каждой ширине экрана: список, нарисованный снова (шаг назад,
 * другой список), сразу своей настоящей высоты, до того как вернётся прокрутка.
 */
const known = new Map<number, Geometry>();
/** Первая догадка: её поправят до первой отрисовки. */
const GUESS: Geometry = { cols: 5, row: 400, gap: 20 };

interface Props<T> {
  items: readonly T[];
  keyOf(item: T): string;
  /** Классы сетки, столбцы и зазоры: они у каждого ряда. */
  className: string;
  /** Запись, чей ряд нарисован, где бы ни была страница: её назвал адрес. */
  keep?: string;
  render(item: T): ReactNode;
}

// Virtualizer держит состояние в изменяемом объекте, и React Compiler запомнил бы его навсегда:
// то, что его читает, компилятор не трогает ('use no memo'). Ряды запоминает `Row`: прокрутка
// не рисует карточки заново.

/**
 * Длинная сетка карточек, где нарисованы только ряды у экрана: список из сотен записей
 * открывается так же быстро, как один экран (телевизор платит за каждую карточку: React,
 * стили, раскладка). Столбцы и зазоры — у самой сетки (`className`), их читают из браузера;
 * ряды лежат в коробке полной высоты, поэтому страница прокручивается как обычно и роутер
 * возвращает её на место. Ряд карточки в фокусе остаётся нарисованным (пульт не теряет
 * фокус), ряд `keep` тоже. Без раскладки (jsdom) нарисованы все карточки одной сеткой.
 */
export function VirtualGrid<T>(props: Props<T>) {
  'use no memo';
  const ref = useRef<HTMLDivElement>(null);
  const { geo, cols, onFocus, options } = useGridLayout(props, ref);
  // «Назад»: первые же нарисованные ряды — те, что были на экране (`Kept` ставит туда и саму
  // прокрутку). На странице, которая уже открыта (развернули свои записи в поиске), — там, где
  // она стоит: сетка, появляясь, прокручивает страницу к своему началу отсчёта.
  const router = useRouter();
  const saved = useElementScrollRestoration({ getElement: () => window });
  const virtualizer = useWindowVirtualizer({
    ...options,
    initialOffset: () => {
      const { location, resolvedLocation } = router.state;
      return location.pathname === resolvedLocation?.pathname
        ? window.scrollY
        : (saved?.scrollY ?? 0);
    },
  });
  return (
    <Rows
      {...props}
      gridRef={ref}
      geo={geo}
      cols={cols}
      onFocus={onFocus}
      virtualizer={virtualizer}
    />
  );
}

/** Где сетка начинается на странице. */
const topOf = (el: HTMLElement) =>
  el.getBoundingClientRect().top + window.scrollY;

const near = (a: number, b: number) => Math.abs(a - b) < 0.5;

function useGridLayout<T>(
  props: Props<T>,
  ref: RefObject<HTMLDivElement | null>,
) {
  const { items, keyOf, keep } = props;
  const width = typeof window === 'undefined' ? 0 : window.innerWidth;
  // null — раскладки нет (в jsdom нет и ResizeObserver): все записи одной сеткой.
  const [geo, setGeo] = useState<Geometry | null>(() =>
    typeof ResizeObserver === 'undefined' ? null : (known.get(width) ?? GUESS),
  );
  const [top, setTop] = useState(0);
  // Карточка в фокусе: её ряд остаётся, иначе фокус пропал бы.
  const [focused, setFocused] = useState<string | null>(null);

  const measure = useEffectEvent(() => {
    const el = ref.current;
    if (!el) return;
    const style = getComputedStyle(el);
    const cols = columnsOf(style.gridTemplateColumns);
    if (!cols) {
      setGeo(null);
      return;
    }
    const was = geo ?? GUESS;
    // Ряд, нарисованный с другим числом столбцов, переносится: высоту скажет следующий проход.
    const height = el.firstElementChild?.getBoundingClientRect().height;
    const next: Geometry = {
      cols,
      row: height && cols === was.cols ? height : was.row,
      gap: Number.parseFloat(style.rowGap) || 0,
    };
    known.set(window.innerWidth, next);
    if (
      !geo ||
      geo.cols !== next.cols ||
      !near(geo.row, next.row) ||
      !near(geo.gap, next.gap)
    ) {
      setGeo(next);
    }
    const at = topOf(el);
    if (!near(at, top)) setTop(at);
  });

  // До отрисовки: новый список, новая раскладка; потом — всё, что меняет размер. Не на каждой
  // прокрутке: каждое измерение раскладывает страницу.
  useLayoutEffect(() => measure(), [items, geo]);
  // Ширина сетки (повёрнутый телефон, другой размер окна) и рост страницы (загрузился блок
  // выше); поздний шрифт меняет высоту ряда. Ничего, что приходит и уходит с рядами.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    ro.observe(document.documentElement);
    const fonts = document.fonts;
    const onFonts = () => measure();
    fonts?.addEventListener('loadingdone', onFonts);
    return () => {
      ro.disconnect();
      fonts?.removeEventListener('loadingdone', onFonts);
    };
  }, [ref]);

  const cols = geo?.cols ?? 1;
  const rows = Math.ceil(items.length / cols);
  const kept = [focused, keep]
    .filter((k) => k != null)
    .map((k) => items.findIndex((item) => keyOf(item) === k));
  const rangeExtractor = (range: Range) =>
    rowsToDraw(defaultRangeExtractor(range), kept, cols, rows);
  const row = geo?.row ?? GUESS.row;

  const onFocus = (e: FocusEvent<HTMLDivElement>) => {
    const rowEl = (e.target as Element).closest<HTMLElement>('[data-row]');
    if (!rowEl) return;
    const at = [...rowEl.children].findIndex((c) => c.contains(e.target));
    const item = items[Number(rowEl.dataset.row) * cols + at];
    if (item !== undefined && keyOf(item) !== focused) setFocused(keyOf(item));
  };

  return {
    geo,
    cols,
    onFocus,
    options: {
      count: geo ? rows : 0,
      estimateSize: () => row,
      gap: geo?.gap ?? 0,
      scrollMargin: top,
      overscan: OVERSCAN,
      rangeExtractor,
      initialRect:
        typeof window === 'undefined'
          ? undefined
          : { width: window.innerWidth, height: window.innerHeight },
      // С высотой ряда: новая сдвигает все ряды ниже.
      getItemKey: (index: number) => `${index}:${row}`,
    },
  };
}

function Rows<T>(
  props: Props<T> & {
    gridRef: RefObject<HTMLDivElement | null>;
    geo: Geometry | null;
    cols: number;
    onFocus(e: FocusEvent<HTMLDivElement>): void;
    virtualizer: Virtualizer<Window, Element>;
  },
) {
  'use no memo';
  const { items, keyOf, render, className, gridRef, virtualizer } = props;
  if (!props.geo) {
    return (
      <div ref={gridRef} className={className}>
        {items.map((item) => (
          <Fragment key={keyOf(item)}>{render(item)}</Fragment>
        ))}
      </div>
    );
  }
  const margin = virtualizer.options.scrollMargin;
  return (
    <div
      ref={gridRef}
      className={cx(className, 'relative')}
      style={{ height: virtualizer.getTotalSize() }}
      onFocus={props.onFocus}
    >
      {virtualizer.getVirtualItems().map((row) => (
        <Row
          key={row.index}
          index={row.index}
          y={row.start - margin}
          items={items}
          cols={props.cols}
          keyOf={keyOf}
          render={render}
          className={className}
        />
      ))}
    </div>
  );
}

/** Ряд сетки на своём месте в коробке: рисуется заново, только когда изменился. */
const Row = memo(function Row<T>(props: {
  index: number;
  y: number;
  items: readonly T[];
  cols: number;
  keyOf(item: T): string;
  render(item: T): ReactNode;
  className: string;
}) {
  const from = props.index * props.cols;
  return (
    <div
      data-row={props.index}
      className={cx(props.className, 'absolute inset-x-0 top-0')}
      style={{ transform: `translateY(${props.y}px)` }}
    >
      {props.items.slice(from, from + props.cols).map((item) => (
        <Fragment key={props.keyOf(item)}>{props.render(item)}</Fragment>
      ))}
    </div>
  );
}) as <T>(props: {
  index: number;
  y: number;
  items: readonly T[];
  cols: number;
  keyOf(item: T): string;
  render(item: T): ReactNode;
  className: string;
}) => ReactNode;
