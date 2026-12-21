import { ArrowDownUp } from 'lucide-react';
import { useId, useState } from 'react';
import { useCatalog } from '../../app/context';
import { useCards } from '../../shared/cards';
import { cx } from '../../shared/lib/cx';
import type { Card } from '../../shared/domain/card';
import type { Item } from '../../shared/domain/types';
import {
  bornText,
  sortWorks,
  type PersonWindow,
} from '../../shared/tmdb/person';
import { usePersonWindow } from '../../shared/tmdb/windowQueries';
import { HEAD_TEXT, SECTION_HEAD as HEAD } from '../../shared/ui/Block';
import { PersonPhoto } from '../../shared/ui/PersonPhoto';
import {
  WINDOW_HEADER,
  WINDOW_POSTER_SIZES,
  WindowTitle,
} from '../../shared/ui/WindowTitle';
import { useAwards } from '../../shared/wikidata/queries';
import { GRID, GRID_SIZES } from '../catalog/CatalogGrid';
import { TitleCard } from '../catalog/TitleCard';
import { VirtualGrid } from '../catalog/VirtualGrid';
import { AwardCard } from './AwardCard';
import { PersonTabs, type TabInfo } from './PersonTabs';

const cardKey = (card: Card) => card.item.id;

const IN_CATALOG = 'catalog';

/**
 * The Oscars and Emmys of a person, cards in a strip; nothing without them. On a computer the
 * strip takes the height left beside the photo, the cards' bottom on the photo's: from a zero
 * basis, so the cards do not make the row taller; at least four lines of a category. The
 * padding for the scrollbar and the focus ring hangs below.
 */
function Awards(props: { person: PersonWindow }) {
  const wd = useAwards(props.person.imdb);
  const list = wd.data ?? [];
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
        {list.map((a) => (
          <AwardCard
            key={`${a.award}-${a.won}-${a.year}-${a.category}-${a.work?.title ?? ''}`}
            award={a}
            known={props.person.known}
          />
        ))}
      </ul>
    </section>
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
  // Only the rows near the screen: a well-known actor has a hundred works and more.
  return (
    <div className="mt-4">
      <VirtualGrid
        inWindow
        items={sortWorks(cards, order)}
        keyOf={cardKey}
        className={GRID}
        render={(card) => <TitleCard card={card} sizes={GRID_SIZES} />}
      />
    </div>
  );
}

/**
 * The window of a person: the name, the photo with the Latin name, the birth line and the
 * awards; the professions as tabs (and «В кинотеке», the works in the catalog), the
 * filmography in list cards, IMDb's best first or the newest first (the address keeps the
 * order).
 */
export function PersonPage(props: {
  id: number;
  order: 'best' | 'new';
  onOrder(order: 'best' | 'new'): void;
}) {
  const { order } = props;
  const person = usePersonWindow(props.id);
  const { catalog } = useCatalog();
  const [chosen, setChosen] = useState<string | null>(null);
  const ids = useId();

  if (!person.data) {
    return (
      <div className="relative px-4 pt-3 pb-10 lg:px-6 lg:pt-5">
        <WindowTitle id="window-title" title="Человек" />
        <div className="mt-[18px]">
          {person.isError ? (
            <p className="m-0 text-[13px] text-mauve-400">
              {person.error.message}
            </p>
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

  const p = person.data;
  const owned = new Set(catalog.items.map((i) => i.id));
  const mine: Item[] = [];
  const seen = new Set<string>();
  for (const tab of p.tabs) {
    for (const w of tab.works) {
      if (owned.has(w.id) && !seen.has(w.id)) {
        seen.add(w.id);
        mine.push(w);
      }
    }
  }
  const tabs: (TabInfo & { works: readonly Item[] })[] = [
    ...p.tabs.map((t) => ({ ...t, count: t.works.length })),
    ...(mine.length
      ? [
          {
            key: IN_CATALOG,
            name: 'В кинотеке',
            count: mine.length,
            works: mine,
          },
        ]
      : []),
  ];
  const current = tabs.find((t) => t.key === chosen) ?? tabs[0];
  const born = bornText(p.birthday, p.deathday, new Date(), p.female);

  return (
    <div className="relative px-4 pt-3 pb-10 lg:px-6 lg:pt-5">
      <WindowTitle id="window-title" title={p.name} />
      <div className={cx(WINDOW_HEADER, 'lg:mt-[18px]')}>
        <PersonPhoto
          person={p}
          sizes={WINDOW_POSTER_SIZES}
          className="col-start-1 self-start"
        />
        <div className="contents lg:col-[2/-1] lg:flex lg:min-w-0 lg:flex-col lg:gap-[9px] lg:pt-1">
          <div className="col-[2/-1] flex min-w-0 flex-col items-start gap-1.5 text-sm leading-snug text-mauve-300 lg:gap-[9px] lg:text-[15px]">
            {p.orig && (
              <div className="text-base leading-tight font-bold text-mauve-100 lg:text-[17px]">
                {p.orig}
              </div>
            )}
            {(born || p.place) && (
              <div>
                {born && <span className="block lg:inline">{born}</span>}
                {born && p.place && (
                  <span aria-hidden="true" className="hidden lg:inline">
                    {' · '}
                  </span>
                )}
                {p.place && <span className="block lg:inline">{p.place}</span>}
              </div>
            )}
          </div>
          <Awards person={p} />
        </div>
      </div>
      {current && (
        <section className="mt-8">
          <div className="flex flex-wrap items-center gap-3">
            {tabs.length > 1 ? (
              <div className="max-w-full overflow-x-auto">
                <PersonTabs
                  idPrefix={ids}
                  tabs={tabs}
                  value={current.key}
                  onChange={setChosen}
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
  );
}
