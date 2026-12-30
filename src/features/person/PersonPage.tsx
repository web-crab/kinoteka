import { useNavigate } from '@tanstack/react-router';
import { ArrowDownUp, Images } from 'lucide-react';
import {
  useId,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import { TitleList } from '../../app/PageLinks';
import { STAY, useHanded } from '../../app/pages';
import type { PersonSearch } from '../../app/router';
import { useCards } from '../../shared/cards';
import { cx } from '../../shared/lib/cx';
import { showTab } from '../../shared/lib/showTab';
import { lines, stops, walk } from '../../shared/lib/walk';
import type { Card } from '../../shared/domain/card';
import { sortWorks, type Born } from '../../shared/domain/person';
import { plural } from '../../shared/domain/titleMeta';
import type { Item } from '../../shared/domain/types';
import { IN_CATALOG, usePerson, usePersonAwards } from '../../shared/person';
import { isMissing } from '../../shared/trouble';
import type { PersonLink, PersonWindow } from '../../shared/tmdb/person';
import type { PersonRef } from '../../shared/tmdb/map';
import { HEAD_TEXT } from '../../shared/ui/Block';
import { SEGMENTS } from '../../shared/ui/buttonClass';
import { GRID, GRID_SIZES, PAGE } from '../../shared/ui/grid';
import { PersonPhoto } from '../../shared/ui/PersonPhoto';
import { TabTitle } from '../../shared/ui/TabTitle';
import {
  FactsBlank,
  WINDOW_FACTS,
  WINDOW_HEADER,
  WindowBlank,
  WINDOW_SIDE,
  WindowTitle,
  WindowTrouble,
} from '../../shared/ui/WindowTitle';
import { OutLink } from '../../shared/ui/OutLink';
import { PICTURE } from '../catalog/CardFrame';
import { TitleCard, TitleCardBlank } from '../catalog/TitleCard';
import { VirtualGrid } from '../catalog/VirtualGrid';
import { HeadPicture } from '../title/HeadPicture';
import { AwardCard } from './AwardCard';
import { PillTabs } from '../../shared/ui/SegmentTabs';

const NO_PERSON = 'Такого человека нет';

const cardKey = (card: Card) => card.item.id;

/**
 * «Оскары», «Эмми» и «Глобусы» человека карточками в ленте; без них — ничего. На компьютере лента
 * занимает высоту, оставшуюся рядом с фото, низ карточек — на низу фото: основа нулевая,
 * поэтому карточки не делают ряд выше; не меньше четырёх строк категории. Поле для полосы
 * прокрутки и рамки фокуса свисает вниз. Поле справа — шириной с маску: последнюю карточку и
 * карточку в фокусе она не гасит.
 */
function Awards(props: {
  person: PersonWindow;
  /** Лента: по ней ходит пульт. */
  ref: RefObject<HTMLUListElement | null>;
}) {
  const { person, ref } = props;
  const list = usePersonAwards(person);
  if (!list.length) return null;
  const won = list.filter((a) => a.award.won).length;
  const nominated = list.length - won;
  // Как у фильма: наград нет — раздел зовётся «Номинации».
  const title = won ? 'Награды' : 'Номинации';
  const first = list.findIndex(({ award }) => award.work);
  return (
    <section
      aria-label={title}
      className="col-span-full min-w-0 lg:mt-3 lg:flex lg:flex-1 lg:flex-col"
    >
      <h3 className={cx('m-0 mb-3', HEAD_TEXT)}>
        {title} <span className="text-mauve-500">{won || nominated}</span>
        {won > 0 && nominated > 0 && (
          <span className="ml-3 text-sm font-medium text-mauve-400">
            {plural(nominated, 'номинация', 'номинации', 'номинаций')}
          </span>
        )}
      </h3>
      <ul
        ref={ref}
        className="-mr-4 flex list-none scroll-pr-14 gap-3 overflow-x-auto p-0 pr-14 pb-1.5 [mask-image:linear-gradient(to_right,#000_calc(100%-56px),transparent)] lg:mr-0 lg:-mb-1.5 lg:[container-type:size] lg:min-h-32 lg:flex-1 lg:basis-0"
      >
        {list.map(({ award: a, item }, i) => (
          <AwardCard
            key={`${a.name}-${a.won}-${a.year}-${a.category}-${a.work?.media}-${a.work?.tmdb}`}
            award={a}
            item={item}
            stop={i === first}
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

/** Имя на родном языке, даты с возрастом, место; на узком экране под ними ссылки. */
function Facts(props: { person: PersonWindow; born: Born }) {
  const { person: p, born } = props;
  return (
    <div className={cx('items-start *:max-w-full break-words', WINDOW_FACTS)}>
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

/** Фото человека; если их больше одного — кнопка ко всем (шаг истории). */
function Photo(props: { person: Omit<PersonRef, 'sub'>; count: number }) {
  const { count } = props;
  const navigate = useNavigate();
  return (
    <HeadPicture
      label={`Фото: ${count}`}
      disabled={count < 2}
      onOpen={() =>
        void navigate({
          to: '/person/$id/photos',
          params: { id: props.person.id },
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
      {count > 1 && (
        <span
          aria-hidden="true"
          className="absolute right-2 bottom-2 inline-flex h-7 items-center gap-1.5 rounded-full bg-mauve-950/85 px-2.5 text-xs font-medium text-mauve-50 tabular-nums"
        >
          <Images size={14} strokeWidth={2.2} />
          {count}
        </span>
      )}
    </HeadPicture>
  );
}

/** Место фильмографии под шапкой и ряд над её карточками: у заготовки те же. */
const WORKS = 'mt-8 lg:mt-10';
const WORKS_HEAD = 'flex flex-wrap items-center gap-3';

/**
 * Место фильмографии, пока ответа TMDB нет: ряд с профессиями и порядком, под ним карточки,
 * сколько видно под шапкой на любом экране. Мигает одним слоем, а не каждая карточка своим.
 */
function WorksBlank() {
  return (
    <div aria-hidden="true" className={cx(WORKS, 'motion-safe:animate-pulse')}>
      <div className={WORKS_HEAD}>
        <span className={cx(SEGMENTS, 'h-10 w-64')} />
        <span className="ml-auto flex h-10 items-center">
          <span className="h-4 w-36 rounded-md bg-mauve-800" />
        </span>
      </div>
      <div className={cx(GRID, 'mt-3')}>
        {Array.from({ length: 10 }, (_, i) => (
          <TitleCardBlank key={i} />
        ))}
      </div>
    </div>
  );
}

/**
 * Работы карточками списка, в выбранном порядке. «Сначала лучшие» — по оценкам IMDb из
 * памяти: пока она не прочитана, карточек нет, чтобы они не прыгали. Заготовка тут не нужна:
 * память ждёт экран с логотипом (`firstScreen`).
 */
function Filmography(props: {
  works: readonly Item[];
  order: 'best' | 'new';
  /** Работы, где человек мелькнул: в «Сначала лучшие» последние. */
  minor: readonly string[];
  /** Виденное приглушено; не во вкладке своих записей, где виденного большинство. */
  dimSeen: boolean;
}) {
  const { works, order } = props;
  const { cards, ready } = useCards(works, { status: true });
  if (order === 'best' && !ready) return null;
  const sorted = sortWorks(cards, order, props.minor);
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
 * наружу и награды; профессии вкладками (и «В коллекции» — работы из каталога), фильмография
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
  const {
    person: p,
    base,
    trouble,
    retry,
    tabs,
    born,
  } = usePerson(id, useHanded().person);
  const ids = useId();
  // Вкладки из адреса у человека нет — открыта первая; её адрес не называет.
  const current = tabs.find((t) => t.key === tab) ?? tabs[0];
  const shown = current?.key;
  useLayoutEffect(() => {
    if (shown) showTab(`${ids}-tab-${shown}`);
  }, [ids, shown]);

  const side = useRef<HTMLDivElement>(null);
  const awards = useRef<HTMLUListElement>(null);
  const tools = useRef<HTMLDivElement>(null);
  // Ряды для пульта: ссылки, награды, профессии с порядком. Сам браузер ленту наград двигал по
  // 40 px, а с неё и с последней профессии уходил в карточки.
  const onKeyDown = (e: KeyboardEvent) => {
    const at = e.target;
    if (!(at instanceof HTMLElement)) return;
    // Порядок — родной список: ↑ и ↓ на нём его собственные.
    if (at.matches('select') && /^Arrow(Up|Down)$/.test(e.key)) return;
    const cards = stops(awards.current, 'a');
    const links = stops(side.current, 'a').filter((a) => !cards.includes(a));
    const works = stops(tools.current, 'button, select');
    // Сверху — на открытую профессию, а не на ближайшую.
    const open = works.find((el) => el.ariaSelected === 'true');
    const entry = open && !works.includes(at) ? [open] : works;
    walk(
      e,
      [...lines(links), cards, entry].filter((row) => row.length),
    );
  };

  if (trouble && !base) {
    return (
      <main className="page">
        <TabTitle name={isMissing(trouble) ? NO_PERSON : 'Человек'} />
        <div className={PAGE}>
          <WindowTrouble
            trouble={trouble}
            missing={NO_PERSON}
            onRetry={retry}
          />
        </div>
      </main>
    );
  }

  return (
    <main aria-labelledby="person-name" className="page">
      <TabTitle name={base?.name} />
      <div onKeyDown={onKeyDown} className={cx(PAGE, 'pt-4 pb-10 lg:pt-8')}>
        <div className={WINDOW_HEADER}>
          {/* Фото и имя карточки есть сразу, до ответа TMDB: шапка не прыгает. */}
          {base ? (
            <Photo person={base} count={p?.photos.length ?? 0} />
          ) : (
            <WindowBlank />
          )}
          <div ref={side} className={WINDOW_SIDE}>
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
            <div className="col-[2/-1] min-w-0 self-start lg:mt-2 lg:self-auto">
              {p ? (
                <Facts person={p} born={born} />
              ) : trouble ? (
                <WindowTrouble
                  trouble={trouble}
                  missing="Сведений нет"
                  onRetry={retry}
                />
              ) : (
                <FactsBlank className="gap-1.5 lg:gap-1" />
              )}
            </div>
            {p && <Awards person={p} ref={awards} />}
          </div>
        </div>
        {!p && !trouble && <WorksBlank />}
        {p && current && (
          <section className={WORKS}>
            {tabs.length > 1 && <h3 className="sr-only">Фильмография</h3>}
            <div ref={tools} className={WORKS_HEAD}>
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
                  className="h-10 cursor-pointer bg-transparent text-sm font-medium text-mauve-300"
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
                  minor={p.minor}
                  dimSeen={current.key !== IN_CATALOG}
                />
              </div>
            ) : (
              <Filmography
                works={current.works}
                order={order}
                minor={p.minor}
                dimSeen={current.key !== IN_CATALOG}
              />
            )}
          </section>
        )}
      </div>
    </main>
  );
}
