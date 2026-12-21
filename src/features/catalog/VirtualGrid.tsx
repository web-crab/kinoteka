import {
  defaultRangeExtractor,
  useVirtualizer,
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
 * Rows drawn beyond each edge of the screen: the remote's next row is there already. One is
 * enough: a scroll draws the rows it brings in before its frame is painted.
 */
const OVERSCAN = 1;

/** How a grid is laid out at its width: every card of a row is as tall as the others. */
interface Geometry {
  cols: number;
  /** A row's height: a card, its title and the line under it on one line each. */
  row: number;
  /** The gap between rows. */
  gap: number;
}

/**
 * The last layout of a grid at each width of the screen, by its scroller: a list drawn
 * again (back to a step of history, another list) is at its true height at once, before
 * the router or the window gives it its scroll back.
 */
const known = new Map<string, Geometry>();
/** A first guess, put right before the first paint. */
const GUESS: Geometry = { cols: 5, row: 400, gap: 20 };

interface Props<T> {
  items: readonly T[];
  keyOf(item: T): string;
  /** The classes of the grid: its columns and gaps; every row has them. */
  className: string;
  /** The item whose row stays drawn wherever the page is: the address's target. */
  keep?: string;
  /** The grid scrolls in a window's panel, not with the page. */
  inWindow?: boolean;
  render(item: T): ReactNode;
}

/**
 * A long grid of cards that draws only the rows near the screen: a list of a few hundred
 * titles opens as fast as a screenful (the TV pays for every card: React, styles, layout).
 * The columns and gaps are the grid's own (`className`), read from the browser; the rows lie
 * one over another in a box of the grid's full height, so the page scrolls as before and the
 * router puts it back where it was. The focused card's row stays drawn (the remote never
 * loses the focus), and so does the row of `keep`. Without a layout (jsdom) every item is
 * drawn in one grid.
 */
export function VirtualGrid<T>(props: Props<T>) {
  return props.inWindow ? <PanelGrid {...props} /> : <PageGrid {...props} />;
}

// The virtualizer keeps its state in a mutable object, which the React Compiler would
// cache as if it never changed: what reads it is left alone ('use no memo'). The rows are
// memoized by hand (`Row`): a scroll draws no card again.

function PageGrid<T>(props: Props<T>) {
  'use no memo';
  const ref = useRef<HTMLDivElement>(null);
  const { geo, cols, onFocus, options } = useGridLayout(props, ref, 'page');
  const virtualizer = useWindowVirtualizer(options);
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

function PanelGrid<T>(props: Props<T>) {
  'use no memo';
  const ref = useRef<HTMLDivElement>(null);
  const { geo, cols, onFocus, options } = useGridLayout(props, ref, 'window');
  // eslint-disable-next-line react-hooks/incompatible-library -- not compiled: see above
  const virtualizer = useVirtualizer({
    ...options,
    getScrollElement: () => ref.current?.closest('.window') ?? null,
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

/** Where the grid starts in its scroller: the page, or the window's panel. */
function topOf(el: HTMLElement): number {
  const panel = el.closest('.window');
  const top = el.getBoundingClientRect().top;
  return panel
    ? top - panel.getBoundingClientRect().top + panel.scrollTop
    : top + window.scrollY;
}

const near = (a: number, b: number) => Math.abs(a - b) < 0.5;

function useGridLayout<T>(
  props: Props<T>,
  ref: RefObject<HTMLDivElement | null>,
  scroller: 'page' | 'window',
) {
  const { items, keyOf, keep } = props;
  const width = typeof window === 'undefined' ? 0 : window.innerWidth;
  const id = `${scroller}:${width}`;
  // null: no layout (jsdom: no ResizeObserver either): every item in one grid.
  const [geo, setGeo] = useState<Geometry | null>(() =>
    typeof ResizeObserver === 'undefined' ? null : (known.get(id) ?? GUESS),
  );
  const [top, setTop] = useState(0);
  // The focused card: its row stays drawn, or the focus would fall to the page.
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
    // A row drawn with other columns wraps: its height says nothing; the next pass does.
    const height = el.firstElementChild?.getBoundingClientRect().height;
    const next: Geometry = {
      cols,
      row: height && cols === was.cols ? height : was.row,
      gap: Number.parseFloat(style.rowGap) || 0,
    };
    known.set(`${scroller}:${window.innerWidth}`, next);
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

  // Before the paint: a new list, a new layout; then whatever changes size. Not on every
  // scroll: each measure lays the page out.
  useLayoutEffect(() => measure(), [items, geo]);
  // The grid's width (a turned phone, a resized window) and what it scrolls in growing (a
  // block above it loaded); a font come late changes a row's height. Nothing that comes
  // and goes with the rows: a scroll measures nothing.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    const panel = el.closest('.window');
    for (const scrolled of panel
      ? panel.children
      : [document.documentElement]) {
      ro.observe(scrolled);
    }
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
      // The rows' height: a new one moves every row below.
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
    virtualizer: Virtualizer<Window, Element> | Virtualizer<Element, Element>;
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

/** One row of the grid, at its place in the box: drawn again only when it changes. */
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
