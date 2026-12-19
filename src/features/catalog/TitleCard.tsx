import { itemOf } from '../../shared/domain/catalog';
import { useRef } from 'react';
import { useCatalog } from '../../app/context';
import { titleTo } from '../../app/overlay';
import { WindowLink } from '../../app/WindowLink';
import { statusInfo } from '../../shared/domain/labels';
import { countryName, yearsOf } from '../../shared/domain/titleMeta';
import type { Item } from '../../shared/domain/types';
import { useSeen } from '../../shared/lib/useSeen';
import { Poster } from '../../shared/ui/Poster';
import { StatusBadge } from '../../shared/ui/StatusBadge';
import { CardFrame } from './CardFrame';
import { PosterInfo } from './PosterInfo';
import { useCard } from '../../shared/card';

/**
 * A poster card, a link to the title's window, which loads ahead on hover, touch or focus.
 * The title takes one line; under it the years and the country, the IMDb score (else
 * TMDB's) at the end.
 */
export function TitleCard(props: {
  item: Item;
  sizes: string;
  showStatus?: boolean;
  /** Replaces the years and the country under the title: «сейчас», a role. */
  sub?: string;
  /** Called as the card opens its title: the search remembers what was opened. */
  onOpen?(item: Item): void;
}) {
  const { item } = props;
  const { catalog } = useCatalog();
  const status = props.showStatus
    ? itemOf(catalog, item.id)?.status
    : undefined;
  const ref = useRef<HTMLAnchorElement>(null);
  const seen = useSeen(ref);
  const info = useCard(item, seen);
  const meta = [yearsOf(item.year, info.ended), countryName(info.country)]
    .filter(Boolean)
    .join(' · ');
  return (
    <WindowLink
      to={titleTo(item)}
      item={item}
      ref={ref}
      className="group relative flex flex-col gap-1.5 p-0 text-left outline-none"
      onOpen={() => props.onOpen?.(item)}
    >
      {status && <span className="sr-only">{statusInfo(status).name}</span>}{' '}
      <span className="truncate text-sm leading-tight font-bold">
        {item.title}
      </span>{' '}
      <span className="-mt-0.5 min-h-[1lh] truncate text-[13px] leading-tight text-mauve-400">
        {props.sub ?? meta}
      </span>{' '}
      {/* First on screen, last for a screen reader: the title is heard before the score. */}
      <CardFrame className="-order-1">
        <Poster item={item} sizes={props.sizes} className="isolate w-full" />
        {/* A hairline inside the edge keeps a dark poster apart from the page. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-mauve-50/8 ring-inset"
        />
        {status && <StatusBadge status={status} />}
        <PosterInfo info={info} />
      </CardFrame>
    </WindowLink>
  );
}
