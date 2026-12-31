import { useNavigate } from '@tanstack/react-router';
import { Cake, Images } from 'lucide-react';
import { STAY, useHanded, type PersonOnPage } from '../../app/pages';
import { cx } from '../../shared/lib/cx';
import { stepInRow } from '../../shared/lib/stepInRow';
import { toFullSight } from '../../shared/lib/toFullSight';
import { bornText } from '../../shared/domain/person';
import { plural } from '../../shared/domain/titleMeta';
import { usePerson, usePersonAwards } from '../../shared/person';
import type { PersonLink, PersonWindow } from '../../shared/tmdb/person';
import type { PersonRef } from '../../shared/tmdb/map';
import { HEAD_TEXT } from '../../shared/ui/Block';
import { GRID_SIZES, PAGE } from '../../shared/ui/grid';
import { PLATE } from '../../shared/ui/plate';
import { PersonPhoto } from '../../shared/ui/PersonPhoto';
import { TabTitle } from '../../shared/ui/TabTitle';
import { TroublePage } from '../../shared/ui/TroublePage';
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
const LATE = 'Страница задерживается';
/** На телефоне фото меньше постера фильма, 96×144: работы начинаются выше (выбор пользователя). */
const HEADER = cx(
  WINDOW_HEADER,
  'max-lg:grid-cols-[96px_minmax(0,1fr)]! max-lg:gap-x-4!',
);

/**
 * Полоса прокрутки ленты: тонкая, без дорожки, под курсором светлее. Второй ряд — для Safari, где
 * первого ещё нет; остальные браузеры, увидев первый, его не читают. На экране обычной плотности,
 * как у телевизора (1 и 1,25), первый снят: полоса там стоит всегда, и по нему Chrome рисует её
 * системной, а по второму — тонкой и круглой. Ноутбуку (2) второй ряд нельзя: полоса, которую
 * система прячет, встала бы насовсем.
 */
const AWARDS_BAR = cx(
  'scrollbar-thin scrollbar-thumb-mauve-700 scrollbar-track-transparent hover:scrollbar-thumb-mauve-400',
  'supports-[selector(::-webkit-scrollbar)]:[@media(max-resolution:1.5dppx)]:[scrollbar-color:auto]! supports-[selector(::-webkit-scrollbar)]:[@media(max-resolution:1.5dppx)]:[scrollbar-width:auto]!',
  '[&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-mauve-700 hover:[&::-webkit-scrollbar-thumb]:bg-mauve-400',
);

/**
 * «Оскары», «Эмми» и «Глобусы» человека карточками в ленте; без них — ничего. На компьютере лента
 * занимает высоту, оставшуюся рядом с фото, низ карточек — на низу фото: основа нулевая,
 * поэтому карточки не делают ряд выше; не меньше трёх строк категории и названия работы. Поле для полосы
 * прокрутки и рамки фокуса свисает вниз. Поле справа — шириной с маску: последнюю карточку и
 * карточку в фокусе она не гасит.
 */
