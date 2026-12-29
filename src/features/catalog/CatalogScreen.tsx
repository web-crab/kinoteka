import { Tag } from 'lucide-react';
import type { MouseEvent } from 'react';
import { useCatalog, useServices } from '../../app/context';
import { useCards } from '../../shared/cards';
import { hasTag } from '../../shared/domain/catalog';
import {
  kindCounts,
  kindMatches,
  tagLabel,
  visibleItems,
} from '../../shared/domain/filters';
import { statusInfo } from '../../shared/domain/labels';
import {
  kindOf,
  kindSearch,
  orderOf,
  refineOf,
  type CatalogPage,
  type FindSearch,
  type ListSearch,
} from '../../shared/domain/place';
import {
  queriesOf,
  queryMessage,
  rememberQuery,
} from '../../shared/domain/recent';
import {
  chipGroups,
  countKinds,
  refineCards,
  sortCards,
} from '../../shared/domain/refine';
import type { Status } from '../../shared/domain/types';
import { useSearch } from '../../shared/search';
import { EmptyState } from '../../shared/ui/EmptyState';
import { PLACE } from '../../shared/ui/grid';
import { TabTitle } from '../../shared/ui/TabTitle';
import { CatalogGrid } from './CatalogGrid';
import { Home } from './Home';
import { KindPanel, KindRow, KindTabs } from './KindTabs';
import { ListHead } from './ListHead';
import { PlaceTitle } from './PlaceTitle';
import { ClearHistory, SearchHome } from './SearchHome';
import { SearchResults } from './SearchResults';
import { TopList } from './TopList';

/**
 * Список по статусу или тегу: шапка (название, тип, фильтры, порядок) и карточки. Название
 * считает карточки всех типов. Фильтры у типа свои (`refineFor`): они сужают его карточки,
 * его вкладка считает оставшиеся, соседние — все свои. Всё это над карточками, в памяти.
 */
function CatalogList(props: {
  status: Status | null;
  tag: string | null;
  search: ListSearch;
}) {
  const { catalog } = useCatalog();
  const { status, tag, search } = props;
  const kind = kindOf(search);
  // Записи всех типов: шапка считает все. В списке тега записи из всех списков, и каждая
  // карточка говорит, из какого она.
  const { cards: all } = useCards(visibleItems(catalog, { status, tag }), {
    status: tag !== null,
  });
  const refine = refineOf(search);
  const ofKind = all.filter((c) => kindMatches(c.item, kind));
  const cards = sortCards(refineCards(ofKind, refine, kind), orderOf(search));
  // Выбирать и упорядочивать нечего, страница говорит сама.
  const bare = tag !== null && !all.length;
  return (
    <>
      <ListHead
        tag={tag}
        status={status}
        bare={bare}
        search={search}
        count={all.length}
        kinds={countKinds(all, refine, kind)}
        groups={chipGroups(ofKind, refine, kind)}
      />
      {bare ? (
        // Тег без записей: новый открывается таким, и отсюда не видно, как им что-то
        // отметить. Вкладок типа у него нет — нет и их панели.
        <EmptyState
          icon={<Tag size={44} strokeWidth={2.2} aria-hidden="true" />}
          title={hasTag(catalog, tag) ? 'Пусто' : 'Такого тега нет'}
        >
          {hasTag(catalog, tag)
            ? 'Добавить тег можно на странице любого тайтла'
            : 'Его удалили или переименовали'}
        </EmptyState>
      ) : (
        <KindPanel kind={kind}>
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
        </KindPanel>
      )}
    </>
  );
}

/**
 * Поиск: до запроса — недавнее, с запросом — найденное. Название и типы над ними одни и те
 * же: первая буква ничего не сдвигает. До запроса чисел у типов нет: под ними история и
 * недавно открытые, и их число читалось бы как «найдено».
 */
function SearchPage(props: { search: FindSearch }) {
  const store = useServices().catalog;
  const { catalog } = useCatalog();
  const { q = '', all = false } = props.search;
  const kind = kindOf(props.search);
  const search = useSearch(q, kind);
  // Из результатов открыли карточку (записи, человека) — запрос был удачным: поиск помнит
  // его в файле данных, для всех устройств. Кнопки («Ещё», уголок) не в счёт: каждая правка
  // файла — сохранение. Тот же самый последний запрос сохранять незачем.
  const remember = (e: MouseEvent) => {
    if (!(e.target as Element).closest('a[href]')) return;
    if (queriesOf(store.get().catalog)[0] === search.query) return;
    store.change(rememberQuery(q), queryMessage.remember(q), { quiet: true });
  };
  return (
    <>
      {/* Отступ у заголовка свой: ряд ростом с название списка. */}
      <div className="flex items-baseline gap-3">
        <PlaceTitle name="Поиск" />
        {!search.query && <ClearHistory />}
      </div>
      <KindRow page="search">
        <KindTabs
          now={kind}
          counts={
            search.query
              ? kindCounts(catalog, search.query, search.items)
              : null
          }
          search={(kd) => ({ ...kindSearch(kd), ...(q && { q }) })}
        />
      </KindRow>
      <KindPanel kind={kind}>
        {search.query ? (
          <div onClick={remember}>
            <SearchResults search={search} all={all} />
          </div>
        ) : (
          <SearchHome kind={kind} />
        )}
      </KindPanel>
    </>
  );
}

function Page({ page }: { page: CatalogPage }) {
  switch (page.at) {
    case 'home':
      return <Home />;
    case 'top':
      return <TopList kind={kindOf(page.search)} />;
    case 'search':
      return <SearchPage search={page.search} />;
    case 'list':
      return (
        <CatalogList status={page.status} tag={null} search={page.search} />
      );
    case 'tag':
      return <CatalogList status={null} tag={page.tag} search={page.search} />;
  }
}

/** Как страница называется на вкладке браузера; у главной своего названия нет. */
function nameOf(page: CatalogPage): string | undefined {
  switch (page.at) {
    case 'home':
      return undefined;
    case 'top':
      return 'Топ-250';
    case 'search':
      return page.search.q?.trim() || 'Поиск';
    case 'list':
      return statusInfo(page.status).name;
    case 'tag':
      return tagLabel(page.tag);
  }
}

/**
 * Страница каталога: главная, список, поиск или топ. Что показать, говорит `page`, а не
 * адрес: спрятанная под фильмом, она остаётся какой была.
 */
export function CatalogScreen(props: { page: CatalogPage }) {
  return (
    <main className={PLACE}>
      <TabTitle name={nameOf(props.page)} />
      <Page page={props.page} />
    </main>
  );
}
