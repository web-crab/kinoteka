import { Link } from '@tanstack/react-router';
import { useCatalog } from '../../app/context';
import { useHome } from '../../shared/home';
import { usePageFocus } from '../../shared/lib/useFocusBack';
import { buttonClass } from '../../shared/ui/buttonClass';
import { BlankClapper, EmptyScene } from '../../shared/ui/EmptyScene';
import { Carousel } from './Carousel';
import { ShelfRow } from './Shelf';

/**
 * Главная, куда ведёт логотип: случайные записи каруселью, под ней «Напотом» полками,
 * готовые ответы на «что посмотреть», и топ-250 без своих записей. Типа у неё нет, тегов
 * среди полок тоже: они в колонке. Название есть только для чтения с экрана и клавиатуры: с него
 * она начинает, и первый Tab приводит на слайд. На сам слайд фокус не ставим: карусель стояла бы.
 */
export function Home() {
  const { catalog } = useCatalog();
  const home = useHome();
  const later = catalog.items.some((i) => i.status === 'later');
  const title = usePageFocus<HTMLHeadingElement>();
  return (
    <div>
      <h2 ref={title} tabIndex={-1} className="sr-only outline-none">
        Главная
      </h2>
      {!catalog.items.length ? (
        <EmptyScene
          picture={<BlankClapper />}
          title="Что посмотрим?"
          note="Складывайте фильмы в «Напотом», и вечером не придётся искать"
        >
          <Link to="/search" className={buttonClass('primary')}>
            Найти фильм
          </Link>
        </EmptyScene>
      ) : (
        home.empty && (
          <p
            className="m-0 mb-8 text-mauve-400"
            // Уже не пусто, а страница открыта прежняя: слова уходят, место их стоит — полки
            // под пальцем не сдвигаются.
            style={{ visibility: later ? 'hidden' : undefined }}
          >
            В «Напотом» пусто. Складывайте туда фильмы — появятся и полки.{' '}
            <Link
              to="/search"
              className="relative -mx-1 inline-block rounded-sm px-1 text-mauve-200 no-underline max-lg:after:absolute max-lg:after:inset-x-0 max-lg:after:-inset-y-2.5 hover:text-mauve-50 active:opacity-70"
            >
              Найти фильм
            </Link>
          </p>
        )
      )}
      <Carousel cards={home.carousel} />
      <div className="flex flex-col gap-9 tv:gap-12">
        {home.shelves.map((shelf) => (
          <ShelfRow
            key={shelf.key}
            name={shelf.name}
            cards={shelf.cards}
            to={shelf.to}
          />
        ))}
      </div>
    </div>
  );
}
