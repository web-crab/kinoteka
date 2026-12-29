import { useCatalog, useRecent } from '../../app/context';
import { useCards } from '../../shared/cards';
import { kindMatches } from '../../shared/domain/filters';
import { addTitle, recentTitles } from '../../shared/domain/recent';
import type { Item, KindFilter } from '../../shared/domain/types';
import { NOTE } from '../../shared/ui/Block';
import { CatalogGrid } from './CatalogGrid';
import { TopTiles } from './TopTiles';

/**
 * Страница поиска до запроса, под названием и типами: вход в топы IMDb и десять записей,
 * недавно открытых из поиска здесь, обычными карточками со статусом, который у них в каталоге
 * сейчас. Тип сужает их, как список. Слов запросов сайт не помнит.
 */
export function SearchHome(props: { kind: KindFilter }) {
  const { catalog } = useCatalog();
  const [recent, setRecent] = useRecent();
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
      {recent.titles.length ? (
        <section aria-label="Недавно открытые">
          {titles.length ? (
            <CatalogGrid cards={titles} onOpen={opened} />
          ) : (
            // Чисел у типов до запроса нет: без слов страница была бы просто пустой.
            <p className={NOTE}>Среди недавно открытых таких нет</p>
          )}
        </section>
      ) : (
        <p className={NOTE}>Здесь появится то, что вы открывали из поиска</p>
      )}
    </>
  );
}
