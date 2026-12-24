import { ArrowDownUp, Check } from 'lucide-react';
import { useEffect, useRef, type KeyboardEvent, type RefObject } from 'react';
import { useCatalogPlace } from '../../app/context';
import { KIND_FILTERS, statusInfo } from '../../shared/domain/labels';
import {
  listOf,
  orderOf,
  pickKind,
  refineOf,
  tagOf,
  withRefine,
  type CatalogPlace,
} from '../../shared/domain/place';
import {
  isRefined,
  NO_REFINE,
  ORDERS,
  type Chip,
  type ChipGroup,
} from '../../shared/domain/refine';
import type { KindFilter } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { Dropdown } from './Dropdown';
import { PlaceLink } from './PlaceLink';
import { ListTitle } from './ListTitle';

/** The order's button, a word on the types' line: lit from inside while its menu is open. */
const orderClass = (open: boolean) =>
  cx(
    '-mr-3 inline-flex h-[34px] items-center gap-2 rounded-[9px] px-3 text-[15px] font-semibold whitespace-nowrap active:scale-[0.97] motion-safe:transition-transform',
    open
      ? 'bg-mauve-800 text-mauve-50'
      : 'text-mauve-300 hover:bg-mauve-900 hover:text-mauve-100',
  );

/**
 * A quiet word after the chips: «Сбросить». On a wide screen its padding hangs over the
 * page's edge, as the order's does: the films' whole row has room with it at 1440 px.
 */
const RESET =
  'inline-flex h-10 flex-none items-center rounded-full px-3 text-[15px] font-semibold whitespace-nowrap text-mauve-400 hover:bg-mauve-900 hover:text-mauve-50 active:scale-[0.97] motion-safe:transition-transform lg:-mr-3';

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

/** What is on the page of a part of the head: a filter the row goes without is no stop. */
const stops = (el: Element | null, what: string) =>
  [...(el?.querySelectorAll<HTMLElement>(what) ?? [])].filter(
    (stop) => stop.getClientRects().length > 0,
  );

