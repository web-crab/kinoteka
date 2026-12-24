import { ArrowDownUp, Check } from 'lucide-react';
import { useEffect, useRef, type KeyboardEvent, type Ref } from 'react';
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
import { PLATE, segmentClass } from '../../shared/ui/buttonClass';
import { Dropdown } from './Dropdown';
import { PlaceLink } from './PlaceLink';
import { PlaceTitle } from './PlaceTitle';

/** A button on a plate of its own: lit from inside while what it opens is open, as a chosen type. */
const onPlate = (open: boolean) =>
  segmentClass(open, cx('gap-2', open && 'bg-mauve-800'));

/** A quiet word among the buttons: «Сбросить». */
const QUIET =
  'inline-flex h-8 flex-none items-center rounded-[10px] px-3 text-sm font-semibold whitespace-nowrap text-mauve-400 hover:bg-mauve-900 hover:text-mauve-50 active:scale-[0.97] motion-safe:transition-transform';

/** A choice of the filters: a pill on the page itself, light when chosen. */
const CHIP =
  'inline-flex h-8 flex-none items-center rounded-full bg-mauve-900 px-3.5 text-sm font-semibold whitespace-nowrap text-mauve-100';
const CHIP_LIVE =
  'hover:bg-mauve-800 active:scale-[0.97] current:bg-mauve-100 current:text-mauve-950 motion-safe:transition-transform';

/**
 * The remote's arrows over the head, a grid of rows: the types with the order, then the
 * rows of the filters. The browser's spatial navigation takes the nearest thing in the
 * arrow's direction, and on a TV's wide screen that is a card: → from the last type missed
 * the order, ↓ from a type missed the filters, ↓ in them skipped a row whose choices stand
 * aside. Here ← and → walk a row, which ends at its right end; ↓ and ↑ go to the next row,
 * to its stop nearest by where it starts. Out of the grid (up, down from the last row, left
 * of a row) the browser decides.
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

/**
 * The type as a switch on a plate, each with how many titles it would show. A link to
 * another type is this place with that type: the address takes the filters it has.
 */
function KindSwitch(props: { counts: Record<KindFilter, number> }) {
  const here = useCatalogPlace();
  return (
    <div
      role="group"
      aria-label="Тип"
      className={cx(PLATE, 'inline-flex flex-none')}
    >
      {KIND_FILTERS.map(([kd, name]) => {
        const on = here.view.kd === kd;
        return (
          <PlaceLink
            key={kd}
            to={{ ...here, view: { ...here.view, kd } }}
            current={on}
            className={segmentClass(
              on,
              cx('group gap-2 max-[480px]:text-[13px]', on && 'bg-mauve-800'),
            )}
          >
            {name}{' '}
            <i
              className={cx(
                'font-semibold not-italic',
                on
                  ? 'text-mauve-300'
                  : 'text-mauve-500 group-hover:text-mauve-400',
              )}
            >
              {props.counts[kd]}
            </i>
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
      frame={cx(PLATE, 'inline-flex')}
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
      className={onPlate}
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
    return <span className={cx(CHIP, 'opacity-35')}>{chip.label}</span>;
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

/** «Сбросить»: the list with no filters, its type and order as they are. */
function Reset(props: { className?: string }) {
  const here = useCatalogPlace();
  return (
    <PlaceLink
      to={withRefine(here, NO_REFINE)}
      className={cx(QUIET, props.className)}
    >
      Сбросить
    </PlaceLink>
  );
}

/**
 * The filters: a row of choices per group on the page itself, the group's name in capitals
 * before it, hairlines between the rows; «Сбросить» ends the last one.
 */
function Filters({
  ref,
  onKeyDown,
  groups,
  chosen,
}: {
  ref: Ref<HTMLDivElement>;
  onKeyDown: (e: KeyboardEvent) => void;
  groups: readonly ChipGroup[];
  chosen: boolean;
}) {
  return (
    <div
      ref={ref}
      onKeyDown={onKeyDown}
      role="group"
      aria-label="Фильтры"
      className="-mt-2 mb-5 border-b border-mauve-800"
    >
      {groups.map((group, i) => (
        <div
          key={group.key}
          role="group"
          aria-label={group.label}
          className="grid items-center gap-x-3 gap-y-2 border-t border-mauve-800 py-2 lg:grid-cols-[150px_minmax(0,1fr)]"
        >
          <p className="m-0 text-xs font-semibold tracking-[0.06em] text-mauve-400 uppercase">
            {group.label}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            {group.chips.map((chip) => (
              <ChipLink key={chip.key} chip={chip} />
            ))}
            {chosen && i === groups.length - 1 && <Reset className="ml-auto" />}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Over a list's grid: its title with how many titles the list holds (neither the type nor
 * the filters change it), under it the type as a switch and, at the right, the order; then
 * the filters, always open. They are a type's own: every type at once («Всё») has none. On
 * a phone the bottom bar names a plain list, so its title shows only at 0, where an empty
 * page needs it to say why; a tag's list is named here alone.
 */
export function ListHead(props: {
  count: number;
  kinds: Record<KindFilter, number>;
  /** The rows of the list's type; none for every type at once. */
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
      filters.current?.querySelector('a')?.focus();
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
      ...[...(filters.current?.children ?? [])].map((row) => stops(row, 'a')),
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
        className="mb-5 flex flex-wrap items-center gap-2"
        onKeyDown={onKeyDown}
      >
        <div
          ref={types}
          className="-mx-4 w-[calc(100%+2rem)] overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:w-auto lg:max-w-full lg:flex-none lg:px-0"
        >
          <KindSwitch counts={props.kinds} />
        </div>
        <div ref={tools} className="ml-auto flex-none">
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
