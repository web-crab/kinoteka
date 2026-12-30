import { Link } from '@tanstack/react-router';
import { Tag } from 'lucide-react';
import { useId } from 'react';
import { useCatalog } from '../../app/context';
import { useCards } from '../../shared/cards';
import { hasTag } from '../../shared/domain/catalog';
import {
  kindMatches,
  tagLabel,
  visibleItems,
} from '../../shared/domain/filters';
import { NONE_OF_KIND, statusInfo } from '../../shared/domain/labels';
import {
  kindOf,
  kindSearch,
  orderOf,
  refineOf,
  withKind,
  withRefine,
  type CatalogPage,
  type FindSearch,
  type ListSearch,
} from '../../shared/domain/place';
import {
  chipGroups,
  countKinds,
  NO_REFINE,
  refineCards,
  sortCards,
} from '../../shared/domain/refine';
import type { Status } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { useSearch } from '../../shared/search';
import { buttonClass } from '../../shared/ui/buttonClass';
import { EmptyState } from '../../shared/ui/EmptyState';
import { PLACE } from '../../shared/ui/grid';
import { TabTitle } from '../../shared/ui/TabTitle';
import { CatalogGrid } from './CatalogGrid';
import { Home } from './Home';
import { KindPanel, KindRow, KindTabs } from './KindTabs';
import { ListHead } from './ListHead';
import { ListTitle } from './ListTitle';
import { PlaceTitle } from './PlaceTitle';
import { SearchHome } from './SearchHome';
import { SearchResults } from './SearchResults';
import { TopList } from './TopList';
import { WaitList } from './WaitList';

/**
 * Почему под шапкой нет карточек, и одно действие, которое их вернёт: сбросить фильтры или, если
 * в списке нет самого типа, показать все. Фильтры приходят с другого списка, и без слов
 * страница выглядела сломанной.
 */
function Nothing(props: {
  ids: string;
  search: ListSearch;
  /** Сколько в списке записей всех типов и открытого, без фильтров. */
  all: number;
  ofKind: number;
}) {
  const { ids, search } = props;
  const kind = kindOf(search);
  if (props.ofKind) {
    return (
      <EmptyState
        title="Ничего не подходит"
        action={
          <Link
            to="."
            search={withRefine(search, NO_REFINE)}
            replace
            className={buttonClass('ghost')}
          >
            Сбросить фильтры
          </Link>
        }
      />
    );
  }
  if (props.all && kind !== 'all') {
    return (
      <EmptyState
        title={`${NONE_OF_KIND[kind]} здесь нет`}
        action={
          <Link
            to="."
            search={withKind(search, 'all')}
            replace
            className={buttonClass('ghost')}
            // Ссылка исчезнет под фокусом: он переходит на вкладку, которую она открывает.
            onClick={() => document.getElementById(`${ids}-tab-all`)?.focus()}
          >
            Показать всё
          </Link>
        }
      />
    );
  }
  return (
    <EmptyState title="Пусто">
      Добавить в список можно на странице любого тайтла
    </EmptyState>
  );
}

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
  const ids = useId();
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
        ids={ids}
        row={status ?? `tag/${tag}`}
        title={
          // На телефоне список уже назван нижней полосой, и название видно только при нуле:
          // пустая страница объясняет себя сама; список тега назван только здесь. Программа
          // чтения с экрана слышит его всегда.
          <ListTitle
            tag={tag}
            name={status ? statusInfo(status).name : ''}
            count={all.length}
            className={cx(tag === null && all.length > 0 && 'max-lg:sr-only')}
          />
        }
        bare={bare}
        search={search}
        kinds={countKinds(all, refine, kind)}
        groups={chipGroups(ofKind, refine, kind)}
      />
      {/* Фильтр меняет сетку молча: программе чтения с экрана — сколько в ней осталось. */}
      <p aria-live="polite" className="sr-only">
        {!bare && `Показано: ${cards.length}`}
      </p>
      {bare ? (
        // Тег без записей: новый открывается таким, и отсюда не видно, как им что-то
        // отметить. Вкладок типа у него нет — нет и их панели.
        <EmptyState
          icon={<Tag size={44} strokeWidth={2.2} aria-hidden="true" />}
          title={hasTag(catalog, tag) ? 'Пусто' : 'Такого тега нет'}
          action={
            hasTag(catalog, tag) ? (
              <Link to="/search" className={buttonClass('ghost')}>
                Найти фильм
              </Link>
            ) : (
              <Link to="/" className={buttonClass('ghost')}>
                На главную
              </Link>
            )
          }
        >
          {hasTag(catalog, tag)
            ? 'Добавить тег можно на странице любого тайтла'
            : 'Его удалили или переименовали'}
        </EmptyState>
      ) : (
        <KindPanel ids={ids} kind={kind}>
          {cards.length ? (
            <CatalogGrid cards={cards} long />
          ) : catalog.items.length ? (
            <Nothing
              ids={ids}
              search={search}
              all={all.length}
              ofKind={ofKind.length}
            />
          ) : (
            <EmptyState title="Кинотека пуста">
              Начните печатать название в поиске сверху, выберите фильм и
              список, в который его положить.
            </EmptyState>
          )}
        </KindPanel>
      )}
    </>
  );
}

/**
 * Поиск: до запроса — тренды недели, с запросом — найденное. Название и типы над ними одни и те
 * же: первая буква ничего не сдвигает. Чисел у типов нет.
 */
function SearchPage(props: { search: FindSearch }) {
  const { q = '', all = false } = props.search;
  const kind = kindOf(props.search);
  const search = useSearch(q, kind);
  const ids = useId();
  return (
    <>
      <PlaceTitle name="Поиск" />
      <KindRow id="kind-search">
        <KindTabs
          ids={ids}
          now={kind}
          search={(kd) => ({ ...kindSearch(kd), ...(q && { q }) })}
        />
      </KindRow>
      <KindPanel ids={ids} kind={kind}>
        {search.query ? (
          <SearchResults search={search} all={all} />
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
      return <TopList search={page.search} />;
    case 'wait':
      return <WaitList kind={kindOf(page.search)} />;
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
    case 'wait':
      return 'Ждётся';
    case 'search':
      return page.search.q?.trim() || 'Поиск';
    case 'list':
      return statusInfo(page.status).name;
    case 'tag':
      return tagLabel(page.tag);
  }
}

/**
 * Страница каталога: главная, список, поиск, топ или «Ждётся». Что показать, говорит `page`, а не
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
