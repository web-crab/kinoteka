import { History, X } from 'lucide-react';
import { useCatalog, useRecent, useServices } from '../../app/context';
import { useCards } from '../../shared/cards';
import { kindMatches } from '../../shared/domain/filters';
import {
  addTitle,
  EMPTY_RECENT,
  forgetQueries,
  forgetQuery,
  queriesOf,
  queryMessage,
  recentTitles,
} from '../../shared/domain/recent';
import type { Item, KindFilter } from '../../shared/domain/types';
import { NOTE } from '../../shared/ui/Block';
import { CatalogGrid } from './CatalogGrid';
import { TopTiles } from './TopTiles';
import { useSearchFor } from './useSearchFor';

/** «Очистить» у названия, пока есть что: запросы и недавно открытое разом. */
export function ClearHistory() {
  const store = useServices().catalog;
  const queries = queriesOf(useCatalog().catalog);
  const [recent, setRecent] = useRecent();
  if (!queries.length && !recent.titles.length) return null;
  return (
    <button
      type="button"
      aria-label="Очистить историю"
      className="-mx-2 -my-1 rounded-md px-2 py-1 text-sm font-medium text-mauve-400 hover:text-mauve-100 active:scale-[0.97] motion-safe:transition-transform"
      onClick={() => {
        setRecent(EMPTY_RECENT);
        if (queries.length) {
          store.change(forgetQueries(), queryMessage.clear(), { quiet: true });
        }
      }}
    >
      Очистить
    </button>
  );
}

/**
 * Страница поиска до запроса, под названием и типами: вход в топы IMDb, последние запросы
 * (из файла данных: на каждом устройстве те же), затем записи, недавно открытые из поиска
 * здесь, обычными карточками со статусом, который у них в каталоге сейчас. Тип сужает их,
 * как список.
 */
export function SearchHome(props: { kind: KindFilter }) {
  const searchFor = useSearchFor();
  const { catalog } = useCatalog();
  const store = useServices().catalog;
  const [recent, setRecent] = useRecent();
  const queries = queriesOf(catalog);
  const empty = !queries.length && !recent.titles.length;
  const titles = useCards(
    recentTitles(catalog.items, recent.titles).filter((i) =>
      kindMatches(i, props.kind),
    ),
    { status: true },
  ).cards;
  const opened = (item: Item) => setRecent((r) => addTitle(r, item));
  return (
    <>
      <TopTiles />
      {empty && (
        <p className={NOTE}>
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
                className="flex h-10 w-full items-center gap-3 rounded-lg bg-mauve-900 pr-10 pl-3 text-left text-[15px] font-medium text-mauve-300 hover:bg-mauve-800 active:scale-[0.99] motion-safe:transition-transform"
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
      {recent.titles.length > 0 && (
        <section
          aria-label="Недавно открытые"
          className={queries.length ? 'mt-10' : undefined}
        >
          {titles.length ? (
            <CatalogGrid cards={titles} onOpen={opened} />
          ) : (
            // Чисел у типов до запроса нет: без слов страница была бы просто пустой.
            <p className={NOTE}>Среди недавно открытых таких нет</p>
          )}
        </section>
      )}
    </>
  );
}
