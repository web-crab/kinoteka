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
import { KIND_AMONG, statusInfo } from '../../shared/domain/labels';
import {
  kindOf,
  kindSearch,
  orderOf,
  refineOf,
  refineSearch,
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
  type Order,
} from '../../shared/domain/refine';
import type { KindFilter, Status } from '../../shared/domain/types';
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
          // пустая страница объясняет себя сама; список тега назван только здесь.
          <ListTitle
            tag={tag}
            name={status ? statusInfo(status).name : ''}
            count={all.length}
            className={cx(tag === null && all.length > 0 && 'hidden lg:block')}
          />
        }
        bare={bare}
        search={search}
        kinds={countKinds(all, refine, kind)}
        groups={chipGroups(ofKind, refine, kind)}
      />
      {bare ? (
        // Вкладок типа у тега без записей нет — нет и их панели.
        <BareTag known={hasTag(catalog, tag)} />
      ) : (
        <KindPanel ids={ids} kind={kind}>
          {cards.length ? (
            <CatalogGrid cards={cards} long />
          ) : all.length ? (
            <NothingFits
              ids={ids}
              kind={kind}
              count={all.length}
              order={orderOf(search)}
            />
          ) : (
            // Пустой список молчит: всё говорит счётчик. Слова есть у пустого каталога.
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

/** Тег без записей: новый открывается таким, и отсюда не видно, как им что-то отметить. */
function BareTag({ known }: { known: boolean }) {
  return (
    <EmptyState
      icon={<Tag size={44} strokeWidth={2.2} aria-hidden="true" />}
      title={known ? 'Пусто' : 'Такого тега нет'}
      action={
        known ? (
          <Link to="/search" className={buttonClass('primary')}>
            Найти фильм
          </Link>
        ) : (
          <Link to="/" className={buttonClass('ghost')}>
            На главную
          </Link>
        )
      }
    >
      {known
        ? 'Откройте фильм или сериал и отметьте его этим тегом'
        : 'Его удалили или переименовали'}
    </EmptyState>
  );
}

/**
 * Записи есть, но выбор их все отсеял. Тип и фильтры приходят и с прошлого списка, а у типа
 * без записей нет и чипов со «Сбросить», поэтому кнопка снимает и то и другое; порядок
 * остаётся.
 */
function NothingFits(props: {
  ids: string;
  kind: KindFilter;
  count: number;
  order: Order;
}) {
  const { ids, kind, count, order } = props;
  return (
    <EmptyState
      title={
        kind === 'all'
          ? 'Ничего не нашлось'
          : `Среди ${KIND_AMONG[kind]} ничего не нашлось`
      }
      action={
        <Link
          to="."
          search={refineSearch(NO_REFINE, order)}
          replace
          className={buttonClass('ghost')}
          // Нажатая исчезнет вместе с фокусом: его берёт тип, который откроется.
          onClick={() => document.getElementById(`${ids}-tab-all`)?.focus()}
        >
          {count === 1 ? 'Показать одну запись' : `Показать все ${count}`}
        </Link>
      }
    />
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
