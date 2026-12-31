import { useId } from 'react';
import { TitleList } from '../../app/PageLinks';
import { useCards } from '../../shared/cards';
import { cardWith, type Card } from '../../shared/domain/card';
import { kindMatches } from '../../shared/domain/filters';
import { kindSearch } from '../../shared/domain/place';
import { countKinds, NO_REFINE } from '../../shared/domain/refine';
import { dayOf } from '../../shared/domain/schedule';
import type { KindFilter } from '../../shared/domain/types';
import { useFollowTrouble } from '../../shared/follow/queries';
import { newsText } from '../../shared/follow/text';
import { useFollowing } from '../../shared/following';
import { cx } from '../../shared/lib/cx';
import { BlankClapper, EmptyScene, FindLink } from '../../shared/ui/EmptyScene';
import { GRID, GRID_SIZES } from '../../shared/ui/grid';
import { TabPanel } from '../../shared/ui/Tabs';
import { KindRow, KindTabs } from './KindTabs';
import { MoreButton } from './MoreButton';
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

/**
 * «Ждётся»: что вышло, выйдет или объявлено. Порядок — как собрал `useFollowing`; сверху
 * типы вкладками, фильтров и выбора порядка нет. Вышедшее от того, чего ждут, отделяет только
 * отступ. В уголке карточки — её список, под названием — что и когда; места в топе и наград нет.
 * Пока файл не прочитан, под названием страницы пусто; GitHub не ответил — «Ещё раз», а не
 * «Затишье»: есть ли новое, мы не знаем.
 */
export function WaitList(props: { kind: KindFilter }) {
  const { kind } = props;
  const ids = useId();
  const { list, settled } = useFollowing();
  const trouble = useFollowTrouble();
  const made = useCards(
    list.map((w) => w.item),
    { status: true },
  );
  const today = dayOf(new Date());
  // Карточки — в порядке списка, одна к одной.
  const all = made.cards.map((c, i): Card => {
    const w = list[i];
    if (!w) return c;
    const news = newsText(w.news, w.fresh, today);
    return cardWith(c, { news, when: news.day, top: null, awards: null });
  });
  const cards = all.filter((c) => kindMatches(c.item, kind));
  // Вышедшее стоит в списке первым.
  const out = list.filter((w) => w.out && kindMatches(w.item, kind)).length;
  return (
    <>
      <PlaceTitle
        name="Ждётся"
        count={settled && !trouble ? list.length : undefined}
        // На телефоне страницу уже назвала нижняя полоса, как у списков: название слышит
        // только программа чтения с экрана.
        className={cx(list.length > 0 && 'max-lg:sr-only')}
      />
      {trouble ? (
        <MoreButton
          busy={trouble.busy}
          failed="Новинки задерживаются"
          onClick={trouble.retry}
          apart={false}
        />
      ) : !settled ? null : list.length ? (
        <>
          <KindRow id="kind-wait">
            <KindTabs
              ids={ids}
              now={kind}
              counts={countKinds(all, NO_REFINE, kind)}
              // То же число, что у названия: второму кораллового не надо, как у списков.
              quiet={kind === 'all'}
              search={kindSearch}
            />
          </KindRow>
          {/* Список один на обе части: стрелки страницы фильма идут из первой во вторую. */}
          <TitleList ids={cards.map(cardKey)}>
            <TabPanel idPrefix={ids} tab={kind}>
              <div className="flex flex-col gap-14 lg:gap-20">
                {[cards.slice(0, out), cards.slice(out)].map(
                  (part, i) =>
                    part.length > 0 && <Cards key={i} cards={part} />,
                )}
              </div>
            </TabPanel>
          </TitleList>
        </>
      ) : (
        <EmptyScene
          picture={<BlankClapper />}
          title="Затишье"
          note={'Новое из «Топчика» и всё, за\u00a0чем следите, появится здесь'}
        >
          <FindLink />
        </EmptyScene>
      )}
    </>
  );
}
