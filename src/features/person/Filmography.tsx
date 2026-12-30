import type { RefObject } from 'react';
import { STAY } from '../../app/pages';
import { useCards } from '../../shared/cards';
import { filmography } from '../../shared/domain/person';
import {
  kindSearch,
  orderOf,
  refineSearch,
  type PersonSearch,
} from '../../shared/domain/place';
import { NO_REFINE } from '../../shared/domain/refine';
import { cx } from '../../shared/lib/cx';
import { IN_CATALOG, type PersonTabView } from '../../shared/person';
import { HEAD_TEXT } from '../../shared/ui/Block';
import { SEGMENTS } from '../../shared/ui/buttonClass';
import { GRID } from '../../shared/ui/grid';
import { PillTabs } from '../../shared/ui/SegmentTabs';
import { CatalogGrid } from '../catalog/CatalogGrid';
import { KIND_ROW, KindPanel, KindTabs } from '../catalog/KindTabs';
import { Filters, OrderMenu } from '../catalog/ListTools';
import { TitleCardBlank } from '../catalog/TitleCard';

/** Место фильмографии под шапкой: у заготовки то же. */
const WORKS = 'mt-8 lg:mt-10';
/** Просветы под рядами над карточками, тоже общие с заготовкой. */
const JOBS_GAP = 'mb-2';
const KINDS_GAP = 'mb-3 lg:mb-3.5';
const CHIPS_GAP = 'mb-4 lg:mb-5';

/**
 * Место фильмографии, пока ответа TMDB нет: профессии, типы с порядком и чипы, под ними карточки,
 * сколько видно под шапкой на любом экране. Мигает одним слоем, а не каждая карточка своим.
 */
export function WorksBlank() {
  return (
    <div aria-hidden="true" className={cx(WORKS, 'motion-safe:animate-pulse')}>
      <span className={cx(SEGMENTS, 'block h-10 w-64', JOBS_GAP)} />
      <span className={cx('flex h-10 items-center justify-between', KINDS_GAP)}>
        <span className="h-4 w-56 rounded-md bg-mauve-800" />
        <span className="h-4 w-24 rounded-md bg-mauve-800 max-lg:hidden" />
      </span>
      <span
        className={cx(
          'block h-10 w-80 max-w-full rounded-full bg-mauve-900',
          CHIPS_GAP,
        )}
      />
      <div className={GRID}>
        {Array.from({ length: 10 }, (_, i) => (
          <TitleCardBlank key={i} />
        ))}
      </div>
    </div>
  );
}

/** Ряды над карточками: по ним ходит пульт (`PersonPage`). */
export interface WorksRows {
  jobsRef: RefObject<HTMLDivElement | null>;
  kindsRef: RefObject<HTMLDivElement | null>;
  orderRef: RefObject<HTMLDivElement | null>;
  chipsRef: RefObject<HTMLDivElement | null>;
}

/**
 * Работы человека: профессии вкладками, под ними то же, что над списком, — типы, порядок и чипы,
 * ниже карточки. Порядок в разметке один: на широком экране он справа в ряду типов (нет типов —
 * профессий), на телефоне — первый в листающемся ряду чипов, как у похожего, а без чипов — рядом
 * с профессиями. Всё о работах знает память: пока она не прочитана, карточек нет, чтобы они не
 * прыгали. Заготовка тут не нужна: память ждёт экран с логотипом (`firstScreen`).
 */
export function Filmography(
  props: {
    /** Начало `id` вкладок и панелей (`useId`). */
    ids: string;
    tabs: readonly PersonTabView[];
    current: PersonTabView;
    /** Работы, где человек мелькнул: в «Лучших» последние. */
    minor: readonly string[];
    search: PersonSearch;
    /** Другая профессия: остальной выбор остаётся. */
    onTab(key: string): void;
  } & WorksRows,
) {
  const { ids, tabs, current, search } = props;
  const { jobsRef, kindsRef, orderRef, chipsRef } = props;
  const { cards: works, ready } = useCards(current.works, { status: true });
  const { kinds, kind, counts, refine, groups, cards } = filmography(
    works,
    search,
    props.minor,
  );
  const order = orderOf(search);
  const job = search.tab ? { tab: search.tab } : {};
  // Тип из адреса, даже если у этой профессии его нет: вернутся к прежней — он на месте.
  const place = { ...job, ...(search.kind && { kind: search.kind }) };
  const bare = !kinds.length && !groups.length;
  const list = ready && (
    <CatalogGrid
      cards={cards}
      long
      // Не во вкладке своих записей, где виденного большинство.
      dimSeen={current.key !== IN_CATALOG}
    />
  );
  const typed = kinds.length ? (
    <KindPanel ids={`${ids}-kind`} kind={kind}>
      {list}
    </KindPanel>
  ) : (
    list
  );
  return (
    <section className={WORKS}>
      {tabs.length > 1 && <h3 className="sr-only">Фильмография</h3>}
      <div
        className={cx(
          'lg:grid lg:grid-cols-[minmax(0,1fr)_auto]',
          bare && 'max-lg:flex max-lg:items-center max-lg:gap-3',
        )}
      >
        <div
          ref={jobsRef}
          className={cx(
            'flex min-h-10 max-w-full items-center overflow-x-auto [scrollbar-width:none]',
            bare ? 'mb-3 max-lg:flex-1' : JOBS_GAP,
            kinds.length > 0 && 'lg:col-span-2',
          )}
        >
          {tabs.length > 1 ? (
            <PillTabs
              label="Профессии"
              idPrefix={ids}
              tabs={tabs}
              value={current.key}
              onChange={props.onTab}
            />
          ) : (
            <h3 className={cx('m-0', HEAD_TEXT)}>
              Фильмография{' '}
              <span className="text-mauve-500">{current.count}</span>
            </h3>
          )}
        </div>
        {kinds.length > 0 && (
          <div
            ref={kindsRef}
            data-scroll-restoration-id="kind-person"
            className={cx(KIND_ROW, KINDS_GAP)}
          >
            <KindTabs
              ids={`${ids}-kind`}
              kinds={kinds}
              now={kind}
              counts={counts}
              search={(k) => ({
                ...job,
                ...kindSearch(k),
                ...refineSearch(NO_REFINE, order),
              })}
              nav={STAY}
            />
          </div>
        )}
        <div
          className={cx(
            'lg:contents',
            bare
              ? 'mb-3'
              : cx(
                  '-mx-4 -mt-1 flex items-center gap-3 overflow-x-auto px-4 py-1 [scrollbar-width:none]',
                  CHIPS_GAP,
                ),
          )}
        >
          <div
            ref={orderRef}
            className={cx(
              'flex h-10 flex-none items-center',
              !bare && 'max-lg:-ml-3',
            )}
          >
            <OrderMenu
              order={order}
              first="Лучшие"
              searchOf={(o) => ({ ...place, ...refineSearch(refine, o) })}
              nav={STAY}
            />
          </div>
          {groups.length > 0 && (
            <Filters
              ref={chipsRef}
              groups={groups}
              refine={refine}
              searchOf={(next) => ({ ...place, ...refineSearch(next, order) })}
              nav={STAY}
              className="max-lg:flex-none max-lg:flex-nowrap lg:col-span-2 lg:mb-5"
            />
          )}
        </div>
      </div>
      {tabs.length > 1 ? (
        <div
          id={`${ids}-panel`}
          role="tabpanel"
          aria-labelledby={`${ids}-tab-${current.key}`}
        >
          {typed}
        </div>
      ) : (
        typed
      )}
    </section>
  );
}
