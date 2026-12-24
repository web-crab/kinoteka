import { ArrowDownUp, Check } from 'lucide-react';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import { useCatalogPlace } from '../../app/context';
import { tagLabel } from '../../shared/domain/filters';
import { KIND_FILTERS, statusInfo } from '../../shared/domain/labels';
import {
  listOf,
  orderOf,
  refineOf,
  tagOf,
  withRefine,
  type CatalogPlace,
} from '../../shared/domain/place';
import {
  NO_REFINE,
  ORDERS,
  type Chip,
  type ChipGroup,
} from '../../shared/domain/refine';
import type { KindFilter } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { Dropdown } from './Dropdown';
import { PlaceLink } from './PlaceLink';
import { PlaceTitle } from './PlaceTitle';

/** The order's button, a word on the types' line: lit from inside while its menu is open. */
const orderClass = (open: boolean) =>
  cx(
    '-mr-3 inline-flex h-[34px] items-center gap-2 rounded-[9px] px-3 text-[15px] font-semibold whitespace-nowrap active:scale-[0.97] motion-safe:transition-transform',
    open
      ? 'bg-mauve-800 text-mauve-50'
      : 'text-mauve-300 hover:bg-mauve-900 hover:text-mauve-100',
  );

/** A quiet word after the chips: «Сбросить». */
const QUIET =
  'h-10 flex-none items-center rounded-full px-3 text-[15px] font-semibold whitespace-nowrap text-mauve-400';

/**
 * A choice of the filters. The chips of a group stand close, their inner corners cut and
 * the group's two ends round, so a group reads as one thing and a chip alone is a pill;
 * the chosen one is light and keeps the shape of its place.
 */
const CHIP =
  'inline-flex h-10 flex-none items-center rounded-[7px] px-3 text-[15px] font-semibold whitespace-nowrap first:rounded-l-full first:pl-3.5 last:rounded-r-full last:pr-3.5';
const CHIP_LIVE =
  'bg-mauve-900 text-mauve-100 hover:bg-mauve-800 active:scale-[0.97] current:bg-mauve-100 current:text-mauve-950 motion-safe:transition-transform';
/** A choice that would leave nothing: an outline, nothing to press. */
const CHIP_EMPTY = 'border border-mauve-800 text-mauve-500';

/**
 * The remote's arrows over the head, its rows: the types with the order, then the filters
 * (two rows of them where a narrow window wraps the chips). The browser's spatial
 * navigation takes the nearest thing in the arrow's direction, and on a TV's wide screen
 * that is a card: → from the last type missed the order, ↓ from the order missed the
 * filters. Here ← and → walk a row, which ends at its right end; ↓ and ↑ go to the next
 * row, to its stop nearest by where it starts. Out of the rows (up, down from the filters,
 * left of a row) the browser decides.
 */
function walk(e: KeyboardEvent, rows: readonly HTMLElement[][]) {
  // An open menu walks itself: its ↓ is not the row's.
  if (e.defaultPrevented) return;
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  const at = document.activeElement;
  if (!(at instanceof HTMLElement)) return;
  const y = rows.findIndex((row) => row.includes(at));
  const row = rows[y];
  if (!row) return;
  const x = row.indexOf(at);
  const left = (el: HTMLElement) => el.getBoundingClientRect().left;
  const nearest = (next: HTMLElement[] | undefined) =>
    next?.reduce((a, b) =>
      Math.abs(left(b) - left(at)) < Math.abs(left(a) - left(at)) ? b : a,
    );
  let to: HTMLElement | undefined;
  if (e.key === 'ArrowRight') to = row[x + 1] ?? at;
  else if (e.key === 'ArrowLeft') to = row[x - 1];
  else if (e.key === 'ArrowUp') to = nearest(rows[y - 1]);
  else if (e.key === 'ArrowDown') to = nearest(rows[y + 1]);
  if (!to) return;
  e.preventDefault();
  to.focus();
}

/** What the list is called: its tag, its list, or the whole catalog. */
function nameOf(place: CatalogPlace): string {
  const tag = tagOf(place);
  if (tag !== null) return tagLabel(tag);
  const list = listOf(place);
  return list ? statusInfo(list).name : 'Вся кинотека';
}

/** The stops as the rows they stand in: a row that wraps is as many as it has lines. */
function lines(stops: readonly HTMLElement[]) {
  const rows: HTMLElement[][] = [];
  let top: number | undefined;
  for (const el of stops) {
    const y = Math.round(el.getBoundingClientRect().top);
    if (y !== top) rows.push([]);
    top = y;
    rows.at(-1)?.push(el);
  }
  return rows;
}
/**
 * The type as words on a hairline, each with how many titles it would show; a coral line
 * under the chosen one, on the hairline. A link to another type is this place with that
 * type: the address takes the filters it has. A word has no padding, so the focus' ring is
 * drawn wider than it (`before`): the site's own would touch the letters.
 */
