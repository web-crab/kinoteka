import { ExternalLink, Star } from 'lucide-react';
import { useState } from 'react';
import { useCfg, useServices } from '../../app/context';
import { useOverlay } from '../../app/overlay';
import {
  commitMessage,
  removeItem,
  restoreItem,
  setStatus,
} from '../../shared/domain/catalog';
import type { Card } from '../../shared/domain/card';
import { KIND_NAMES, type StatusInfo } from '../../shared/domain/labels';
import { rezkaSearch } from '../../shared/domain/rezka';
import { SIMILAR_STEP } from '../../shared/domain/similar';
import type { Item, Media } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { useColumns } from '../../shared/lib/useColumns';
import { usePassed } from '../../shared/lib/usePassed';
import type { TitleWindow } from '../../shared/tmdb/window';
import { useAfter, useTitle } from '../../shared/title';
import { SECTION_HEAD as HEAD } from '../../shared/ui/Block';
import { EmptyState } from '../../shared/ui/EmptyState';
import { PersonRow } from '../../shared/ui/PersonRow';
import { Poster } from '../../shared/ui/Poster';
import { GRID, GRID_SIZES, PAGE } from '../../shared/ui/grid';
import {
  TopPlate,
  type TopRef,
  WINDOW_HEADER,
  WindowTitle,
} from '../../shared/ui/WindowTitle';
import { CatalogGrid } from '../catalog/CatalogGrid';
import { PeopleGrid } from '../catalog/PeopleGrid';
import { GOOD } from '../catalog/PosterInfo';
import { About } from './About';
import { AwardsPanel } from './AwardsPanel';
import { Neighbours } from './Neighbours';
import { Schedule } from './Schedule';
import { Stills, TrailerButton } from './Stills';
import { StatusRow } from './StatusRow';
import { StickyBar } from './StickyBar';
import { TagMenu } from './TagMenu';
import { Removed, TrashButton } from './TrashButton';

/** The heading over two directors or creators. */
const MANY = { Режиссёр: 'Режиссёры', Создатель: 'Создатели' } as const;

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

/** «★ 8.7 IMDb» from the memory; «— IMDb», muted, for a title it does not hold; nothing without a memory. */
function Score(props: { value: number | null | undefined }) {
  const { value } = props;
  if (value === undefined) return null;
  return (
    <span className="inline-flex h-8 items-center gap-[5px] self-start rounded-full border border-mauve-800 bg-mauve-900 px-3 text-sm font-bold text-mauve-50 tabular-nums">
      <Star
        size={14}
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
      <small className="text-xs font-bold text-mauve-400">IMDb</small>
    </span>
  );
}

const NBSP = '\u00a0';
/** Words that stay on one line: «2 ч 16 мин», «серия ≈ 45 мин». */
const glued = (text: string) => text.replaceAll(' ', NBSP);

/** «HDRezka ↗»: the search of the mirror named in the settings, in a new tab. */
function RezkaLink(props: { title: string }) {
  const href = rezkaSearch(useCfg().rezka ?? '', props.title);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex h-8 items-center gap-[5px] rounded-full border border-mauve-800 bg-mauve-900 px-3 text-sm font-bold text-mauve-50 no-underline hover:bg-mauve-800 active:scale-[0.97] motion-safe:transition-transform"
    >
      HDRezka
      <ExternalLink
        size={13}
        strokeWidth={2.2}
        aria-hidden="true"
        className="flex-none text-mauve-400"
      />
    </a>
  );
}

function Facts(props: {
  base: Item;
  kind: string;
  data: TitleWindow;
  card: Card;
  top: TopRef | null;
}) {
  const { base, data, card } = props;
  const orig = data.item.orig || base.orig;
  // A line breaks only after a «·»: the dot never starts a line, a length is never split.
  const facts = [
    props.kind,
    card.years,
    data.countries,
    glued(card.more),
    glued(data.episode),
  ].filter(Boolean);
  return (
    <div className="col-[2/-1] flex min-w-0 flex-col items-start gap-1.5 text-sm leading-snug text-mauve-300 lg:gap-[9px] lg:text-[15px]">
      {props.top ? (
        <TopPlate top={props.top} className="inline-flex lg:hidden" />
      ) : null}
      {orig && orig !== base.title && (
        <div className="text-base leading-tight font-bold text-mauve-100 lg:text-[17px]">
          {orig}
        </div>
      )}
      <div>
        {facts.join(`${NBSP}· `)}
        {data.age && (
          <>
            <span aria-hidden="true">{facts.length ? `${NBSP}· ` : ''}</span>
            <span className="inline-flex rounded-md border-[1.5px] border-mauve-400 px-[5px] text-[13px] leading-5 font-bold text-mauve-100">
              {data.age}
            </span>
          </>
        )}
      </div>
      {card.genres && <div>{card.genres}</div>}
      <div className="flex flex-wrap items-center gap-2">
        <Score value={card.rating} />
        {data.trailer && <TrailerButton media={base.media} id={base.tmdb} />}
        <RezkaLink title={base.title} />
      </div>
    </div>
  );
}

