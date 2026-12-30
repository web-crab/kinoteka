import { useCatalog } from '../../app/context';
import { visibleItems } from '../../shared/domain/filters';
import { useHome } from '../../shared/home';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Carousel } from './Carousel';
import { ShelfRow } from './Shelf';

/**
 * Главная, куда ведёт логотип: случайные записи каруселью, под ней «Напотом» полками,
 * готовые ответы на «что посмотреть», и топ-250 без своих записей. Типа у неё нет, тегов
 * среди полок тоже: они в колонке.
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
        !visibleItems(catalog, { status: 'later' }).length && (
          <p className="m-0 mb-8 text-mauve-400">
            В «Напотом» пусто: полки собираются из него. Положите туда то, что
            хотите посмотреть.
          </p>
        )
      )}
      <Carousel cards={home.carousel} />
      <div className="flex flex-col gap-9 lg:gap-12">
        {home.shelves.map((shelf) => (
          <ShelfRow
            key={shelf.key}
            name={shelf.name}
            cards={shelf.cards}
            to={shelf.to}
          />
        ))}
      </div>
    </>
  );
}
