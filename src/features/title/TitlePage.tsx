import { useEffect, useRef } from 'react';
import { useCatalog, useServices, useToday } from '../../app/context';
import { BlankClapper } from '../../shared/ui/EmptyScene';
import { useHanded } from '../../app/pages';
import {
  commitMessage,
  leaveList,
  markSeen,
  returnToList,
  setFollow,
  setStatus,
} from '../../shared/domain/catalog';
import type { Card } from '../../shared/domain/card';
import { KIND_NAMES, type StatusInfo } from '../../shared/domain/labels';
import { rezkaOf, rezkaSearch } from '../../shared/domain/rezka';
import { capital, lengthText } from '../../shared/domain/titleMeta';
import type { Item, Media } from '../../shared/domain/types';
import { aheadText, outText } from '../../shared/follow/text';
import { cx } from '../../shared/lib/cx';
import { idle } from '../../shared/lib/idle';
import { usePassed } from '../../shared/lib/usePassed';
import { withSeason, type TitleWindow } from '../../shared/tmdb/window';
import { pickSeason } from '../../shared/domain/season';
import { useSeason, useTitle } from '../../shared/title';
import { HomeButton } from '../../shared/ui/HomeButton';
import { OutLink } from '../../shared/ui/OutLink';
import { PAGE } from '../../shared/ui/grid';
import { RatingStar } from '../../shared/ui/RatingStar';
import { TabTitle } from '../../shared/ui/TabTitle';
import { TroublePage } from '../../shared/ui/TroublePage';
import { TmdbImage } from '../../shared/ui/TmdbImage';
import {
  BIG_NUMBER,
  FactsBlank,
  NUMBER_NOTE,
  TopPlate,
  WINDOW_FACTS,
  WINDOW_HEADER,
  WindowBlank,
  WINDOW_SIDE,
  WindowTitle,
  WindowTrouble,
} from '../../shared/ui/WindowTitle';
import { CatalogGrid } from '../catalog/CatalogGrid';
import { PeopleGrid } from '../catalog/PeopleGrid';
import { About } from './About';
import { AwardsPanel } from './AwardsPanel';
import { FollowSwitch } from './FollowSwitch';
import { Neighbours } from './Neighbours';
import { HeadPoster } from './HeadPoster';
import { Part, PART } from './Part';
import { ReviewsButton } from './Reviews';
import { Schedule } from './Schedule';
import { Seasons } from './Seasons';
import { Similar } from './Similar';
import { StatusRow } from './StatusRow';
import { StickyBar } from './StickyBar';
import { TagMenu } from './TagMenu';
import { TrailerButton } from './Trailer';

/**
 * «★ 8.7 IMDb» из памяти, крупно: главное число страницы. Приглушённое «— IMDb», если фильма в
 * ней нет; без памяти — ничего. Ссылка на страницу IMDb; номер её приходит с ответом TMDB, до него
 * `a` без адреса — тот же элемент, и место под пальцем не меняется.
 */
function Score(props: {
  value: number | null | undefined;
  /** Номер IMDb: «tt0133093». */
  imdb: string | null | undefined;
}) {
  const { value, imdb } = props;
  if (value === undefined) return null;
  return (
    <a
      href={imdb ? `https://www.imdb.com/title/${imdb}/` : undefined}
      target="_blank"
      rel="noopener noreferrer"
      className={cx(BIG_NUMBER, 'gap-2')}
    >
      <RatingStar rating={value} size="0.8em" />
      <span>
        {value === null ? (
          <>
            <span aria-hidden="true" className="text-mauve-400">
              —
            </span>
            <span className="sr-only">без оценки</span>
          </>
        ) : (
          value.toFixed(1)
        )}{' '}
        <small className={NUMBER_NOTE}>IMDb</small>
      </span>
    </a>
  );
}

const NBSP = '\u00a0';
/** Слова, которые не разрываются: «2 ч 16 мин», «73 серии по 1 ч»; после запятой можно. */
const glued = (text: string) =>
  text.replaceAll(' ', NBSP).replaceAll(`,${NBSP}`, ', ');

/** «HDRezka ↗»: поиск на зеркале из каталога, в новой вкладке. */
function RezkaLink(props: { title: string }) {
  const href = rezkaSearch(rezkaOf(useCatalog().catalog), props.title);
  return href ? <OutLink href={href}>HDRezka</OutLink> : null;
}

