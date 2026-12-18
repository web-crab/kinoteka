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
import { omdbOptions } from '../../shared/omdb/queries';
import { topOptions, useTitleWindow } from '../../shared/tmdb/queries';
import type { TitleWindow } from '../../shared/tmdb/window';
import { EmptyState } from '../../shared/ui/EmptyState';
import { PersonRow } from '../../shared/ui/PersonRow';
import { Poster } from '../../shared/ui/Poster';
import { TopPlate, WindowTitle } from '../../shared/ui/WindowTitle';
import { AwardsPanel } from './AwardsPanel';
import { StatusRow } from './StatusRow';
import { TitleStrips } from './TitleStrips';
import { TrashButton } from './TrashButton';

/** From this score up the star is in the accent colour; below it is grey. */
const GOOD = 7;

/**
 * (Tailwind puts min-[1440px] before lg in the CSS: the lg rule stops at 1439 px.)
 * The header's columns: the poster as wide as a card when five stand in a row (as in the
 * list if more fit); on a tablet the list's grid, on a phone its three columns.
 */
const HEADER =
  'relative z-[3] grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4 max-[480px]:grid-cols-3 max-[480px]:gap-2.5 lg:max-[1439px]:grid-cols-[repeat(auto-fill,minmax(min(200px,calc((100%_-_80px)/5)),1fr))] lg:gap-5 min-[1440px]:grid-cols-[repeat(auto-fill,minmax(min(240px,calc((100%_-_80px)/5)),1fr))]';

const POSTER_SIZES =
  '(min-width: 1440px) 254px, (min-width: 1024px) 212px, (min-width: 481px) 240px, 33vw';

