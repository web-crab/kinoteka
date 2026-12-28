import { useLocation, useNavigate } from '@tanstack/react-router';
import { ArrowDownUp } from 'lucide-react';
import { useId } from 'react';
import { TitleList } from '../../app/PageLinks';
import { STAY } from '../../app/pages';
import type { PersonSearch } from '../../app/router';
import { useCards } from '../../shared/cards';
import { cx } from '../../shared/lib/cx';
import type { Card } from '../../shared/domain/card';
import { sortWorks, type Born } from '../../shared/domain/person';
import type { Item } from '../../shared/domain/types';
import { IN_CATALOG, usePerson, usePersonAwards } from '../../shared/person';
import type { PersonLink, PersonWindow } from '../../shared/tmdb/person';
import type { PersonRef } from '../../shared/tmdb/map';
import { Blank } from '../../shared/ui/Blank';
import { HEAD_TEXT } from '../../shared/ui/Block';
import {
  CARD_LINE,
  CARD_NAME,
  GRID,
  GRID_SIZES,
  PAGE,
} from '../../shared/ui/grid';
import { PersonPhoto } from '../../shared/ui/PersonPhoto';
import {
  WINDOW_FACTS,
  WINDOW_HEADER,
  WindowBlank,
  WINDOW_SIDE,
  WindowTitle,
  WindowTrouble,
} from '../../shared/ui/WindowTitle';
import { OutLink } from '../../shared/ui/OutLink';
import { PICTURE } from '../catalog/CardFrame';
import { TitleCard } from '../catalog/TitleCard';
import { VirtualGrid } from '../catalog/VirtualGrid';
import { HeadPicture } from '../title/HeadPicture';
import { AwardCard } from './AwardCard';
import { PillTabs } from '../../shared/ui/SegmentTabs';

const cardKey = (card: Card) => card.item.id;

/**
 * «Оскары», «Эмми» и «Глобусы» человека карточками в ленте; без них — ничего. На компьютере лента
 * занимает высоту, оставшуюся рядом с фото, низ карточек — на низу фото: основа нулевая,
 * поэтому карточки не делают ряд выше; не меньше четырёх строк категории. Поле для полосы
 * прокрутки и рамки фокуса свисает вниз.
 */
function Awards(props: { person: PersonWindow }) {
  const list = usePersonAwards(props.person);
  if (!list.length) return null;
  return (
    <section
      aria-label="Награды"
      className="col-span-full min-w-0 lg:mt-3 lg:flex lg:flex-1 lg:flex-col"
    >
      <h3 className={cx('m-0 mb-3', HEAD_TEXT)}>
        Награды <span className="text-mauve-500">{list.length}</span>
      </h3>
      <ul className="-mr-4 flex list-none gap-3 overflow-x-auto p-0 pb-1.5 [mask-image:linear-gradient(to_right,#000_calc(100%-56px),transparent)] lg:mr-0 lg:-mb-1.5 lg:[container-type:size] lg:min-h-32 lg:flex-1 lg:basis-0">
        {list.map(({ award: a, item }) => (
          <AwardCard
            key={`${a.name}-${a.won}-${a.year}-${a.category}-${a.work?.media}-${a.work?.tmdb}`}
            award={a}
            item={item}
          />
        ))}
      </ul>
    </section>
  );
}

/** Человек в других местах: IMDb, Instagram, свой сайт, каждое в новой вкладке. */
function Links(props: { links: readonly PersonLink[]; className: string }) {
  if (!props.links.length) return null;
  return (
    <div className={cx('flex-wrap items-center gap-2', props.className)}>
      {props.links.map((link) => (
        <OutLink key={link.name} href={link.url}>
          {link.name}
        </OutLink>
      ))}
    </div>
  );
}

const FACTS = cx(
  'col-[2/-1] items-start self-start lg:mt-2 lg:self-auto',
  WINDOW_FACTS,
);

/** Имя на родном языке, даты с возрастом, место; на узком экране под ними ссылки. */
function Facts(props: { person: PersonWindow; born: Born }) {
  const { person: p, born } = props;
  return (
    <div className={FACTS}>
      {/* Имя на родном языке, как оригинальное название фильма. */}
      {p.orig && (
        <div className="text-base font-medium text-mauve-300 lg:text-lg lg:leading-snug">
          {p.orig}
        </div>
      )}
      {born.dates && (
        <div>
          {born.dates} <span className="text-mauve-400">{born.age}</span>
        </div>
      )}
      {p.place && <div className="text-mauve-400 lg:basis-full">{p.place}</div>}
      <Links links={p.links} className="flex @min-[904px]:hidden" />
    </div>
  );
}