function KindSwitch(props: { counts: Record<KindFilter, number> }) {
  const here = useCatalogPlace();
  return (
    <div
      role="group"
      aria-label="Тип"
      className="flex w-max min-w-full gap-6 border-b border-mauve-800"
    >
      {KIND_FILTERS.map(([kd, name]) => {
        const on = here.view.kd === kd;
        return (
          <PlaceLink
            key={kd}
            to={{ ...here, view: { ...here.view, kd } }}
            current={on}
            className={cx(
              'relative -mb-px inline-flex h-12 flex-none items-center text-[15px] font-semibold whitespace-nowrap outline-none before:pointer-events-none before:absolute before:-inset-x-2.5 before:inset-y-1.5 before:rounded-[9px] focus-visible:before:ring-2 focus-visible:before:ring-accent active:scale-[0.97] motion-safe:transition-transform',
              on
                ? 'text-mauve-50 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-accent'
                : 'text-mauve-400 hover:text-mauve-100',
            )}
          >
            {/* One run of text: the count stands on the name's line. */}
            <span>
              {name}{' '}
              <i
                className={cx(
                  'ml-0.5 text-[13px] not-italic',
                  on ? 'text-mauve-400' : 'text-mauve-500',
                )}
              >
                {props.counts[kd]}
              </i>
            </span>
          </PlaceLink>
        );
      })}
    </div>
  );
}

/** The order of the list, in the address. */
function OrderMenu() {
  const here = useCatalogPlace();
  const order = orderOf(here);
  return (
    <Dropdown
      name="Порядок"
      right
      label={
        <>
          <ArrowDownUp
            size={16}
            strokeWidth={2.2}
            aria-hidden="true"
            className="flex-none text-mauve-400"
          />
          {ORDERS.find(([o]) => o === order)?.[1]}
        </>
      }
      className={orderClass}
    >
      {(close) =>
        ORDERS.map(([o, name]) => (
          <span key={o} className="contents" onClick={close}>
            <PlaceLink
              to={withRefine(here, refineOf(here), o)}
              current={o === order}
              className="flex h-10 flex-none items-center gap-3 rounded-[9px] px-3 text-[15px] font-semibold whitespace-nowrap text-mauve-200 hover:bg-mauve-800 active:scale-[0.98] current:text-accent motion-safe:transition-transform"
            >
              <span className="flex-1">{name}</span>
              {o === order && (
                <Check size={16} strokeWidth={2.2} aria-hidden="true" />
              )}
            </PlaceLink>
          </span>
        ))
      }
    </Dropdown>
  );
}

/** A choice: a link to the list with it, or without it; nothing to press when it leaves nothing. */
function ChipLink(props: { chip: Chip }) {
  const here = useCatalogPlace();
  const { chip } = props;
  if (!chip.count && !chip.selected) {
    return <span className={cx(CHIP, CHIP_EMPTY)}>{chip.label}</span>;
  }
  return (
    <PlaceLink
      to={withRefine(here, chip.next)}
      current={chip.selected}
      className={cx(CHIP, CHIP_LIVE)}
    >
      {chip.label}
    </PlaceLink>
  );
}

/**
 * «Сбросить», after the chips: the list with no filters, its type and order as they are.
 * With nothing chosen a wide screen still lays it out, aside, to know the room it will
 * take (`useFit`).
 */
function Reset(props: { chosen: boolean }) {
  const here = useCatalogPlace();
  if (!props.chosen) {
    return (
      <span
        aria-hidden="true"
        className={cx(QUIET, 'invisible absolute top-0 left-0 hidden lg:flex')}
      >
        Сбросить
      </span>
    );
  }
  return (
    <PlaceLink
      to={withRefine(here, NO_REFINE)}
      className={cx(
        QUIET,
        'inline-flex hover:bg-mauve-900 hover:text-mauve-50 active:scale-[0.97] motion-safe:transition-transform',
      )}
    >
      Сбросить
    </PlaceLink>
  );
}

/**
 * One row where it can be. A wide screen that has no room for the whole row puts away the
 * groups it can go without (`spare`: «На реальных событиях»), unless one is chosen; what
 * still does not fit goes to a second line. A row that scrolls sideways (a phone) shows
 * them all. «Сбросить» has its room whether it is there or not: a choice made must not
 * push a group out. Put away, a group is still laid out (`data-off`: out of the row, not
 * seen, no stop of the focus), so its width is known when there is room again. `what` is
 * the row's content: it is fitted again when that changes.
 */
function useFit(row: RefObject<HTMLDivElement | null>, what: string) {
  useLayoutEffect(() => {
    const el = row.current;
    // jsdom lays nothing out: every group is there.
    if (!el || typeof ResizeObserver === 'undefined') return;
    const fit = () => {
      const style = getComputedStyle(el);
      const gap = parseFloat(style.columnGap) || 0;
      const groups = [...el.children].filter(
        (child): child is HTMLElement =>
          child instanceof HTMLElement && child.role === 'group',
      );
      const reset = [...el.children].find((child) => child.role !== 'group');
      const room =
        el.clientWidth -
        (reset instanceof HTMLElement ? reset.offsetWidth + gap : 0);
      let width =
        groups.reduce((n, g) => n + g.offsetWidth, 0) +
        gap * (groups.length - 1);
      for (const g of groups.reverse()) {
        const off =
          style.overflowX === 'visible' &&
          width > room &&
          g.hasAttribute('data-spare') &&
          !g.querySelector('[aria-current]');
        g.toggleAttribute('data-off', off);
        if (off) width -= g.offsetWidth + gap;
      }
    };
    fit();
    // The page's width, and the chips' own when the font comes.
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    for (const child of el.children) observer.observe(child);
    return () => observer.disconnect();
  }, [row, what]);
}

