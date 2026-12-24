import { cx } from '../lib/cx';

/**
 * The looks of {@link Tabs2}, in the order of the mockups (1–8):
 * - `line` — words on a hairline, a coral line under the chosen one;
 * - `title` — headings in the logo's type, the chosen count coral, as a place's title;
 * - `pill` — separate pills, the chosen one light with dark text;
 * - `coral` — coral text on a coral haze, as the chosen type of the catalog;
 * - `trough` — one dark ground without a frame, the chosen button raised;
 * - `dot` — words alone, a coral dot under the chosen one;
 * - `badge` — the count in a plate, coral at the chosen tab;
 * - `folder` — the chosen tab cut out of a hairline, as a tab of a card index.
 */
export type Tabs2Variant =
  | 'line'
  | 'title'
  | 'pill'
  | 'coral'
  | 'trough'
  | 'dot'
  | 'badge'
  | 'folder';

export interface Tabs2Item {
  key: string;
  name: string;
  /** How many titles the tab holds; none — the name alone. */
  count?: number;
}

interface Look {
  /** The row of tabs. */
  list: string;
  /** A tab; the chosen one is `aria-selected`. */
  tab: string;
  /** The count beside the name; the tab is its `group`. */
  count: string;
}

const COUNT = 'font-medium text-mauve-500';

const LOOKS: Record<Tabs2Variant, Look> = {
  line: {
    list: 'flex gap-[26px] shadow-[inset_0_-1px_var(--color-mauve-800)]',
    tab: 'h-11 text-[15px] font-semibold text-mauve-400 not-aria-selected:hover:text-mauve-200 aria-selected:text-mauve-50 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:scale-x-40 after:rounded-t-sm after:bg-accent after:opacity-0 after:duration-200 motion-safe:after:transition aria-selected:after:scale-x-100 aria-selected:after:opacity-100',
    count: cx(COUNT, 'group-aria-selected:text-mauve-300'),
  },
  title: {
    list: 'inline-flex items-baseline gap-5 lg:gap-6',
    tab: 'h-[34px] font-display text-lg leading-[1.05] font-bold tracking-[-0.01em] text-mauve-700 not-aria-selected:hover:text-mauve-500 aria-selected:text-mauve-50 lg:h-10 lg:text-xl',
    count: 'text-mauve-800 group-aria-selected:text-accent',
  },
  pill: {
    list: 'inline-flex gap-1.5',
    tab: 'h-9 rounded-full bg-mauve-900 px-[15px] text-sm font-semibold text-mauve-300 not-aria-selected:hover:bg-mauve-800 not-aria-selected:hover:text-mauve-100 aria-selected:bg-mauve-100 aria-selected:text-mauve-950',
    count: cx(COUNT, 'group-aria-selected:text-mauve-600'),
  },
  coral: {
    list: 'inline-flex gap-1',
    tab: 'h-[34px] rounded-[10px] px-3 text-sm font-semibold text-mauve-400 not-aria-selected:hover:bg-mauve-900 not-aria-selected:hover:text-mauve-200 aria-selected:bg-accent/20 aria-selected:text-accent',
    count: cx(COUNT, 'group-aria-selected:text-accent/75'),
  },
  trough: {
    list: 'inline-flex gap-0.5 rounded-full bg-mauve-900 p-[3px]',
    tab: 'h-[34px] rounded-full px-[15px] text-sm font-semibold text-mauve-400 not-aria-selected:hover:text-mauve-100 aria-selected:bg-mauve-700 aria-selected:text-mauve-50 aria-selected:shadow-[0_1px_2px_rgb(0_0_0/0.4),inset_0_1px_0_rgb(255_255_255/0.06)]',
    count: cx(COUNT, 'group-aria-selected:text-mauve-300'),
  },
  dot: {
    list: 'inline-flex gap-[26px]',
    tab: 'h-11 pb-2 text-[15px] font-semibold text-mauve-500 not-aria-selected:hover:text-mauve-300 aria-selected:text-mauve-50 after:absolute after:bottom-0.5 after:left-1/2 after:-ml-[2.5px] after:size-[5px] after:-translate-y-1 after:rounded-full after:bg-accent after:opacity-0 after:duration-200 motion-safe:after:transition aria-selected:after:translate-y-0 aria-selected:after:opacity-100',
    count: 'font-medium text-mauve-600 group-aria-selected:text-mauve-400',
  },
  badge: {
    list: 'inline-flex gap-[22px]',
    tab: 'h-9 text-[15px] font-semibold text-mauve-400 not-aria-selected:hover:text-mauve-200 aria-selected:text-mauve-50',
    count:
      'inline-flex h-5 min-w-6 items-center justify-center rounded-md bg-mauve-800 px-1.5 text-xs font-semibold text-mauve-300 group-aria-selected:bg-accent group-aria-selected:text-mauve-950',
  },
  folder: {
    list: 'flex gap-0.5 shadow-[inset_0_-1px_var(--color-mauve-800)]',
    // The chosen tab hides the hairline under itself with the page's own ground.
    tab: 'h-[42px] rounded-t-xl border border-b-0 border-transparent px-3 text-sm font-semibold text-mauve-400 not-aria-selected:hover:text-mauve-200 aria-selected:border-mauve-800 aria-selected:bg-mauve-950 aria-selected:text-mauve-50 lg:px-4',
    count: cx(COUNT, 'group-aria-selected:text-mauve-300'),
  },
};

/**
 * Tabs, the second version: a trial of eight looks, one component. Real tabs for a screen
 * reader (`tablist`, `tab`, `aria-controls` → `${idPrefix}-panel`, which the caller draws);
 * no own arrow keys: a remote moves between them.
 *
 * The row does not scroll by itself: where the tabs may not fit, the caller wraps it in
 * `max-w-full overflow-x-auto`. `line` and `folder` draw their hairline as wide as the row:
 * `className="flex-1"` (or a wrapper with it) carries the line to the end of the place.
 */
export function Tabs2(props: {
  variant: Tabs2Variant;
  idPrefix: string;
  /** What the tabs choose, for a screen reader: «Профессии». */
  label: string;
  tabs: readonly Tabs2Item[];
  value: string;
  onChange(key: string): void;
  className?: string;
}) {
  const look = LOOKS[props.variant];
  return (
    <div
      role="tablist"
      aria-label={props.label}
      className={cx(look.list, props.className)}
    >
      {props.tabs.map((t) => (
        <button
          key={t.key}
          id={`${props.idPrefix}-tab-${t.key}`}
          type="button"
          role="tab"
          aria-selected={t.key === props.value}
          aria-controls={`${props.idPrefix}-panel`}
          onClick={() => props.onChange(t.key)}
          className={cx(
            'group relative inline-flex flex-none items-center gap-2 whitespace-nowrap active:scale-[0.97] motion-safe:transition-transform',
            look.tab,
          )}
        >
          {t.name}
          {t.count !== undefined && (
            <>
              {' '}
              <i className={cx('not-italic', look.count)}>{t.count}</i>
            </>
          )}
        </button>
      ))}
    </div>
  );
}