const MORE =
  'inline-flex h-10 items-center rounded-xl border border-mauve-800 bg-mauve-950 px-4 text-sm font-bold text-mauve-100 hover:bg-mauve-900 active:scale-[0.97] motion-safe:transition-transform';

/**
 * «Похожее»: ten cards, ten more with each «Ещё»; «Уже в кинотеке: N» opens the similar
 * titles the catalog holds, with their lists, under them.
 */
function Similar(props: { cards: readonly Card[]; mine: readonly Card[] }) {
  const { cards, mine } = props;
  const [shown, setShown] = useState(SIMILAR_STEP);
  const [own, setOwn] = useState(false);
  if (!cards.length && !mine.length) return null;
  const rest = cards.length - shown;
  return (
    <section aria-label="Похожее" className="relative mt-8">
      <h3 className={HEAD}>Похожее</h3>
      <CatalogGrid cards={cards.slice(0, shown)} />
      {(rest > 0 || mine.length > 0) && (
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 first:mt-0">
          {rest > 0 && (
            <button
              type="button"
              onClick={() => setShown(shown + SIMILAR_STEP)}
              className={MORE}
            >
              Ещё {Math.min(rest, SIMILAR_STEP)}
            </button>
          )}
          {mine.length > 0 && (
            <button
              type="button"
              aria-expanded={own}
              onClick={() => setOwn(!own)}
              className="py-2 text-sm font-bold text-mauve-300 underline decoration-mauve-600 underline-offset-4 hover:text-mauve-100"
            >
              Уже в кинотеке: {mine.length}
            </button>
          )}
        </div>
      )}
      {own && (
        <div className="mt-4">
          <CatalogGrid cards={mine} />
        </div>
      )}
    </section>
  );
}

/**
 * «Того же режиссёра», for a film of «Топчик»: the director's films not seen, a row of
 * cards as wide as the grid has columns.
 */
function After(props: { mine: Item | undefined; data: TitleWindow }) {
  const [columns, grid] = useColumns();
  const after = useAfter(props.mine, props.data, columns || 5);
  return (
    <>
      {/* Measures the grid's columns before there are cards. */}
      <div ref={grid} aria-hidden="true" className={GRID} />
      {after && (
        <section aria-label="Того же режиссёра" className="relative mt-8">
          <h3 className={HEAD}>
            Того же режиссёра <span className="text-mauve-500">не видел</span>
          </h3>
          <CatalogGrid cards={after.works} />
        </section>
      )}
    </>
  );
}

/**
 * The window of a film or a series. The title row comes at once; the header (poster, facts,
 * directors, lists and tags, the awards) and the parts of the collection, the cast, similar
 * titles and the frames come together with TMDB's answer, a skeleton until then. Without an
 * answer (no key, an error) the lists stay: a title can still be saved, or removed and
 * put back.
 */
