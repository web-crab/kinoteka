import { History, X } from 'lucide-react';
import {
  useCatalog,
  useCatalogPlace,
  useRecent,
  useServices,
} from '../../app/context';
import { useCards } from '../../shared/cards';
import { kindMatches, tagsMatch } from '../../shared/domain/filters';
import {
  addTitle,
  EMPTY_RECENT,
  forgetQueries,
  forgetQuery,
  queriesOf,
  queryMessage,
  recentTitles,
} from '../../shared/domain/recent';
import type { Item } from '../../shared/domain/types';
import { CatalogGrid } from './CatalogGrid';
import { PlaceTitle } from './PlaceTitle';
import { TopTiles } from './TopTiles';
import { useSearchFor } from './useSearchFor';

/**
 * The search page before a query: the ways into the IMDb tops, the last queries (from the
 * data file: the same on every device), then the titles last opened from the search here, as ordinary cards with the status the catalog gives them now. The type and the
 * tags narrow those titles, as they narrow a list.
 */
export function SearchHome() {
  const searchFor = useSearchFor();
  const { catalog } = useCatalog();
  const store = useServices().catalog;
  const [recent, setRecent] = useRecent();
  const { view } = useCatalogPlace();
  const queries = queriesOf(catalog);
  const empty = !queries.length && !recent.titles.length;
  const clear = () => {
    setRecent(EMPTY_RECENT);
    if (queries.length) {
      store.change(forgetQueries(), queryMessage.clear(), { quiet: true });
    }
  };
  const titles = useCards(
    recentTitles(catalog.items, recent.titles).filter(
      (i) => kindMatches(i, view.kd) && tagsMatch(i, view),
    ),
    { status: true },
  ).cards;
  const opened = (item: Item) => setRecent((r) => addTitle(r, item));
  return (
    <>
      {/* The title keeps its own margin: the row is as tall as the title of a list. */}
      <div className="flex items-baseline gap-3">
        <PlaceTitle name="Поиск" />
        {!empty && (
          <button
            type="button"
            aria-label="Очистить историю"
            className="text-sm font-semibold text-mauve-400 hover:text-mauve-100 active:scale-[0.97] motion-safe:transition-transform"
            onClick={clear}
          >
            Очистить
          </button>
        )}
      </div>
      <TopTiles />
      {empty && (
        <p className="m-0 text-base leading-tight text-mauve-400">
          Здесь появятся недавние запросы и то, что вы открывали
        </p>
      )}
      {queries.length > 0 && (
        <ul
          aria-label="Недавние запросы"
          className="m-0 grid list-none gap-x-4 gap-y-0.5 p-0 sm:grid-cols-[repeat(2,minmax(0,300px))]"
        >
          {queries.map((q) => (
            <li key={q} className="group relative">
              <button
                type="button"
                className="flex h-10 w-full items-center gap-3 rounded-lg bg-mauve-900 pr-10 pl-3 text-left text-[15px] font-semibold text-mauve-300 hover:bg-mauve-800 active:scale-[0.99] motion-safe:transition-transform"
                onClick={() => searchFor(q)}
              >
                <History
                  aria-hidden="true"
                  size={16}
                  strokeWidth={2.2}
                  className="flex-none text-mauve-400"
                />
                <span className="min-w-0 truncate">{q}</span>
              </button>
              <button
                type="button"
                aria-label={`Удалить запрос «${q}»`}
                className="absolute top-0 right-0 grid size-10 place-items-center rounded-lg text-mauve-400 hover:text-mauve-100 lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100"
                onClick={() =>
                  store.change(forgetQuery(q), queryMessage.forget(q), {
                    quiet: true,
                  })
                }
              >
                <X aria-hidden="true" size={16} strokeWidth={2.2} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {titles.length > 0 && (
        <section
          aria-label="Недавно открытые"
          className={queries.length ? 'mt-10' : undefined}
        >
          <CatalogGrid cards={titles} onOpen={opened} />
        </section>
      )}
    </>
  );
}