function Bars(props: { lines: number; testId?: string }) {
  return (
    <div
      data-testid={props.testId}
      aria-hidden="true"
      className="flex w-full flex-col gap-2.5 pt-1"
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
function Score(props: { imdb: string | null; tmdb: number | null }) {
  const omdb = useQuery(omdbOptions(useOmdb(), props.imdb ?? undefined));
  const imdb = omdb.data?.imdb ?? null;
  const value = imdb ?? props.tmdb;
  if (value === null) return null;
  return (
    <span className="inline-flex h-[30px] items-center gap-[5px] self-start rounded-full border border-mauve-800 bg-mauve-900 px-[11px] text-sm font-bold text-mauve-50 tabular-nums">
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
        {imdb !== null ? 'IMDb' : 'TMDB'}
      </small>
    </span>
  );
}

/** The frame behind the header, fading left and down; without one, the poster, fainter. */
function Backdrop(props: { path: string; poster: string }) {
  const { backend } = useServices();
  if (!props.path && !props.poster) return null;
  return (
    <div
      aria-hidden="true"
      className={cx('window-backdrop', !props.path && 'window-backdrop-poster')}
    >
      <img
        src={
          props.path
            ? backend.imageUrl(props.path, 'w1280')
            : backend.imageUrl(props.poster, 'w92')
        }
        alt=""
        decoding="async"
        crossOrigin="anonymous"
      />
    </div>
  );
}

function Facts(props: {
  base: Item;
  kind: string;
  data: TitleWindow | undefined;
  top: number | null;
  error: string | null;
  hasKey: boolean;
}) {
  const { base, data } = props;
  const orig = data?.item.orig || base.orig;
  return (
    <div className="col-[2/-1] flex min-w-0 flex-col items-start gap-1.5 text-sm leading-[1.45] text-mauve-300 lg:gap-[9px] lg:text-[15px]">
      {props.top ? (
        <TopPlate place={props.top} className="inline-flex lg:hidden" />
      ) : null}
      {orig && orig !== base.title && (
        <div className="text-base leading-tight font-bold text-mauve-100 lg:text-[17px]">
          {orig}
        </div>
      )}
      {!props.hasKey ? (
        <EmptyState title="Нужен ключ TMDB">
          Чтобы увидеть сведения, добавьте ключ в настройках.
        </EmptyState>
      ) : props.error ? (
        <p className="m-0 text-[13px] text-mauve-400">{props.error}</p>
      ) : data ? (
        <>
          <div>
            {[props.kind, ...data.facts].join(' · ')}
            {data.age && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="inline-block rounded-md border-[1.5px] border-mauve-400 px-[5px] text-[13px] leading-5 font-bold text-mauve-200">
                  {data.age}
                </span>
              </>
            )}
          </div>
          {data.genres && <div>{data.genres}</div>}
          <Score imdb={data.imdb} tmdb={data.rating} />
        </>
      ) : (
        <Bars lines={3} testId="credits-skeleton" />
      )}
    </div>
  );
}

/**
 * The window of a film or a series: the title row, the header (poster, facts, directors,
 * lists and tags, the awards), the cast, the collection and similar titles.
 */
export function TitlePage(props: { media: Media; id: number }) {
  const { media, id } = props;
  const itemId = `${media}:${id}`;
  const services = useServices();
  const { catalog } = useCatalog();
  const nav = useSheetNav();
  const tmdb = useTmdb();
  const details = useTitleWindow(media, id);
  const top = useQuery(topOptions(tmdb, media));
  const data = details.data;

  const mine = catalog.items.find((i) => i.id === itemId);
  const base =
    mine ?? (nav.item?.id === itemId ? nav.item : undefined) ?? data?.item;
  const place = (top.data?.indexOf(id) ?? -1) + 1 || null;
  const error = details.isError ? details.error.message : null;

  if (!base) {
    return (
      <div className="relative px-4 pt-3 pb-10 lg:px-6 lg:pt-5">
        <WindowTitle
          id="window-title"
          title={media === 'tv' ? 'Сериал' : 'Фильм'}
        />
        <div className="mt-[18px]">
          {tmdb === null ? (
            <EmptyState title="Нужен ключ TMDB">
              Чтобы открыть эту страницу, добавьте ключ в настройках.
            </EmptyState>
          ) : error ? (
            <p className="m-0 text-[13px] text-mauve-400">{error}</p>
          ) : (
            <Bars lines={4} testId="credits-skeleton" />
          )}
        </div>
      </div>
    );
  }

  const kind = mine?.kind ?? base.kind;
  const now = () => new Date().toISOString();

  return (
    <div className="relative px-4 pt-3 pb-10 lg:px-6 lg:pt-5">
      {/* The frame starts at the window's top edge, behind the title row and the header. */}
      <div className="relative -mx-4 -mt-3 px-4 pt-3 lg:-mx-6 lg:-mt-5 lg:px-6 lg:pt-5">
        <Backdrop path={data?.backdrop ?? ''} poster={base.poster} />
        <WindowTitle
          id="window-title"
          title={base.title}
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
                  if (nav.depth > 1) nav.back();
                  else void nav.close();
                }}
              />
            )
          }
        />
        <div className={cx(HEADER, 'lg:mt-[18px]')}>
          <Poster
            item={base}
            sizes={POSTER_SIZES}
            testId="window-poster"
            className="col-start-1 self-start"
          />
          <div className="contents lg:col-[2/-1] lg:flex lg:gap-6">
            <div className="contents lg:flex lg:max-w-[520px] lg:min-w-0 lg:flex-1 lg:flex-col lg:gap-[9px] lg:pt-1">
              <Facts
                base={base}
                kind={KIND_NAMES[kind]}
                data={data}
                top={place}
                error={error}
                hasKey={tmdb !== null}
              />
              {data && data.crew.length > 0 && (
                <div className="col-span-full mt-1 flex flex-wrap gap-x-6 gap-y-2 lg:mt-1.5 lg:gap-x-7 lg:gap-y-2.5">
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
                      setStatus(base, s.key, kind, now()),
                      commitMessage.status(s.name, base.title),
                    );
                    services.notify(`«${base.title}» → ${s.name}`);
                  }}
                />
                {mine ? (
                  (mine.tags?.length ?? 0) > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {mine.tags?.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex h-8 items-center rounded-full bg-mauve-800 px-3 text-sm font-semibold text-mauve-100"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )
                ) : (
                  <span className="text-[13px] leading-8 text-mauve-400">
                    Теги — после выбора списка
                  </span>
                )}
              </div>
            </div>
            {data && <AwardsPanel media={media} imdb={data.imdb} />}
          </div>
        </div>
      </div>
      {data && data.cast.length > 0 && (
        <section aria-label="В ролях" className="relative mt-6 lg:mt-5">
          <h3 className="m-0 mb-2 flex items-center gap-2 text-[13px] leading-5 font-bold text-mauve-400">
            В ролях <span className="text-mauve-500">{data.cast.length}</span>
          </h3>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(184px,1fr))] gap-x-4 gap-y-2.5 max-[480px]:grid-cols-2 max-[480px]:gap-x-3">
            {data.cast.map((p) => (
              <PersonRow key={p.id} person={p} variant="cast" />
            ))}
          </div>
        </section>
      )}
      {!data && !error && tmdb !== null && (
        <div className="mt-6">
          <Bars lines={3} />
        </div>
      )}
      {data && (
        <TitleStrips
          id={itemId}
          collection={data.collection}
          similar={data.similar}
        />
      )}
    </div>
  );
}
