import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowDownUp, Check } from 'lucide-react';
import { useEffect, useRef, type KeyboardEvent, type RefObject } from 'react';
import { statusInfo } from '../../shared/domain/labels';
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
import { Dropdown, MENU_ITEM } from './Dropdown';
import { KIND_ROW, KindTabs } from './KindTabs';
import { ListTitle } from './ListTitle';
import { CHOICE, lines, stops, walk } from './walk';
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
  /** Тег без записей: только название. */
  bare: boolean;
  search: ListSearch;
  count: number;
  kinds: Record<KindFilter, number>;
  /** Чипы типа по порядку ряда. */
  groups: readonly ChipGroup[];
}) {
  const { groups, search, tag, status, bare } = props;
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
          <div
            ref={types}
            className={cx(KIND_ROW, 'flex-none lg:w-auto lg:min-w-0 lg:flex-1')}
          >
            <KindTabs
              now={kindOf(search)}
              counts={props.kinds}
              search={(kind) => withKind(search, kind)}
            />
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
