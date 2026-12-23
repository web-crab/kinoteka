import { ArrowDownUp, Check, SlidersHorizontal } from 'lucide-react';
import { useId, useState } from 'react';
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
  countRefined,
  NO_REFINE,
  ORDERS,
  type Chip,
  type ChipGroup,
} from '../../shared/domain/refine';
import type { KindFilter } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { SEGMENTS, segmentClass } from '../../shared/ui/buttonClass';
import { Dropdown } from './Dropdown';
import { PlaceLink } from './PlaceLink';
import { PlaceTitle } from './PlaceTitle';

/** A quiet control by the tabs: an icon and a word, as the order of a person's works. */
const QUIET =
  'inline-flex h-[34px] flex-none items-center gap-1.5 text-sm font-semibold whitespace-nowrap text-mauve-300 hover:text-mauve-100 active:scale-[0.97] motion-safe:transition-transform';

/** A choice of the filters: a pill, light when chosen. */
const CHIP =
  'inline-flex h-9 flex-none items-center rounded-full bg-mauve-800 px-3.5 text-sm font-semibold whitespace-nowrap text-mauve-100';
const CHIP_LIVE =
  'hover:bg-mauve-700 active:scale-[0.97] current:bg-mauve-100 current:text-mauve-950 motion-safe:transition-transform';

/** How many genres the row shows before «Ещё». */
const GENRES = 6;

/** What the list is called: its tag, its list, or the whole catalog. */
function nameOf(place: CatalogPlace): string {
  const tag = tagOf(place);
  if (tag !== null) return tagLabel(tag);
  const list = listOf(place);
  return list ? statusInfo(list).name : 'Вся кинотека';
}

/** The type as tabs under the title, each with how many titles it would show. */
function KindSwitch(props: { counts: Record<KindFilter, number> }) {
  const here = useCatalogPlace();
  return (
    <div
      role="group"
      aria-label="Тип"
      className={cx(SEGMENTS, 'inline-flex flex-none')}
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
      label={
        <>
          <ArrowDownUp
            size={16}
            strokeWidth={2.2}
            aria-hidden="true"
            className="text-mauve-400"
          />
          <span className="mr-1.5">
            {ORDERS.find(([o]) => o === order)?.[1]}
          </span>
        </>
      }
      className={QUIET}
    >
      {(close) =>
        ORDERS.map(([o, name]) => (
          <span key={o} className="contents" onClick={close}>
            <PlaceLink
              to={withRefine(here, refineOf(here), o)}
              current={o === order}
              className="flex h-10 flex-none items-center gap-3 rounded-lg px-3 text-[15px] font-semibold whitespace-nowrap text-mauve-200 hover:bg-mauve-900 active:scale-[0.98] current:text-accent motion-safe:transition-transform"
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

/**
 * The filters: a row of choices per group, its name before it. The genres show the most
 * frequent ones and the chosen one; «Ещё» shows the rest.
 */
function FilterPanel(props: { id: string; groups: readonly ChipGroup[] }) {
  const [allGenres, setAllGenres] = useState(false);
  return (
    <div
      id={props.id}
      role="group"
      aria-label="Фильтры"
      className="mb-5 grid gap-x-5 gap-y-3 rounded-xl bg-mauve-900/60 p-4 lg:grid-cols-[max-content_minmax(0,1fr)] lg:gap-y-2"
    >
      {props.groups.map((group) => {
        if (!group.chips.length) return null;
        const short = group.key === 'genre' && !allGenres;
        const chips = short
          ? group.chips.filter((c, i) => i < GENRES || c.selected)
          : group.chips;
        const rest = group.chips.length - chips.length;
        return (
          <div
            key={group.key}
            role="group"
            aria-label={group.label}
            className="flex flex-col gap-1.5 lg:contents"
          >
            <p className="m-0 text-sm text-mauve-400 lg:pt-2">{group.label}</p>
            <div className="flex flex-wrap gap-1.5">
              {chips.map((chip) => (
                <ChipLink key={chip.key} chip={chip} />
              ))}
              {rest > 0 && (
                <button
                  type="button"
                  onClick={() => setAllGenres(true)}
                  className={cx(
                    CHIP,
                    'bg-transparent text-mauve-300 hover:bg-mauve-800',
                  )}
                >
                  Ещё {rest}
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Over a list's grid: its title with how many titles the filters leave (the type does not
 * change it), under it the type as tabs, the filters' button and the order; then the
 * filters, when open. On a phone the bottom bar names a plain list, so its title shows only
 * at 0, where an empty page needs it to say why; a tag's list is named here alone.
 */
export function ListHead(props: {
  count: number;
  kinds: Record<KindFilter, number>;
  groups: readonly ChipGroup[];
}) {
  const here = useCatalogPlace();
  const chosen = countRefined(refineOf(here));
  // Open with a choice in the address; then as left, from list to list.
  const [open, setOpen] = useState(chosen > 0);
  const panel = useId();
  const plain = listOf(here) !== null;
  return (
    <>
      <PlaceTitle
        name={nameOf(here)}
        count={props.count}
        className={cx(plain && props.count > 0 && 'hidden lg:block')}
      />
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="-mx-4 w-[calc(100%+2rem)] overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:w-auto lg:max-w-full lg:flex-none lg:px-0">
          <KindSwitch counts={props.kinds} />
        </div>
        <div className="flex w-full items-center gap-4 lg:ml-auto lg:w-auto lg:flex-none">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panel}
            onClick={() => setOpen((o) => !o)}
            className={cx(QUIET, (open || chosen > 0) && 'text-mauve-50')}
          >
            <SlidersHorizontal
              size={16}
              strokeWidth={2.2}
              aria-hidden="true"
              className={chosen ? 'text-accent' : 'text-mauve-400'}
            />
            Фильтры
            {chosen > 0 && <span className="text-accent">{chosen}</span>}
          </button>
          {chosen > 0 && (
            <PlaceLink
              to={withRefine(here, NO_REFINE)}
              className={cx(QUIET, 'text-mauve-400')}
            >
              Сбросить
            </PlaceLink>
          )}
          <span className="ml-auto lg:ml-0">
            <OrderMenu />
          </span>
        </div>
      </div>
      {open && <FilterPanel id={panel} groups={props.groups} />}
    </>
  );
}
