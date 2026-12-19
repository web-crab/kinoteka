import { useCatalogPlace } from '../../app/context';
import { TOPS } from '../../shared/domain/labels';
import { pickTop } from '../../shared/domain/place';
import type { Media } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { useTopItems } from '../../shared/tmdb/queries';
import { EmptyState } from '../../shared/ui/EmptyState';
import { GRID, GRID_SIZES } from './CatalogGrid';
import { PlaceLink } from './PlaceLink';
import { PlaceTitle } from './PlaceTitle';
import { TitleCard } from './TitleCard';

/** «Фильмы | Сериалы» by the title: the two tops, each a place of its own (as a person's professions look). */
function TopSwitch(props: { media: Media; className?: string }) {
  const place = useCatalogPlace();
  return (
    <nav
      aria-label="Топ-250"
      className={cx(
        'inline-flex flex-none gap-0.5 rounded-xl border border-mauve-800 bg-mauve-950 p-0.5',
        props.className,
      )}
    >
      {TOPS.map(([media, name]) => (
        <PlaceLink
          key={media}
          to={pickTop(place, media)}
          current={media === props.media}
          className="inline-flex h-[34px] items-center rounded-[9px] px-3 text-sm font-bold whitespace-nowrap text-mauve-300 not-current:hover:text-mauve-100 active:scale-[0.97] current:bg-mauve-800 current:text-mauve-50 motion-safe:transition-transform max-[480px]:text-[13px]"
        >
          {name}
        </PlaceLink>
      ))}
    </nav>
  );
}

const NOTE = 'm-0 text-base leading-tight text-mauve-400';

/**
 * TMDB's 250 best films or series as cards, the best first, own titles with their list.
 * Each card stands in a block named by its id: the window's «№ 118 в топ-250» scrolls there.
 */
export function TopList(props: { media: Media }) {
  const top = useTopItems(props.media);
  let body;
  if (top.items.length) {
    body = (
      <div className={GRID}>
        {top.items.map((item) => (
          <div key={item.id} id={`top-${item.tmdb}`} className="min-w-0">
            <TitleCard item={item} sizes={GRID_SIZES} showStatus />
          </div>
        ))}
      </div>
    );
  } else if (top.noKey) {
    body = (
      <EmptyState title="Нужен ключ TMDB">
        Чтобы смотреть топ, добавьте ключ в настройках.
      </EmptyState>
    );
  } else if (top.error) {
    body = <p className={NOTE}>{top.error.message}</p>;
  } else {
    body = <p className={NOTE}>Загружаю…</p>;
  }
  return (
    <>
      {/* The title keeps its margin; the switch, taller, hangs centred on its line. */}
      <div className="flex items-start gap-4">
        <PlaceTitle name="Топ-250" />
        <TopSwitch media={props.media} className="-mt-2" />
      </div>
      {body}
    </>
  );
}
