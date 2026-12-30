import { Link, useNavigate, useRouter } from '@tanstack/react-router';
import { ArrowDownUp, Check } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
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
import { showInRow } from '../../shared/lib/showInRow';
import { CHOICE, stops } from '../../shared/lib/walk';
import { FilterChips } from '../../shared/ui/FilterChips';
import { Dropdown, MENU_ITEM } from './Dropdown';

// Фильтры и порядок над сеткой: у списков и топа (`ListHead`) и у похожего (`SimilarPage`).

/** Кнопка порядка — слово в ряду типов; пока её меню открыто, светится изнутри. */
const orderClass = (open: boolean) =>
  cx(
    'relative -mr-3 inline-flex h-[34px] items-center gap-2 rounded-[9px] px-3 text-[15px] font-semibold whitespace-nowrap active:scale-[0.97] motion-safe:transition-transform max-lg:before:absolute max-lg:before:inset-x-0 max-lg:before:-inset-y-[5px] @min-[1400px]:h-10 @min-[1400px]:text-lg',
    open
      ? 'bg-mauve-800 text-mauve-50'
      : 'text-mauve-300 hover:bg-mauve-900 hover:text-mauve-100',
  );

/**
 * На телефоне у списка кнопка порядка — круг со значком, как «+» у тегов: слово закрывало бы
 * треть ряда типов. Порядок не тот, в котором список пришёл, — круг светлый, как выбранный чип.
 */
const roundClass = (open: boolean, chosen: boolean) =>
  cx(
    'max-lg:mr-0 max-lg:size-[34px] max-lg:justify-center max-lg:rounded-full max-lg:px-0 max-lg:before:-inset-x-[5px]!',
    chosen
      ? 'max-lg:bg-mauve-100 max-lg:text-mauve-950'
      : cx(
          'max-lg:text-mauve-100',
          open ? 'max-lg:bg-mauve-700' : 'max-lg:bg-mauve-800',
        ),
  );

/**
 * Тихое слово после чипов: «Сбросить». На широком экране его отступ выходит за край
 * страницы, как у кнопки порядка. На телефоне оно закреплено у правого края ряда, как «+» у
 * тегов: в конце ряда его не было видно, а с ним и того, что список сужен. Затемнение перед
 * словом (`RESET_SHADE`) касаний не ловит: сквозь него виден чип, и нажимают на него.
 */
const RESET =
  'inline-flex h-10 flex-none items-center text-[15px] font-semibold whitespace-nowrap text-mauve-400 hover:text-mauve-50 max-lg:pointer-events-auto max-lg:pr-4 max-lg:pl-3.5 max-lg:text-mauve-200 lg:-mr-3 lg:rounded-full lg:px-3 lg:hover:bg-mauve-900 lg:active:scale-[0.97] motion-safe:transition-transform @min-[1400px]:h-[46px] @min-[1400px]:text-lg';

const RESET_SHADE =
  'flex-none max-lg:pointer-events-none max-lg:sticky max-lg:-right-4 max-lg:bg-linear-to-r max-lg:from-transparent max-lg:to-mauve-950 max-lg:to-25% max-lg:pl-8.5 lg:contents';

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
    /** На телефоне — круг со значком. */
    round?: boolean;
  } & ToSearch<Order>,
) {
  const { order, round } = props;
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
              'flex-none text-mauve-400 @min-[1400px]:size-[19px]',
              round && 'max-lg:size-[18px] max-lg:text-inherit',
            )}
          />
          <span className={cx(round && 'max-lg:sr-only')}>
            {orders.find(([o]) => o === order)?.[1]}
          </span>
        </>
      }
      className={(open) =>
        cx(orderClass(open), round && roundClass(open, order !== 'recent'))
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

/** Ряд чипов на телефоне листается до самых краёв экрана; `py-1` и `-mt-1` — место под рамку фокуса. */
export const CHIPS_ROW =
  '-mx-4 -mt-1 overflow-x-auto px-4 py-1 [scrollbar-width:none] lg:mx-0 lg:mt-0 lg:overflow-visible lg:p-0';

/** Прокручивает ряд к выбранному чипу, если его не видно; «Сбросить» (`reset`) закрывает правый край. */
function showChosen(row: HTMLElement | null, reset: HTMLElement | null) {
  if (!row) return;
  showInRow(
    [...row.querySelectorAll('[aria-pressed=true]')],
    reset?.offsetWidth,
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
    /** Метка ряда для роутера, как у `KindRow`: чужой ряд не встаёт туда, где стоял этот. */
    scrollId?: string;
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
  // Список открылся уже суженным (фильтры пришли с другого), а выбранное за краем ряда. Ряд
  // дополняется, когда пришла память: о чём карточки не знали, того в нём не было.
  const size = props.groups.length;
  const refined = isRefined(refine);
  const reset = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    showChosen(ref.current, reset.current);
  }, [ref, size]);
  // С первым выбранным чипом встаёт «Сбросить» и может его закрыть; следующие ряд не двигают.
  // После роутера (`onRendered`), как у ряда тегов: он ставит ряд туда, куда его долистали.
  const router = useRouter();
  const narrowed = useRef(refined);
  useEffect(
    () =>
      router.subscribe('onRendered', () => {
        const now = reset.current !== null;
        if (now && !narrowed.current) showChosen(ref.current, reset.current);
        narrowed.current = now;
      }),
    [router, ref],
  );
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
      scrollId={props.scrollId}
    >
      {refined && (
        <span ref={reset} className={RESET_SHADE}>
          <Link
            to="."
            search={props.searchOf(NO_REFINE)}
            replace
            {...props.nav}
            className={RESET}
          >
            Сбросить
          </Link>
        </span>
      )}
    </FilterChips>
  );
}
