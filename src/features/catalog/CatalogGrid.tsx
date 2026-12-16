import type { Item } from '../../shared/domain/types';
import { TitleCard } from './TitleCard';

export const GRID_SIZES = '(max-width: 480px) 33vw, 200px';

export function CatalogGrid(props: {
  items: readonly Item[];
  showStatus?: boolean;
  onOpen?(item: Item): void;
}) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(172px,1fr))] gap-4 max-[480px]:grid-cols-3 max-[480px]:gap-2.5">
      {props.items.map((item) => (
        <TitleCard
          key={item.id}
          item={item}
          sizes={GRID_SIZES}
          showStatus={props.showStatus}
          onOpen={props.onOpen}
        />
      ))}
    </div>
  );
}
