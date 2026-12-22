import { useCatalog } from '../../app/context';
import { useHome } from '../../shared/home';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Carousel } from './Carousel';
import { ShelfRow } from './Shelf';

/**
 * The home page, where the logo leads: titles at random in a carousel, under it «Напотом»
 * as shelves, ready answers to «what to watch», and the top 250 not in the catalog. It shows every type and tag.
 */
export function Home() {
  const { catalog } = useCatalog();
  const home = useHome();
  return (
    <>
      {!catalog.items.length ? (
        <EmptyState title="Кинотека пуста">
          Начните печатать название в поиске сверху, выберите фильм и список, в
          который его положить.
        </EmptyState>
      ) : (
        home.ready &&
        !home.shelves.length && (
          <p className="m-0 mb-8 text-mauve-400">
            В «Напотом» пусто: полки собираются из него. Положите туда то, что
            хотите посмотреть.
          </p>
        )
      )}
      <Carousel cards={home.carousel} />
      <div className="flex flex-col gap-8">
        {home.shelves.map((shelf) => (
          <ShelfRow key={shelf.key} shelf={shelf} />
        ))}
      </div>
    </>
  );
}
