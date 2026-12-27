import { Star } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { useCatalog, useServices } from '../../app/context';
import { useOverlay } from '../../app/overlay';
import {
  commitMessage,
  markSeen,
  removeItem,
  setFollow,
  setStatus,
} from '../../shared/domain/catalog';
import type { Card } from '../../shared/domain/card';
import type { StatusInfo } from '../../shared/domain/labels';
import { rezkaOf, rezkaSearch } from '../../shared/domain/rezka';
import { dayOf } from '../../shared/domain/schedule';
import { capital, lengthText } from '../../shared/domain/titleMeta';
import type { Item, Media } from '../../shared/domain/types';
import { refreshFollow } from '../../shared/follow/queries';
import { aheadText, outText } from '../../shared/follow/text';
import { cx } from '../../shared/lib/cx';
import { usePassed } from '../../shared/lib/usePassed';
import { withSeason, type TitleWindow } from '../../shared/tmdb/window';
import { pickSeason } from '../../shared/domain/season';
import { useSeason, useTitle } from '../../shared/title';
import { SECTION_HEAD as HEAD } from '../../shared/ui/Block';
import { EmptyState } from '../../shared/ui/EmptyState';
import { OutLink } from '../../shared/ui/OutLink';
import { Poster } from '../../shared/ui/Poster';
import { GRID_SIZES, PAGE } from '../../shared/ui/grid';
import { TrashButton } from '../../shared/ui/TrashButton';
import {
  TopPlate,
  type TopRef,
  WINDOW_FACTS,
  WINDOW_HEADER,
  WindowBlank,
  WINDOW_SIDE,
  WindowTitle,
} from '../../shared/ui/WindowTitle';
import { CatalogGrid } from '../catalog/CatalogGrid';
import { PeopleGrid } from '../catalog/PeopleGrid';
import { GOOD } from '../catalog/PosterInfo';
import { About } from './About';
import { AwardsPanel } from './AwardsPanel';
import { FollowSwitch } from './FollowSwitch';
import { Neighbours } from './Neighbours';
import { Schedule } from './Schedule';
import { Seasons } from './Seasons';
import { Stills } from './Stills';
import { StatusRow } from './StatusRow';
import { StickyBar } from './StickyBar';
import { TagMenu } from './TagMenu';
import { TrailerButton } from './Trailer';

function Bars(props: { lines: number; testId?: string }) {
  return (
    <div
      data-testid={props.testId}
      aria-hidden="true"
      className="flex w-full flex-col gap-2.5"
    >
      {Array.from({ length: props.lines }, (_, i) => (
        <span
          key={i}
          className="block h-4 rounded-md bg-mauve-800 motion-safe:animate-pulse"
          style={{ width: `${90 - i * 12}%` }}
        />
      ))}
    </div>
  );
}

/**
 * «★ 8.7 IMDb» из памяти, крупно: главное число окна. Приглушённое «— IMDb», если фильма в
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

/** Оценка и место в топе: они из памяти, их видно и без ответа TMDB. За ними — кнопки. */
function Marks(props: {
  card: Card | null | undefined;
  top: TopRef | null;
  children?: ReactNode;
}) {
  return (
    <div className="mt-1 flex flex-wrap items-center gap-2 lg:mt-2">
      <Score value={props.card?.rating} />
      {props.top && <TopPlate top={props.top} />}
      {props.children}
    </div>
  );
}

