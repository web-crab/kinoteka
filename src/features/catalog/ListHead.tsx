import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowDownUp, Check } from 'lucide-react';
import { useEffect, useRef, type KeyboardEvent, type RefObject } from 'react';
import {
  isKindFilter,
  KIND_FILTERS,
  statusInfo,
} from '../../shared/domain/labels';
import {
  kindOf,
  orderOf,
  refineOf,
  withKind,
  withRefine,
  type ListSearch,
} from '../../shared/domain/place';
import {
  isRefined,
  NO_REFINE,
  ORDERS,
  type ChipGroup,
} from '../../shared/domain/refine';
import type { KindFilter, Status } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { FilterChips } from '../../shared/ui/FilterChips';
import { Tabs } from '../../shared/ui/Tabs';
import { Dropdown, MENU_ITEM } from './Dropdown';
import { ListTitle } from './ListTitle';
import { focusLost } from '../../shared/lib/useFocusBack';

/** Кнопка порядка — слово в ряду типов; пока её меню открыто, светится изнутри. */
const orderClass = (open: boolean) =>
  cx(
    '-mr-3 inline-flex h-[34px] items-center gap-2 rounded-[9px] px-3 text-[15px] font-semibold whitespace-nowrap active:scale-[0.97] motion-safe:transition-transform',
    open
      ? 'bg-mauve-800 text-mauve-50'
      : 'text-mauve-300 hover:bg-mauve-900 hover:text-mauve-100',
  );

/**
 * Тихое слово после чипов: «Сбросить». На широком экране его отступ выходит за край
 * страницы, как у кнопки порядка.
 */
const RESET =
  'inline-flex h-10 flex-none items-center rounded-full px-3 text-[15px] font-semibold whitespace-nowrap text-mauve-400 hover:bg-mauve-900 hover:text-mauve-50 active:scale-[0.97] motion-safe:transition-transform lg:-mr-3';

/**
 * Стрелки пульта в шапке, её ряды: «⋯» тега, типы с порядком, под ними чипы (в
 * узком окне их ряд переносится, и рядов два). Пространственная навигация браузера берёт
 * ближайшее в сторону стрелки, а на широком экране телевизора это карточка: → с
 * последнего типа не попадала в порядок, ↓ с порядка — в фильтры. Здесь ← и → идут по
 * ряду до его правого конца, ↓ и ↑ — в соседний ряд, к ближайшему по началу. За краями
 * (вверх, вниз с чипов, влево от ряда) решает браузер.
 */
function walk(e: KeyboardEvent, rows: readonly HTMLElement[][]) {
  // Открытое меню ходит само: его ↓ — не дело ряда.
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

/** Остановки пульта: всё, что нажимается и видно; выключенный чип — не остановка. */
const CHOICE = 'a, button:enabled';

/** Видимые на странице остановки части шапки. */
const stops = (el: Element | null, what: string) =>
  [...(el?.querySelectorAll<HTMLElement>(what) ?? [])].filter(
    (stop) => stop.getClientRects().length > 0,
  );

/** Остановки рядами, как они стоят: перенесённый ряд — столько рядов, сколько в нём строк. */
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

/** Типы вкладками, у каждой счётчик; панель рисует `CatalogScreen`. */
function KindSwitch(props: {
  search: ListSearch;
  counts: Record<KindFilter, number>;
}) {
  const { search } = props;
  const navigate = useNavigate();
  return (
    <Tabs
      idPrefix="kind"
      label="Тип"
      tabs={KIND_FILTERS.map(([key, name]) => ({
        key,
        name,
        count: props.counts[key],
      }))}
      value={kindOf(search)}
      onChange={(key) => {
        if (!isKindFilter(key)) return;
        void navigate({
          to: '.',
          search: withKind(search, key),
          replace: true,
        });
      }}
    />
  );
}

/** Порядок списка, в адресе. */
function OrderMenu(props: { search: ListSearch }) {
  const { search } = props;
  const order = orderOf(search);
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
        <Link
          key={o}
          to="."
          search={withRefine(search, refineOf(search), o)}
          replace
          activeOptions={{ exact: true }}
          className={cx(MENU_ITEM, 'text-mauve-200 current:text-accent')}
        >
          <span className="flex-1">{name}</span>
          {o === order && (
            <Check size={16} strokeWidth={2.2} aria-hidden="true" />
          )}
        </Link>
      ))}
    </Dropdown>
  );
}

