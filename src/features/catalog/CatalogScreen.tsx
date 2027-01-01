import { useDeferredValue, useId } from 'react';
import { useCatalog } from '../../app/context';
import { useStart } from '../../app/pages';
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
  type CatalogPage,
  type FindSearch,
  type ListSearch,
  withRefine,
} from '../../shared/domain/place';
import {
  chipGroups,
  countKinds,
  NO_REFINE,
  refineCards,
  sortCards,
} from '../../shared/domain/refine';
import type { KindFilter, Status } from '../../shared/domain/types';
import { useSearch } from '../../shared/search';
import {
  BlankClapper,
  BlankTag,
  EmptyScene,
  FindLink,
  HomeLink,
} from '../../shared/ui/EmptyScene';
import { PLACE } from '../../shared/ui/grid';
import { TabTitle } from '../../shared/ui/TabTitle';
import { TabPanel } from '../../shared/ui/Tabs';
import { CatalogGrid } from './CatalogGrid';
import { Home } from './Home';
import { KindMenu, KindRow, KindTabs } from './KindTabs';
import { ListHead, NothingFound } from './ListHead';
import { ListTitle } from './ListTitle';
import { PlaceTitle } from './PlaceTitle';
import { SearchHome } from './SearchHome';
import { SearchResults } from './SearchResults';
import { TopList } from './TopList';
import { WaitList } from './WaitList';

/** Пустой список: чего он ждёт. У пустой кинотеки слова те же. */
const EMPTY: Record<Status, { title: string; note: string }> = {
  later: {
    title: 'Что посмотрим?',
    note: 'Складывайте фильмы в «Напотом», и вечером не придётся искать',
  },
  liked: {
    title: 'Начните с любимого',
    note: 'Фильму, который всем советуете, место в «Топчике»',
  },
  watched: {
    title: 'Самое интересное впереди',
    note: 'Посмотрели фильм — отметьте, и он останется здесь',
  },
  dropped: {
    title: 'Пока всё заходит',
    note: 'Не зайдёт — отправьте сюда, чтобы не мелькало на главной',
  },
};

/**
 * Почему под шапкой нет карточек. Фильтры приходят с другого списка, и без слов страница
 * выглядела сломанной. Нет самого типа — пусто и без слов: у его вкладки стоит 0 (решение
 * пользователя 30.12.2026).
 */
function Nothing(props: {
  status: Status;
  search: ListSearch;
  /** Сколько в списке записей всех типов и открытого, без фильтров. */
  all: number;
  ofKind: number;
}) {
  if (props.ofKind) {
    return <NothingFound search={withRefine(props.search, NO_REFINE)} />;
  }
  if (props.all) return null;
  return (
    <EmptyScene picture={<BlankClapper />} {...EMPTY[props.status]}>
      <FindLink />
    </EmptyScene>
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
        full="min-h-[calc(100dvh-235px)] lg:min-h-[calc(100dvh-100px)]"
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
          <ListTitle
            tag={tag}
            name={status ? statusInfo(status).name : ''}
            count={all.length}
          />
        }
        menu={tag !== null}
        bare={bare}
        search={search}
        kinds={countKinds(all, refine, kind)}
        groups={chipGroups(ofKind, refine, kind)}
        shown={bare ? undefined : cards.length}
      />
      {bare ? (
        // Тег без записей: новый открывается таким, и отсюда не видно, как им что-то
        // отметить. Вкладок типа у него нет — нет и их панели.
        <EmptyScene
          picture={<BlankTag />}
          title="Ждёт первого фильма"
          note="Откройте любой фильм и нажмите «Тег»"
        >
          <FindLink />
        </EmptyScene>
      ) : (
        <TabPanel idPrefix={ids} tab={kind}>
          {cards.length ? (
            <CatalogGrid cards={cards} long />
          ) : (
            <Nothing
              // У тега без записей страница своя (`bare`): сюда он приходит только с фильтрами.
              status={status ?? 'later'}
              search={search}
              all={all.length}
              ofKind={ofKind.length}
            />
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
  // Каждая буква меняет адрес, а его роутер отдаёт странице срочным обновлением: поле ждало бы,
  // пока нарисуется выдача, которую следующая буква уже отменила. Отложенная рисуется между
  // буквами и бросает начатое. Вернулись на глубину — сразу: прокрутке нужна вся страница.
  const later = useDeferredValue(props.search);
  const { y } = useStart();
  const shown = y ? props.search : later;
  const { q = '', all = false } = shown;
  const kind = kindOf(shown);
  const search = useSearch(q, kind);
  // Вкладка отмечается сразу, не дожидаясь карточек.
  const now = kindOf(props.search);
  const ids = useId();
  return (
    <>
      <div className="flex items-start justify-between">
        <PlaceTitle name="Поиск" />
        <KindMenu now={now} search={ofKind} />
      </div>
      <KindRow id="kind-search" className="max-lg:hidden">
        <KindTabs ids={ids} now={now} search={ofKind} />
      </KindRow>
      <TabPanel idPrefix={ids} tab={now} busy={shown !== props.search}>
        {search.query ? (
          <SearchResults search={search} kind={kind} all={all} />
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
