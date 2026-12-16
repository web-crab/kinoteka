import { useCatalog } from '../../app/context';
import { titlePath, useSheetNav } from '../../app/nav';
import { KIND_NAMES } from '../../shared/domain/labels';
import type { Item } from '../../shared/domain/types';
import { usePrefetchTitle } from '../../shared/tmdb/queries';
import { Poster } from '../../shared/ui/Poster';
import { StatusBadge } from '../../shared/ui/StatusBadge';

/** A poster card that opens the title; details start loading on hover, touch or focus. */
export function TitleCard(props: {
  item: Item;
  sizes: string;
  showStatus?: boolean;
  mini?: boolean;
}) {
  const { item } = props;
  const nav = useSheetNav();
  const prefetch = usePrefetchTitle();
  const { catalog } = useCatalog();
  const status = props.showStatus
    ? catalog.items.find((i) => i.id === item.id)?.status
    : undefined;
  const meta = props.mini
    ? item.year
    : [item.year, KIND_NAMES[item.kind]].filter(Boolean).join(' · ');
  const warm = () => prefetch(item);
  return (
    <button
      type="button"
      className="group relative flex flex-col gap-1.5 p-0 text-left active:scale-[0.98] motion-safe:transition-transform"
      onClick={() => nav.open(titlePath(item), item)}
      onPointerEnter={warm}
      onTouchStart={warm}
      onFocus={warm}
    >
      {status && <StatusBadge status={status} />}{' '}
      <Poster
        item={item}
        sizes={props.sizes}
        className="w-full group-hover:outline-2 group-hover:outline-offset-2 group-hover:outline-pink-500"
      />{' '}
      <span className="line-clamp-2 text-sm leading-tight font-bold">
        {item.title}
      </span>{' '}
      <span className="text-[13px] leading-tight text-violet-300">{meta}</span>
    </button>
  );
}
