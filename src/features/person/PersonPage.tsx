import { useQuery } from '@tanstack/react-query';
import { ArrowDownUp } from 'lucide-react';
import { useId, useState } from 'react';
import { useCatalog, useWikidata } from '../../app/context';
import { cx } from '../../shared/lib/cx';
import {
  bornText,
  sortWorks,
  type PersonWindow,
  type Work,
} from '../../shared/tmdb/person';
import { usePersonWindow } from '../../shared/tmdb/queries';
import { PersonPhoto } from '../../shared/ui/PersonPhoto';
import {
  WINDOW_HEADER,
  WINDOW_POSTER_SIZES,
  WindowTitle,
} from '../../shared/ui/WindowTitle';
import { awardsOptions } from '../../shared/wikidata/queries';
import { GRID, GRID_SIZES } from '../catalog/CatalogGrid';
import { TitleCard } from '../catalog/TitleCard';
import { AwardCard } from './AwardCard';
import { PersonTabs, type TabInfo } from './PersonTabs';

const IN_CATALOG = 'catalog';
const HEAD =
  'm-0 mb-2 flex items-center gap-2 text-[13px] leading-5 font-bold text-mauve-400';

/** The Oscars and Emmys of a person, cards in a strip; nothing without them. */
function Awards(props: { person: PersonWindow }) {
  const wd = useQuery(awardsOptions(useWikidata(), props.person.imdb));
  const list = wd.data ?? [];
  if (!list.length) return null;
  return (
    <section
      aria-label="Награды"
      className="col-span-full mt-1 min-w-0 lg:mt-3.5"
    >
      <h3 className={HEAD}>
        Награды <span className="text-mauve-500">{list.length}</span>
      </h3>
      <ul className="-mr-4 flex list-none gap-3 overflow-x-auto p-0 pb-1.5 [mask-image:linear-gradient(to_right,#000_calc(100%-56px),transparent)] lg:mr-0">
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

function Filmography(props: { works: readonly Work[] }) {
  return (
    <div className={cx(GRID, 'mt-4')}>
      {props.works.map((w) => (
        <TitleCard
          key={w.item.id}
          item={w.item}
          sizes={GRID_SIZES}
          showStatus
          quiet
          sub={[w.item.year, w.role].filter(Boolean).join(' · ')}
        />
      ))}
    </div>
  );
}

/**
 * The window of a person: the name, the photo with the Latin name, the birth line and the
 * awards; the professions as tabs (and «В кинотеке», the works in the catalog), the
 * filmography in list cards, sorted by popularity or by year.
 */
export function PersonPage(props: { id: number }) {
  const person = usePersonWindow(props.id);
  const { catalog } = useCatalog();
  const [chosen, setChosen] = useState<string | null>(null);
  const [order, setOrder] = useState<'popular' | 'new'>('popular');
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
  const mine: Work[] = [];
  const seen = new Set<string>();
  for (const tab of p.tabs) {
    for (const w of tab.works) {
      if (owned.has(w.item.id) && !seen.has(w.item.id)) {
        seen.add(w.item.id);
        mine.push(w);
      }
    }
  }
  const tabs: (TabInfo & { works: readonly Work[] })[] = [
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
  const works = current ? sortWorks(current.works, order) : [];
  const born = bornText(p.birthday, p.deathday, new Date());

  return (
    <div className="relative px-4 pt-3 pb-10 lg:px-6 lg:pt-5">
      <WindowTitle id="window-title" title={p.name} />
      <div className={cx(WINDOW_HEADER, 'lg:mt-[18px]')}>
        <PersonPhoto
          person={p}
          sizes={WINDOW_POSTER_SIZES}
          className="col-start-1 self-start text-4xl"
        />
        <div className="contents lg:col-[2/-1] lg:flex lg:min-w-0 lg:flex-col lg:gap-[9px] lg:pt-1">
          <div className="col-[2/-1] flex min-w-0 flex-col items-start gap-1.5 text-sm leading-[1.45] text-mauve-300 lg:gap-[9px] lg:text-[15px]">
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
        <section className="mt-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            {tabs.length > 1 ? (
              <div className="-mr-4 max-w-[calc(100%+16px)] overflow-x-auto lg:mr-0 lg:max-w-full">
                <PersonTabs
                  idPrefix={ids}
                  tabs={tabs}
                  value={current.key}
                  onChange={setChosen}
                />
              </div>
            ) : (
              <h3 className="m-0 font-display text-lg leading-tight font-bold">
                Фильмография{' '}
                <span className="text-mauve-400">{current.count}</span>
              </h3>
            )}
            <label className="ml-auto inline-flex items-center gap-1.5 text-sm font-semibold text-mauve-400">
              <ArrowDownUp size={16} strokeWidth={2.2} aria-hidden="true" />
              <select
                aria-label="Порядок"
                value={order}
                onChange={(e) =>
                  setOrder(e.target.value === 'new' ? 'new' : 'popular')
                }
                className="cursor-pointer bg-transparent text-sm font-semibold text-mauve-300"
              >
                <option value="popular">Сначала популярные</option>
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
              <Filmography works={works} />
            </div>
          ) : (
            <Filmography works={works} />
          )}
        </section>
      )}
    </div>
  );
}
