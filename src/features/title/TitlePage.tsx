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
import type { Item, Media } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { usePassed } from '../../shared/lib/usePassed';
import type { TitleWindow } from '../../shared/tmdb/window';
import { useTitle } from '../../shared/title';
import { SECTION_HEAD as HEAD } from '../../shared/ui/Block';
import { EmptyState } from '../../shared/ui/EmptyState';
import { PersonRow } from '../../shared/ui/PersonRow';
import { Poster } from '../../shared/ui/Poster';
import { GRID_SIZES, PAGE } from '../../shared/ui/grid';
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
  // A line of each kind: the type (a film is not called one), the years and the length;
  // the countries; the genres. A length is never split.
  const when = [
    props.kind === KIND_NAMES.film ? '' : props.kind,
    card.years,
    glued(card.more),
    glued(data.episode),
  ].filter(Boolean);
  const genres = card.genres.charAt(0).toUpperCase() + card.genres.slice(1);
  const hasOrig = Boolean(orig) && orig !== base.title;
  const age = data.age && (
    <span className="inline-flex flex-none rounded-md border-[1.5px] border-mauve-400 px-[5px] text-[13px] leading-5 font-bold text-mauve-100">
      {data.age}
    </span>
  );
  return (
    <div className="col-[2/-1] flex min-w-0 flex-col items-start gap-1.5 text-sm leading-snug text-mauve-300 lg:gap-[7px] lg:text-[15px]">
      {props.top ? (
        <TopPlate top={props.top} className="inline-flex lg:hidden" />
      ) : null}
      {/* The age beside the original name; beside the years of a title without one. */}
      {hasOrig && (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="text-base leading-tight font-bold text-mauve-100 lg:text-[17px]">
            {orig}
          </span>
          {age}
        </div>
      )}
      {(when.length > 0 || (!hasOrig && age)) && (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          {when.length > 0 && <span>{when.join(', ')}</span>}
          {!hasOrig && age}
        </div>
      )}
      {data.countries && <div>{data.countries}</div>}
      {genres && <div>{genres}</div>}
      <div className="flex flex-wrap items-center gap-2">
        <Score value={card.rating} />
        {data.trailer && <TrailerButton media={base.media} id={base.tmdb} />}
        <RezkaLink title={base.title} />
      </div>
    </div>
  );
}

/**
 * The window of a film or a series. The title row comes at once; the header (poster, facts,
 * lists and tags), the plot with the directors and the awards beside them and the parts of the collection, the cast, similar
 * titles and the frames come together with TMDB's answer, a skeleton until then. Without an
 * answer (no key, an error) the lists stay: a title can still be saved, or removed and
 * put back.
 */
export function TitlePage(props: { media: Media; id: number }) {
  const { media, id } = props;
  const itemId = `${media}:${id}`;
  const services = useServices();
  const nav = useOverlay();
  const { mine, base, card, data, noKey, error, parts, similar, coming } =
    useTitle(media, id, nav.item);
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
  // The basket at the right of the tags' row, level with the poster's bottom.
  const lists = base && pick && (
    <>
      <StatusRow value={mine?.status} onPick={pick} />
      {mine ? (
        <div className="flex w-full items-end gap-2">
          <div className="min-w-0 flex-1">
            <TagMenu item={mine} />
          </div>
          <TrashButton onConfirm={remove} />
        </div>
      ) : (
        removed?.item.id === itemId && (
          <Removed onUndo={undo} className="self-end" />
        )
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
      <StickyBar shown={passed && Boolean(base)} title={base?.title ?? ''}>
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
              {/* Beside the poster: the facts at its top, the lists and tags at its bottom. */}
              <div className="contents lg:col-[2/-1] lg:flex lg:min-w-0 lg:flex-col lg:gap-[9px] lg:pt-1">
                <Facts
                  base={base}
                  kind={KIND_NAMES[mine?.kind ?? base.kind]}
                  data={data}
                  card={card}
                  top={place}
                />
                <div className="col-span-full mt-1 flex flex-col items-start gap-2.5 lg:mt-auto lg:pt-2">
                  {lists}
                </div>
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
          {/* Under the header: the plot and the makers, the awards at their right. */}
          {base && card && (
            <div className="relative z-[3] mt-7 flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
              <div className="flex min-w-0 flex-1 flex-col gap-6 empty:hidden">
                <About text={data.overview} />
                {data.crew.length > 0 && (
                  <section aria-label={crewHead}>
                    <h3 className={HEAD}>{crewHead}</h3>
                    <div className="flex flex-wrap gap-x-4 gap-y-2">
                      {data.crew.map((p) => (
                        <PersonRow key={p.id} person={p} role={data.crewRole} />
                      ))}
                    </div>
                  </section>
                )}
              </div>
              <AwardsPanel media={media} imdb={data.imdb} award={card.award} />
            </div>
          )}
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
          <CatalogGrid name="Похожее" cards={similar} />
          <Stills media={media} id={id} stills={data.stills} />
        </div>
      )}
    </div>
  );
}
