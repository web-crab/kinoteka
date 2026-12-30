import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowDownUp, Check } from 'lucide-react';
import { useEffect, useRef, type RefObject } from 'react';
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
import { CHOICE, stops } from '../../shared/lib/walk';
import { FilterChips } from '../../shared/ui/FilterChips';
import { Dropdown, MENU_ITEM } from './Dropdown';

// Фильтры и порядок над сеткой: у списков и топа (`ListHead`) и у похожего (`SimilarPage`).

/**
 * Кнопка порядка — слово в ряду типов; пока её меню открыто, светится изнутри. На телефоне
 * нажимается и на 5 px выше и ниже себя.
 */
const orderClass = (open: boolean) =>
  cx(
    'relative max-lg:after:absolute max-lg:after:inset-x-0 max-lg:after:-inset-y-[5px] -mr-3 inline-flex h-[34px] items-center gap-2 rounded-[9px] px-3 text-[15px] font-semibold whitespace-nowrap active:scale-[0.97] motion-safe:transition-transform',
    open
      ? 'bg-mauve-800 text-mauve-50'
      : 'text-mauve-300 hover:bg-mauve-900 hover:text-mauve-100',
  );

/**
 * Она же, закреплённая у края ряда типов: на телефоне квадрат со значком, как «⋯» тега.
 * Слова на нём нет, поэтому не свой порядок списка виден цветом, как выбранный чип.
 */
const pinnedClass = (open: boolean, chosen: boolean) =>
  cx(
    orderClass(open),
    'max-lg:mr-0 max-lg:size-10 max-lg:justify-center max-lg:rounded-xl max-lg:px-0 max-lg:after:-inset-0.5',
    open
      ? 'max-lg:bg-mauve-700'
      : chosen
        ? 'max-lg:bg-mauve-100 max-lg:text-mauve-950'
        : 'max-lg:bg-mauve-900',
  );

/**
 * Тихое слово после чипов: «Сбросить». На широком экране его отступ выходит за край
 * страницы, как у кнопки порядка.
 */
const RESET =
  'inline-flex h-10 flex-none items-center rounded-full px-3 text-[15px] font-semibold whitespace-nowrap text-mauve-400 hover:bg-mauve-900 hover:text-mauve-50 active:scale-[0.97] motion-safe:transition-transform lg:-mr-3';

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
    /** Стоит у края ряда типов: на телефоне значок без слова. */
    pinned?: boolean;
  } & ToSearch<Order>,
) {
  const { order, pinned } = props;
  // Топ пришёл лучшими вперёд: второго порядка с тем же именем в меню нет.
  const orders = ORDERS.filter(([, name]) => name !== props.first).map(
    ([o, name]) => [o, (o === 'recent' && props.first) || name] as const,
  );
  return (
    <Dropdown
      name="Порядок"
      label={
        <>
          <ArrowDownUp
            size={16}
            strokeWidth={2.2}
            aria-hidden="true"
            className={cx(
              'flex-none',
              pinned
                ? 'max-lg:size-[18px] lg:text-mauve-400'
                : 'text-mauve-400',
            )}
          />
          <span className={cx(pinned && 'max-lg:sr-only')}>
            {orders.find(([o]) => o === order)?.[1]}
          </span>
        </>
      }
      className={(open) =>
        pinned ? pinnedClass(open, order !== 'recent') : orderClass(open)
      }
    >
      {orders.map(([o, name]) => (
        <Link
          key={o}
          to="."
          search={props.searchOf(o)}
          replace
          {...props.nav}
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