/**
 * Место сведений, пока TMDB не ответил: две полоски в высоту строки без двух пикселей сверху и
 * снизу; первая выше, как имя на родном языке. В узкой колонке телефона полоски короче, но так же одна к другой.
 */
function FactsBlank() {
  return (
    <div
      data-testid="facts-skeleton"
      aria-hidden="true"
      className={cx(FACTS, 'motion-safe:animate-pulse')}
    >
      <div className="flex w-full flex-col gap-1.5 lg:gap-1">
        <span className="my-0.5 h-5 w-[300px] max-w-full rounded-md bg-mauve-800" />
        <span className="my-0.5 h-[15px] w-[240px] max-w-4/5 rounded-md bg-mauve-800 lg:h-[18px] @min-[1400px]:h-5" />
      </div>
    </div>
  );
}

/** Фото человека; если их больше одного — кнопка ко всем (шаг истории). */
function Photo(props: {
  id: number;
  person: Pick<PersonRef, 'photo' | 'sex'>;
  count: number;
}) {
  const navigate = useNavigate();
  return (
    <HeadPicture
      name="Фото"
      count={props.count}
      onOpen={() =>
        void navigate({
          to: '/person/$id/photos',
          params: { id: props.id },
          search: (s: object) => ({ ...s, n: 1 }),
          ...STAY,
        })
      }
    >
      <PersonPhoto
        person={props.person}
        sizes={GRID_SIZES}
        imgClassName={PICTURE}
      />
    </HeadPicture>
  );
}

/**
 * Заготовки карточек, пока работ или их оценок нет: размером с настоящие, вместе с подписью,
 * поэтому на их месте карточки и встают. Мигают одним слоем, а не каждая своим.
 */
function CardBlanks(props: { count: number }) {
  return (
    <div
      data-testid="filmography-skeleton"
      aria-hidden="true"
      className={cx(GRID, 'mt-3 motion-safe:animate-pulse')}
    >
      {Array.from({ length: props.count }, (_, i) => (
        <span key={i} className="flex flex-col gap-2">
          <span className="block aspect-[2/3] rounded-xl bg-mauve-800" />
          <span className={CARD_NAME}>
            <Blank className="w-3/4" />
          </span>
          <span className={cx('-mt-1', CARD_LINE)}>
            <Blank className="w-1/2" />
          </span>
          <span className={cx('-mt-1.5 h-[1lh]', CARD_LINE)} />
        </span>
      ))}
    </div>
  );
}

/** Два ряда карточек на компьютере: столько видно под шапкой. */
const BLANKS = 10;

/** Место фильмографии, пока ответа TMDB нет: ряд с профессиями и порядком, под ним карточки. */
function WorksBlank() {
  return (
    <div aria-hidden="true" className="mt-8 lg:mt-10">
      <div className="flex flex-wrap items-center gap-3 motion-safe:animate-pulse">
        <span className="h-10 w-64 rounded-xl bg-mauve-900" />
        <span className="ml-auto flex h-[19px] items-center">
          <span className="h-4 w-36 rounded-md bg-mauve-800" />
        </span>
      </div>
      <CardBlanks count={BLANKS} />
    </div>
  );
}

/**
 * Работы карточками списка, в выбранном порядке. «Сначала лучшие» — по оценкам IMDb из
 * памяти: пока она не прочитана, стоят заготовки постеров, чтобы карточки не прыгали.
 */
function Filmography(props: {
  works: readonly Item[];
  order: 'best' | 'new';
  /** Виденное приглушено; не во вкладке своих записей, где виденного большинство. */
  dimSeen: boolean;
}) {
  const { works, order } = props;
  const { cards, ready } = useCards(works, { status: true });
  if (order === 'best' && !ready) {
    return <CardBlanks count={Math.min(works.length, BLANKS)} />;
  }
  const sorted = sortWorks(cards, order);
  // Только ряды у экрана: у известного актёра работ сотня и больше.
  return (
    <div className="mt-3">
      <TitleList ids={sorted.map(cardKey)}>
        <VirtualGrid
          items={sorted}
          keyOf={cardKey}
          className={GRID}
          render={(card) => (
            <TitleCard card={card} sizes={GRID_SIZES} dimSeen={props.dimSeen} />
          )}
        />
      </TitleList>
    </div>
  );
}