function Facts(props: {
  base: Item;
  data: TitleWindow;
  card: Card;
  top: TopRef | null;
}) {
  const { base, data, card } = props;
  const orig = data.item.orig || base.orig;
  // Три куска: годы и страны; длина; жанры. На компьютере в ряд, на телефоне каждый
  // своей строкой. Длина не разрывается. Типа здесь нет ни у кого:
  // сериал видно по сезонам, фильм — по длине.
  const when = [card.years, data.countries].filter(Boolean);
  const more = lengthText(card.more, card.facts.episodes, data.episode);
  const genres = capital(card.genres);
  const hasOrig = Boolean(orig) && orig !== base.title;
  const age = data.age && (
    <span className="inline-flex flex-none rounded-sm bg-mauve-300 px-1 text-xs leading-[18px] font-semibold text-mauve-950 @min-[1400px]:text-sm @min-[1400px]:leading-[22px]">
      {data.age}
    </span>
  );
  return (
    <div className="col-[2/-1] flex min-w-0 flex-col items-start gap-1.5 lg:mt-2 lg:gap-2.5">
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
        {(when.length > 0 || (!hasOrig && age)) && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {when.length > 0 && <span>{when.join(', ')}</span>}
            {!hasOrig && age}
          </div>
        )}
        {more && <div>{glued(more)}</div>}
        {genres && <div>{genres}</div>}
      </div>
      <Marks card={card} top={props.top}>
        {data.trailer && <TrailerButton media={base.media} id={base.tmdb} />}
        <RezkaLink title={base.title} />
      </Marks>
    </div>
  );
}

