import { ArrowDownUp, Check, SlidersHorizontal, X } from 'lucide-react';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type Ref,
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
import { PLATE, segmentClass } from '../../shared/ui/buttonClass';
import { Dropdown } from './Dropdown';
import { PlaceLink } from './PlaceLink';
import { PlaceTitle } from './PlaceTitle';

/** A button on a plate of its own: lit from inside while what it opens is open, as a chosen type. */
const onPlate = (open: boolean) =>
  segmentClass(open, cx('gap-2', open && 'bg-mauve-800'));

/** A quiet word among the buttons: «Сбросить». */
const QUIET =
  'inline-flex h-[34px] flex-none items-center rounded-[10px] px-3 text-sm font-semibold whitespace-nowrap text-mauve-400 hover:bg-mauve-900 hover:text-mauve-50 active:scale-[0.97] motion-safe:transition-transform';

/** A choice of the filters: a pill on the page itself, light when chosen. */
const CHIP =
  'inline-flex h-9 flex-none items-center rounded-full bg-mauve-900 px-3.5 text-sm font-semibold whitespace-nowrap text-mauve-100';
const CHIP_LIVE =
  'hover:bg-mauve-800 active:scale-[0.97] current:bg-mauve-100 current:text-mauve-950 motion-safe:transition-transform';

/**
 * The remote's arrows over the head, a grid of rows: the types with the buttons, then the
 * rows of the open filters, or the labels of the chosen. The browser's spatial navigation
 * takes the nearest thing in the arrow's direction, and on a TV's wide screen that is a
 * card: → from the last type missed the buttons, ↓ from a type missed the filters, ↓ in
 * them skipped a row whose choices stand aside. Here ← and → walk a row, which ends at its
 * right end; ↓ and ↑ go to the next row, to its stop nearest by where it starts. Out of the
 * grid (up, down from the last row, left of a row) the browser decides.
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
 * The filters, open: a row of choices per group on the page itself, the group's name in
 * capitals before it, hairlines between the rows; «Сбросить» ends the last one.
 */
function FilterPanel({
  id,
  ref,
  onKeyDown,
  groups,
  chosen,
}: {
  id: string;
  ref: Ref<HTMLDivElement>;
  onKeyDown: (e: KeyboardEvent) => void;
  groups: readonly ChipGroup[];
  chosen: boolean;
}) {
  return (
    <div
      id={id}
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
          className="grid items-center gap-x-3 gap-y-2 border-t border-mauve-800 py-2.5 lg:grid-cols-[150px_minmax(0,1fr)]"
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

/** A chosen choice with its row: two rows may name a choice alike. */
interface PickedChip {
  id: string;
  chip: Chip;
}

/** The filters, closed: what is chosen, each to take off by itself, and «Сбросить». */
function Picked({
  ref,
  onKeyDown,
  chips,
}: {
  ref: Ref<HTMLDivElement>;
  onKeyDown: (e: KeyboardEvent) => void;
  chips: readonly PickedChip[];
}) {
  const here = useCatalogPlace();
  return (
    <div
      ref={ref}
      onKeyDown={onKeyDown}
      role="group"
      aria-label="Выбранные фильтры"
      className="-mt-2 mb-5 flex flex-wrap items-center gap-1.5"
    >
      {chips.map(({ id, chip }) => (
        <PlaceLink
          key={id}
          to={withRefine(here, chip.next)}
          className="inline-flex h-8 flex-none items-center gap-1.5 rounded-full bg-mauve-900/80 pr-2.5 pl-3 text-[13px] font-semibold whitespace-nowrap text-mauve-200 hover:bg-mauve-900 active:scale-[0.97] motion-safe:transition-transform"
        >
          {chip.label}
          <X
            size={13}
            strokeWidth={2.2}
            aria-hidden="true"
            className="flex-none text-mauve-500"
          />
        </PlaceLink>
      ))}
      <Reset />
    </div>
  );
}

/**
 * Over a list's grid: its title with how many titles the list holds (neither the type nor
 * the filters change it), under it the type as a switch and, at the right, the filters'
 * button and the order; then the filters when open, or what is chosen of them when closed.
 * The filters are a type's own: every type at once («Всё») has none, and no button. On a
 * phone the bottom bar names a plain list, so its title shows only at 0, where an empty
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
  const picked: PickedChip[] = groups.flatMap((g) =>
    g.chips
      .filter((c) => c.selected)
      .map((chip) => ({ id: `${g.key}:${chip.key}`, chip })),
  );
  // Closed at first, whatever the address chooses: the chosen ones stand under the row.
  // Then as left, from list to list and from type to type.
  const [open, setOpen] = useState(false);
  const panel = useId();
  // A remote walks by where things stand, and with the focus lost it starts from the top of
  // the page. Opened, the filters take the focus to their first choice: the button stands at
  // the right, the choices at the left, and ↓ from it would pass them by. A choice taken
  // off under the focus (a label, «Сбросить») is gone with it: the focus goes to the first
  // one left, or back to the button.
  const button = useRef<HTMLButtonElement>(null);
  const under = useRef<HTMLDivElement>(null);
  const was = useRef({ open, chosen: picked.length });
  useEffect(() => {
    const first = under.current?.querySelector('a');
    const active = document.activeElement;
    if (open && !was.current.open) first?.focus();
    else if (
      picked.length < was.current.chosen &&
      (!active || active === document.body)
    ) {
      (first ?? button.current)?.focus();
    }
    was.current = { open, chosen: picked.length };
  }, [open, picked.length]);
  const types = useRef<HTMLDivElement>(null);
  const tools = useRef<HTMLDivElement>(null);
  const onKeyDown = (e: KeyboardEvent) => {
    const stops = (el: Element | null, what: string) => [
      ...(el?.querySelectorAll<HTMLElement>(what) ?? []),
    ];
    const rows = [
      // The buttons alone at the right: the links of the order's open menu hang under it.
      [...stops(types.current, 'a'), ...stops(tools.current, 'button')],
      ...(open
        ? [...(under.current?.children ?? [])].map((row) => stops(row, 'a'))
        : [stops(under.current, 'a')]),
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
        <div
          ref={tools}
          className="flex w-full items-center gap-2 lg:ml-auto lg:w-auto lg:flex-none"
        >
          {groups.length > 0 && (
            <span className={cx(PLATE, 'inline-flex flex-none')}>
              <button
                ref={button}
                type="button"
                aria-expanded={open}
                aria-controls={panel}
                onClick={() => setOpen((o) => !o)}
                className={onPlate(open)}
              >
                <SlidersHorizontal
                  size={16}
                  strokeWidth={2.2}
                  aria-hidden="true"
                  className="flex-none text-mauve-400"
                />
                Фильтры
                {picked.length > 0 && (
                  <span className="inline-grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 text-xs font-extrabold text-mauve-950">
                    {picked.length}
                  </span>
                )}
              </button>
            </span>
          )}
          <span className="ml-auto lg:ml-0">
            <OrderMenu />
          </span>
        </div>
      </div>
      {groups.length > 0 &&
        (open ? (
          <FilterPanel
            id={panel}
            ref={under}
            onKeyDown={onKeyDown}
            groups={groups}
            chosen={picked.length > 0}
          />
        ) : (
          picked.length > 0 && (
            <Picked ref={under} onKeyDown={onKeyDown} chips={picked} />
          )
        ))}
    </>
  );
}
