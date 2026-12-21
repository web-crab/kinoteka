import { Star } from 'lucide-react';
import { useState } from 'react';
import { useCatalog, useCfg, useServices } from '../../app/context';
import { useOverlay } from '../../app/overlay';
import {
  commitMessage,
  itemOf,
  removeItem,
  setStatus,
} from '../../shared/domain/catalog';
import type { Card } from '../../shared/domain/card';
import { KIND_NAMES } from '../../shared/domain/labels';
import type { Item, Media } from '../../shared/domain/types';
import { useCards, useTitleCard } from '../../shared/cards';
import { cx } from '../../shared/lib/cx';
import { useTitleWindow } from '../../shared/tmdb/windowQueries';
import type { TitleWindow } from '../../shared/tmdb/window';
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
import { AwardsPanel } from './AwardsPanel';
import { similarOf, similarPool } from './similar';
import { Stills } from './Stills';
import { StatusRow } from './StatusRow';
import { TagMenu } from './TagMenu';
import { TrashButton } from './TrashButton';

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

function Facts(props: {
  base: Item;
  kind: string;
  data: TitleWindow;
  card: Card;
  top: TopRef | null;
}) {
  const { base, data, card } = props;
  const orig = data.item.orig || base.orig;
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
        {[props.kind, card.years, data.countries, card.more, data.episode]
          .filter(Boolean)
          .join(' · ')}
        {data.age && (
          <>
            <span aria-hidden="true"> · </span>
            <span className="inline-flex rounded-md border-[1.5px] border-mauve-400 px-[5px] text-[13px] leading-5 font-bold text-mauve-100">
              {data.age}
            </span>
          </>
        )}
      </div>
      {card.genres && <div>{card.genres}</div>}
      <Score value={card.rating} />
    </div>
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
  const { catalog } = useCatalog();
  const nav = useOverlay();
  const details = useTitleWindow(media, id);
  const noKey = !useCfg().tmdb;
  const data = details.data;
  const mine = itemOf(catalog, itemId);
  const parts = useCards(data?.parts ?? [], { status: true }).cards;
  // «Похожее» waits for the memory to be read (it is quick): shown at once in its order.
  const pool = useCards(
    data ? similarPool(data.similar, [...data.parts, ...catalog.items]) : [],
    { status: true },
  );
  const similar = pool.ready ? similarOf(pool.cards) : [];

  // The record as the catalog last had it: after the basket the window keeps it, and a
  // list puts the title back as it was.
  const [kept, setKept] = useState(mine);
  if (mine && mine !== kept) setKept(mine);
  const base =
    mine ??
    kept ??
    (nav.item?.id === itemId ? nav.item : undefined) ??
    data?.item;
  // The score, the award, the top place, the years, length and genres: what the title's
  // card shows. The top is the one of its type: as the catalog, the card it came from or
  // TMDB's answer says.
  const card = useTitleCard(base);
  const place = card?.top
    ? { place: card.top, kind: card.item.kind, id }
    : null;
  const crewHead =
    data && (data.crew.length > 1 ? MANY[data.crewRole] : data.crewRole);
  const error = details.isError ? details.error.message : null;
  const now = () => new Date().toISOString();
  const lists = base && (
    <>
      <StatusRow
        value={mine?.status}
        onPick={(s) => {
          services.catalog.change(
            setStatus(base, s.key, mine?.kind ?? base.kind, now()),
            commitMessage.status(s.name, base.title),
          );
          services.notify(`«${base.title}» → ${s.name}`);
        }}
      />
      {mine && <TagMenu item={mine} />}
    </>
  );

  return (
    <div className="relative pb-10">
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
            end={
              mine && (
                <TrashButton
                  onConfirm={() => {
                    services.catalog.change(
                      removeItem(mine.id),
                      commitMessage.remove(mine.title),
                    );
                    services.notify('Удалено');
                    // The window stays; the basket goes away with the record.
                    document
                      .getElementById('window-title')
                      ?.focus({ preventScroll: true });
                  }}
                />
              )
            }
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
