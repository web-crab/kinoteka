import { ArrowDownUp, Check } from 'lucide-react';
import { useCatalogPlace } from '../../app/context';
import { KIND_FILTERS, statusInfo } from '../../shared/domain/labels';
import {
  listOf,
  orderOf,
  refineOf,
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
import { PlaceTitle } from './PlaceTitle';

/** A row of a menu: its name, then a count or a check. */
const MENU_ROW =
  'flex h-10 flex-none items-center gap-3 rounded-lg px-3 text-[15px] font-semibold whitespace-nowrap text-mauve-200 hover:bg-mauve-900 active:scale-[0.98] current:text-accent motion-safe:transition-transform';

/** A filter over the grid: a pill, lit when it narrows the list. */
const PILL =
  'inline-flex h-[34px] flex-none items-center gap-1.5 rounded-full border border-mauve-800 px-3 text-sm font-semibold whitespace-nowrap text-mauve-300 hover:bg-mauve-900 active:scale-[0.97] motion-safe:transition-transform';
const PILL_ON =
  'border-mauve-100 bg-mauve-100 text-mauve-950 hover:bg-mauve-200 current:border-mauve-100';

/** What the list is called: its list, a tag's own list of every list, or a list under tags. */
function nameOf(place: CatalogPlace): string {
  const { view } = place;
  const tags = view.nt ? 'Без тегов' : view.tg.join(', ');
  const list = listOf(place);
  if (!list) return tags || 'Вся кинотека';
  const name = statusInfo(list).name;
  return tags ? `${name} · ${tags}` : name;
}

/** The type as a segment by the title, each with how many titles it would show. */
function KindSegment(props: { counts: Record<KindFilter, number> }) {
  const here = useCatalogPlace();
  return (
    <div
      role="group"
      aria-label="Тип"
      className="flex flex-none gap-0.5 rounded-xl bg-mauve-900 p-0.5"
    >
      {KIND_FILTERS.map(([kd, name]) => (
        <PlaceLink
          key={kd}
          to={{ ...here, view: { ...here.view, kd } }}
          current={here.view.kd === kd}
          className="flex h-[30px] flex-none items-center gap-1.5 rounded-[10px] px-2.5 text-sm font-semibold whitespace-nowrap text-mauve-400 hover:text-mauve-100 active:scale-[0.97] current:bg-accent/20 current:text-accent motion-safe:transition-transform"
        >
          {name}{' '}
          <span className="text-[13px] opacity-60">{props.counts[kd]}</span>
        </PlaceLink>
      ))}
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
          <ArrowDownUp size={15} strokeWidth={2.2} aria-hidden="true" />
          <span className="sr-only lg:not-sr-only">
            {ORDERS.find(([o]) => o === order)?.[1]}
          </span>
        </>
      }
      className="inline-flex h-[34px] items-center gap-1.5 rounded-xl bg-mauve-900 px-3 text-sm font-semibold whitespace-nowrap text-mauve-200 hover:bg-mauve-800 active:scale-[0.97] motion-safe:transition-transform"
    >
      {(close) =>
        ORDERS.map(([o, name]) => (
          <span key={o} className="contents" onClick={close}>
            <PlaceLink
              to={withRefine(here, refineOf(here), o)}
              current={o === order}
              className={MENU_ROW}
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

/** A choice of a menu: its name and how many titles it leaves, a check when chosen. */
function ChipRow(props: { chip: Chip; onPick?: () => void }) {
  const here = useCatalogPlace();
  const { chip } = props;
  return (
    <span className="contents" onClick={props.onPick}>
      <PlaceLink
        to={withRefine(here, chip.next)}
        current={chip.selected}
        className={MENU_ROW}
      >
        <span className="flex-1">{chip.label}</span>{' '}
        {chip.selected && (
          <Check size={16} strokeWidth={2.2} aria-hidden="true" />
        )}
        <span className="text-sm font-normal text-mauve-400">{chip.count}</span>
      </PlaceLink>
    </span>
  );
}

/** Groups whose choices exclude each other: the menu closes on a choice. */
const SINGLE: readonly ChipGroup['key'][] = ['score', 'length'];

/**
 * The filters of the list in one line: a menu per group (lit, with what is chosen, when it
 * narrows the list), the rest as switches, and «Сбросить», which clears them all. A phone
 * scrolls the line sideways; the order stays at its right end.
 */
function FilterBar(props: { groups: readonly ChipGroup[] }) {
  const here = useCatalogPlace();
  return (
    <div
      role="group"
      aria-label="Фильтры"
      className="-ml-4 flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pl-4 [scrollbar-width:none] lg:ml-0 lg:flex-wrap lg:overflow-visible lg:pl-0"
    >
      {props.groups.map((group) => {
        if (group.key === 'more') {
          return group.chips.map((chip) => (
            <PlaceLink
              key={chip.key}
              to={withRefine(here, chip.next)}
              current={chip.selected}
              className={cx(PILL, chip.selected && PILL_ON)}
            >
              {chip.label}{' '}
              <span className="text-[13px] opacity-60">{chip.count}</span>
            </PlaceLink>
          ));
        }
        const chosen = group.chips.filter((c) => c.selected);
        const single = SINGLE.includes(group.key);
        return (
          <Dropdown
            key={group.key}
            name={group.label}
            active={chosen.length > 0}
            label={
              chosen.length
                ? `${group.label}: ${chosen.map((c) => c.label).join(', ')}`
                : group.label
            }
            className={PILL}
            activeClassName={PILL_ON}
          >
            {(close) =>
              group.chips.map((chip) => (
                <ChipRow
                  key={chip.key}
                  chip={chip}
                  onPick={single ? close : undefined}
                />
              ))
            }
          </Dropdown>
        );
      })}
      {isRefined(refineOf(here)) && (
        <PlaceLink
          to={withRefine(here, NO_REFINE)}
          className="inline-flex h-[34px] flex-none items-center rounded-full px-3 text-sm font-semibold text-accent hover:bg-mauve-900"
        >
          Сбросить
        </PlaceLink>
      )}
    </div>
  );
}

/**
 * Over a list's grid: its title with how many titles it shows, the type and the order,
 * then the filters. On a phone the bottom bar names a plain list, so its title shows only
 * at 0, where an empty page needs it to say why; a tag's list is named here alone.
 */
export function ListHead(props: {
  count: number;
  kinds: Record<KindFilter, number>;
  groups: readonly ChipGroup[];
}) {
  const here = useCatalogPlace();
  const plain =
    listOf(here) !== null && nameOf(here) === statusInfo(here.view.st).name;
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-3 lg:mb-4">
        <PlaceTitle
          name={nameOf(here)}
          count={props.count}
          className={cx(
            'mb-0! w-full lg:w-auto',
            plain && props.count > 0 && 'hidden lg:block',
          )}
        />
        {/* The segment is taller than the title: on a computer it takes no more room, so
            the title stays on the logo's line. */}
        <div className="-mx-4 min-w-0 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:-my-1.5 lg:overflow-visible lg:px-0">
          <KindSegment counts={props.kinds} />
        </div>
      </div>
      <div className="mb-4 flex items-start gap-2">
        <FilterBar groups={props.groups} />
        <OrderMenu />
      </div>
    </>
  );
}
