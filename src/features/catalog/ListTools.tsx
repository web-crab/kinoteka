import { Link, useNavigate, useRouter } from '@tanstack/react-router';
import { ArrowDownUp, Check } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef } from 'react';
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
import {
  ACTION,
  MENU_ITEM,
  menuClass,
  TAP_40,
} from '../../shared/ui/buttonClass';
import { FilterChips } from '../../shared/ui/FilterChips';
import { Dropdown, MenuHead } from './Dropdown';

// Фильтры и порядок над сеткой: у списков и топа (`ListHead`) и у похожего (`SimilarPage`).

/**
 * На телефоне у списка кнопка порядка — квадрат со значком, как «⋯» тега: слово закрывало бы
 * треть ряда типов. Порядок не тот, в котором список пришёл, — он светлый, как выбранный чип.
 */
const iconClass = (open: boolean, chosen: boolean) =>
  cx(
    'max-lg:size-10 max-lg:justify-center max-lg:rounded-xl max-lg:px-0 max-lg:before:-inset-0.5!',
    chosen
      ? 'max-lg:bg-mauve-100 max-lg:text-mauve-950 max-lg:hover:bg-mauve-200 max-lg:hover:text-mauve-950'
      : open
        ? 'max-lg:bg-mauve-800'
        : 'max-lg:bg-mauve-900 max-lg:hover:bg-mauve-800',
  );

/**
 * Тихое слово после чипов: «Сбросить». На широком экране его отступ выходит за край
 * страницы, как у кнопки порядка. На телефоне оно закреплено у правого края ряда, как «+» у
 * тегов: в конце ряда его не было видно, а с ним и того, что список сужен. Затемнение перед
 * словом (`RESET_SHADE`) касаний не ловит: сквозь него виден чип, и нажимают на него.
 */
const RESET = cx(
  ACTION,
  TAP_40,
  'relative inline-flex h-10 flex-none items-center whitespace-nowrap text-mauve-400 hover:text-mauve-50 max-lg:pointer-events-auto max-lg:pr-4 max-lg:pl-3.5 max-lg:text-mauve-200 max-lg:active:opacity-70 lg:-mr-3 lg:rounded-full lg:px-3 lg:hover:bg-mauve-800/60 lg:active:scale-[0.97] motion-safe:transition-transform tv:h-12',
);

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
    /** На телефоне — квадрат со значком. */
    icon?: boolean;
  } & ToSearch<Order>,
) {
  const { order, icon } = props;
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
              'flex-none text-mauve-400 tv:size-5',
              icon && 'max-lg:size-[18px] max-lg:text-inherit',
            )}
          />
          <span className="sr-only">Порядок:</span>{' '}
          <span className={cx(icon && 'max-lg:sr-only')}>
            {orders.find(([o]) => o === order)?.[1]}
          </span>
        </>
      }
      className={(open) =>
        cx(menuClass(open), icon && iconClass(open, order !== 'recent'))
      }
      outer={icon ? 'lg:-mr-3' : '-mr-3'}
    >
      <MenuHead>Порядок</MenuHead>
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
 * Ряд чипов на телефоне листается до самых краёв экрана; `py-1` и `-mt-1` — место под рамку фокуса,
 * `scroll-pr` — под «Сбросить»: тип и чип в фокусе из-под него выезжают.
 */
export const CHIPS_ROW =
  '-mx-4 -mt-1 overflow-x-auto px-4 py-1 max-lg:scroll-pr-32 max-lg:scroll-pl-4 [scrollbar-width:none] lg:mx-0 lg:mt-0 lg:overflow-visible lg:p-0';

/** Просвет между чипами и карточками: у списков, похожего и человека один. */
export const CHIPS_GAP = 'mb-3 lg:mb-4';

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
    groups: readonly ChipGroup[];
    refine: Refine;
    className: string;
    /** Метка ряда для роутера, как у `KindRow`: чужой ряд не встаёт туда, где стоял этот. */
    scrollId?: string;
  } & ToSearch<Refine>,
) {
  const { refine } = props;
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  // Нажатое «Сбросить» исчезает вместе с фокусом, и Tab начал бы с верха страницы: фокус берёт
  // первый чип.
  const chosen = Object.keys(refine).length;
  const was = useRef(chosen);
  useEffect(() => {
    if (chosen < was.current && focusLost()) {
      ref.current?.querySelector<HTMLElement>('button:enabled')?.focus();
    }
    was.current = chosen;
  }, [chosen]);
  // Список открылся уже суженным (фильтры пришли с другого), а выбранное за краем ряда. Ряд
  // дополняется, когда пришла память: о чём карточки не знали, того в нём не было.
  const size = props.groups.length;
  const refined = isRefined(refine);
  const reset = useRef<HTMLSpanElement>(null);
  const router = useRouter();
  useLayoutEffect(() => {
    const show = () => showChosen(ref.current, reset.current);
    show();
    // С первым выбранным чипом встаёт «Сбросить» и может его закрыть; следующие ряд не двигают.
    // После роутера (`onRendered`), как у ряда тегов: он ставит ряд туда, куда его долистали.
    let narrowed = reset.current !== null;
    return router.subscribe('onRendered', () => {
      const now = reset.current !== null;
      if (now && !narrowed) show();
      narrowed = now;
    });
  }, [size, router]);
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
