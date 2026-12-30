import { Link } from '@tanstack/react-router';
import { useRef, type KeyboardEvent, type ReactNode } from 'react';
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
  type ChipGroup,
} from '../../shared/domain/refine';
import type { KindFilter } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { CHOICE, lines, stops, walk } from '../../shared/lib/walk';
import { WAY_OUT } from '../../shared/ui/buttonClass';
import { BlankClapper, EmptyScene } from '../../shared/ui/EmptyScene';
import { KIND_ROW, KindTabs } from './KindTabs';
import { CHIPS_ROW, Filters, OrderMenu } from './ListTools';

/** Под фильтры ничего не подошло: рисунок и выход к списку без них. */
export function NothingFound(props: { search: ListSearch }) {
  return (
    <EmptyScene picture={<BlankClapper />} title="Ничего не нашлось">
      <Link
        to="."
        search={withRefine(props.search, NO_REFINE)}
        replace
        className={WAY_OUT}
      >
        Сбросить фильтры
      </Link>
    </EmptyScene>
  );
}

/**
 * Шапка над сеткой списка и топа: название, под ним вкладки типов и справа порядок, ниже
 * фильтры типа одним рядом, всегда на странице. На телефоне порядок закреплён у правого края
 * ряда типов, и поле ряда под него шире. У тега без записей — только название.
 */
export function ListHead(props: {
  /** Начало `id` вкладок типа и их панели (`KindTabs`). */
  ids: string;
  /** Чей это ряд типов, для роутера (`KindRow`): список, тег или топ. */
  row: string;
  title: ReactNode;
  /** Тег без записей: только название. */
  bare?: boolean;
  search: ListSearch;
  /** Счётчики типов; у топа их нет. */
  kinds?: Record<KindFilter, number>;
  /** Как зовётся порядок, в котором список пришёл, если не «Недавние». */
  first?: string;
  /** Чипы типа по порядку ряда. */
  groups: readonly ChipGroup[];
  /** Сколько карточек под шапкой; неизвестно, пока их нет вовсе. */
  shown?: number;
}) {
  const { groups, search, bare } = props;
  const refine = refineOf(search);
  const order = orderOf(search);
  // Всё без фильтров — то же число, что у названия: второму кораллового не надо.
  const quiet = kindOf(search) === 'all' && !isRefined(refine);
  const title = useRef<HTMLDivElement>(null);
  const types = useRef<HTMLDivElement>(null);
  const tools = useRef<HTMLDivElement>(null);
  const filters = useRef<HTMLDivElement>(null);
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
      <div ref={title}>{props.title}</div>
      {!bare && (
        <div className="relative mb-2 lg:mb-3.5 lg:flex">
          <div
            ref={types}
            data-scroll-restoration-id={`kind-${props.row}`}
            className={cx(KIND_ROW, 'max-lg:pr-20 lg:flex-1')}
          >
            <KindTabs
              ids={props.ids}
              now={kindOf(search)}
              counts={props.kinds}
              quiet={quiet}
              search={(kd) => withKind(search, kd)}
            />
          </div>
          <div
            ref={tools}
            // Затемнение касаний не ловит: сквозь него виден тип, и нажимают на него.
            className="flex flex-none items-center max-lg:pointer-events-none max-lg:*:pointer-events-auto max-lg:absolute max-lg:top-0 max-lg:-right-4 max-lg:h-10 max-lg:bg-linear-to-r max-lg:from-transparent max-lg:to-mauve-950 max-lg:to-35% max-lg:pr-4 max-lg:pl-7"
          >
            <OrderMenu
              order={order}
              first={props.first}
              round
              searchOf={(o) => withRefine(search, refine, o)}
            />
          </div>
        </div>
      )}
      {!bare && groups.length > 0 && (
        <Filters
          ref={filters}
          groups={groups}
          refine={refine}
          scrollId={`filters-${props.row}`}
          searchOf={(next) => withRefine(search, next)}
          className={cx(CHIPS_ROW, 'mb-4 max-lg:flex-nowrap lg:mb-5')}
        />
      )}
      {/* Фильтр меняет сетку молча: программе чтения с экрана — сколько в ней осталось. */}
      <p aria-live="polite" className="sr-only">
        {props.shown !== undefined && `Показано: ${props.shown}`}
      </p>
    </div>
  );
}
