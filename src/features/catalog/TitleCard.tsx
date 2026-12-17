import { useRef } from 'react';
import { useCatalog } from '../../app/context';
import { titlePath, useSheetNav } from '../../app/nav';
import { countryName, yearsOf } from '../../shared/domain/titleMeta';
import type { Item } from '../../shared/domain/types';
import { useSeen } from '../../shared/lib/useSeen';
import { usePrefetchTitle } from '../../shared/tmdb/queries';
import { Poster } from '../../shared/ui/Poster';
import { Rating } from '../../shared/ui/Rating';
import { StatusBadge } from '../../shared/ui/StatusBadge';
import { useCardInfo } from './useCardInfo';

/**
 * A poster card that opens the title; details start loading on hover, touch or focus.
 * The title takes one line; under it the years and the country, the IMDb score (else
 * TMDB's) at the end.
 * A mini card (lists inside a title or a person) asks TMDB nothing: its year and own score.
 */
export function TitleCard(props: {
  item: Item;
  sizes: string;
  showStatus?: boolean;
  mini?: boolean;
  /** Called as the card opens its title: the search remembers what was opened. */
  onOpen?(item: Item): void;
}) {
  const { item } = props;
  const nav = useSheetNav();
  const prefetch = usePrefetchTitle();
  const { catalog } = useCatalog();
  const status = props.showStatus
    ? catalog.items.find((i) => i.id === item.id)?.status
    : undefined;
  const warm = () => prefetch(item);
  const ref = useRef<HTMLButtonElement>(null);
  const seen = useSeen(ref);
  const info = useCardInfo(item, { seen, mini: props.mini });
  const rating = info.rating;
  const meta = [yearsOf(item.year, info.ended), countryName(info.country)]
    .filter(Boolean)
    .join(' · ');
  return (
    <button
      ref={ref}
      type="button"
      className="group relative flex flex-col gap-1.5 p-0 text-left active:scale-[0.98] motion-safe:transition-transform"
      onClick={() => {
        props.onOpen?.(item);
        nav.open(titlePath(item), item);
      }}
      onPointerEnter={warm}
      onTouchStart={warm}
      onFocus={warm}
    >
      {status && <StatusBadge status={status} />}{' '}
      <Poster
        item={item}
        sizes={props.sizes}
        className="w-full group-hover:outline-2 group-hover:outline-offset-2 group-hover:outline-mauve-400"
      />{' '}
      <span className="truncate text-sm leading-tight font-bold">
        {item.title}
      </span>{' '}
      <span className="-mt-0.5 flex items-baseline gap-2 text-[13px] leading-tight text-mauve-400">
        <span className="min-w-0 truncate">{meta}</span>
        {rating !== null && (
          <>
            {' '}
            <Rating value={rating} className="ml-auto" />
          </>
        )}
      </span>
    </button>
  );
}
