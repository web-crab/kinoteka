/* eslint-disable react-refresh/only-export-components -- ход пульта по рядам стоит рядом с самими рядами */
import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowDownUp, Check } from 'lucide-react';
import { useEffect, useRef, type KeyboardEvent, type RefObject } from 'react';
import type { STAY } from '../../app/pages';
import {
  isRefined,
  NO_REFINE,
  ORDERS,
  type ChipGroup,
  type Order,
  type Refine,
  type RefineSearch,
} from '../../shared/domain/refine';
import { cx } from '../../shared/lib/cx';
import { focusLost } from '../../shared/lib/useFocusBack';
import { FilterChips } from '../../shared/ui/FilterChips';
import { Dropdown, MENU_ITEM } from './Dropdown';

// Фильтры и порядок над сеткой: у списков (`ListHead`) и у похожего (`SimilarPage`).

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
export function walk(e: KeyboardEvent, rows: readonly HTMLElement[][]) {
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
export const CHOICE = 'a, button:enabled';

/** Видимые на странице остановки части шапки. */
export const stops = (el: Element | null, what: string) =>
  [...(el?.querySelectorAll<HTMLElement>(what) ?? [])].filter(
    (stop) => stop.getClientRects().length > 0,
  );

/** Остановки рядами, как они стоят: перенесённый ряд — столько рядов, сколько в нём строк. */
export function lines(all: readonly HTMLElement[]) {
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

/** Что в адресе после выбора: ссылка на то же место, без шага истории. */
interface ToSearch<T> {
  searchOf(chosen: T): RefineSearch;
  /** Как переходить: страница похожего остаётся на месте (`STAY`). */
  nav?: typeof STAY;
}

/** Порядок списка, в адресе. */
export function OrderMenu(
  props: {
    order: Order;
    /** Как зовётся порядок, в котором список пришёл, если не «Недавние». */
    first?: string;
  } & ToSearch<Order>,
) {
  const { order } = props;
  const nameOf = ([o, name]: (typeof ORDERS)[number]) =>
    (o === 'recent' && props.first) || name;
  const open = ORDERS.find(([o]) => o === order);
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
          {open && nameOf(open)}
        </>
      }
      className={orderClass}
    >
      {ORDERS.map((one) => (
        <Link
          key={one[0]}
          to="."
          search={props.searchOf(one[0])}
          replace
          {...props.nav}
          activeOptions={{ exact: true }}
          className={cx(MENU_ITEM, 'text-mauve-200 current:text-accent')}
        >
          <span className="flex-1">{nameOf(one)}</span>
          {one[0] === order && (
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
export function Filters(
  props: {
    ref: RefObject<HTMLDivElement | null>;
    groups: readonly ChipGroup[];
    refine: Refine;
    className: string;
  } & ToSearch<Refine>,
) {
  const { ref, refine } = props;
  const navigate = useNavigate();
  // Пульт ходит от места фокуса, а потеряв его, начинает с верха страницы. Нажатое
  // «Сбросить» исчезает вместе с фокусом: его берёт первый чип.
  const chosen = Object.keys(refine).length;
  const was = useRef(chosen);
  useEffect(() => {
    if (chosen < was.current && focusLost()) {
      stops(ref.current, CHOICE)[0]?.focus();
    }
    was.current = chosen;
  }, [chosen, ref]);
  return (
    <FilterChips
      ref={ref}
      label="Фильтры"
      groups={props.groups}
      onToggle={(chip) =>
        void navigate({
          to: '.',
          search: props.searchOf(chip.next),
          replace: true,
          ...props.nav,
        })
      }
      className={props.className}
    >
      {isRefined(refine) && (
        <Link
          to="."
          search={props.searchOf(NO_REFINE)}
          replace
          {...props.nav}
          className={RESET}
        >
          Сбросить
        </Link>
      )}
    </FilterChips>
  );
}
