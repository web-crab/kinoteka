import { useCatalog, useCfg, useRecent } from '../../app/context';
import { useCards } from '../../shared/cards';
import { kindMatches } from '../../shared/domain/filters';
import { addTitle, recentTitles } from '../../shared/domain/recent';
import type { Item, KindFilter } from '../../shared/domain/types';
import { useTrending } from '../../shared/trending';
import { NOTE } from '../../shared/ui/Block';
import { EmptyState } from '../../shared/ui/EmptyState';
import { CatalogGrid } from './CatalogGrid';
import { SearchBlock } from './SearchBlock';
import { TopTiles } from './TopTiles';

/**
 * Страница поиска до запроса, под названием и типами: вход в топы IMDb, десять записей,
 * недавно открытых из поиска здесь, и популярное недели из TMDB — обычными карточками со
 * статусом, который у них в каталоге сейчас. Тип сужает их, как список; недавних этого типа
 * нет — нет и раздела. Слов запросов сайт не помнит.
 */
export function SearchHome(props: { kind: KindFilter }) {
  const { kind } = props;
  const { catalog } = useCatalog();
  const hasKey = useCfg().tmdb !== '';
  const [recent, setRecent] = useRecent();
  const titles = useCards(
    recentTitles(catalog.items, recent.titles).filter((i) =>
      kindMatches(i, kind),
    ),
    { status: true },
  ).cards;
  const trending = useTrending(kind);
  const popular = useCards(trending.items, { status: true }).cards;
  const opened = (item: Item) => setRecent((r) => addTitle(r, item));
  return (
    <>
      <TopTiles />
      <div>
        {titles.length > 0 && (
          <SearchBlock title="Недавно открытые">
            <CatalogGrid cards={titles} onOpen={opened} />
          </SearchBlock>
        )}
        {!hasKey ? (
          <EmptyState title="Нужен ключ TMDB">
            Чтобы искать по базе фильмов, добавьте ключ в настройках.
          </EmptyState>
        ) : (
          !trending.pending && (
            <SearchBlock title="Популярное на этой неделе">
              {popular.length ? (
                <CatalogGrid cards={popular} onOpen={opened} />
              ) : (
                <p className={NOTE}>
                  {trending.error?.message ?? 'На этой неделе таких нет'}
                </p>
              )}
            </SearchBlock>
          )
        )}
      </div>
    </>
  );
}
