import { useCards } from '../../shared/cards';
import { withNews } from '../../shared/domain/card';
import { dayOf } from '../../shared/domain/schedule';
import { newsText } from '../../shared/follow/text';
import { useFollowing } from '../../shared/following';
import { EmptyState } from '../../shared/ui/EmptyState';
import { CatalogGrid } from './CatalogGrid';
import { PlaceTitle } from './PlaceTitle';

/**
 * «Ждётся»: что вышло, выйдет или объявлено. Порядок — как собрал `useFollowing`; типов,
 * фильтров и выбора порядка нет. В уголке карточки — её список, под названием — новость.
 * Пока файл не прочитан, под названием пусто.
 */
export function WaitList() {
  const { list, settled } = useFollowing();
  const { cards } = useCards(
    list.map((w) => w.item),
    { status: true },
  );
  const today = dayOf(new Date());
  const news = new Map(
    list.map((w) => [w.item.id, newsText(w.news, w.fresh, today)]),
  );
  return (
    <>
      <PlaceTitle name="Ждётся" count={settled ? list.length : undefined} />
      {!settled ? null : list.length ? (
        <CatalogGrid
          cards={cards.map((c) => withNews(c, news.get(c.item.id)))}
          long
        />
      ) : (
        <EmptyState title="Пока нечего ждать">
          Сериалы из «Топчика» попадают сюда сами. У остального нажмите
          «Следить» в окне
        </EmptyState>
      )}
    </>
  );
}