/** Что знает только TMDB: пока не ответил, место держат обычные слова. */
type Told = Pick<TitleWindow, 'countries' | 'episode' | 'age'> & {
  item?: Item;
};
const NOT_TOLD: Told = { countries: '', episode: '', age: '' };
const usual = (media: Media): Told => ({
  countries: 'США',
  episode: media === 'tv' ? 'по 45 мин' : '',
  age: '16+',
});

/** Просвет между строками сведений, полосками на их месте и оценкой. */
const FACTS_GAP = 'gap-1.5 lg:gap-2.5';

/**
 * Строки сведений. Пока TMDB не ответил, они невидимы и держат место: всё, кроме `usual`, карточка
 * уже знает, поэтому строк и переносов столько же, и оценка под ними стоит. Поверх — полоски, а
 * после сбоя — то, что знает карточка.
 */
function Facts(props: { base: Item; card: Card; told: Told }) {
  const { base, card, told } = props;
  const orig = told.item?.orig || base.orig;
  // Три куска: годы и страны; длина; жанры. На телефоне каждый своей строкой, на
  // компьютере — жанры и длина сериала: в общем ряду они переносились или нет смотря по странам,
  // и с ответом TMDB оценка прыгала. Длина не разрывается. Типа здесь нет ни у кого:
  // сериал видно по сезонам, фильм — по длине.
  const when = [card.years, told.countries].filter(Boolean).join(', ');
  const more = lengthText(card.more, card.facts.episodes, told.episode);
  const genres = capital(card.genres);
  const hasOrig = Boolean(orig) && orig !== base.title;
  const age = told.age && (
    <span className="inline-flex flex-none rounded-sm bg-mauve-200 px-1 text-xs leading-[18px] font-semibold text-mauve-950 tv:text-[15px] tv:leading-[22px]">
      {told.age}
    </span>
  );
  return (
    <>
      {/* Возраст — рядом с оригинальным названием, а если его нет — рядом с годами. */}
      {hasOrig && (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="text-base leading-tight font-medium text-mauve-200 lg:text-lg tv:text-xl">
            {orig}
          </span>
          {age}
        </div>
      )}
      {/* Не шире тёмной части кадра: дальше жанры на белом снегу не прочесть (контраст 4,5). */}
      <div className={cx(WINDOW_FACTS, 'lg:max-w-[30rem]')}>
        {(when || (!hasOrig && age)) && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {when && <span>{when}</span>}
            {!hasOrig && age}
          </div>
        )}
        {more && (
          <div className={cx(base.media === 'tv' && 'lg:basis-full')}>
            {glued(more)}
          </div>
        )}
        {genres && <div className="lg:basis-full">{genres}</div>}
      </div>
    </>
  );
}

/** «О чём» и справа от него награды, у фильма и у сериала одинаково. */
const ABOUT = cx(
  PART,
  'flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-14',
);

/**
 * Страница фильма или сериала. Постер и название есть сразу; сведения, списки и теги,
 * описание с наградами, части коллекции, создатели, актёры и похожее приходят
 * вместе с ответом TMDB, до него — скелет. Записи каталога списки и теги ответа не ждут, а без
 * него они есть у любой: фильм всё равно можно сохранить или убрать и вернуть.
 */
