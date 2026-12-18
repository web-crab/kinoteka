import { useRef } from 'react';
import { useCatalog } from '../../app/context';
import { titlePath, useSheetNav } from '../../app/nav';
import { statusInfo } from '../../shared/domain/labels';
import { countryName, yearsOf } from '../../shared/domain/titleMeta';
import type { Item } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { useSeen } from '../../shared/lib/useSeen';
import { usePrefetchTitle } from '../../shared/tmdb/queries';
import { Poster } from '../../shared/ui/Poster';
import { StatusBadge } from '../../shared/ui/StatusBadge';
import { PosterInfo } from './PosterInfo';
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
  /** Asks TMDB and OMDb nothing, but is a full card: a person's filmography (a hundred works). */
  quiet?: boolean;
  /** Replaces the years and the country under the title: «сейчас», a role. */
  sub?: string;
  /** The title whose window is open (a collection): aria-current, the sub in white. */
  current?: boolean;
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
  const info = useCardInfo(item, { seen, mini: props.mini || props.quiet });
  const meta = [yearsOf(item.year, info.ended), countryName(info.country)]
    .filter(Boolean)
    .join(' · ');
  return (
    <button
      ref={ref}
      type="button"
      aria-current={props.current ? 'true' : undefined}
      className="group relative flex flex-col gap-1.5 p-0 text-left outline-none"
      onClick={() => {
        props.onOpen?.(item);
        nav.open(titlePath(item), item);
      }}
      onPointerEnter={warm}
      onTouchStart={warm}
      onFocus={warm}
    >
      {status && <span className="sr-only">{statusInfo(status).name}</span>}{' '}
      <span className="truncate text-sm leading-tight font-bold">
        {item.title}
      </span>{' '}
      <span
        className={cx(
          '-mt-0.5 min-h-[1lh] truncate text-[13px] leading-tight',
          props.current ? 'font-bold text-mauve-100' : 'text-mauve-400',
        )}
      >
        {props.sub ?? meta}
      </span>{' '}
      {/* First on screen, last for a screen reader: the title is heard before the score. */}
      {/* Lifts on hover with a ring around it; the picture grows inside its frame. */}
      <span className="relative -order-1 rounded-xl transition-[translate,scale] duration-[175ms] ease-in-out group-hover:-translate-y-[2.5px] group-active:scale-[0.99]">
        <Poster
          item={item}
          sizes={props.sizes}
          className="isolate w-full"
          imgClassName="transition-[scale] duration-[175ms] ease-in-out group-hover:scale-105"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-xl opacity-0 ring-[2.5px] ring-mauve-600 transition-opacity duration-[175ms] ease-in-out group-hover:opacity-100 group-focus-visible:opacity-100 group-focus-visible:ring-accent/80"
        />
        {/* A hairline inside the edge keeps a dark poster apart from the page. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-mauve-50/8 ring-inset"
        />
        {status && <StatusBadge status={status} compact={props.mini} />}
        <PosterInfo info={info} bare={props.mini} />
      </span>
    </button>
  );
}
