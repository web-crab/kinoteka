import { similarTo } from '../../app/pages';
import { TitleList } from '../../app/PageLinks';
import type { Item } from '../../shared/domain/types';
import { useSimilar } from '../../shared/similar';
import type { TitleWindow } from '../../shared/tmdb/window';
import { ShelfRow } from '../catalog/Shelf';

/**
 * «Похожее» полкой, название ведёт на весь список (`SimilarPage`). Отдельно от страницы,
 * чтобы пятёрка собралась один раз, при появлении.
 */
export function Similar(props: { data: TitleWindow; base: Item }) {
  const cards = useSimilar(props.data);
  if (!cards.length) return null;
  return (
    <TitleList ids={cards.map((c) => c.item.id)}>
      <ShelfRow
        name="Похожее"
        cards={cards}
        to={similarTo(props.base)}
        dimSeen
        className="relative mt-8 pt-1 lg:pt-3"
      />
    </TitleList>
  );
}
