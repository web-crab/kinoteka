import { Star } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useCatalog, useServices } from '../../app/context';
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
import type { StatusInfo } from '../../shared/domain/labels';
import { rezkaOf, rezkaSearch } from '../../shared/domain/rezka';
import { dayOf } from '../../shared/domain/schedule';
import { capital, lengthText } from '../../shared/domain/titleMeta';
import type { Item, Media } from '../../shared/domain/types';
import { aheadText, outText } from '../../shared/follow/text';
import { cx } from '../../shared/lib/cx';
import { idle } from '../../shared/lib/idle';
import { usePassed } from '../../shared/lib/usePassed';
import { withSeason, type TitleWindow } from '../../shared/tmdb/window';
import { pickSeason } from '../../shared/domain/season';
import { useSeason, useTitle } from '../../shared/title';
import { SECTION_HEAD as HEAD } from '../../shared/ui/Block';
import { isMissing } from '../../shared/trouble';
import { HomeButton } from '../../shared/ui/HomeButton';
import { OutLink } from '../../shared/ui/OutLink';
import { PAGE } from '../../shared/ui/grid';
import { TabTitle } from '../../shared/ui/TabTitle';
import { TmdbImage } from '../../shared/ui/TmdbImage';
import {
  FactsBlank,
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
import { GOOD } from '../catalog/PosterInfo';
import { About } from './About';
import { AwardsPanel } from './AwardsPanel';
import { FollowSwitch } from './FollowSwitch';
import { Neighbours } from './Neighbours';
import { HeadPoster } from './HeadPoster';
import { ReviewsButton } from './Reviews';
import { Schedule } from './Schedule';
import { Seasons } from './Seasons';
import { Similar } from './Similar';
import { Stills } from './Stills';
import { StatusRow } from './StatusRow';
import { StickyBar } from './StickyBar';
import { TagMenu } from './TagMenu';
import { TrailerButton } from './Trailer';

/**
 * «★ 8.7 IMDb» из памяти, крупно: главное число страницы. Приглушённое «— IMDb», если фильма в
 * ней нет; без памяти — ничего.
 */
function Score(props: { value: number | null | undefined }) {
  const { value } = props;
  if (value === undefined) return null;
  return (
    <span className="mr-2 inline-flex h-9 flex-none items-center gap-2 text-2xl leading-none font-semibold text-mauve-50 tabular-nums lg:text-[28px] @min-[1400px]:text-4xl">
      <Star
        size="0.8em"
        strokeWidth={1}
        aria-hidden="true"
        className={cx(
          'flex-none fill-current',
          value === null || value < GOOD ? 'text-mauve-400' : 'text-accent',
        )}
      />
      {value === null ? (
        <>
          <span aria-hidden="true" className="text-mauve-400">
            —
          </span>
          <span className="sr-only">без оценки</span>
        </>
      ) : (
        <span>{value.toFixed(1)}</span>
      )}{' '}
      <small className="self-end pb-[5px] text-sm leading-none font-medium text-mauve-400">
        IMDb
      </small>
    </span>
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

/** Что знает только TMDB: до ответа место держат обычные слова. */
const usual = (
  media: Media,
): Pick<TitleWindow, 'countries' | 'episode' | 'age'> => ({
  countries: 'США',
  episode: media === 'tv' ? 'по 45 мин' : '',
  age: '16+',
});

/** Просвет между строками сведений, полосками на их месте и оценкой. */
const FACTS_GAP = 'gap-1.5 lg:gap-2.5';

/**
 * Строки сведений. Пока TMDB не ответил, они невидимы и держат место под полосками: всё, кроме
 * `usual`, карточка уже знает, поэтому строк и переносов столько же, и оценка под ними стоит.
 */
function Facts(props: {
  base: Item;
  data: TitleWindow | undefined;
  card: Card;
}) {
  const { base, data, card } = props;
  const told = data ?? usual(base.media);
  const orig = data?.item.orig || base.orig;
  // Три куска: годы и страны; длина; жанры. На компьютере в ряд, на телефоне каждый
  // своей строкой. Длина не разрывается. Типа здесь нет ни у кого:
  // сериал видно по сезонам, фильм — по длине.
  const when = [card.years, told.countries].filter(Boolean).join(', ');
  const more = lengthText(card.more, card.facts.episodes, told.episode);
  const genres = capital(card.genres);
  const hasOrig = Boolean(orig) && orig !== base.title;
  const age = told.age && (
    <span className="inline-flex flex-none rounded-sm bg-mauve-300 px-1 text-xs leading-[18px] font-semibold text-mauve-950 @min-[1400px]:text-sm @min-[1400px]:leading-[22px]">
      {told.age}
    </span>
  );
  return (
    <>
      {/* Возраст — рядом с оригинальным названием, а если его нет — рядом с годами. */}
      {hasOrig && (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="text-base leading-tight font-medium text-mauve-200 lg:text-lg @min-[1400px]:text-xl">
            {orig}
          </span>
          {age}
        </div>
      )}
      <div className={WINDOW_FACTS}>
        {(when || (!hasOrig && age)) && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {when && <span>{when}</span>}
            {!hasOrig && age}
          </div>
        )}
        {more && <div>{glued(more)}</div>}
        {genres && <div>{genres}</div>}
      </div>
    </>
  );
}

/** Раздел под шапкой; выше карточек: см. `WINDOW_HEADER`. */
const PART = 'relative z-[3] mt-8';

/**
 * Страница фильма или сериала. Постер и название есть сразу; сведения, списки и теги,
 * описание с наградами, кадры, создатели, части коллекции, актёры и похожее приходят
 * вместе с ответом TMDB, до него — скелет. Без ответа (нет ключа, ошибка) списки
 * остаются: фильм всё равно можно сохранить или убрать и вернуть.
 */
export function TitlePage(props: {
  media: Media;
  id: number;
  /** У сериала — сезон из адреса и как выбрать другой (null — никакой). */
  season?: number;
  onSeason?: (n: number | null) => void;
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
    retry,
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
  const season = useSeason(id, chosen);
  const shown = data && withSeason(data, season);
  // Чей состав на экране: у сезона своего может не быть, тогда стоит сериальный.
  const castOf = season?.cast.length ? season.n : undefined;
  const [passed, sentinel] = usePassed();
  const backdrop =
    data?.backdrop && services.backend.imageUrl(data.backdrop, 'w1280');
  // Телефон: место под кадр держим и до ответа, иначе шапка прыгнула бы вниз.
  const framed = data ? Boolean(data.backdrop) : !trouble;
  // Топ, в котором фильм нашла карточка: своего типа или соседнего, если IMDb считает его
  // иначе, чем TMDB (мультфильм или нет).
  const place =
    card?.top && card.topKind
      ? { place: card.top, kind: card.topKind, id }
      : null;
  const now = () => new Date().toISOString();
  const pick =
    base &&
    ((s: StatusInfo) => {
      // Второе нажатие на список убирает из него.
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
            : setStatus(base, s.key, mine?.kind ?? base.kind, now()),
          commitMessage.status(s.name, base.title),
        );
      }
      const quiet = (off || s.key === 'dropped') && switchable && followed;
      services.notify(
        `«${base.title}» ${off ? `убрано из «${s.name}»` : `теперь в «${s.name}»`}${quiet ? ', больше не следим' : ''}`,
      );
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
  // Нажатый выключатель может исчезнуть (выбор снят, следить не за чем) и унести с собой
  // фокус: пульту некуда идти. Тогда он переходит на название.
  const pressed = useRef(false);
  useEffect(() => {
    if (switchable || !pressed.current) return;
    pressed.current = false;
    if (document.activeElement === document.body) {
      document.getElementById('title-name')?.focus({ preventScroll: true });
    }
  }, [switchable]);
  // Записи не из каталога «Следить» кладёт её в «Напотом», с тем же типом, что и кнопка
  // списка: выключатель у неё есть только с ответом TMDB, и тип уже его.
  const follow = () => {
    if (!base) return;
    const on = !followed;
    pressed.current = true;
    services.catalog.change(
      setFollow(base, on, mine?.kind ?? base.kind, now()),
      commitMessage.follow(on, base.title),
    );
  };
  if (trouble && !base) {
    const missing = isMissing(trouble);
    const none = media === 'tv' ? 'Такого сериала нет' : 'Такого фильма нет';
    return (
      <main className="page">
        <TabTitle name={missing ? none : media === 'tv' ? 'Сериал' : 'Фильм'} />
        <div className={PAGE}>
          {!missing && <HomeButton className="absolute top-3" />}
          <WindowTrouble
            trouble={trouble}
            missing={none}
            picture={<BlankClapper />}
            onRetry={retry}
          />
        </div>
      </main>
    );
  }
  // Открыли по ссылке — до ответа не известно ничего.
  const facts = base && card && <Facts base={base} data={data} card={card} />;
  const lists = base && pick && (
    <>
      <StatusRow value={mine?.status} onPick={pick} />
      <FollowSwitch
        out={outText(news)}
        line={aheadText(news, dayOf(new Date()))}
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
                title={base?.title ?? (media === 'tv' ? 'Сериал' : 'Фильм')}
                end={<Neighbours id={itemId} list={list} />}
                loaded={Boolean(data)}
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
                  facts
                ) : trouble ? (
                  <WindowTrouble
                    trouble={trouble}
                    missing="Сведений нет"
                    onRetry={retry}
                  />
                ) : (
                  <FactsBlank className={FACTS_GAP}>{facts}</FactsBlank>
                )}
                {/* Оценка и место в топе — из памяти, их видно и без ответа TMDB. За ними —
                    кнопки. */}
                <div className="mt-1 flex flex-wrap items-center gap-2 lg:mt-2">
                  <Score value={card?.rating} />
                  {place && <TopPlate top={place} />}
                  {data?.trailer && <TrailerButton media={media} id={id} />}
                  {data?.imdb && <ReviewsButton media={media} id={id} />}
                  {data && base && <RezkaLink title={base.title} />}
                </div>
              </div>
              {lists && (data || trouble) && (
                <div className="relative col-span-full flex flex-col items-start gap-3 lg:mt-auto lg:gap-2 lg:pt-4 @min-[1400px]:mt-0 @min-[1400px]:pt-6">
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

      {data && shown && (
        <div className={PAGE}>
          {/* Фильм: описание, справа награды. Сериал: описание коротко, сезоны, описание
              выбранного, награды рядом колонок. Описание сериала стоит и с выбранным сезоном:
              исчезнув, оно сдвинуло бы сезоны под курсором. */}
          {data.seasons.length > 0 ? (
            <>
              <div className={PART}>
                <About text={data.overview} brief />
              </div>
              <Seasons
                seasons={data.seasons}
                kind={mine?.kind ?? base?.kind ?? data.item.kind}
                chosen={chosen}
                onChoose={(n) => props.onSeason?.(n)}
              />
              {season?.overview && (
                <div className={PART}>
                  <About text={season.overview} season={season.n} />
                </div>
              )}
              {card?.awards && (
                <div className={PART}>
                  <AwardsPanel awards={card.awards} wide />
                </div>
              )}
            </>
          ) : (
            card && (
              <div
                className={cx(
                  PART,
                  'flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-14',
                )}
              >
                <About text={data.overview} />
                <AwardsPanel awards={card.awards} />
              </div>
            )
          )}
          <Stills media={media} id={id} stills={data.stills} />
          {shown.crew.length > 0 && (
            <section aria-label="Создатели" className="relative mt-8">
              <h2 className={HEAD}>Создатели</h2>
              <PeopleGrid people={shown.crew} />
            </section>
          )}
          <Schedule episodes={coming} />
          <CatalogGrid
            name="Все части"
            cards={parts}
            current={itemId}
            replace
          />
          {shown.cast.length > 0 && (
            <section
              aria-label={castOf ? `В ролях ${castOf} сезон` : 'В ролях'}
              className="relative mt-8"
            >
              <h2 className={HEAD}>
                В ролях
                {castOf && (
                  <span className="text-mauve-400">{castOf} сезон</span>
                )}
              </h2>
              <PeopleGrid people={shown.cast} />
            </section>
          )}
          {ready && <Similar key={itemId} data={data} />}
        </div>
      )}
    </main>
  );
}