/**
 * Окно фильма или сериала. Постер и название есть сразу; сведения, списки и теги,
 * описание с наградами рядом, создатели, части коллекции, актёры, похожее и кадры приходят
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
  const nav = useOverlay();
  const {
    mine,
    base,
    card,
    data,
    noKey,
    error,
    parts,
    similar,
    coming,
    news,
    followed,
    switchable,
    fresh,
    newsDay,
  } = useTitle(media, id, nav.item);
  // Сезон из адреса, если он у сериала есть: когда придёт, его описание, состав и
  // сценаристы встают на место сериальных.
  const chosen = pickSeason(props.season, data?.seasons ?? []);
  const season = useSeason(id, chosen);
  const shown = data && withSeason(data, season);
  const [passed, sentinel] = usePassed();
  // Телефон: место под кадр держим и до ответа, иначе шапка прыгнула бы вниз.
  const framed = data ? Boolean(data.backdrop) : !noKey && !error;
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
      services.catalog.change(
        setStatus(base, s.key, mine?.kind ?? base.kind, now()),
        commitMessage.status(s.name, base.title),
      );
      const quiet = s.key === 'dropped' && switchable && followed;
      services.notify(
        `«${base.title}» → ${s.name}${quiet ? ', больше не следим' : ''}`,
      );
    });
  const remove = () => {
    if (!mine) return;
    services.catalog.change(
      removeItem(mine.id),
      commitMessage.remove(mine.title),
    );
    services.notify('Удалено');
    // Окно остаётся; корзина исчезает вместе с записью.
    document.getElementById('window-title')?.focus({ preventScroll: true });
  };
  // Открыли окно с новым — оно увидено по день события (`newsDay`), не по сегодня. Раз на этот
  // день: тихое сохранение, не пройдя, вернуло бы запись «новой», и правка пошла бы по кругу.
  // Ответ окна может прийти после файла и знать о событии позже — тогда пишется и оно.
  const marked = useRef('');
  useEffect(() => {
    if (!fresh || !mine || !newsDay) return;
    const mark = `${mine.id} ${newsDay}`;
    if (marked.current === mark) return;
    marked.current = mark;
    services.catalog.change(
      markSeen(mine.id, newsDay),
      commitMessage.seen(mine.title),
      { quiet: true },
    );
  }, [fresh, mine, newsDay, services]);
  // Нажатый выключатель может исчезнуть (выбор снят, следить не за чем) и унести с собой
  // фокус: пульту некуда идти. Тогда он переходит на название, как после корзины.
  const pressed = useRef(false);
  useEffect(() => {
    if (switchable || !pressed.current) return;
    pressed.current = false;
    if (document.activeElement === document.body) {
      document.getElementById('window-title')?.focus({ preventScroll: true });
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
    // Включённое есть в файле не всегда: спросить его, когда правка дойдёт до репозитория.
    if (on) {
      void services.catalog
        .idle()
        .then(() => refreshFollow(services.queryClient, services.followDisk));
    }
  };
  // Корзина справа в строке тегов, вровень с низом постера.
  const lists = base && pick && (
    <>
      <StatusRow value={mine?.status} onPick={pick} />
      <FollowSwitch
        out={outText(news)}
        line={aheadText(news, dayOf(new Date()))}
        on={switchable ? followed : undefined}
        onToggle={follow}
      />
      {mine && (
        <div className="flex w-full items-end gap-2">
          <div className="min-w-0 flex-1">
            <TagMenu item={mine} />
          </div>
          {/* Вопрос корзины ложится поверх тегов: ряд не переносится, страница стоит. */}
          <div className="relative z-[1] size-10 flex-none">
            <div className="absolute right-0 bottom-0">
              <TrashButton
                label="Убрать из кинотеки"
                question="Точно убрать?"
                onConfirm={remove}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );

  return (
    <div className="relative pb-10">
      <StickyBar shown={passed && Boolean(base)} title={base?.title ?? ''}>
        {pick && <StatusRow compact value={mine?.status} onPick={pick} />}
        <Neighbours id={itemId} className="max-lg:hidden" />
      </StickyBar>
      {/* Кадр лежит вне `PAGE`: он от края окна, а страница на очень широком экране стоит
          посередине. Где он и как гаснет — `.window-backdrop` в index.css. */}
      <div className="relative">
        {data?.backdrop && (
          <div aria-hidden="true" className="window-backdrop">
            <img
              src={services.backend.imageUrl(data.backdrop, 'w1280')}
              alt=""
              decoding="async"
              crossOrigin="anonymous"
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
          <div className={WINDOW_HEADER}>
            {/* Постер карточки есть сразу, до ответа TMDB: шапка не прыгает. */}
            {base ? (
              <Poster
                item={{
                  poster: base.poster,
                  kind: mine?.kind ?? base.kind,
                }}
                sizes={GRID_SIZES}
                testId="window-poster"
                className="col-start-1 self-start"
              />
            ) : (
              <WindowBlank />
            )}
            {/* Рядом с постером: название и сведения у верха, списки и теги у низа. */}
            <div className={WINDOW_SIDE}>
              <WindowTitle
                id="window-title"
                title={base?.title ?? (media === 'tv' ? 'Сериал' : 'Фильм')}
                end={<Neighbours id={itemId} />}
              />
              {data && base && card ? (
                <Facts base={base} data={data} card={card} top={place} />
              ) : (
                <div className="col-[2/-1] flex min-w-0 flex-col gap-2.5 lg:mt-4">
                  {noKey ? (
                    <EmptyState title="Нужен ключ TMDB">
                      Чтобы увидеть сведения, добавьте ключ в настройках.
                    </EmptyState>
                  ) : error ? (
                    <p className="m-0 text-sm text-mauve-400">{error}</p>
                  ) : (
                    <Bars lines={2} testId="credits-skeleton" />
                  )}
                  <Marks card={card} top={place} />
                </div>
              )}
              {lists && (data || noKey || error) && (
                <div className="relative col-span-full flex flex-col items-start gap-3 lg:mt-auto lg:gap-2 lg:pt-4">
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
          {/* Под шапкой: сезоны сериала; описание, справа от него награды; затем создатели,
              карточками, как актёры. */}
          <Seasons
            seasons={data.seasons}
            kind={mine?.kind ?? base?.kind ?? data.item.kind}
            chosen={chosen}
            onChoose={(n) => props.onSeason?.(n)}
          />
          {base && card && (
            <div className="relative z-[3] mt-8 flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-14">
              <About text={shown.overview} />
              <AwardsPanel awards={card.awards} />
            </div>
          )}
          {shown.crew.length > 0 && (
            <section aria-label="Создатели" className="relative mt-8">
              <h3 className={HEAD}>Создатели</h3>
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
            <section aria-label="В ролях" className="relative mt-8">
              <h3 className={HEAD}>В ролях</h3>
              <PeopleGrid people={shown.cast} />
            </section>
          )}
          <CatalogGrid name="Похожее" cards={similar} dimSeen />
          <Stills media={media} id={id} stills={data.stills} />
        </div>
      )}
    </div>
  );
}
