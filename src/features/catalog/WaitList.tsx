import { TitleList } from '../../app/PageLinks';
import { useCards } from '../../shared/cards';
import { withNews, type Card } from '../../shared/domain/card';
import { dayOf } from '../../shared/domain/schedule';
import { newsText } from '../../shared/follow/text';
import { useFollowing } from '../../shared/following';
import { EmptyState } from '../../shared/ui/EmptyState';
import { SECTION_HEAD } from '../../shared/ui/Block';
import { GRID, GRID_SIZES } from '../../shared/ui/grid';
import { PlaceTitle } from './PlaceTitle';
import { TitleCard } from './TitleCard';
import { VirtualGrid } from './VirtualGrid';

const cardKey = (card: Card) => card.item.id;

function Cards(props: { cards: readonly Card[] }) {
  return (
    <VirtualGrid
      items={props.cards}
      keyOf={cardKey}
      className={GRID}
      render={(card) => <TitleCard card={card} sizes={GRID_SIZES} />}
    />
  );
}

/** Раздел под заголовком; пустого нет. */
function Part(props: { name: string; cards: readonly Card[] }) {
  if (!props.cards.length) return null;
  return (
    <section aria-label={props.name} className="not-first-of-type:mt-8">
      <h3 className={SECTION_HEAD}>{props.name}</h3>
      <Cards cards={props.cards} />
    </section>
  );
}

/**
 * «Ждётся»: что вышло, выйдет или объявлено. Порядок — как собрал `useFollowing`; типов,
 * фильтров и выбора порядка нет. Что-то вышло — список делят два заголовка, иначе их нет. В
 * уголке карточки — её список, под названием — что и когда; места в топе и наград нет. Пока
 * файл не прочитан, под названием страницы пусто.
 */
export function WaitList() {
  const { list, settled } = useFollowing();
  const made = useCards(
    list.map((w) => w.item),
    { status: true },
  );
  const today = dayOf(new Date());
  // Карточки — в порядке списка, одна к одной.
  const cards = made.cards.map((c, i): Card => {
    const w = list[i];
    if (!w) return c;
    const news = newsText(w.news, w.fresh, today);
    return { ...withNews(c, news), when: news.day, top: null, awards: null };
  });
  // Вышедшее стоит в списке первым.
  const out = list.filter((w) => w.out).length;
  return (
    <>
      <PlaceTitle name="Ждётся" count={settled ? list.length : undefined} />
      {!settled ? null : list.length ? (
        // Список один на оба раздела: стрелки страницы фильма идут из первого во второй.
        <TitleList ids={cards.map(cardKey)}>
          {out ? (
            <>
              <Part name="Уже вышло" cards={cards.slice(0, out)} />
              <Part name="Ещё ждём" cards={cards.slice(out)} />
            </>
          ) : (
            <Cards cards={cards} />
          )}
        </TitleList>
      ) : (
        <EmptyState title="Пока нечего ждать">
          Сериалы из «Топчика» и новые сезоны «Смотрено» попадают сюда сами. У
          остального нажмите «Следить» на странице
        </EmptyState>
      )}
    </>
  );
}