/**
 * Фильтры: ряд чипов прямо на странице, после них «Сбросить», пока что-то выбрано: список
 * без фильтров, тип и порядок те же. На широком экране ряд переносится, на телефоне
 * листается вбок.
 */
function Filters({
  ref,
  search,
  groups,
}: {
  ref: RefObject<HTMLDivElement | null>;
  search: ListSearch;
  groups: readonly ChipGroup[];
}) {
  const navigate = useNavigate();
  return (
    <FilterChips
      ref={ref}
      label="Фильтры"
      groups={groups}
      onToggle={(chip) =>
        void navigate({
          to: '.',
          search: withRefine(search, chip.next),
          replace: true,
        })
      }
      className="-mx-4 -mt-1 mb-4 overflow-x-auto px-4 py-1 [scrollbar-width:none] max-lg:flex-nowrap lg:mx-0 lg:mt-0 lg:mb-5 lg:overflow-visible lg:p-0"
    >
      {isRefined(refineOf(search)) && (
        <Link
          to="."
          search={withRefine(search, NO_REFINE)}
          replace
          className={RESET}
        >
          Сбросить
        </Link>
      )}
    </FilterChips>
  );
}

/**
 * Шапка над сеткой списка: название со счётчиком всего списка (ни тип, ни фильтры его не
 * меняют), под ним вкладки типов и справа порядок, ниже фильтры типа одним рядом, всегда на
 * странице; у «Всё» — два, которые подходят любой записи. У тега без записей — только
 * название. На телефоне список уже назван
 * нижней полосой, и название видно только при нуле: пустая страница объясняет себя сама;
 * список тега назван только здесь.
 */
export function ListHead(props: {
  /** Тег, чей это список; у списка по статусу — null. */
  tag: string | null;
  status: Status | null;
  search: ListSearch;
  count: number;
  kinds: Record<KindFilter, number>;
  /** Чипы типа по порядку ряда. */
  groups: readonly ChipGroup[];
}) {
  const { groups, search, tag, status } = props;
  // Тег без записей: выбирать и упорядочивать нечего, страница говорит сама.
  const bare = tag !== null && props.count === 0;
  const title = useRef<HTMLDivElement>(null);
  const types = useRef<HTMLDivElement>(null);
  const tools = useRef<HTMLDivElement>(null);
  const filters = useRef<HTMLDivElement>(null);
  // Пульт ходит от места фокуса, а потеряв его, начинает с верха страницы. Нажатое
  // «Сбросить» исчезает вместе с фокусом: его берёт первый чип.
  const chosen = Object.keys(refineOf(search)).length;
  const was = useRef(chosen);
  useEffect(() => {
    if (chosen < was.current && focusLost()) {
      stops(filters.current, CHOICE)[0]?.focus();
    }
    was.current = chosen;
  }, [chosen]);
  const onKeyDown = (e: KeyboardEvent) =>
    walk(e, [
      // «⋯» тега; у поля и вопроса на его месте — их кнопки.
      ...lines(stops(title.current, 'button')),
      // От порядка — только кнопка: ссылки его открытого меню висят под ней.
      [...stops(types.current, CHOICE), ...stops(tools.current, 'button')],
      // Чипы, за ними «Сбросить».
      ...lines(stops(filters.current, CHOICE)),
    ]);
  return (
    <div onKeyDown={onKeyDown}>
      <div ref={title}>
        <ListTitle
          tag={tag}
          name={status ? statusInfo(status).name : ''}
          count={props.count}
          className={cx(tag === null && props.count > 0 && 'hidden lg:block')}
        />
      </div>
      {!bare && (
        <div className="mb-3.5 flex flex-wrap items-stretch lg:flex-nowrap">
          {/* Поля по бокам — для рамки фокуса: ряд с прокруткой её срезает. */}
          <div
            ref={types}
            className="-mx-4 w-[calc(100%+2rem)] flex-none overflow-x-auto px-4 [scrollbar-width:none] lg:-mx-3 lg:w-auto lg:min-w-0 lg:flex-1 lg:px-3"
          >
            <KindSwitch search={search} counts={props.kinds} />
          </div>
          <div
            ref={tools}
            className="ml-auto flex flex-none items-center pt-2 lg:pt-0"
          >
            <OrderMenu search={search} />
          </div>
        </div>
      )}
      {!bare && groups.length > 0 && (
        <Filters ref={filters} search={search} groups={groups} />
      )}
    </div>
  );
}