/**
 * The filters: one row of chips on the page itself, a group one choice is made of close
 * together, «Сбросить» after them. A phone scrolls the row sideways.
 */
function Filters({
  ref,
  onKeyDown,
  groups,
  chosen,
}: {
  ref: RefObject<HTMLDivElement | null>;
  onKeyDown: (e: KeyboardEvent) => void;
  groups: readonly ChipGroup[];
  chosen: boolean;
}) {
  useFit(
    ref,
    groups
      .map((g) => g.key + g.chips.map((c) => (c.selected ? '+' : '-')).join(''))
      .join(' '),
  );
  return (
    <div
      ref={ref}
      onKeyDown={onKeyDown}
      role="group"
      aria-label="Фильтры"
      className="relative -mx-4 -mt-1 mb-4 flex items-center gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] lg:mx-0 lg:mt-0 lg:mb-5 lg:flex-wrap lg:overflow-visible lg:p-0"
    >
      {groups.map((group) => (
        <div
          key={group.key}
          role="group"
          aria-label={group.label}
          data-spare={group.spare || undefined}
          className="flex flex-none gap-0.5 data-off:invisible data-off:absolute data-off:top-0 data-off:left-0"
        >
          {group.chips.map((chip) => (
            <ChipLink key={chip.key} chip={chip} />
          ))}
        </div>
      ))}
      <Reset chosen={chosen} />
    </div>
  );
}

/**
 * Over a list's grid: its title with how many titles the list holds (neither the type nor
 * the filters change it), under it the types as words on a hairline and, at its right end,
 * the order; then the filters, one row of chips, always there. They are a type's own:
 * every type at once («Всё») has the two that fit any title. On a phone the bottom bar
 * names a plain list, so its title shows only at 0, where an empty page needs it to say
 * why; a tag's list is named here alone.
 */
export function ListHead(props: {
  count: number;
  kinds: Record<KindFilter, number>;
  /** The chips of the list's type, in the order of their row. */
  groups: readonly ChipGroup[];
}) {
  const here = useCatalogPlace();
  const { groups } = props;
  const chosen = groups.reduce(
    (n, g) => n + g.chips.filter((c) => c.selected).length,
    0,
  );
  // A remote walks by where things stand, and with the focus lost it starts from the top of
  // the page. A choice taken off under the focus is gone with it («Сбросить», once pressed):
  // the first choice of the filters takes the focus.
  const filters = useRef<HTMLDivElement>(null);
  const was = useRef(chosen);
  useEffect(() => {
    const active = document.activeElement;
    if (chosen < was.current && (!active || active === document.body)) {
      filters.current
        ?.querySelector<HTMLElement>(':scope > :not([data-off]) a')
        ?.focus();
    }
    was.current = chosen;
  }, [chosen]);
  const types = useRef<HTMLDivElement>(null);
  const tools = useRef<HTMLDivElement>(null);
  const onKeyDown = (e: KeyboardEvent) => {
    const stops = (el: Element | null, what: string) => [
      ...(el?.querySelectorAll<HTMLElement>(what) ?? []),
    ];
    const rows = [
      // The order's button alone: the links of its open menu hang under it.
      [...stops(types.current, 'a'), ...stops(tools.current, 'button')],
      // The chips of the groups that are there (`useFit`), then «Сбросить».
      ...lines(
        stops(filters.current, ':scope > :not([data-off]) a, :scope > a'),
      ),
    ];
    walk(
      e,
      rows.filter((row) => row.length > 0),
    );
  };
  const plain = listOf(here) !== null;
  return (
    <>
      <PlaceTitle
        name={nameOf(here)}
        count={props.count}
        className={cx(plain && props.count > 0 && 'hidden lg:block')}
      />
      <div
        className="mb-3.5 flex flex-wrap items-stretch lg:flex-nowrap"
        onKeyDown={onKeyDown}
      >
        {/* The room at the sides is for the focus' ring: a row that scrolls cuts it. */}
        <div
          ref={types}
          className="-mx-4 w-[calc(100%+2rem)] flex-none overflow-x-auto px-4 [scrollbar-width:none] lg:-mx-3 lg:w-auto lg:min-w-0 lg:flex-1 lg:px-3"
        >
          <KindSwitch counts={props.kinds} />
        </div>
        <div
          ref={tools}
          className="ml-auto flex flex-none items-center pt-2 lg:border-b lg:border-mauve-800 lg:pt-0"
        >
          <OrderMenu />
        </div>
      </div>
      {groups.length > 0 && (
        <Filters
          ref={filters}
          onKeyDown={onKeyDown}
          groups={groups}
          chosen={chosen > 0}
        />
      )}
    </>
  );
}
