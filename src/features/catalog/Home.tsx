import { useRef, type KeyboardEvent } from 'react';
import { useCatalog } from '../../app/context';
import { useHome } from '../../shared/home';
import { usePageFocus } from '../../shared/lib/useFocusBack';
import { stops, walk } from '../../shared/lib/walk';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Carousel, SHOWN } from './Carousel';
import { ShelfRow } from './Shelf';

/**
 * Ряды главной для пульта: слайд и карточки полок. Браузер вёл с карточки ↓ к названию
 * следующей полки, далеко влево: оно ближе карточки под ней. Название — свой ряд только для
 * ↑ с первой карточки, под которой оно и стоит. Последний ряд — сосед и самому себе: ниже
 * ничего нет, а браузер ↓ увёл бы вбок, к «Настройкам» внизу колонки.
 */
function rows(e: KeyboardEvent, page: HTMLElement | null) {
  const at = document.activeElement;
  const shelves = [...(page?.querySelectorAll('section:has(> h2)') ?? [])];
  const all = [
    stops(page, SHOWN),
    ...shelves.flatMap((shelf) => {
      const name = stops(shelf, ':scope > h2 a');
      const cards = stops(shelf, ':scope > div a');
      const named = name[0] === at || (e.key === 'ArrowUp' && cards[0] === at);
      return named ? [name, cards] : [cards];
    }),
  ].filter((row) => row.length);
  return [...all, ...all.slice(-1)];
}

/**
 * Главная, куда ведёт логотип: случайные записи каруселью, под ней «Напотом» полками,
 * готовые ответы на «что посмотреть», и топ-250 без своих записей. Типа у неё нет, тегов
 * среди полок тоже: они в колонке. Название есть только для чтения с экрана и пульта: с него он
 * начинает, и первое ↓ приводит на слайд. На сам слайд фокус не ставим: карусель стояла бы.
 */
export function Home() {
  const { catalog } = useCatalog();
  const home = useHome();
  const later = catalog.items.some((i) => i.status === 'later');
  const title = usePageFocus<HTMLHeadingElement>();
  const page = useRef<HTMLDivElement>(null);
  return (
    <div ref={page} onKeyDown={(e) => walk(e, rows(e, page.current))}>
      <h2 ref={title} tabIndex={-1} className="sr-only outline-none">
        Главная
      </h2>
      {!catalog.items.length ? (
        <EmptyState title="Кинотека пуста">
          Начните печатать название в поиске сверху, выберите фильм и список, в
          который его положить.
        </EmptyState>
      ) : (
        home.empty && (
          <p
            className="m-0 mb-8 text-mauve-400"
            // Уже не пусто, а страница открыта прежняя: слова уходят, место их стоит — полки
            // под пальцем не сдвигаются.
            style={{ visibility: later ? 'hidden' : undefined }}
          >
            В «Напотом» пусто: полки собираются из него. Положите туда то, что
            хотите посмотреть.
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
