import { useQuery } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { useCatalog, useOmdb, useServices, useTmdb } from '../../app/context';
import { useSheetNav } from '../../app/nav';
import {
  commitMessage,
  removeItem,
  setStatus,
} from '../../shared/domain/catalog';
import { KIND_NAMES } from '../../shared/domain/labels';
import type { Item, Media } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import {
  topOptions,
  useCollection,
  useTitleWindow,
} from '../../shared/tmdb/queries';
import type { TitleWindow } from '../../shared/tmdb/window';
import { EmptyState } from '../../shared/ui/EmptyState';
import { PersonRow } from '../../shared/ui/PersonRow';
import { Poster } from '../../shared/ui/Poster';
import {
  TopPlate,
  WINDOW_HEADER,
  WINDOW_POSTER_SIZES,
  WindowTitle,
} from '../../shared/ui/WindowTitle';
import { GRID_SIZES } from '../catalog/CatalogGrid';
import { PersonCard } from '../catalog/PersonCard';
import { TitleCard } from '../catalog/TitleCard';
import { cardOptions, scoreOf } from '../catalog/useCardInfo';
import { AwardsPanel } from './AwardsPanel';
import { useSimilar } from './similar';
import { StatusRow } from './StatusRow';
import { TagMenu } from './TagMenu';
import { TrashButton } from './TrashButton';

/** From this score up the star is in the accent colour; below it is grey. */
const GOOD = 7;

const HEAD =
  'm-0 mb-2 flex items-center gap-2 text-[13px] leading-5 font-bold text-mauve-400';

/** Five cards in a row, three on a phone: the parts of a collection, similar titles. */
const CARDS =
  'grid grid-cols-5 gap-4 lg:gap-5 max-[480px]:grid-cols-3 max-[480px]:gap-2.5';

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

/** «★ 8.7 IMDb»: OMDb's score, else TMDB's. */
function Score(props: { value: number | null; imdb: boolean }) {
  const { value } = props;
  if (value === null) return null;
  return (
    <span className="inline-flex h-8 items-center gap-[5px] self-start rounded-full border border-mauve-800 bg-mauve-900 px-3 text-sm font-bold text-mauve-50 tabular-nums">
      <Star
        size={14}
        strokeWidth={1}
        aria-hidden="true"
        className={cx(
          'flex-none fill-current',
          value < GOOD ? 'text-mauve-400' : 'text-accent',
        )}
      />
      <span>{value.toFixed(1)}</span>{' '}
      <small className="text-xs font-bold text-mauve-400">
        {props.imdb ? 'IMDb' : 'TMDB'}
      </small>
    </span>
  );
}

function Facts(props: {
  base: Item;
  kind: string;
  data: TitleWindow;
  score: number | null;
  imdb: boolean;
  top: number | null;
}) {
  const { base, data } = props;
  const orig = data.item.orig || base.orig;
  return (
    <div className="col-[2/-1] flex min-w-0 flex-col items-start gap-1.5 text-sm leading-snug text-mauve-300 lg:gap-[9px] lg:text-[15px]">
      {props.top ? (
        <TopPlate place={props.top} className="inline-flex lg:hidden" />
      ) : null}
      {orig && orig !== base.title && (
        <div className="text-base leading-tight font-bold text-mauve-100 lg:text-[17px]">
          {orig}
        </div>
      )}
      <div>
        {[props.kind, ...data.facts].join(' · ')}
        {data.age && (
          <>
            <span aria-hidden="true"> · </span>
            <span className="inline-flex rounded-md border-[1.5px] border-mauve-400 px-[5px] text-[13px] leading-5 font-bold text-mauve-100">
              {data.age}
            </span>
          </>
        )}
      </div>
      {data.genres && <div>{data.genres}</div>}
      <Score value={props.score} imdb={props.imdb} />
    </div>
  );
}

/** Titles as cards under a small heading; nothing without titles. */
function Cards(props: { name: string; items: readonly Item[] }) {
  if (!props.items.length) return null;
  return (
    <section aria-label={props.name} className="relative mt-5">
      <h3 className={HEAD}>{props.name}</h3>
      <div className={CARDS}>
        {props.items.map((t) => (
          <TitleCard key={t.id} item={t} sizes={GRID_SIZES} showStatus />
        ))}
      </div>
    </section>
  );
}

/**
 * The window of a film or a series. The title row comes at once; the header (poster, facts,
 * directors, lists and tags, the awards) and the parts of the collection, the cast and
 * similar titles come together with TMDB's answer, a skeleton until then.
 */
