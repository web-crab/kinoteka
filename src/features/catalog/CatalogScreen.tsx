import { Link } from '@tanstack/react-router';
import { useId } from 'react';
import { useCatalog } from '../../app/context';
import { useCards } from '../../shared/cards';
import { hasTag } from '../../shared/domain/catalog';
import {
  kindMatches,
  tagLabel,
  visibleItems,
} from '../../shared/domain/filters';
import { statusInfo } from '../../shared/domain/labels';
import {
  kindOf,
  kindSearch,
  orderOf,
  readFind,
  refineOf,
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
import type { KindFilter, Status } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { useSearch } from '../../shared/search';
import { WAY_OUT } from '../../shared/ui/buttonClass';
import {
  BlankClapper,
  BlankTag,
  EmptyScene,
  HomeLink,
  WayArrow,
} from '../../shared/ui/EmptyScene';
import { EmptyState } from '../../shared/ui/EmptyState';
import { PLACE } from '../../shared/ui/grid';
import { TabTitle } from '../../shared/ui/TabTitle';
import { TabPanel } from '../../shared/ui/Tabs';
import { CatalogGrid } from './CatalogGrid';
import { Home } from './Home';
import { KindMenu, KindRow, KindTabs } from './KindTabs';
import { ListHead } from './ListHead';
import { ListTitle } from './ListTitle';
import { PlaceTitle } from './PlaceTitle';
import { SearchHome } from './SearchHome';
import { SearchResults } from './SearchResults';
import { TopList } from './TopList';
import { WaitList } from './WaitList';

/**
 * Почему под шапкой нет карточек. Фильтры приходят с другого списка, и без слов страница
 * выглядела сломанной. Нет самого типа — пусто и без слов: у его вкладки стоит 0 (решение
 * пользователя 30.12.2026).
 */
function Nothing(props: {
  search: ListSearch;
  /** Сколько в списке записей всех типов и открытого, без фильтров. */
  all: number;
  ofKind: number;
}) {
  if (props.ofKind) {
    return (
      <EmptyScene picture={<BlankClapper />} title="Ничего не нашлось">
        <Link
          to="."
          search={withRefine(props.search, NO_REFINE)}
          replace
          className={WAY_OUT}
        >
          Сбросить фильтры
        </Link>
      </EmptyScene>
    );
  }
  if (props.all) return null;
  return (
    <EmptyScene picture={<BlankClapper />} title="Здесь пока пусто">
      <FindLink />
    </EmptyScene>
  );
}

function FindLink() {
  return (
    <Link to="/search" className={WAY_OUT}>
      Найти фильм
      <WayArrow />
    </Link>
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
  // Удалили, переименовали или ошиблись адресом: вместо всей страницы, без шапки.
  if (tag !== null && !hasTag(catalog, tag)) {
    return (
      <EmptyScene
        // Экран без шапки, нижней полосы и полей страницы: прокручивать тут нечего.
        full="min-h-[calc(100dvh-237px)] lg:min-h-[calc(100dvh-100px)]"
        picture={<BlankTag />}
        title="Такого тега нет"
      >
        <HomeLink />
      </EmptyScene>
    );
  }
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
        <EmptyScene picture={<BlankTag />} title="С этим тегом пока ничего нет">
          <FindLink />
        </EmptyScene>
      ) : (
        <TabPanel idPrefix={ids} tab={kind}>
          {cards.length ? (
            <CatalogGrid cards={cards} long />
          ) : catalog.items.length ? (
            <Nothing search={search} all={all.length} ofKind={ofKind.length} />
          ) : (
            <EmptyState title="Кинотека пуста">
              Начните печатать название в поиске сверху, выберите фильм и
              список, в который его положить.
            </EmptyState>
          )}
        </TabPanel>
      )}
    </>
  );
}

/** Тот же запрос с другим типом. Берёт его из адреса: буква не рисует типы заново. */
const ofKind = (kind: KindFilter) => (now: object) => ({
  ...kindSearch(kind),
  q: readFind(now).q,
});

/**
 * Поиск: до запроса — тренды недели, с запросом — найденное. Название и типы над ними одни и те
 * же: первая буква ничего не сдвигает. Чисел у типов нет; на телефоне они меню справа от
 * названия.
 */
function SearchPage(props: { search: FindSearch }) {
  const { q = '', all = false } = props.search;
  const kind = kindOf(props.search);
  const search = useSearch(q, kind);
  const ids = useId();
  return (
    <>
      <div className="flex items-start justify-between">
        <PlaceTitle name="Поиск" />
        <div className="-mt-[5px] lg:hidden">
          <KindMenu now={kind} search={ofKind} />
        </div>
      </div>
      <KindRow id="kind-search" className="max-lg:hidden">
        <KindTabs ids={ids} now={kind} search={ofKind} />
      </KindRow>
      <TabPanel idPrefix={ids} tab={kind}>
        {search.query ? (
          <SearchResults search={search} all={all} />
        ) : (
          <SearchHome kind={kind} />
        )}
      </TabPanel>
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
