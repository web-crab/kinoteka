import { useCfg } from '../../app/context';
import { useCards } from '../../shared/cards';
import type { KindFilter } from '../../shared/domain/types';
import { useTrending } from '../../shared/trending';
import { NOTE } from '../../shared/ui/Block';
import { EmptyState } from '../../shared/ui/EmptyState';
import { CatalogGrid } from './CatalogGrid';
import { SearchBlock } from './SearchBlock';
import { TopTiles } from './TopTiles';

/**
 * Страница поиска до запроса, под названием и типами: вход в топы IMDb и тренды недели TMDB
 * обычными карточками со статусом, который у них в каталоге сейчас. Тип сужает их, как
 * список. Ни слов запросов, ни открытого из поиска сайт не помнит.
 */
export function SearchHome(props: { kind: KindFilter }) {
  const hasKey = useCfg().tmdb !== '';
  const { items, pending, error } = useTrending(props.kind);
  const { cards } = useCards(items, { status: true });
  let trending = null;
  if (!hasKey) {
    trending = (
      <EmptyState title="Нужен ключ TMDB">
        Чтобы искать по базе фильмов, добавьте ключ в настройках.
      </EmptyState>
    );
  } else if (!pending) {
    trending = (
      <SearchBlock title="На слуху">
        {cards.length ? (
          <CatalogGrid cards={cards} long />
        ) : (
          <p className={NOTE}>{error?.message ?? 'На этой неделе таких нет'}</p>
        )}
      </SearchBlock>
    );
  }
  return (
    <>
      <TopTiles />
      <div>{trending}</div>
    </>
  );
}