function Awards(props: { person: PersonWindow }) {
  const { person } = props;
  const list = usePersonAwards(person);
  if (!list.length) return null;
  const won = list.filter((a) => a.award.won).length;
  const nominated = list.length - won;
  // Как у фильма: наград нет — раздел зовётся «Номинации».
  const title = won ? 'Награды' : 'Номинации';
  return (
    <section
      aria-label={title}
      className="col-span-full lg:mt-3 lg:flex lg:flex-1 lg:flex-col"
    >
      <h2 className={cx('mb-3 flex items-center gap-2', HEAD_TEXT)}>
        <Laurels nomination={!won}>{won || nominated}</Laurels>{' '}
        {/* Одной строкой текста: мелкие слова стоят на той же линии, что и крупные. */}
        <span>
          {title}{' '}
          {won > 0 && nominated > 0 && (
            <span className="ml-3 text-sm font-medium text-mauve-400 tv:text-lg">
              {plural(nominated, 'номинация', 'номинации', 'номинаций')}
            </span>
          )}
        </span>
      </h2>
      <ul
        onFocus={toFullSight}
        onKeyDown={(e) => stepInRow(e, 'li > *')}
        data-scroll-restoration-id="person-awards"
        className={cx(
          AWARDS_BAR,
          '-mr-4 flex scroll-pr-14 gap-3 overflow-x-auto pr-14 pb-1.5 [mask-image:linear-gradient(to_right,#000_calc(100%-56px),transparent)] lg:mr-0 lg:-mb-1.5 lg:[container-type:size] lg:min-h-32 lg:flex-1 lg:basis-0',
        )}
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

/**
 * Имя на родном языке, профессия, если её не называет вкладка, даты с возрастом, место; на узком
 * экране под ними ссылки. В день рождения после возраста торт.
 */
function Facts(props: { person: PersonWindow }) {
  const p = props.person;
  const born = bornText(p.birthday, p.deathday, new Date(), p.sex === 'woman');
  return (
    <div className={cx('break-words', WINDOW_FACTS)}>
      {/* Имя на родном языке, как оригинальное название фильма. */}
      {p.orig && (
        <div className="text-base font-medium lg:text-lg lg:leading-snug tv:text-xl">
          {p.orig}
        </div>
      )}
      {p.job && <div>{p.job}</div>}
      {born.dates && (
        <div>
          {born.dates} <span className="text-mauve-400">{born.age}</span>
        </div>
      )}
      {born.today && (
        <div className="text-mauve-50">
          <Cake
            size="1.1em"
            strokeWidth={2.2}
            aria-hidden="true"
            className="mr-1.5 inline-block align-[-0.125em]"
          />
          С днём рождения!
        </div>
      )}
      {p.place && <div className="text-mauve-400 lg:basis-full">{p.place}</div>}
      <Links links={p.links} className="mt-1.5 flex @min-[904px]:hidden" />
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
          className={cx(
            'absolute right-1.5 bottom-1.5 tv:right-2 tv:bottom-2',
            PLATE,
          )}
        >
          <Images size="1em" strokeWidth={2.2} />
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
  const { person: p, trouble, retry } = usePerson(id);
  const passed = useHanded().person;
  // Имя и фото карточки, с которой открыли, есть сразу, до ответа TMDB: шапка не прыгает.
  const base = p ?? passed;

  if (trouble && !base) {
    return (
      <main className="page">
        <TroublePage
          trouble={trouble}
          missing={NO_PERSON}
          late={LATE}
          picture={<EmptyChair />}
          onRetry={retry}
        />
      </main>
    );
  }

  return (
    <main aria-labelledby="person-name" className="page">
      <TabTitle name={base?.name} />
      <div className={cx(PAGE, 'pt-4 pb-10 lg:pt-8')}>
        <HomeButton />
        <div className={HEADER}>
          {base ? (
            <Photo person={base} count={p?.photos.length ?? 0} />
          ) : (
            <WindowBlank />
          )}
          <div className={WINDOW_SIDE}>
            {/* На широком экране ссылки в углу: награды достают до низа фото. На узком они под
              именем, чтобы имя не переносилось. */}
            <WindowTitle
              id="person-name"
              title={base?.name}
              stage={Boolean(p)}
              end={
                p && (
                  <Links links={p.links} className="hidden @min-[904px]:flex" />
                )
              }
            />
            <div className="col-[2/-1] lg:mt-2">
              {p ? (
                <Facts person={p} />
              ) : trouble ? (
                <WindowTrouble
                  trouble={trouble}
                  missing="Подробностей не нашлось"
                  late={LATE}
                  onRetry={retry}
                />
              ) : (
                <FactsBlank className="gap-1.5 lg:gap-1" />
              )}
            </div>
            {p && <Awards person={p} />}
          </div>
        </div>
        {!p && !trouble && <WorksBlank />}
        {p && p.tabs.length > 0 && <Filmography person={p} search={search} />}
      </div>
    </main>
  );
}