export function TitlePage(props: {
  media: Media;
  id: number;
  /** У сериала — сезон из адреса и как выбрать другой (null — никакой). */
  season?: number;
  onSeason: (n: number | null) => void;
}) {
  const { media, id } = props;
  const itemId = `${media}:${id}`;
  const services = useServices();
  const { item, list } = useHanded();
  const {
    mine,
    base,
    was,
    card,
    data,
    trouble,
    parts,
    ready,
    coming,
    news,
    followed,
    switchable,
    fresh,
    newsDay,
  } = useTitle(media, id, item);
  // Сезон из адреса, если он у сериала есть: когда придёт, его состав и сценаристы встают на
  // место сериальных, а описание — отдельно, под сезонами.
  const chosen = pickSeason(props.season, data?.seasons ?? []);
  const { season, trouble: noSeason } = useSeason(id, chosen);
  const shown = data && withSeason(data, season);
  // Чей состав и чьи сценаристы на экране: у сезона своих может не быть, тогда сериальные.
  const castOf = season?.cast.length ? season.n : undefined;
  const crewOf = season?.writers.length ? season.n : undefined;
  const [passed, sentinel] = usePassed();
  const backdrop =
    data?.backdrop && services.backend.imageUrl(data.backdrop, 'w1280');
  // Телефон: место под кадр держим и до ответа, и после сбоя, иначе шапка прыгнула бы.
  const framed = !data || Boolean(data.backdrop);
  // Топ, в котором фильм нашла карточка: своего типа или соседнего, если IMDb считает его
  // иначе, чем TMDB (мультфильм или нет).
  const place =
    card?.top && card.topKind
      ? { place: card.top, kind: card.topKind, id }
      : null;
  const now = () => new Date().toISOString();
  const today = useToday();
  const pick =
    base &&
    ((s: StatusInfo) => {
      // Второе нажатие на список убирает из него. Тоста нет: выбор виден на самой кнопке.
      const off = mine?.status === s.key;
      if (off) {
        services.catalog.change(
          leaveList(base.id, s.key),
          commitMessage.leave(s.name, base.title),
        );
      } else {
        services.catalog.change(
          // Нажали тот же список снова: снятие было лишним.
          !mine?.status && was?.status === s.key
            ? returnToList(was)
            : setStatus(base, s.key, base.kind, now()),
          commitMessage.status(s.name, base.title),
        );
      }
    });
  // Открыли страницу с новым — оно увидено по день события (`newsDay`), не по сегодня. Раз на этот
  // день: тихое сохранение, не пройдя, вернуло бы запись «новой», и правка пошла бы по кругу.
  // Ответ TMDB может прийти после файла и знать о событии позже — тогда пишется и оно.
  // Не сразу: правка каталога задержала бы саму страницу, на медленном устройстве в полтора раза.
  const marked = useRef('');
  useEffect(() => {
    if (!fresh || !mine || !newsDay) return;
    const mark = `${mine.id} ${newsDay}`;
    if (marked.current === mark) return;
    marked.current = mark;
    idle(() =>
      services.catalog.change(
        markSeen(mine.id, newsDay),
        commitMessage.seen(mine.title),
        { quiet: true },
      ),
    );
  }, [fresh, mine, newsDay, services]);
  // Записи не из каталога «Следить» кладёт её в «Напотом», с тем же типом, что и кнопка
  // списка: без ответа TMDB — с типом карточки.
  const follow = () => {
    if (!base) return;
    const on = !followed;
    services.catalog.change(
      setFollow(base, on, base.kind, now()),
      commitMessage.follow(on, base.title),
    );
  };
  const late = `${base ? KIND_NAMES[base.kind] : media === 'tv' ? 'Сериал' : 'Фильм'} задерживается`;
  if (trouble && !base) {
    return (
      <main className="page">
        <TroublePage
          trouble={trouble}
          missing={media === 'tv' ? 'Такого сериала нет' : 'Такого фильма нет'}
          late={late}
          picture={<BlankClapper />}
        />
      </main>
    );
  }
  // Открыли по ссылке — до ответа не известно ничего.
  const facts = (told: Told) =>
    base && card && <Facts base={base} card={card} told={told} />;
  const lists = base && pick && (
    <>
      <StatusRow value={mine?.status} onPick={pick} />
      <FollowSwitch
        out={outText(news)}
        line={aheadText(news, today)}
        on={switchable ? followed : undefined}
        onToggle={follow}
      />
      <TagMenu mine={mine} base={base} />
    </>
  );

  return (
    <main aria-labelledby="title-name" className="page pb-10">
      <TabTitle name={base?.title} />
      <StickyBar shown={passed && Boolean(base)} title={base?.title ?? ''}>
        {pick && <StatusRow compact value={mine?.status} onPick={pick} />}
      </StickyBar>
      {/* Кадр лежит вне `PAGE`: он от края экрана, а содержимое на очень широком экране стоит
          посередине. Где он и как гаснет — `.page-backdrop` в index.css. */}
      <div className="relative">
        {backdrop && (
          <div aria-hidden="true" className="page-backdrop">
            <TmdbImage
              src={backdrop}
              srcSet={`${backdrop} 1280w`}
              sizes="100vw"
              eager
              fallback={null}
              className="size-full object-cover object-[center_25%]"
            />
          </div>
        )}
        <div
          className={cx(
            PAGE,
            'pt-4 lg:pt-8',
            framed && 'max-sm:pt-(--frame-room)',
          )}
        >
          <HomeButton
            className={cx(
              framed &&
                'max-sm:absolute max-sm:top-3 max-sm:left-4 max-sm:mb-0',
            )}
          />
          <div className={WINDOW_HEADER}>
            {/* Постер карточки есть сразу, до ответа TMDB: шапка не прыгает. */}
            {base ? <HeadPoster item={base} /> : <WindowBlank />}
            {/* Рядом с постером: название и сведения у верха, списки и теги у низа, а на
                телевизоре, где постер выше слов, — сразу за оценкой. */}
            <div className={WINDOW_SIDE}>
              <WindowTitle
                id="title-name"
                title={base?.title}
                end={<Neighbours id={itemId} list={list} />}
                stage={`${Boolean(data)} ${switchable} ${Boolean(noSeason)}`}
              />
              {/* Оценка с местом в топе не пересоздаётся, что бы ни стояло над ней: на ней может
                  быть фокус пульта или палец. */}
              <div
                className={cx(
                  'col-[2/-1] flex min-w-0 flex-col items-start lg:mt-2',
                  FACTS_GAP,
                )}
              >
                {data ? (
                  facts(data)
                ) : trouble ? (
                  <div className="grid *:flex *:flex-col *:items-start *:[grid-area:1/1]">
                    <div className={cx('invisible', FACTS_GAP)}>
                      {facts(usual(media))}
                    </div>
                    <div className={FACTS_GAP}>{facts(NOT_TOLD)}</div>
                  </div>
                ) : (
                  <FactsBlank className={FACTS_GAP}>
                    {facts(usual(media))}
                  </FactsBlank>
                )}
                {/* Оценка и место в топе — из памяти, их видно и без ответа TMDB. За ними —
                    кнопки: до ответа они невидимы и держат место, на телефоне это целые строки. */}
                <div className="mt-1 flex flex-wrap items-center gap-2 lg:mt-2">
                  <Score value={card?.rating} imdb={data?.imdb} />
                  {place && <TopPlate top={place} />}
                  <div className={cx('contents', !data && 'invisible')}>
                    {(!data || data.trailer) && (
                      <TrailerButton media={media} id={id} />
                    )}
                    {(!data || data.imdb) && (
                      <ReviewsButton media={media} id={id} />
                    )}
                    {base && <RezkaLink title={base.title} />}
                  </div>
                </div>
              </div>
              {/* Запись каталога (`was`) — сразу, новая ждёт от TMDB своего типа. */}
              {lists && (was || data || trouble) && (
                <div className="relative col-span-full flex flex-col items-start gap-3 lg:mt-auto lg:gap-2 lg:pt-4 lg:on-tv:mt-0 lg:on-tv:pt-6">
                  {lists}
                  {/* Уехало вверх, за край: его сменяет липкая полоса. */}
                  <span
                    ref={sentinel}
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Под шапкой, а не на месте сведений: сбой не сдвигает ни оценку, ни кнопки. */}
      {trouble && (
        <div className={cx(PAGE, PART)}>
          <WindowTrouble
            trouble={trouble}
            missing="Подробностей не нашлось"
            late={late}
          />
        </div>
      )}
      {data && shown && base && card && (
        <div className={PAGE}>
          {/* Описание, справа награды; у сериала под ними сезоны и описание
              выбранного. Описание сериала стоит и с выбранным сезоном: исчезнув, оно сдвинуло
              бы сезоны под курсором. */}
          <div className={ABOUT}>
            <About text={data.overview} status={mine?.status} />
            <AwardsPanel awards={card.awards} />
          </div>
          {data.seasons.length > 0 && (
            <Seasons
              seasons={data.seasons}
              days={data.dates.seasons}
              kind={base.kind}
              chosen={chosen}
              onChoose={props.onSeason}
            />
          )}
          {noSeason && (
            <div className={PART}>
              <WindowTrouble
                trouble={noSeason}
                missing="О сезоне ничего не нашлось"
                late="Сезон задерживается"
              />
            </div>
          )}
          {season?.overview && (
            <About
              text={season.overview}
              status={mine?.status}
              season={season.n}
            />
          )}
          <CatalogGrid
            name="Все части"
            cards={parts}
            current={itemId}
            replace
          />
          {shown.crew.length > 0 && (
            <Part name="Создатели" season={crewOf}>
              <PeopleGrid people={shown.crew} fold="crew" />
            </Part>
          )}
          <Schedule episodes={coming} />
          {shown.cast.length > 0 && (
            <Part name="В ролях" season={castOf}>
              <PeopleGrid people={shown.cast} row="cast" fold="cast" />
            </Part>
          )}
          {ready && <Similar key={itemId} data={data} />}
        </div>
      )}
    </main>
  );
}
