import { useRef, type KeyboardEvent } from 'react';
import { statusInfo } from '../../shared/domain/labels';
import {
  kindOf,
  orderOf,
  refineOf,
  withKind,
  withRefine,
  type ListSearch,
} from '../../shared/domain/place';
import type { ChipGroup } from '../../shared/domain/refine';
import type { KindFilter, Status } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { CHOICE, lines, stops, walk } from '../../shared/lib/walk';
import { KIND_ROW, KindTabs } from './KindTabs';
import { ListTitle } from './ListTitle';
import { Filters, OrderMenu } from './ListTools';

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
            className={cx(
              KIND_ROW,
              'w-[calc(100%+2rem)] flex-none lg:w-auto lg:min-w-0 lg:flex-1',
            )}
          >
            <KindTabs
              now={kindOf(search)}
              counts={props.kinds}
              search={(kd) => withKind(search, kd)}
            />
          </div>
          <div
            ref={tools}
            className="ml-auto flex flex-none items-center pt-2 lg:pt-0"
          >
            <OrderMenu
              order={order}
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