/** The stops as the rows they stand in: a row that wraps is as many as it has lines. */
function lines(all: readonly HTMLElement[]) {
  const rows: HTMLElement[][] = [];
  let top: number | undefined;
  for (const el of all) {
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
function KindSwitch(props: {
  here: CatalogPlace;
  counts: Record<KindFilter, number>;
}) {
  const { here } = props;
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
            to={pickKind(here, kd)}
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
function OrderMenu(props: { here: CatalogPlace }) {
  const { here } = props;
  const order = orderOf(here);
  return (
    <Dropdown
      name="Порядок"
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
      {ORDERS.map(([o, name]) => (
        <PlaceLink
          key={o}
          to={withRefine(here, refineOf(here), o)}
          current={o === order}
          className="flex h-10 flex-none items-center gap-3 rounded-[9px] px-3 text-[15px] font-semibold whitespace-nowrap text-mauve-200 hover:bg-mauve-800 active:scale-[0.98] current:text-accent motion-safe:transition-transform"
        >
          <span className="flex-1">{name}</span>
          {o === order && (
            <Check size={16} strokeWidth={2.2} aria-hidden="true" />
          )}
        </PlaceLink>
      ))}
    </Dropdown>
  );
}

/** A choice: a link to the list with it, or without it; nothing to press when it leaves nothing. */
function ChipLink(props: { here: CatalogPlace; chip: Chip }) {
  const { chip } = props;
  if (!chip.count && !chip.selected) {
    return <span className={cx(CHIP, CHIP_EMPTY)}>{chip.label}</span>;
  }
  return (
    <PlaceLink
      to={withRefine(props.here, chip.next)}
      current={chip.selected}
      className={cx(CHIP, CHIP_LIVE)}
    >
      {chip.label}
    </PlaceLink>
  );
}

/**
 * The filters: one row of chips on the page itself, the chips of a filter close together;
 * after them «Сбросить», while something is chosen: the list with no filters, its type and
 * order as they are. A wide screen wraps what the row has no room for. A filter it can go
 * without (`spare`: «На реальных событиях») is there from the page's width of a 1440 px
 * screen, where the films' row has room for it, or when it is chosen. A phone scrolls the
 * row sideways, every filter in it.
 */
function Filters({
  ref,
  here,
  groups,
}: {
  ref: RefObject<HTMLDivElement | null>;
  here: CatalogPlace;
  groups: readonly ChipGroup[];
}) {
  return (
    <div
      ref={ref}
      role="group"
      aria-label="Фильтры"
      className="-mx-4 -mt-1 mb-4 flex items-center gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] lg:mx-0 lg:mt-0 lg:mb-5 lg:flex-wrap lg:overflow-visible lg:p-0"
    >
      {groups.map((group) => (
        <div
          key={group.key}
          role="group"
          aria-label={group.label}
          className={cx(
            'flex flex-none gap-0.5',
            group.spare &&
              !group.chips.some((chip) => chip.selected) &&
              'lg:@max-[1144px]:hidden',
          )}
        >
          {group.chips.map((chip) => (
            <ChipLink key={chip.key} here={here} chip={chip} />
          ))}
        </div>
      ))}
      {isRefined(refineOf(here)) && (
        <PlaceLink to={withRefine(here, NO_REFINE)} className={RESET}>
          Сбросить
        </PlaceLink>
      )}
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
  const title = useRef<HTMLDivElement>(null);
  const types = useRef<HTMLDivElement>(null);
  const tools = useRef<HTMLDivElement>(null);
  const filters = useRef<HTMLDivElement>(null);
  // A remote walks by where things stand, and with the focus lost it starts from the top of
  // the page. A choice taken off under the focus is gone with it («Сбросить», once pressed):
  // the first choice of the filters takes the focus.
  const chosen = Object.keys(refineOf(here)).length;
  const was = useRef(chosen);
  useEffect(() => {
    const active = document.activeElement;
    if (chosen < was.current && (!active || active === document.body)) {
      stops(filters.current, 'a')[0]?.focus();
    }
    was.current = chosen;
  }, [chosen]);
  const onKeyDown = (e: KeyboardEvent) =>
    walk(e, [
      // «⋯» своего списка; у поля и вопроса на его месте — их кнопки.
      ...lines(stops(title.current, 'button')),
      // The order's button alone: the links of its open menu hang under it.
      [...stops(types.current, 'a'), ...stops(tools.current, 'button')],
      // The chips, then «Сбросить».
      ...lines(stops(filters.current, 'a')),
    ]);
  return (
    <>
      <div onKeyDown={onKeyDown}>
        <div ref={title}>
          <ListTitle
            tag={tagOf(here)}
            name={statusInfo(here.view.st).name}
            count={props.count}
            className={cx(
              listOf(here) !== null && props.count > 0 && 'hidden lg:block',
            )}
          />
        </div>
        <div className="mb-3.5 flex flex-wrap items-stretch lg:flex-nowrap">
          {/* The room at the sides is for the focus' ring: a row that scrolls cuts it. */}
          <div
            ref={types}
            className="-mx-4 w-[calc(100%+2rem)] flex-none overflow-x-auto px-4 [scrollbar-width:none] lg:-mx-3 lg:w-auto lg:min-w-0 lg:flex-1 lg:px-3"
          >
            <KindSwitch here={here} counts={props.kinds} />
          </div>
          <div
            ref={tools}
            className="ml-auto flex flex-none items-center pt-2 lg:border-b lg:border-mauve-800 lg:pt-0"
          >
            <OrderMenu here={here} />
          </div>
        </div>
        {groups.length > 0 && (
          <Filters ref={filters} here={here} groups={groups} />
        )}
      </div>
    </>
  );
}
