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
  return (
    <>
      <PlaceTitle name="Ждётся" count={settled ? list.length : undefined} />
      {!settled ? null : list.length ? (
        <CatalogGrid
          // Карточки — в порядке списка, одна к одной.
          cards={cards.map((c, i) => {
            const w = list[i];
            return withNews(c, w && newsText(w.news, w.fresh, today));
          })}
          long
        />
      ) : (
        <EmptyState title="Пока нечего ждать">
          Сериалы из «Топчика» и новые сезоны «Смотрено» попадают сюда сами. У
          остального нажмите «Следить» на странице
        </EmptyState>
      )}
    </>
  );
}
