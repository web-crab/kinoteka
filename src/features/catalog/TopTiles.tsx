import { Trophy } from 'lucide-react';
import { useCatalog, useCatalogPlace } from '../../app/context';
import { TOPS } from '../../shared/domain/labels';
import { pickTop } from '../../shared/domain/place';
import type { Media } from '../../shared/domain/types';
import { useTopItems } from '../../shared/tmdb/queries';
import { PlaceLink } from './PlaceLink';

/**
 * A way into a top: its name, and how many of its titles the catalog holds once a card has
 * brought the top. The tile asks TMDB for nothing.
 */
function TopTile(props: { media: Media; name: string }) {
  const place = useCatalogPlace();
  const { catalog } = useCatalog();
  const { items } = useTopItems(props.media, false);
  const own = new Set(catalog.items.map((i) => i.id));
  const count = items.filter((i) => own.has(i.id)).length;
  return (
    <PlaceLink
      to={pickTop(place, props.media)}
      className="flex h-14 min-w-0 items-center gap-3 rounded-xl bg-mauve-900 px-3.5 text-left hover:bg-mauve-800 active:scale-[0.99] motion-safe:transition-transform"
    >
      <Trophy
        aria-hidden="true"
        size={20}
        strokeWidth={2.2}
        className="flex-none text-accent"
      />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-[15px] leading-tight font-bold text-mauve-100">
          {props.name}
        </span>{' '}
        <span className="truncate text-[13px] leading-tight text-mauve-400">
          {items.length ? `${count} в кинотеке` : 'TMDB'}
        </span>
      </span>
    </PlaceLink>
  );
}

/** The search page's ways into TMDB's 250 best films and series. */
export function TopTiles() {
  return (
    <nav
      aria-label="Топы TMDB"
      className="mb-8 grid gap-x-4 gap-y-2 sm:grid-cols-[repeat(2,minmax(0,300px))]"
    >
      {TOPS.map(([media, , name]) => (
        <TopTile key={media} media={media} name={name} />
      ))}
    </nav>
  );
}
