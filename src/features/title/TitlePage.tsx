import { Star } from 'lucide-react';
import type { ReactNode } from 'react';
import { useCatalog, useServices } from '../../app/context';
import { useLocation } from '@tanstack/react-router';
import {
  commitMessage,
  removeItem,
  setStatus,
} from '../../shared/domain/catalog';
import type { Card } from '../../shared/domain/card';
import type { StatusInfo } from '../../shared/domain/labels';
import { rezkaOf, rezkaSearch } from '../../shared/domain/rezka';
import { capital, lengthText } from '../../shared/domain/titleMeta';
import type { Item, Media } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { usePassed } from '../../shared/lib/usePassed';
import { withSeason, type TitleWindow } from '../../shared/tmdb/window';
import { pickSeason } from '../../shared/domain/season';
import { useSeason, useTitle } from '../../shared/title';
import { Blank } from '../../shared/ui/Blank';
import { SECTION_HEAD as HEAD } from '../../shared/ui/Block';
import { OutLink } from '../../shared/ui/OutLink';
import { PAGE } from '../../shared/ui/grid';
import { TmdbImage } from '../../shared/ui/TmdbImage';
import { TrashButton } from '../../shared/ui/TrashButton';
import {
  TopPlate,
  type TopRef,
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
import { Neighbours } from './Neighbours';
import { HeadPoster } from './Posters';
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

/** Знак возраста: светлый ярлык; без цвета — его место. */
const AGE =
  'inline-flex flex-none rounded-sm px-1 text-xs leading-[18px] font-semibold @min-[1400px]:text-sm @min-[1400px]:leading-[22px]';

/**
 * Сведения и под ними оценка. Пока TMDB не ответил, на месте слов полоски — по тем же словам:
 * всё, кроме стран, возраста и длины серии, карточка уже знает. Поэтому строк и переносов
 * столько же, и оценка под ними стоит на месте.
 */
function Facts(props: {
  base: Item | undefined;
  data: TitleWindow | undefined;
  /** null — открыли по ссылке: до ответа не известно ничего. */
  card: Card | null;
  top: TopRef | null;
}) {
  const { base, data, card } = props;
  const orig = data?.item.orig || base?.orig;
  // Три куска: годы и страны; длина; жанры. На компьютере в ряд, на телефоне каждый
  // своей строкой. Длина не разрывается. Типа здесь нет ни у кого:
  // сериал видно по сезонам, фильм — по длине.
  const when = [card?.years, data?.countries].filter(Boolean).join(', ');
  // Длину серии знает только TMDB: до ответа место держит обычная.
  const episode = data ? data.episode : base?.media === 'tv' ? 'по 45 мин' : '';
  const more = card && lengthText(card.more, card.facts.episodes, episode);
  const genres = card && capital(card.genres);
  const hasOrig = !card || (Boolean(orig) && orig !== base?.title);
  const pulse = !data && 'motion-safe:animate-pulse';
  const age = data ? (
    data.age && (
      <span className={cx(AGE, 'bg-mauve-300 text-mauve-950')}>{data.age}</span>
    )
  ) : (
    <span aria-hidden="true" className={cx(AGE, 'w-7 bg-mauve-800')}>
      {NBSP}
    </span>
  );
  return (
    <div className="col-[2/-1] flex min-w-0 flex-col items-start gap-1.5 lg:mt-2 lg:gap-2.5">
      {/* Возраст — рядом с оригинальным названием, а если его нет — рядом с годами. */}
      {hasOrig && (
        <div
          className={cx(
            'flex max-w-full flex-wrap items-center gap-x-2.5 gap-y-1',
            pulse,
          )}
        >
          <span className="text-base leading-tight font-medium text-mauve-200 lg:text-lg @min-[1400px]:text-xl">
            {data ? (
              orig
            ) : (
              <Blank className={card ? undefined : 'w-36'}>{orig}</Blank>
            )}
          </span>
          {age}
        </div>
      )}
      <div
        data-testid={data ? undefined : 'facts-skeleton'}
        className={cx(WINDOW_FACTS, pulse)}
      >
        {(!data || when || (!hasOrig && age)) && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {data ? (
              when && <span>{when}</span>
            ) : (
              <Blank>
                {when}
                {/* Место под «, США». */}
                <span className="inline-block w-[3em]" />
              </Blank>
            )}
            {!hasOrig && age}
          </div>
        )}
        {!card ? (
          <>
            <Blank className="w-24" />
            <Blank className="w-32" />
          </>
        ) : (
          [more && glued(more), genres].map(
            (text, i) =>
              text && <div key={i}>{data ? text : <Blank>{text}</Blank>}</div>,
          )
        )}
      </div>
      <Marks card={card} top={props.top}>
        {base && data?.trailer && (
          <TrailerButton media={base.media} id={base.tmdb} />
        )}
        {base && data && <RezkaLink title={base.title} />}
      </Marks>
    </div>
  );
}

/**
 * Страница фильма или сериала. Постер и название есть сразу; сведения, списки и теги,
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
  const item = useLocation({ select: (l) => l.state.item });
  const { mine, base, card, data, noKey, error, parts, ready, coming } =
    useTitle(media, id, item);
  // Сезон из адреса, если он у сериала есть: когда придёт, его описание, состав и
  // сценаристы встают на место сериальных.
  const chosen = pickSeason(props.season, data?.seasons ?? []);
  const season = useSeason(id, chosen);
  const shown = data && withSeason(data, season);
  const [passed, sentinel] = usePassed();
  const backdrop =
    data?.backdrop && services.backend.imageUrl(data.backdrop, 'w1280');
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
      services.notify(`«${base.title}» → ${s.name}`);
    });
  const remove = () => {
    if (!mine) return;
    services.catalog.change(
      removeItem(mine.id),
      commitMessage.remove(mine.title),
    );
    services.notify('Удалено');
    // Страница остаётся; корзина исчезает вместе с записью.
    document.getElementById('title-name')?.focus({ preventScroll: true });
  };
  // Корзина справа в строке тегов, вровень с низом постера.
  const lists = base && pick && (
    <>
      <StatusRow value={mine?.status} onPick={pick} />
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
    <main aria-labelledby="title-name" className="page pb-10">
      <StickyBar shown={passed && Boolean(base)} title={base?.title ?? ''}>
        {pick && <StatusRow compact value={mine?.status} onPick={pick} />}
        <Neighbours id={itemId} className="max-lg:hidden" />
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
          <div className={WINDOW_HEADER}>
            {/* Постер карточки есть сразу, до ответа TMDB: шапка не прыгает. */}
            {base ? <HeadPoster item={base} /> : <WindowBlank />}
            {/* Рядом с постером: название и сведения у верха, списки и теги у низа. */}
            <div className={WINDOW_SIDE}>
              <WindowTitle
                id="title-name"
                title={base?.title ?? (media === 'tv' ? 'Сериал' : 'Фильм')}
                end={<Neighbours id={itemId} />}
              />
              {!data && (noKey || error) ? (
                <div className="col-[2/-1] flex min-w-0 flex-col gap-2.5 lg:mt-4">
                  <WindowTrouble noKey={noKey} error={error} />
                  <Marks card={card} top={place} />
                </div>
              ) : (
                <Facts base={base} data={data} card={card} top={place} />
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
          {ready && <Similar key={itemId} data={data} />}
          <Stills media={media} id={id} stills={data.stills} />
        </div>
      )}
    </main>
  );
}
