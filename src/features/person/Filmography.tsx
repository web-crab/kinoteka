import { useNavigate } from '@tanstack/react-router';
import { useId, useLayoutEffect } from 'react';
import { STAY } from '../../app/pages';
import { useCards } from '../../shared/cards';
import { filmography } from '../../shared/domain/person';
import {
  orderOf,
  refineSearch,
  withKind,
  type PersonSearch,
} from '../../shared/domain/place';
import type { Refine } from '../../shared/domain/refine';
import { cx } from '../../shared/lib/cx';
import { showInRow } from '../../shared/lib/showInRow';
import { IN_CATALOG, usePersonTabs } from '../../shared/person';
import type { PersonWindow } from '../../shared/tmdb/person';
import { HEAD_TEXT } from '../../shared/ui/Block';
import { COUNT, SEGMENTS } from '../../shared/ui/buttonClass';
import { GRID } from '../../shared/ui/grid';
import { PillTabs } from '../../shared/ui/SegmentTabs';
import { TabPanel } from '../../shared/ui/Tabs';
import { CatalogGrid } from '../catalog/CatalogGrid';
import { KIND_ROW, KINDS_GAP, KindTabs } from '../catalog/KindTabs';
import { CHIPS_ROW, Filters, OrderMenu } from '../catalog/ListTools';
import { TitleCardBlank } from '../catalog/TitleCard';

/** Место фильмографии под шапкой: у заготовки то же. */
const WORKS = 'mt-6';
/** Просвет под профессиями, тоже общий с заготовкой. */
const JOBS_GAP = 'mb-1';

/**
 * Место фильмографии, пока ответа TMDB нет: профессии, типы с порядком и чипы, под ними карточки,
 * сколько видно под шапкой на любом экране. Мигает одним слоем, а не каждая карточка своим.
 */
export function WorksBlank() {
  return (
    <div aria-hidden="true" className={cx(WORKS, 'motion-safe:animate-pulse')}>
      <span className={cx(SEGMENTS, 'block h-11 w-64 tv:h-14', JOBS_GAP)} />
      <span
        className={cx(
          'flex h-10 items-center justify-between tv:h-12',
          KINDS_GAP,
        )}
      >
        <span className="h-4 w-56 rounded-sm bg-mauve-800" />
        <span className="h-4 w-24 rounded-sm bg-mauve-800 max-lg:hidden" />
      </span>
      <span className="mb-4 block h-10 w-80 max-w-full rounded-full bg-mauve-900 tv:h-12" />
      <div className={GRID}>
        {Array.from({ length: 10 }, (_, i) => (
          <TitleCardBlank key={i} />
        ))}
      </div>
    </div>
  );
}

/**
 * Работы человека: профессии вкладками, под ними то же, что над списком, — типы, порядок и чипы,
 * ниже карточки. Порядок в разметке один: на широком экране он справа в ряду типов (нет типов —
 * профессий), на телефоне — первый в листающемся ряду чипов, как у похожего, а без чипов — рядом
 * с профессиями. Всё о работах знает память: пока она не прочитана, карточек нет, чтобы они не
 * прыгали. Заготовка тут не нужна: память ждёт экран с логотипом (`firstScreen`).
 */
export function Filmography(props: {
  /** У него есть хотя бы одна работа. */
  person: PersonWindow;
  search: PersonSearch;
}) {
  const { person, search } = props;
  const ids = useId();
  const navigate = useNavigate();
  const tabs = usePersonTabs(person);
  // Вкладки из адреса у человека нет — открыта первая; её адрес не называет.
  const current = tabs.find((t) => t.key === search.tab) ?? tabs[0]!;
  useLayoutEffect(() => {
    const tab = document.getElementById(`${ids}-tab-${current.key}`);
    if (tab) showInRow([tab]);
  }, [ids, current.key]);
  const { cards: works, ready } = useCards(current.works, { status: true });
  const { kinds, kind, counts, refine, groups, cards } = filmography(
    works,
    search,
    person.minor,
  );
  const order = orderOf(search);
  // Тип из адреса, даже если у этой профессии его нет: вернутся к прежней — он на месте.
  const refined = (next: Refine) => ({
    tab: search.tab,
    kind: search.kind,
    ...refineSearch(next, order),
  });
  const bare = !kinds.length && !groups.length;
  // Одной работе порядок не нужен.
  const ordered = works.length > 1;
  return (
    <section className={WORKS}>
      {tabs.length > 1 && <h2 className="sr-only">Фильмография</h2>}
      <div
        className={cx(
          'lg:grid lg:grid-cols-[minmax(0,1fr)_auto]',
          bare && 'mb-3 max-lg:flex max-lg:gap-3',
        )}
      >
        <div
          className={cx(
            'flex min-h-11 items-center overflow-x-auto [scrollbar-width:none]',
            bare ? 'max-lg:flex-1' : JOBS_GAP,
            kinds.length > 0 && 'lg:col-span-2',
          )}
        >
          {tabs.length > 1 ? (
            <PillTabs
              label="Профессии"
              idPrefix={ids}
              tabs={tabs}
              value={current.key}
              // Остальной выбор остаётся. Не шаг истории: «Назад» уводит со страницы.
              onChange={(key) =>
                void navigate({
                  to: '.',
                  search: {
                    ...search,
                    tab: key === tabs[0]!.key ? undefined : key,
                  },
                  replace: true,
                  ...STAY,
                })
              }
            />
          ) : (
            <h2 className={HEAD_TEXT}>
              Фильмография <span className={COUNT}>{current.count}</span>
            </h2>
          )}
        </div>
        {kinds.length > 0 && (
          <div
            data-scroll-restoration-id="kind-person"
            className={cx(KIND_ROW, KINDS_GAP)}
          >
            <KindTabs
              ids={`${ids}-kind`}
              kinds={kinds}
              now={kind}
              counts={counts}
              search={(k) => ({ tab: search.tab, ...withKind(search, k) })}
              nav={STAY}
            />
          </div>
        )}
        <div
          className={cx(
            'lg:contents',
            !bare && cx(CHIPS_ROW, 'mb-3 flex items-center gap-3'),
          )}
        >
          <div
            className={cx(
              'flex flex-none items-center',
              !bare && 'max-lg:-ml-3',
              // Вровень с типами или, без них, с профессиями.
              kinds.length > 0 ? 'h-10 tv:h-12' : 'h-11 tv:h-14',
            )}
          >
            {ordered && (
              <OrderMenu
                order={order}
                first="Лучшие"
                searchOf={(o) => ({
                  ...search,
                  by: o === 'recent' ? undefined : o,
                })}
                nav={STAY}
              />
            )}
          </div>
          {groups.length > 0 && (
            <Filters
              groups={groups}
              refine={refine}
              searchOf={refined}
              nav={STAY}
              className="max-lg:flex-none max-lg:flex-nowrap lg:col-span-2 lg:mb-4"
            />
          )}
        </div>
      </div>
      <TabPanel idPrefix={ids} tab={tabs.length > 1 ? current.key : null}>
        <TabPanel idPrefix={`${ids}-kind`} tab={kinds.length ? kind : null}>
          {ready && (
            <CatalogGrid
              cards={cards}
              long
              // Не во вкладке своих записей, где виденного большинство.
              dimSeen={current.key !== IN_CATALOG}
            />
          )}
        </TabPanel>
      </TabPanel>
    </section>
  );
}
