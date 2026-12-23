import { useNavigate } from '@tanstack/react-router';
import { ArrowDownUp, ExternalLink, Images } from 'lucide-react';
import { useId } from 'react';
import { WindowList } from '../../app/WindowLink';
import { useCards } from '../../shared/cards';
import { cx } from '../../shared/lib/cx';
import type { Card } from '../../shared/domain/card';
import { sortWorks } from '../../shared/domain/person';
import type { CatalogSearch } from '../../shared/domain/place';
import type { Item } from '../../shared/domain/types';
import { useServices } from '../../app/context';
import {
  usePerson,
  usePersonAwards,
  usePersonScene,
} from '../../shared/person';
import type { PersonLink, PersonWindow } from '../../shared/tmdb/person';
import { HEAD_TEXT, SECTION_HEAD as HEAD } from '../../shared/ui/Block';
import { GRID, GRID_SIZES, PAGE } from '../../shared/ui/grid';
import { PersonPhoto } from '../../shared/ui/PersonPhoto';
import { WINDOW_HEADER, WindowTitle } from '../../shared/ui/WindowTitle';
import { CardFrame, PICTURE } from '../catalog/CardFrame';
import { TitleCard } from '../catalog/TitleCard';
import { VirtualGrid } from '../catalog/VirtualGrid';
import { AwardCard } from './AwardCard';
import { PersonTabs } from './PersonTabs';

const cardKey = (card: Card) => card.item.id;

/**
 * The Oscars and Emmys of a person, cards in a strip; nothing without them. On a computer the
 * strip takes the height left beside the photo, the cards' bottom on the photo's: from a zero
 * basis, so the cards do not make the row taller; at least four lines of a category. The
 * padding for the scrollbar and the focus ring hangs below.
 */
function Awards(props: { person: PersonWindow }) {
  const list = usePersonAwards(props.person);
  if (!list.length) return null;
  return (
    <section
      aria-label="Награды"
      className="col-span-full mt-4 min-w-0 lg:flex lg:flex-1 lg:flex-col"
    >
      <h3 className={HEAD}>
        Награды <span className="text-mauve-500">{list.length}</span>
      </h3>
      <ul className="-mr-4 flex list-none gap-3 overflow-x-auto p-0 pb-1.5 [mask-image:linear-gradient(to_right,#000_calc(100%-56px),transparent)] lg:mr-0 lg:-mb-1.5 lg:min-h-32 lg:flex-1 lg:basis-0">
        {list.map(({ award: a, item }) => (
          <AwardCard
            key={`${a.name}-${a.won}-${a.year}-${a.category}-${a.work?.title ?? ''}`}
            award={a}
            item={item}
          />
        ))}
      </ul>
    </section>
  );
}

const LINK =
  'inline-flex h-8 items-center gap-[5px] rounded-full border border-mauve-800 bg-mauve-900 px-3 text-sm font-bold text-mauve-50 no-underline hover:bg-mauve-800 active:scale-[0.97] motion-safe:transition-transform';

/** The person elsewhere: IMDb, Instagram, the own site, each in a new tab. */
function Links(props: { links: readonly PersonLink[]; className: string }) {
  if (!props.links.length) return null;
  return (
    <div className={cx('flex-wrap items-center gap-2', props.className)}>
      {props.links.map((link) => (
        <a
          key={link.name}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className={LINK}
        >
          {link.name}
          <ExternalLink
            size={13}
            strokeWidth={2.2}
            aria-hidden="true"
            className="flex-none text-mauve-400"
          />
        </a>
      ))}
    </div>
  );
}

/**
 * The person's photo; with more than one, a button that opens them all over the window, the
 * whole screen (a step of history), their number in its corner.
 */
function Photo(props: { person: PersonWindow }) {
  const { person: p } = props;
  const navigate = useNavigate();
  const photo = (
    <PersonPhoto person={p} sizes={GRID_SIZES} imgClassName={PICTURE} />
  );
  if (p.photos.length < 2) {
    return <div className="col-start-1 self-start">{photo}</div>;
  }
  return (
    <button
      type="button"
      aria-label={`Фото: ${p.photos.length}`}
      onClick={() =>
        void navigate({
          to: '/person/$id/photos',
          params: { id: p.id },
          search: (s: CatalogSearch) => ({ ...s, n: 1 }),
          state: true,
        })
      }
      className="group relative col-start-1 block w-full self-start outline-none"
    >
      <CardFrame className="block">
        {photo}
        <span
          aria-hidden="true"
          className="absolute right-2 bottom-2 inline-flex h-7 items-center gap-1.5 rounded-full bg-mauve-950/85 px-2.5 text-xs font-bold text-mauve-50 tabular-nums"
        >
          <Images size={14} strokeWidth={2.2} />
          {p.photos.length}
        </span>
      </CardFrame>
    </button>
  );
}

/** A frame of the person's best film behind the header, as a title's window has its own. */
function Backdrop(props: { person: PersonWindow }) {
  const { backend } = useServices();
  const scene = usePersonScene(props.person);
  if (!scene) return null;
  return (
    <div aria-hidden="true" className="window-backdrop">
      <img
        src={backend.imageUrl(scene, 'w1280')}
        alt=""
        decoding="async"
        crossOrigin="anonymous"
      />
    </div>
  );
}

/**
 * The works as list cards, in the chosen order. The best first sorts by the cards' IMDb
 * scores, from the memory: till it has been read, poster-shaped placeholders, so the cards
 * do not jump.
 */
