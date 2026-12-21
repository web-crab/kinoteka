import { useCatalog } from '../../app/context';
import { useHome } from '../../shared/home';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Dice } from './Dice';
import { PlaceTitle } from './PlaceTitle';
import { ShelfRow } from './Shelf';

/**
 * The home page: «Напотом» as shelves, ready answers to «what to watch», the top 250 not
 * in the catalog under them, and the dice over «Напотом». It shows every type and tag.
 */
export function Home() {
  const { catalog } = useCatalog();
  const home = useHome();
  return (
    <>
      <div className="flex items-start gap-3">
        <PlaceTitle name="Главная" className="min-w-0 flex-1" />
        <Dice
          items={home.later}
          label={
            <span>
              Случайное<span className="max-sm:hidden"> из Напотом</span>
            </span>
          }
          className="-my-2 inline-flex"
        />
      </div>
      {!catalog.items.length ? (
        <EmptyState title="Кинотека пуста">
          Начните печатать название в поиске сверху, выберите фильм и список, в
          который его положить.
        </EmptyState>
      ) : (
        home.ready &&
        !home.later.length && (
          <p className="m-0 mb-8 text-mauve-400">
            В «Напотом» пусто: полки собираются из него. Положите туда то, что
            хотите посмотреть.
          </p>
        )
      )}
      <div className="flex flex-col gap-8">
        {home.shelves.map((shelf) => (
          <ShelfRow key={shelf.key} shelf={shelf} />
        ))}
      </div>
    </>
  );
}
