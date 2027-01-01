import { useCards } from '../../shared/cards';
import type { KindFilter } from '../../shared/domain/types';
import { useTrending } from '../../shared/trending';
import { NOTE } from '../../shared/ui/Block';
import { CatalogGrid } from './CatalogGrid';
import { MoreButton } from './MoreButton';
import { SearchBlock } from './SearchBlock';
import { CardsBlank } from './TitleCard';
import { TopTiles } from './TopTiles';

/**
 * Страница поиска до запроса, под названием и типами: вход в топы IMDb и тренды недели TMDB
 * обычными карточками со статусом, который у них в каталоге сейчас. Тип сужает их, как
 * список. Ни слов запросов, ни открытого из поиска сайт не помнит.
 */
export function SearchHome(props: { kind: KindFilter }) {
  const { items, pending, failed, busy, retry } = useTrending(props.kind);
  const { cards } = useCards(items, { status: true });
  return (
    <>
      <TopTiles />
      <SearchBlock title="Сейчас ищут">
        {cards.length ? (
          <CatalogGrid cards={cards} long />
        ) : pending ? (
          <CardsBlank className="motion-safe:animate-pulse" />
        ) : failed ? (
          <MoreButton
            busy={busy}
            failed="Фильмы задерживаются"
            onClick={retry}
            apart={false}
          />
        ) : (
          <p className={NOTE}>На этой неделе таких нет</p>
        )}
      </SearchBlock>
    </>
  );
}
