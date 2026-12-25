import { useMatch } from '@tanstack/react-router';
import { Tag } from 'lucide-react';
import type { MouseEvent } from 'react';
import { useCatalog, useCatalogPlace, useServices } from '../../app/context';
import { useCards } from '../../shared/cards';
import { useWide } from '../../shared/lib/useWide';
import {
  queriesOf,
  queryMessage,
  rememberQuery,
} from '../../shared/domain/recent';
import { kindMatches, visibleItems } from '../../shared/domain/filters';
import { orderOf, refineOf } from '../../shared/domain/place';
import {
  chipGroups,
  countKinds,
  refineCards,
  sortCards,
} from '../../shared/domain/refine';
import { CatalogGrid } from './CatalogGrid';
import { EmptyState } from '../../shared/ui/EmptyState';
import { PAGE } from '../../shared/ui/grid';
import { cx } from '../../shared/lib/cx';
import { Header } from './Header';
import { Home } from './Home';
import { SearchHome } from './SearchHome';
import { SearchResults } from './SearchResults';
import { TopList } from './TopList';
import { WaitList } from './WaitList';
import { ListHead } from './ListHead';
import { usePlace } from './usePlace';

/**
 * Список: шапка (название, тип, фильтры, порядок) и карточки. Название считает карточки
 * места всех типов. Фильтры у типа свои (`refineFor`): они сужают его карточки, его вкладка
 * считает оставшиеся, соседние — все свои. Всё это над карточками, в памяти.
 */
function CatalogList() {
  const { catalog } = useCatalog();
  const place = useCatalogPlace();
  const { st, kd } = place.view;
  const { tag } = place;
  // Записи всех типов: шапка считает все. В списке тега записи из всех списков, и каждая
  // карточка говорит, из какого она.
  const { cards: all } = useCards(
    visibleItems(catalog, { st, kd: 'all' }, tag),
    { status: tag !== undefined },
  );
  const refine = refineOf(place);
  const ofKind = all.filter((c) => kindMatches(c.item, kd));
  const cards = sortCards(refineCards(ofKind, refine, kd), orderOf(place));
  const bare = tag !== undefined && !all.length;
  return (
    <>
      <ListHead
        count={all.length}
        kinds={countKinds(all, refine, kd)}
        groups={chipGroups(ofKind, refine, kd)}
      />
      {bare ? (
        // Тег без записей: новый открывается таким, и отсюда не видно, как им что-то
        // отметить. Вкладок типа у него нет — нет и их панели.
        <EmptyState
          icon={<Tag size={44} strokeWidth={2.2} aria-hidden="true" />}
          title="Пусто"
        >
          Добавить тег можно на странице любого тайтла
        </EmptyState>
      ) : (
        // Панель вкладок типа: их `idPrefix` — `kind`.
        <div id="kind-panel" role="tabpanel" aria-labelledby={`kind-tab-${kd}`}>
          {cards.length ? (
            <CatalogGrid cards={cards} long />
          ) : (
            // Пустой список и выбор без совпадений молчат: всё говорят счётчики. Слова
            // есть у пустого каталога.
            !catalog.items.length && (
              <EmptyState title="Кинотека пуста">
                Начните печатать название в поиске сверху, выберите фильм и
                список, в который его положить.
              </EmptyState>
            )
          )}
        </div>
      )}
    </>
  );
}

/**
 * Каталог: навигация (на телефоне шапка и нижняя полоса, на компьютере левая колонка),
 * затем список, страница поиска, его результаты, «Ждётся» или топ.
 */
export function CatalogScreen() {
  const place = usePlace();
  const { searching, q } = place;
  const { top, home, wait } = useCatalogPlace();
  const store = useServices().catalog;
  const typed = q.trim() !== '';
  // Под окном список недоступен; на телефоне окно закрывает и шапку. Важно только, есть ли
  // окно: шаг из окна в окно каталог не трогает.
  const covered =
    useMatch({ from: '/_window', shouldThrow: false, select: () => true }) ===
    true;
  const wide = useWide();
  // Из результатов открыли карточку (записи, человека) — запрос был удачным: поиск помнит
  // его в файле данных, для всех устройств. Кнопки («Ещё», уголок) не в счёт: каждая правка
  // файла — сохранение. Тот же самый последний запрос сохранять незачем.
  const remember = (e: MouseEvent) => {
    if (!searching || !typed) return;
    if (!(e.target as Element).closest('a[href]')) return;
    if (queriesOf(store.get().catalog)[0] === q.trim()) return;
    store.change(rememberQuery(q), queryMessage.remember(q), { quiet: true });
  };
  return (
    <div className="lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <Header place={place} inert={covered && !wide} />
      <main
        className={cx(PAGE, 'pt-4 pb-28 lg:pt-5 lg:pb-20')}
        onClick={remember}
        inert={covered}
      >
        {home ? (
          <Home />
        ) : wait ? (
          <WaitList />
        ) : top ? (
          <TopList kind={top} />
        ) : searching ? (
          typed ? (
            <SearchResults search={place.search} />
          ) : (
            <SearchHome />
          )
        ) : (
          <CatalogList />
        )}
      </main>
    </div>
  );
}