export function TitlePage(props: { media: Media; id: number }) {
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
    similarMine,
    coming,
  } = useTitle(media, id, nav.item);
  // The record the basket took, and its place: «Отменить» puts it back there.
  const [removed, setRemoved] = useState<{ item: Item; at: number } | null>(
    null,
  );
  const [passed, sentinel] = usePassed();
  // The top the card found the title in: of its type, or of the other type of its kind
  // on TMDB when IMDb counts it otherwise (a cartoon or not).
  const place =
    card?.top && card.topKind
      ? { place: card.top, kind: card.topKind, id }
      : null;
  const crewHead =
    data && (data.crew.length > 1 ? MANY[data.crewRole] : data.crewRole);
  const now = () => new Date().toISOString();
  const pick =
    base &&
    ((s: StatusInfo) => {
      services.catalog.change(
        setStatus(base, s.key, mine?.kind ?? base.kind, now()),
        commitMessage.status(s.name, base.title),
      );
      setRemoved(null);
      services.notify(`«${base.title}» → ${s.name}`);
    });
  const remove = () => {
    if (!mine) return;
    setRemoved({
      item: mine,
      at: services.catalog
        .get()
        .catalog.items.findIndex((i) => i.id === mine.id),
    });
    services.catalog.change(
      removeItem(mine.id),
      commitMessage.remove(mine.title),
    );
    services.notify('Удалено');
    // The window stays; the basket goes away with the record.
    document.getElementById('window-title')?.focus({ preventScroll: true });
  };
  const undo = () => {
    if (!removed) return;
    services.catalog.change(
      restoreItem(removed.item, removed.at),
      commitMessage.restore(removed.item.title),
    );
    setRemoved(null);
    services.notify(`«${removed.item.title}» снова в кинотеке`);
  };
  // The basket at the end of the tags' row: far from the window's corner and its «←».
  const lists = base && pick && (
    <>
      <StatusRow value={mine?.status} onPick={pick} />
      {mine ? (
        <div className="flex w-full items-start gap-2">
          <div className="min-w-0 flex-initial">
            <TagMenu item={mine} />
          </div>
          <TrashButton onConfirm={remove} />
        </div>
      ) : (
        removed?.item.id === itemId && <Removed onUndo={undo} />
      )}
      {/* Gone up out of sight: the sticky bar takes over. */}
      <span
        ref={sentinel}
        aria-hidden="true"
        className="-mt-2.5 block h-0 w-full"
      />
    </>
  );

  return (
    <div className="relative pb-10">
      <StickyBar
        shown={passed && Boolean(base)}
        title={base?.title ?? ''}
        onBack={nav.back}
      >
        {pick && <StatusRow compact value={mine?.status} onPick={pick} />}
        <Neighbours id={itemId} className="max-lg:hidden" />
      </StickyBar>
      {/* The frame starts at the window's top edge, behind the title row and the header,
          and spans the window: on a very wide screen the page stands in its middle. */}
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
        <div className={cx(PAGE, 'pt-3 lg:pt-5')}>
          <WindowTitle
            id="window-title"
            title={base?.title ?? (media === 'tv' ? 'Сериал' : 'Фильм')}
            top={place}
            end={<Neighbours id={itemId} />}
          />
          {data && base && card ? (
            <div className={cx(WINDOW_HEADER, 'lg:mt-[18px]')}>
              <Poster
                item={base}
                sizes={GRID_SIZES}
                testId="window-poster"
                className="col-start-1 self-start"
              />
              <div className="contents lg:col-[2/-1] lg:flex lg:gap-5">
                <div className="contents lg:flex lg:max-w-[520px] lg:min-w-0 lg:flex-1 lg:flex-col lg:gap-[9px] lg:pt-1">
                  <Facts
                    base={base}
                    kind={KIND_NAMES[mine?.kind ?? base.kind]}
                    data={data}
                    card={card}
                    top={place}
                  />
                  <About text={data.overview} className="col-span-full" />
                  {data.crew.length > 0 && (
                    <section
                      aria-label={crewHead}
                      className="col-span-full mt-1 lg:mt-1.5"
                    >
                      <h3 className={HEAD}>{crewHead}</h3>
                      <div className="flex flex-wrap gap-x-4 gap-y-2">
                        {data.crew.map((p) => (
                          <PersonRow
                            key={p.id}
                            person={p}
                            role={data.crewRole}
                          />
                        ))}
                      </div>
                    </section>
                  )}
                  <div className="col-span-full mt-1 flex flex-col items-start gap-2.5 lg:mt-auto lg:pt-2">
                    {lists}
                  </div>
                </div>
                <AwardsPanel
                  media={media}
                  imdb={data.imdb}
                  award={card?.award ?? null}
                />
              </div>
            </div>
          ) : (
            <div className="lg:mt-[18px]">
              {noKey ? (
                <EmptyState title="Нужен ключ TMDB">
                  Чтобы увидеть сведения, добавьте ключ в настройках.
                </EmptyState>
              ) : error ? (
                <p className="m-0 text-[13px] text-mauve-400">{error}</p>
              ) : (
                <Bars lines={4} testId="credits-skeleton" />
              )}
              {(noKey || error) && lists && (
                <div className="mt-4 flex flex-col items-start gap-2.5">
                  {lists}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {data && (
        <div className={PAGE}>
          <Schedule episodes={coming} />
          <CatalogGrid
            name="Все части"
            cards={parts}
            current={itemId}
            replace
          />
          {data.cast.length > 0 && (
            <section aria-label="В ролях" className="relative mt-8">
              <h3 className={HEAD}>В ролях</h3>
              <PeopleGrid people={data.cast} />
            </section>
          )}
          <After mine={mine} data={data} />
          <Similar cards={similar} mine={similarMine} />
          <Stills media={media} id={id} stills={data.stills} />
        </div>
      )}
    </div>
  );
}
