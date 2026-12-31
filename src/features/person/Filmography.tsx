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
import { NO_REFINE, type Refine } from '../../shared/domain/refine';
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
import { KindTabs } from '../catalog/KindTabs';
import { NothingFound } from '../catalog/ListHead';
import { CHIPS_ROW, Filters, OrderMenu } from '../catalog/ListTools';
import { TitleCardBlank } from '../catalog/TitleCard';

/** Место фильмографии под шапкой: у заготовки то же. */
const WORKS = 'mt-6';
/** Просвет под профессиями, тоже общий с заготовкой. */
const JOBS_GAP = 'mb-1';
/**
 * Телефон: ряд профессий у правого края гаснет. Обрезанный ровно между вкладками, он казался
 * целым. Поле справа — шириной с маску: последнюю вкладку она не гасит.
 */
const FADES =
  'max-lg:scroll-pr-10 max-lg:scroll-pl-4 max-lg:pr-10 max-lg:[mask-image:linear-gradient(to_right,#000_calc(100%-40px),transparent)]';

/**
 * Место фильмографии, пока ответа TMDB нет: профессии, типы с порядком и чипы, под ними карточки,
 * сколько видно под шапкой на любом экране. Мигает одним слоем, а не каждая карточка своим.
 */
export function WorksBlank() {
  return (
    <div aria-hidden="true" className={cx(WORKS, 'motion-safe:animate-pulse')}>
      <span className={cx(SEGMENTS, 'block h-11 w-64 tv:h-14', JOBS_GAP)} />
      <span className="mb-2 flex h-10 items-center justify-between max-lg:hidden tv:h-12">
        <span className="h-4 w-56 rounded-sm bg-mauve-800" />
        <span className="h-4 w-24 rounded-sm bg-mauve-800" />
      </span>
      <span className="mb-4 block h-10 w-80 max-lg:mb-3 max-lg:h-11 max-w-full rounded-full bg-mauve-900 tv:h-12" />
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
 * профессий), на телефоне — первый в ряду, где за ним типы и чипы и который листается весь, а
 * без них — рядом с профессиями. Всё о работах знает память: пока она не прочитана, карточек нет,
 * чтобы они не прыгали. Заготовка тут не нужна: память ждёт экран с логотипом (`firstScreen`).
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
          data-scroll-restoration-id="person-jobs"
          className={cx(
            'flex min-h-11 items-center overflow-x-auto [scrollbar-width:none]',
            tabs.length > 1 && FADES,
            bare ? 'max-lg:flex-1' : cx(JOBS_GAP, 'max-lg:-mx-4 max-lg:pl-4'),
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
            // Одна профессия — её именем, как во вкладке: «Фильмография» не говорила, кто это.
            <h2 className={HEAD_TEXT}>
              {current.name} <span className={COUNT}>{current.count}</span>
            </h2>
          )}
        </div>
        <div
          data-scroll-restoration-id="person-works"
          className={cx(
            'lg:contents',
            // Порядок на телефоне стоит раньше типов, и Tab идёт так же.
            !bare &&
              cx(
                CHIPS_ROW,
                'mb-2 flex items-center gap-2 max-lg:[reading-flow:flex-visual]',
              ),
          )}
        >
          {kinds.length > 0 && (
            <div className="max-lg:mr-2 max-lg:flex-none lg:mb-2">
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
              'flex flex-none items-center',
              !bare && 'max-lg:order-first max-lg:mr-2 max-lg:-ml-3',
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
              className="max-lg:contents lg:col-span-2 lg:mb-4"
            />
          )}
        </div>
      </div>
      <TabPanel idPrefix={ids} tab={tabs.length > 1 ? current.key : null}>
        <TabPanel idPrefix={`${ids}-kind`} tab={kinds.length ? kind : null}>
          {ready && !cards.length && (
            // Фильтр остался от другой профессии, а здесь под него ничего нет.
            <NothingFound search={refined(NO_REFINE)} nav={STAY} />
          )}
          {ready && cards.length > 0 && (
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
