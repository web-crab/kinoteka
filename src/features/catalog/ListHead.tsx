import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import type { STAY } from '../../app/pages';
import {
  kindOf,
  orderOf,
  refineOf,
  withKind,
  withRefine,
  type ListSearch,
} from '../../shared/domain/place';
import { isRefined, type ChipGroup } from '../../shared/domain/refine';
import type { KindFilter } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { WAY_OUT } from '../../shared/ui/buttonClass';
import { BlankClapper, EmptyScene } from '../../shared/ui/EmptyScene';
import { KIND_ROW, KINDS_GAP, KindTabs } from './KindTabs';
import { CHIPS_GAP, CHIPS_ROW, Filters, OrderMenu } from './ListTools';

/** Под фильтры ничего не подошло: рисунок и выход к списку без них (`search`). */
export function NothingFound(props: { search: ListSearch; nav?: typeof STAY }) {
  return (
    <EmptyScene picture={<BlankClapper />} title="Всё отсеялось">
      <Link
        to="."
        search={props.search}
        replace
        {...props.nav}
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
 * ряда типов, и поле ряда под него шире. Вкладка выше своих букв, поэтому ряд придвинут к
 * названию (`-mt-2`): просвет меряется от букв. У тега без записей — только название.
 */
export function ListHead(props: {
  /** Начало `id` вкладок типа и их панели (`KindTabs`). */
  ids: string;
  /** Чей это ряд типов, для роутера (`KindRow`): список, тег или топ. */
  row: string;
  title: ReactNode;
  /** На телефоне справа от типов стоит «⋯» тега (`ListTitle`): ряд уступает ему место. */
  menu?: boolean;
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
  const { groups, search, bare, menu } = props;
  const refine = refineOf(search);
  const order = orderOf(search);
  // Всё без фильтров — то же число, что у названия: второму кораллового не надо.
  const quiet = kindOf(search) === 'all' && !isRefined(refine);
  return (
    <div>
      {props.title}
      {!bare && (
        <div
          className={cx(
            'relative -mt-2 lg:flex',
            KINDS_GAP,
            menu ? 'max-lg:mr-11' : 'max-lg:-mr-4',
          )}
        >
          <div
            data-scroll-restoration-id={`kind-${props.row}`}
            className={cx(
              KIND_ROW,
              'max-lg:mr-0 max-lg:scroll-pr-20 max-lg:pr-20 lg:flex-1',
            )}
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
            // Затемнение касаний не ловит: сквозь него виден тип, и нажимают на него.
            className={cx(
              'flex flex-none items-center max-lg:pointer-events-none max-lg:*:pointer-events-auto max-lg:absolute max-lg:top-0 max-lg:right-0 max-lg:h-11 max-lg:bg-linear-to-r max-lg:from-transparent max-lg:to-mauve-950 max-lg:to-35% max-lg:pl-7',
              !menu && 'max-lg:pr-4',
            )}
          >
            <OrderMenu
              order={order}
              first={props.first}
              icon
              searchOf={(o) => withRefine(search, refine, o)}
            />
          </div>
        </div>
      )}
      {!bare && groups.length > 0 && (
        <Filters
          groups={groups}
          refine={refine}
          scrollId={`filters-${props.row}`}
          searchOf={(next) => withRefine(search, next)}
          className={cx(CHIPS_ROW, CHIPS_GAP, 'max-lg:flex-nowrap')}
        />
      )}
      {/* Фильтр меняет сетку молча: программе чтения с экрана — сколько в ней осталось. */}
      <p aria-live="polite" className="sr-only">
        {props.shown !== undefined && `Показано: ${props.shown}`}
      </p>
    </div>
  );
}
