import { useRouter } from '@tanstack/react-router';
import {
  Fragment,
  memo,
  startTransition,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import { useStart, type Start } from '../../app/pages';
import { cx } from '../../shared/lib/cx';
import {
  columnsOf,
  rowsInSight,
  rowsToDraw,
  type RowsLayout,
} from '../../shared/lib/gridRows';

/**
 * Ряды за каждым краем экрана, без которых кадр прокрутки не рисуется: следующий ряд пульта
 * нарисован всегда. Обычно он уже готов: ещё один ряд туда, куда листают, рисуется заранее,
 * между кадрами (`ahead`).
 */
const SPARE = 1;

/** Раскладка сетки на её ширине: карточки ряда одной высоты. */
interface Geometry extends RowsLayout {
  cols: number;
}

/**
 * Последняя раскладка сетки на каждой ширине экрана, каждой страницы и любой: список,
 * нарисованный снова (шаг назад, другой список), сразу своей настоящей высоты, до того как
 * вернётся прокрутка. У страниц разный только верх: у топа, например, нет чипов над сеткой.
 */
const known = new Map<string, Geometry>();
const at = (path = '') => window.innerWidth + path;
/** Первая догадка: её поправят до первой отрисовки. */
const GUESS: Geometry = { cols: 5, row: 400, gap: 20, top: 0 };

/** Что видно: от этого зависят нарисованные ряды. */
interface View {
  /** Страница, для которой это место: у другой оно своё. */
  start: Start;
  y: number;
  height: number;
  /** Карточка в фокусе: её ряд остаётся, иначе фокус пропал бы. */
  focused: string | null;
  /** Сторона, в которую нарисован ещё один ряд, заранее. */
  ahead: -1 | 0 | 1;
}

interface Props<T> {
  items: readonly T[];
  keyOf(item: T): string;
  /** Классы сетки, столбцы и зазоры: они у каждого ряда. */
  className: string;
  /** Запись, чей ряд нарисован, где бы ни была страница: её назвал адрес. */
  keep?: string;
  render(item: T): ReactNode;
}

/** Первый и последний нарисованный ряд. */
function drawnRows(
  view: View,
  layout: Geometry,
  rows: number,
): [from: number, to: number] {
  const [from, to] = rowsInSight(view, layout, rows, SPARE);
  return [
    Math.max(from - (view.ahead < 0 ? 1 : 0), 0),
    Math.min(to + (view.ahead > 0 ? 1 : 0), rows - 1),
  ];
}

const near = (a: number, b: number) => Math.abs(a - b) < 0.5;

const sameLayout = (a: Geometry, b: Geometry) =>
  a.cols === b.cols &&
  near(a.row, b.row) &&
  near(a.gap, b.gap) &&
  near(a.top, b.top);

/**
 * Длинная сетка карточек, где нарисованы только ряды у экрана: список из сотен записей
 * открывается так же быстро, как один экран (телевизор платит за каждую карточку: React,
 * стили, раскладка). Столбцы и зазоры — у самой сетки (`className`), их читают из браузера;
 * ряды лежат в коробке полной высоты, поэтому страница прокручивается как обычно и роутер
 * возвращает её на место. Рисует заново только смена рядов: не каждый кадр прокрутки, не её
 * начало и конец, не фокус. Ряд карточки в фокусе остаётся нарисованным (пульт не теряет
 * фокус), ряд `keep` тоже. Без раскладки (jsdom) нарисованы все карточки одной сеткой.
 *
 * Своя, а не @tanstack/react-virtual: ряд заранее та не рисует. Замер на телевизоре 29.12.2026,
 * 4 круга: от нажатия на пульте до нового ряда 39 мс, с ней — 94; за прокрутку топа 268 кадров
 * против 250. На компьютере разницы почти нет: счётчики видят только лишний ряд.
 */
export function VirtualGrid<T>(props: Props<T>) {
  const { items, keyOf, keep, className, render } = props;
  const ref = useRef<HTMLDivElement>(null);
  const focused = useRef<string>(null);
  /** Ряды, нарисованные или заказанные последними. */
  const asked = useRef<[from: number, to: number]>(null);
  /** Прокрутка по последнему событию: читать её у окна после отрисовки — раскладка. */
  const scrolled = useRef(0);
  const router = useRouter();
  const start = useStart();
  // null — раскладки нет (в jsdom нет и ResizeObserver): все записи одной сеткой.
  const [geo, setGeo] = useState<Geometry | null>(() =>
    typeof ResizeObserver === 'undefined'
      ? null
      : (known.get(at(router.state.location.pathname)) ??
        known.get(at()) ??
        GUESS),
  );
  // Первые же ряды — те, что будут на экране: у новой страницы — куда `Kept` поставит
  // прокрутку, на уже открытой (ответил TMDB, развернули свои записи) — где она стоит.
  const [last, setView] = useState<View>(() => {
    const { location, resolvedLocation } = router.state;
    const open = location.pathname === resolvedLocation?.pathname;
    return {
      start,
      y: open ? window.scrollY : start.y,
      height: window.innerHeight,
      focused: null,
      ahead: 0,
    };
  });
  let view = last;
  // Другая страница в той же сетке (список, тип): не рисовать её на глубине прежней.
  if (last.start !== start) {
    view = { ...last, start, y: start.y, ahead: 0 };
    setView(view);
  }
  const cols = geo?.cols ?? 1;
  const rows = Math.ceil(items.length / cols);

  /**
   * Рисует ряды, которые нужны экрану сейчас, если каких-то нет. Ушедшие с экрана уходят
   * вместе с приходом новых: сами по себе они ничего не стоят, а их удаление — стоит.
   */
  const look = useEffectEvent(
    (layout: Geometry, y: number, draw: (set: () => void) => void) => {
      const now: View = {
        start,
        y,
        height: window.innerHeight,
        focused: focused.current,
        ahead: 0,
      };
      const [from, to] = drawnRows(now, layout, rows);
      const [was, till] = drawnRows(view, layout, rows);
      if (from < was || to > till) {
        asked.current = [from, to];
        draw(() => setView(now));
      }
    },
  );

  /**
   * Рисует следующий ряд заранее, переходом React: он уступает кадрам и вводу, поэтому кадр
   * прокрутки застаёт ряд готовым. Уже заказанный второй раз не заказывается: каждый кадр
   * прокрутки начинал бы его сначала.
   */
  const drawAhead = useEffectEvent((y: number, ahead: -1 | 1) => {
    if (!geo) return;
    const next: View = {
      start,
      y,
      height: window.innerHeight,
      focused: focused.current,
      ahead,
    };
    const [from, to] = drawnRows(next, geo, rows);
    const [was, till] = asked.current ?? drawnRows(view, geo, rows);
    if (from >= was && to <= till) return;
    asked.current = [from, to];
    startTransition(() => setView(next));
  });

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
      top: el.getBoundingClientRect().top + window.scrollY,
    };
    known.set(at(), next);
    known.set(at(router.state.location.pathname), next);
    if (!geo || !sameLayout(geo, next)) setGeo(next);
    look(next, window.scrollY, (set) => set());
  });

  // Сетка раскрылась на открытой странице выше того, что на экране (свои записи в поиске):
  // браузер держит видное и уводит страницу вниз. Возвращаем туда, где её застала отрисовка.
  // Один раз: у страницы, показанной снова, место ставит `Kept`.
  const opened = useRef<number | null>(last.y);
  useLayoutEffect(() => {
    if (opened.current === null) return;
    window.scrollTo(0, opened.current);
    opened.current = null;
  }, []);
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
  }, []);

  const onScroll = useEffectEvent(() => {
    // Сразу, а не когда дойдёт очередь: ряды нужны кадру этой прокрутки.
    const y = window.scrollY;
    const up = y < scrolled.current;
    scrolled.current = y;
    if (geo) look(geo, y, flushSync);
    drawAhead(y, up ? -1 : 1);
  });
  // Пока ряд рисовался заранее, могли повернуть обратно: его переход убрал бы нужные ряды.
  const recheck = useEffectEvent(() => {
    if (geo && last.ahead) look(geo, scrolled.current, (set) => set());
  });
  useLayoutEffect(() => recheck(), [last]);
  // Страница открыта и нарисована: первый шаг вниз тоже застаёт ряд готовым.
  useEffect(() => {
    asked.current = null;
    scrolled.current = window.scrollY;
    drawAhead(scrolled.current, 1);
  }, [items, geo]);
  useLayoutEffect(() => {
    const listen = () => onScroll();
    window.addEventListener('scroll', listen, { passive: true });
    // Высота экрана: телефон прячет строку адреса.
    window.addEventListener('resize', listen);
    return () => {
      window.removeEventListener('scroll', listen);
      window.removeEventListener('resize', listen);
    };
  }, []);

  if (!geo) {
    return (
      <div ref={ref} className={className}>
        {items.map((item) => (
          <Fragment key={keyOf(item)}>{render(item)}</Fragment>
        ))}
      </div>
    );
  }

  const onFocus = (e: FocusEvent<HTMLDivElement>) => {
    const row = (e.target as Element).closest<HTMLElement>('[data-row]');
    if (!row) return;
    const col = [...row.children].findIndex((c) => c.contains(e.target));
    const item = items[Number(row.dataset.row) * cols + col];
    // Не состояние: ряд в фокусе уже нарисован, помнить его нужно следующей смене рядов.
    if (item !== undefined) focused.current = keyOf(item);
  };

  const [from, to] = drawnRows(view, geo, rows);
  const kept = [view.focused, keep]
    .filter((k) => k != null)
    .map((k) => items.findIndex((item) => keyOf(item) === k));
  const drawn = rowsToDraw(
    Array.from({ length: to - from + 1 }, (_, i) => from + i),
    kept,
    cols,
    rows,
  );
  const step = geo.row + geo.gap;
  return (
    <div
      ref={ref}
      className={cx(className, 'relative')}
      style={{ height: rows * step - geo.gap }}
      onFocus={onFocus}
    >
      {drawn.map((index) => (
        <Row
          key={index}
          index={index}
          y={index * step}
          items={items}
          cols={cols}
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
  // По отдельности: вызов `props.render(…)` компилятор считает зависимостью от всех `props`, и
  // ряд, сменивший только место, рисовал бы все свои карточки заново.
  const { items, cols, keyOf, render } = props;
  const from = props.index * cols;
  return (
    <div
      data-row={props.index}
      className={cx(props.className, 'absolute inset-x-0 top-0')}
      style={{ transform: `translateY(${props.y}px)` }}
    >
      {items.slice(from, from + cols).map((item) => (
        <Fragment key={keyOf(item)}>{render(item)}</Fragment>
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