function Filmography(props: { works: readonly Item[]; order: 'best' | 'new' }) {
  const { works, order } = props;
  const { cards, ready } = useCards(works, { status: true });
  if (order === 'best' && !ready) {
    return (
      <div
        data-testid="filmography-skeleton"
        aria-hidden="true"
        className={cx(GRID, 'mt-4')}
      >
        {works.slice(0, 8).map((w) => (
          <span
            key={w.id}
            className="block aspect-[2/3] rounded-xl bg-mauve-800 motion-safe:animate-pulse"
          />
        ))}
      </div>
    );
  }
  const sorted = sortWorks(cards, order);
  // Only the rows near the screen: a well-known actor has a hundred works and more.
  return (
    <div className="mt-4">
      <WindowList ids={sorted.map(cardKey)}>
        <VirtualGrid
          inWindow
          items={sorted}
          keyOf={cardKey}
          className={GRID}
          render={(card) => <TitleCard card={card} sizes={GRID_SIZES} />}
        />
      </WindowList>
    </div>
  );
}

/**
 * The window of a person: the name, the photo (a button to all the photos), the birth line, the
 * place, the links out and the awards; the professions as tabs (and «В кинотеке», the works in the catalog), the
 * filmography in list cards, IMDb's best first or the newest first (the address keeps the
 * order and the tab).
 */
export function PersonPage(props: {
  id: number;
  order: 'best' | 'new';
  onOrder(order: 'best' | 'new'): void;
  /** The tab of the address; the first one without it or when the person has no such. */
  tab?: string;
  /** `first`: the tab chosen is the first one, which the address does not name. */
  onTab?(key: string, first: boolean): void;
}) {
  const { order } = props;
  const { person: p, error, tabs, born } = usePerson(props.id);
  const ids = useId();

  if (!p) {
    return (
      <div className={cx(PAGE, 'relative pt-3 pb-10 lg:pt-5')}>
        <WindowTitle id="window-title" title="Человек" />
        <div className="mt-[18px]">
          {error ? (
            <p className="m-0 text-[13px] text-mauve-400">{error}</p>
          ) : (
            <div
              data-testid="person-skeleton"
              aria-hidden="true"
              className="flex flex-col gap-2.5"
            >
              {[90, 70, 80, 60].map((w) => (
                <span
                  key={w}
                  className="block h-4 rounded-md bg-mauve-800 motion-safe:animate-pulse"
                  style={{ width: `${w}%` }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  const current = tabs.find((t) => t.key === props.tab) ?? tabs[0];

  return (
    <div className="relative pb-10">
      <div className="relative">
        <Backdrop person={p} />
        <div className={cx(PAGE, 'pt-3 lg:pt-5')}>
          {/* A computer: the links in the corner, so the awards reach the photo's bottom. */}
          <WindowTitle
            id="window-title"
            title={p.name}
            end={<Links links={p.links} className="hidden lg:flex" />}
          />
          <div className={cx(WINDOW_HEADER, 'lg:mt-[18px]')}>
            <Photo person={p} />
            <div className="contents lg:col-[2/-1] lg:flex lg:min-w-0 lg:flex-col lg:gap-[9px] lg:pt-1">
              <div className="col-[2/-1] flex min-w-0 flex-col items-start gap-1.5 text-sm leading-snug text-mauve-300 lg:gap-[9px] lg:text-[15px]">
                {/* As a title's original name. */}
                {p.orig && (
                  <div className="text-base leading-tight font-bold text-mauve-100 lg:text-[17px]">
                    {p.orig}
                  </div>
                )}
                {born && <div>{born}</div>}
                {p.place && <div>{p.place}</div>}
                <Links links={p.links} className="flex lg:hidden" />
              </div>
              <Awards person={p} />
            </div>
          </div>
        </div>
      </div>
      <div className={PAGE}>
        {current && (
          <section className="mt-8">
            <div className="flex flex-wrap items-center gap-3">
              {tabs.length > 1 ? (
                <div className="max-w-full overflow-x-auto">
                  <PersonTabs
                    idPrefix={ids}
                    tabs={tabs}
                    value={current.key}
                    onChange={(key) => props.onTab?.(key, key === tabs[0]?.key)}
                  />
                </div>
              ) : (
                <h3 className={cx('m-0', HEAD_TEXT)}>
                  Фильмография{' '}
                  <span className="text-mauve-500">{current.count}</span>
                </h3>
              )}
              <label className="ml-auto inline-flex items-center gap-1.5 text-sm font-semibold text-mauve-400">
                <ArrowDownUp size={16} strokeWidth={2.2} aria-hidden="true" />
                <select
                  aria-label="Порядок"
                  value={order}
                  onChange={(e) =>
                    props.onOrder(e.target.value === 'new' ? 'new' : 'best')
                  }
                  className="cursor-pointer bg-transparent text-sm font-semibold text-mauve-300"
                >
                  <option value="best">Сначала лучшие</option>
                  <option value="new">Сначала новые</option>
                </select>
              </label>
            </div>
            {tabs.length > 1 ? (
              <div
                id={`${ids}-panel`}
                role="tabpanel"
                aria-labelledby={`${ids}-tab-${current.key}`}
              >
                <Filmography works={current.works} order={order} />
              </div>
            ) : (
              <Filmography works={current.works} order={order} />
            )}
          </section>
        )}
      </div>
    </div>
  );
}
