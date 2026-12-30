import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import {
  kindOf,
  orderOf,
  refineOf,
  withKind,
  withRefine,
  type ListSearch,
} from '../../shared/domain/place';
import type { ChipGroup } from '../../shared/domain/refine';
import type { KindFilter } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { CHOICE, lines, stops, walk } from '../../shared/lib/walk';
import { KIND_ROW, KindTabs } from './KindTabs';
import { Filters, OrderMenu } from './ListTools';

/** Место под порядком справа у ряда типов, px: ближе к краю выбранный тип не стоит. */
const UNDER_ORDER = 72;

/**
 * Шапка над сеткой списка и топа: название, под ним вкладки типов и справа порядок, ниже
 * фильтры типа одним рядом, всегда на странице. У тега без записей — только название.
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
}) {
  const { groups, search, bare } = props;
  const refine = refineOf(search);
  const order = orderOf(search);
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
        <div className="relative mb-3.5 flex">
          <div
            ref={types}
            data-scroll-restoration-id={`kind-${props.row}`}
            className={cx(KIND_ROW, 'flex-1 max-lg:pr-20')}
          >
            <KindTabs
              ids={props.ids}
              now={kindOf(search)}
              counts={props.kinds}
              search={(kd) => withKind(search, kd)}
              end={UNDER_ORDER}
            />
          </div>
          <div
            ref={tools}
            // На телефоне закреплён у края экрана: типы уезжают под него, как теги под «+».
            className="flex flex-none items-center max-lg:absolute max-lg:top-0 max-lg:-right-4 max-lg:bg-linear-to-r max-lg:from-transparent max-lg:to-mauve-950 max-lg:to-45% max-lg:pr-4 max-lg:pl-8"
          >
            <OrderMenu
              order={order}
              first={props.first}
              pinned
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
          searchOf={(next) => withRefine(search, next)}
          className="-mx-4 -mt-1 mb-4 overflow-x-auto px-4 py-1 [scrollbar-width:none] max-lg:flex-nowrap lg:mx-0 lg:mt-0 lg:mb-5 lg:overflow-visible lg:p-0"
        />
      )}
    </div>
  );
}
