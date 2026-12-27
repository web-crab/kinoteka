import { useNavigate } from '@tanstack/react-router';
import { ArrowDownUp, Images } from 'lucide-react';
import { useId } from 'react';
import { TitleList } from '../../app/PageLinks';
import { STAY } from '../../app/pages';
import type { PersonSearch } from '../../app/router';
import { useCards } from '../../shared/cards';
import { cx } from '../../shared/lib/cx';
import type { Card } from '../../shared/domain/card';
import { sortWorks } from '../../shared/domain/person';
import type { Item } from '../../shared/domain/types';
import { IN_CATALOG, usePerson, usePersonAwards } from '../../shared/person';
import type { PersonLink, PersonWindow } from '../../shared/tmdb/person';
import { HEAD_TEXT } from '../../shared/ui/Block';
import { GRID, GRID_SIZES, PAGE } from '../../shared/ui/grid';
import { PersonPhoto } from '../../shared/ui/PersonPhoto';
import {
  WINDOW_FACTS,
  WINDOW_HEADER,
  WindowBlank,
  WINDOW_SIDE,
  WindowTitle,
} from '../../shared/ui/WindowTitle';
import { OutLink } from '../../shared/ui/OutLink';
import { CardFrame, PICTURE } from '../catalog/CardFrame';
import { TitleCard } from '../catalog/TitleCard';
import { VirtualGrid } from '../catalog/VirtualGrid';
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

/**
 * Фото человека; если их больше одного — кнопка, которая открывает все поверх страницы, во весь
 * экран (шаг истории), их число в её углу.
 */
function Photo(props: { person: PersonWindow }) {
  const { person: p } = props;
  const navigate = useNavigate();
  const photo = (
    <PersonPhoto person={p} sizes={GRID_SIZES} imgClassName={PICTURE} />
  );
  if (p.photos.length < 2) {
    return <div className="col-start-1 self-start">{photo}</div>;
  }
  return (
    <button
      type="button"
      aria-label={`Фото: ${p.photos.length}`}
      onClick={() =>
        void navigate({
          to: '/person/$id/photos',
          params: { id: p.id },
          search: (s: object) => ({ ...s, n: 1 }),
          ...STAY,
        })
      }
      className="group relative col-start-1 block w-full self-start outline-none"
    >
      <CardFrame className="block">
        {photo}
        <span
          aria-hidden="true"
          className="absolute right-2 bottom-2 inline-flex h-7 items-center gap-1.5 rounded-full bg-mauve-950/85 px-2.5 text-xs font-medium text-mauve-50 tabular-nums"
        >
          <Images size={14} strokeWidth={2.2} />
          {p.photos.length}
        </span>
      </CardFrame>
    </button>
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
    return (
      <div
        data-testid="filmography-skeleton"
        aria-hidden="true"
        className={cx(GRID, 'mt-3')}
      >
        {works.slice(0, 8).map((w) => (
          <span
            key={w.id}
            className="block aspect-[2/3] rounded-xl bg-mauve-800 motion-safe:animate-pulse"
          />
        ))}
      </div>
    );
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
 * карточками списка, сначала лучшие по IMDb или новые (порядок и вкладку держит адрес).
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
  const { person: p, error, tabs, born } = usePerson(id);
  const ids = useId();

  if (!p) {
    return (
      <main aria-labelledby="person-name" className="page">
        <div className={cx(PAGE, 'pt-4 pb-10 lg:pt-8')}>
          <div className={WINDOW_HEADER}>
            <WindowBlank />
            <div className={WINDOW_SIDE}>
              <WindowTitle id="person-name" title="Человек" />
              <div className="col-[2/-1] min-w-0 lg:mt-4">
                {error ? (
                  <p className="m-0 text-[13px] text-mauve-400">{error}</p>
                ) : (
                  <div
                    data-testid="person-skeleton"
                    aria-hidden="true"
                    className="flex flex-col gap-2.5"
                  >
                    {[90, 70, 80, 60].map((w) => (
                      <span
                        key={w}
                        className="block h-4 rounded-md bg-mauve-800 motion-safe:animate-pulse"
                        style={{ width: `${w}%` }}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  // Вкладки из адреса у человека нет — открыта первая; её адрес не называет.
  const current = tabs.find((t) => t.key === tab) ?? tabs[0];

  return (
    <main aria-labelledby="person-name" className="page">
      <div className={cx(PAGE, 'pt-4 pb-10 lg:pt-8')}>
        <div className={WINDOW_HEADER}>
          <Photo person={p} />
          <div className={WINDOW_SIDE}>
            {/* На широком экране ссылки в углу: награды достают до низа фото. На узком они под
              именем, чтобы имя не переносилось. */}
            <WindowTitle
              id="person-name"
              title={p.name}
              end={
                <Links links={p.links} className="hidden @min-[904px]:flex" />
              }
            />
            <div
              className={cx(
                'col-[2/-1] items-start self-start lg:mt-2 lg:self-auto',
                WINDOW_FACTS,
              )}
            >
              {/* Имя на родном языке, как оригинальное название фильма. */}
              {p.orig && (
                <div className="text-base font-medium text-mauve-300 lg:text-lg lg:leading-snug">
                  {p.orig}
                </div>
              )}
              {born.dates && (
                <div>
                  {born.dates}{' '}
                  <span className="text-mauve-400">{born.age}</span>
                </div>
              )}
              {p.place && (
                <div className="text-mauve-400 lg:basis-full">{p.place}</div>
              )}
              <Links links={p.links} className="flex @min-[904px]:hidden" />
            </div>
            <Awards person={p} />
          </div>
        </div>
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