/**
 * Страница человека: фото (кнопка ко всем фото), рядом имя, строка рождения с местом, ссылки
 * наружу и награды; профессии вкладками (и «Добавлено» — работы из каталога), фильмография
 * карточками списка, сначала лучшие по IMDb или новые (порядок и вкладку держит адрес). Имя и
 * фото от карточки есть сразу, остальное — заготовками, пока не ответит TMDB.
 */
export function PersonPage(props: { id: number } & PersonSearch) {
  const { id, sort, tab } = props;
  const order = sort ?? 'best';
  const navigate = useNavigate();
  // Порядок и вкладка — не шаг истории: «Назад» уводит со страницы.
  const show = (search: PersonSearch) =>
    void navigate({
      to: '/person/$id',
      params: { id },
      search,
      replace: true,
      ...STAY,
    });
  const passed = useLocation({ select: (l) => l.state.person });
  const { person: p, base, noKey, error, tabs, born } = usePerson(id, passed);
  const trouble = noKey || error !== null;
  const ids = useId();
  // Вкладки из адреса у человека нет — открыта первая; её адрес не называет.
  const current = tabs.find((t) => t.key === tab) ?? tabs[0];

  return (
    <main aria-labelledby="person-name" className="page">
      <div className={cx(PAGE, 'pt-4 pb-10 lg:pt-8')}>
        <div className={WINDOW_HEADER}>
          {/* Фото и имя карточки есть сразу, до ответа TMDB: шапка не прыгает. */}
          {base ? (
            <Photo id={id} person={base} count={p?.photos.length ?? 0} />
          ) : (
            <WindowBlank />
          )}
          <div className={WINDOW_SIDE}>
            {/* На широком экране ссылки в углу: награды достают до низа фото. На узком они под
              именем, чтобы имя не переносилось. */}
            <WindowTitle
              id="person-name"
              title={base?.name ?? 'Человек'}
              end={
                p && (
                  <Links links={p.links} className="hidden @min-[904px]:flex" />
                )
              }
            />
            {p ? (
              <Facts person={p} born={born} />
            ) : trouble ? (
              <div className="col-[2/-1] min-w-0 lg:mt-4">
                <WindowTrouble noKey={noKey} error={error} />
              </div>
            ) : (
              <FactsBlank />
            )}
            {p && <Awards person={p} />}
          </div>
        </div>
        {!p && !trouble && <WorksBlank />}
        {current && (
          <section className="mt-8 lg:mt-10">
            <div className="flex flex-wrap items-center gap-3">
              {tabs.length > 1 ? (
                <div className="max-w-full overflow-x-auto">
                  <PillTabs
                    label="Профессии"
                    idPrefix={ids}
                    tabs={tabs}
                    value={current.key}
                    onChange={(key) =>
                      show({
                        sort,
                        tab: key === tabs[0]?.key ? undefined : key,
                      })
                    }
                  />
                </div>
              ) : (
                <h3 className={cx('m-0', HEAD_TEXT)}>
                  Фильмография{' '}
                  <span className="text-mauve-500">{current.count}</span>
                </h3>
              )}
              <label className="ml-auto inline-flex items-center gap-1.5 text-sm font-medium text-mauve-400">
                <ArrowDownUp size={16} strokeWidth={2.2} aria-hidden="true" />
                <select
                  aria-label="Порядок"
                  value={order}
                  onChange={(e) =>
                    show({
                      tab,
                      sort: e.target.value === 'new' ? 'new' : undefined,
                    })
                  }
                  className="cursor-pointer bg-transparent text-sm font-medium text-mauve-300"
                >
                  <option value="best">Сначала лучшие</option>
                  <option value="new">Сначала новые</option>
                </select>
              </label>
            </div>
            {tabs.length > 1 ? (
              <div
                id={`${ids}-panel`}
                role="tabpanel"
                aria-labelledby={`${ids}-tab-${current.key}`}
              >
                <Filmography
                  works={current.works}
                  order={order}
                  dimSeen={current.key !== IN_CATALOG}
                />
              </div>
            ) : (
              <Filmography
                works={current.works}
                order={order}
                dimSeen={current.key !== IN_CATALOG}
              />
            )}
          </section>
        )}
      </div>
    </main>
  );
}