export function TitlePage(props: { media: Media; id: number }) {
  const { media, id } = props;
  const itemId = `${media}:${id}`;
  const services = useServices();
  const { catalog } = useCatalog();
  const nav = useSheetNav();
  const tmdb = useTmdb();
  const details = useTitleWindow(media, id);
  // The score and the award: the same query as the title's card, so both show the same.
  const card = useQuery(cardOptions(tmdb, useOmdb(), media, id));
  const top = useQuery(topOptions(tmdb, media));
  const data = details.data;
  const coll = useCollection(data?.collection?.id ?? null);
  const parts = coll.data ?? [];
  // The collection's films stay out of «Похожее»: it waits for them.
  const similar = useSimilar(
    data?.similar,
    coll.isLoading ? undefined : parts,
    catalog.items,
  );

  const mine = catalog.items.find((i) => i.id === itemId);
  const base =
    mine ?? (nav.item?.id === itemId ? nav.item : undefined) ?? data?.item;
  const place = (top.data?.indexOf(id) ?? -1) + 1 || null;
  // The score waits for the card's data, so it shows once: IMDb's, else TMDB's.
  const score = card.isPending
    ? null
    : scoreOf({ rating: data?.rating ?? undefined }, card.data);
  const error = details.isError ? details.error.message : null;
  const now = () => new Date().toISOString();

  return (
    <div className="relative px-4 pt-3 pb-10 lg:px-6 lg:pt-5">
      {/* The frame starts at the window's top edge, behind the title row and the header. */}
      <div className="relative -mx-4 -mt-3 px-4 pt-3 lg:-mx-6 lg:-mt-5 lg:px-6 lg:pt-5">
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
        {data && base ? (
          <div className={cx(WINDOW_HEADER, 'lg:mt-[18px]')}>
            <Poster
              item={base}
              sizes={WINDOW_POSTER_SIZES}
              testId="window-poster"
              className="col-start-1 self-start"
            />
            <div className="contents lg:col-[2/-1] lg:flex lg:gap-5">
              <div className="contents lg:flex lg:max-w-[520px] lg:min-w-0 lg:flex-1 lg:flex-col lg:gap-[9px] lg:pt-1">
                <Facts
                  base={base}
                  kind={KIND_NAMES[mine?.kind ?? base.kind]}
                  data={data}
                  score={score}
                  imdb={card.data?.omdb?.imdb != null}
                  top={place}
                />
                {data.crew.length > 0 && (
                  <div className="col-span-full mt-1 flex flex-wrap gap-x-4 gap-y-2 lg:mt-1.5">
                    {data.crew.map((p) => (
                      <PersonRow
                        key={p.id}
                        person={p}
                        variant="crew"
                        role={data.crewRole}
                      />
                    ))}
                  </div>
                )}
                <div className="col-span-full mt-1 flex flex-col items-start gap-2.5 lg:mt-auto lg:pt-2">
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
                  {mine ? (
                    <TagMenu item={mine} />
                  ) : (
                    <span className="text-[13px] text-mauve-400">
                      Теги — после выбора списка
                    </span>
                  )}
                </div>
              </div>
              <AwardsPanel
                media={media}
                imdb={data.imdb}
                award={card.data?.omdb?.award ?? null}
              />
            </div>
          </div>
        ) : (
          <div className="lg:mt-[18px]">
            {tmdb === null ? (
              <EmptyState title="Нужен ключ TMDB">
                Чтобы увидеть сведения, добавьте ключ в настройках.
              </EmptyState>
            ) : error ? (
              <p className="m-0 text-[13px] text-mauve-400">{error}</p>
            ) : (
              <Bars lines={4} testId="credits-skeleton" />
            )}
          </div>
        )}
      </div>

      {data && (
        <>
          {data.collection && <Cards name="Все части" items={parts} />}
          {data.cast.length > 0 && (
            <section aria-label="В ролях" className="relative mt-5">
              <h3 className={HEAD}>В ролях</h3>
              <div className="grid grid-cols-7 gap-3 lg:gap-4 max-[480px]:grid-cols-3 max-[480px]:gap-2.5">
                {data.cast.map((p) => (
                  <PersonCard key={p.id} person={p} />
                ))}
              </div>
            </section>
          )}
          <Cards name="Похожее" items={similar} />
        </>
      )}
    </div>
  );
}
