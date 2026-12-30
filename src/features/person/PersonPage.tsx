import { useNavigate } from '@tanstack/react-router';
import { Images } from 'lucide-react';
import {
  useId,
  useLayoutEffect,
  useRef,
  type FocusEvent,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import { STAY, useHanded, type PersonOnPage } from '../../app/pages';
import { cx } from '../../shared/lib/cx';
import { showInRow } from '../../shared/lib/showInRow';
import { CHOICE, lines, stops, walk } from '../../shared/lib/walk';
import type { Born } from '../../shared/domain/person';
import { plural } from '../../shared/domain/titleMeta';
import { usePerson, usePersonAwards } from '../../shared/person';
import { isMissing } from '../../shared/trouble';
import type { PersonLink, PersonWindow } from '../../shared/tmdb/person';
import type { PersonRef } from '../../shared/tmdb/map';
import { HEAD_TEXT } from '../../shared/ui/Block';
import { GRID_SIZES, PAGE } from '../../shared/ui/grid';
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
import { HomeButton } from '../../shared/ui/HomeButton';
import { Laurels } from '../../shared/ui/Laurels';
import { OutLink } from '../../shared/ui/OutLink';
import { PICTURE } from '../catalog/CardFrame';
import { HeadPicture } from '../title/HeadPicture';
import { AwardCard } from './AwardCard';
import { EmptyChair } from '../../shared/ui/EmptyScene';
import { Filmography, WorksBlank } from './Filmography';

const NO_PERSON = 'Здесь никого нет';

/**
 * Подводит ленту к карточке целиком: видную наполовину браузер при фокусе не двигает. Не для
 * мыши: карточка уехала бы из-под нажатия.
 */
function toFullSight(e: FocusEvent) {
  if (e.target.matches(':focus-visible'))
    e.target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/**
 * «Оскары», «Эмми» и «Глобусы» человека карточками в ленте; без них — ничего. На компьютере лента
 * занимает высоту, оставшуюся рядом с фото, низ карточек — на низу фото: основа нулевая,
 * поэтому карточки не делают ряд выше; не меньше трёх строк категории и названия работы. Поле для полосы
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
  return (
    <section
      aria-label={title}
      className="col-span-full min-w-0 lg:mt-3 lg:flex lg:flex-1 lg:flex-col"
    >
      <h2 className={cx('m-0 mb-3 flex items-center gap-2', HEAD_TEXT)}>
        <Laurels nomination={!won}>{won || nominated}</Laurels>
        {/* Одной строкой текста: мелкие слова стоят на той же линии, что и крупные. */}
        <span>
          {title}
          {won > 0 && nominated > 0 && (
            <span className="ml-3 text-sm font-medium text-mauve-400">
              {plural(nominated, 'номинация', 'номинации', 'номинаций')}
            </span>
          )}
        </span>
      </h2>
      <ul
        ref={ref}
        onFocus={toFullSight}
        className="-mr-4 flex list-none scroll-pr-14 gap-3 overflow-x-auto p-0 pr-14 pb-1.5 [mask-image:linear-gradient(to_right,#000_calc(100%-56px),transparent)] lg:mr-0 lg:-mb-1.5 lg:[container-type:size] lg:min-h-32 lg:flex-1 lg:basis-0"
      >
        {list.map(({ award: a, item }, i) => (
          <AwardCard
            key={`${a.name}-${a.won}-${a.year}-${a.category}-${a.work?.media}-${a.work?.tmdb}`}
            award={a}
            item={item}
            stop={i === 0}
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

/**
 * Страница человека: фото (кнопка ко всем фото), рядом имя, строка рождения с местом, ссылки
 * наружу и награды; профессии вкладками (и «В коллекции» — работы из каталога), фильмография
 * карточками с типами, фильтрами и порядком списка (весь выбор держит адрес). Имя и
 * фото от карточки есть сразу, остальное — заготовками, пока не ответит TMDB.
 */
export function PersonPage(props: PersonOnPage) {
  const { id, search } = props;
  const navigate = useNavigate();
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
  const current = tabs.find((t) => t.key === search.tab) ?? tabs[0];
  const shown = current?.key;
  useLayoutEffect(() => {
    const tab = document.getElementById(`${ids}-tab-${shown}`);
    if (tab) showInRow([tab]);
  }, [ids, shown]);

  const side = useRef<HTMLDivElement>(null);
  const awards = useRef<HTMLUListElement>(null);
  const jobs = useRef<HTMLDivElement>(null);
  const kinds = useRef<HTMLDivElement>(null);
  const order = useRef<HTMLDivElement>(null);
  const chips = useRef<HTMLDivElement>(null);
  // Ряды для пульта: ссылки, награды, профессии, типы с порядком, чипы. Сам браузер ленту наград
  // двигал по 40 px, а с неё и с последней профессии уходил в карточки. Обработчик — на шапке и на
  // рядах, не на странице: иначе каждое нажатие в карточках обмеряло бы все награды.
  const onKeyDown = (e: KeyboardEvent) => {
    const at = e.target;
    if (!(at instanceof HTMLElement)) return;
    const cards = stops(awards.current, 'li > *');
    const links = stops(side.current, 'a').filter((a) => !cards.includes(a));
    const types = stops(kinds.current, CHOICE);
    // От порядка — только кнопка: ссылки его открытого меню висят под ней.
    const sorting = stops(order.current, 'button');
    const works = stops(jobs.current, CHOICE);
    // Без типов порядок стоит в ряду профессий.
    const first = types.length ? works : [...works, ...sorting];
    // Из соседнего ряда — на открытую профессию, а не на ближайшую.
    const open = works.find((el) => el.ariaSelected === 'true');
    const entry = open && !first.includes(at) ? [open] : first;
    walk(
      e,
      [
        ...lines(links),
        cards,
        entry,
        types.length ? [...types, ...sorting] : [],
        ...lines(stops(chips.current, CHOICE)),
      ].filter((row) => row.length),
    );
  };

  if (trouble && !base) {
    return (
      <main className="page">
        <TabTitle name={isMissing(trouble) ? NO_PERSON : 'Человек'} />
        <div className={PAGE}>
          {!isMissing(trouble) && <HomeButton className="absolute top-3" />}
          <WindowTrouble
            trouble={trouble}
            missing={NO_PERSON}
            picture={<EmptyChair />}
            onRetry={retry}
          />
        </div>
      </main>
    );
  }

  return (
    <main aria-labelledby="person-name" className="page">
      <TabTitle name={base?.name} />
      <div className={cx(PAGE, 'pt-4 pb-10 lg:pt-8')}>
        <HomeButton />
        <div className={WINDOW_HEADER}>
          {/* Фото и имя карточки есть сразу, до ответа TMDB: шапка не прыгает. */}
          {base ? (
            <Photo person={base} count={p?.photos.length ?? 0} />
          ) : (
            <WindowBlank />
          )}
          <div ref={side} onKeyDown={onKeyDown} className={WINDOW_SIDE}>
            {/* На широком экране ссылки в углу: награды достают до низа фото. На узком они под
              именем, чтобы имя не переносилось. */}
            <WindowTitle
              id="person-name"
              title={base?.name ?? 'Человек'}
              loaded={Boolean(p)}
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
          <Filmography
            ids={ids}
            tabs={tabs}
            current={current}
            minor={p.minor}
            search={search}
            // Вкладка — не шаг истории: «Назад» уводит со страницы.
            onTab={(key) =>
              void navigate({
                to: '/person/$id',
                params: { id },
                search: {
                  ...search,
                  tab: key === tabs[0]?.key ? undefined : key,
                },
                replace: true,
                ...STAY,
              })
            }
            jobsRef={jobs}
            kindsRef={kinds}
            orderRef={order}
            chipsRef={chips}
            onKeyDown={onKeyDown}
          />
        )}
      </div>
    </main>
  );
}
