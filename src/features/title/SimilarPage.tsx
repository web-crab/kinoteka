import { useLocation } from '@tanstack/react-router';
import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { STAY } from '../../app/pages';
import { TitleLink } from '../../app/PageLinks';
import { KIND_NAMES } from '../../shared/domain/labels';
import {
  orderOf,
  refineSearch,
  type SimilarPage as Page,
} from '../../shared/domain/place';
import {
  chipGroups,
  isRefined,
  refineCards,
  refineFor,
  sortCards,
} from '../../shared/domain/refine';
import type { Item, Kind } from '../../shared/domain/types';
import { CHOICE, lines, stops, walk } from '../../shared/lib/walk';
import { useSimilarList, type SimilarList } from '../../shared/similar';
import { useTitleFocus } from '../../shared/lib/useFocusBack';
import { useTitle } from '../../shared/title';
import type { TitleWindow } from '../../shared/tmdb/window';
import { EmptyState } from '../../shared/ui/EmptyState';
import { NOTE } from '../../shared/ui/Block';
import { PLACE } from '../../shared/ui/grid';
import { CatalogGrid } from '../catalog/CatalogGrid';
import { Filters, OrderMenu } from '../catalog/ListTools';
import { PlaceTitle } from '../catalog/PlaceTitle';
import { LeadSkeleton, SimilarLead } from './SimilarLead';

/** «Похожее на фильм «Матрица»»: ссылка туда — только название. */
function Heading({ base }: { base: Item | undefined }) {
  const ref = useTitleFocus();
  return (
    <div className="mb-5 flex flex-wrap items-baseline gap-x-3 gap-y-1.5">
      <PlaceTitle
        id="similar-name"
        name="Похожее"
        className="mb-0!"
        ref={ref}
      />
      {base && (
        <p className="m-0 max-w-full text-[17px] leading-snug font-medium text-mauve-400">
          на {KIND_NAMES[base.kind].toLowerCase()}{' '}
          <TitleLink
            title={base}
            item={base}
            className="-mx-1 rounded-md box-decoration-clone px-1 text-mauve-200 no-underline hover:text-mauve-50"
          >
            «{base.title}»
          </TitleLink>
        </p>
      )}
    </div>
  );
}

/** Баннер, фильтры с порядком и карточки; вместо того, что в пути, — заглушки. */
function List(props: { page: Page; kind: Kind; list: SimilarList }) {
  const { page, kind } = props;
  const { lead, cards, ghosts, error } = props.list;
  const tools = useRef<HTMLDivElement>(null);
  const filters = useRef<HTMLDivElement>(null);
  const refine = refineFor(page.search, kind);
  const order = orderOf(page.search);
  // Порядок в разметке первый, а на широком экране стоит справа, в строке первых чипов.
  const onKeyDown = (e: KeyboardEvent) => {
    const [first = [], ...rest] = lines(stops(filters.current, CHOICE));
    walk(e, [[...first, ...stops(tools.current, 'button')], ...rest]);
  };
  return (
    <>
      {lead ? <SimilarLead {...lead} /> : ghosts > 0 && <LeadSkeleton />}
      <div
        onKeyDown={onKeyDown}
        className="-mx-4 -mt-1 mb-4 flex items-start gap-3 overflow-x-auto px-4 py-1 [scrollbar-width:none] lg:mx-0 lg:mt-0 lg:mb-5 lg:justify-between lg:overflow-visible lg:p-0"
      >
        <div
          ref={tools}
          className="flex h-10 flex-none items-center max-lg:-ml-3 lg:order-1"
        >
          <OrderMenu
            order={order}
            first="Похожие"
            searchOf={(o) => refineSearch(refine, o)}
            nav={STAY}
          />
        </div>
        <Filters
          ref={filters}
          groups={chipGroups(cards, refine, kind)}
          refine={refine}
          searchOf={(next) => refineSearch(next, order)}
          nav={STAY}
          className="max-lg:flex-none max-lg:flex-nowrap lg:min-w-0"
        />
      </div>
      {/* Под фильтром сколько придёт, неизвестно: заглушек нет. */}
      <CatalogGrid
        cards={sortCards(refineCards(cards, refine, kind), order)}
        ghosts={isRefined(refine) ? 0 : ghosts}
        long
        dimSeen
      />
      {error && <p className={`${NOTE} mt-8 text-center`}>{error.message}</p>}
    </>
  );
}

/** Список или слова, что его нет; пока читается память IMDb — ничего. */
function Similar(props: { page: Page; kind: Kind; data: TitleWindow }) {
  const list = useSimilarList(props.data);
  if (list.pending) return null;
  if (!list.lead && !list.cards.length) {
    return <p className={NOTE}>TMDB не знает ничего похожего.</p>;
  }
  return <List page={props.page} kind={props.kind} list={list} />;
}

/**
 * Всё похожее на фильм или сериал (`/movie/603/similar`). Типа у списка нет: TMDB советует к
 * фильму фильмы, к сериалу сериалы, а фильтры — как у списка типа самой записи.
 */
export function SimilarPage(props: Page) {
  const passed = useLocation({ select: (l) => l.state.item });
  const { base, data, trouble } = useTitle(props.media, props.id, passed);
  // Своего скелетона нет: прямую ссылку закрывает экран загрузки, пока данные в пути, а со
  // страницы фильма они уже здесь (решение пользователя 28.12.2026).
  let body: ReactNode = null;
  if (trouble === 'noKey') {
    body = (
      <EmptyState title="Нужен ключ TMDB">
        Чтобы увидеть похожее, добавьте ключ в настройках.
      </EmptyState>
    );
  } else if (trouble) {
    body = <p className={NOTE}>{trouble.message}</p>;
  } else if (base && data) {
    body = <Similar page={props} kind={base.kind} data={data} />;
  }
  return (
    <main aria-labelledby="similar-name" className={PLACE}>
      <Heading base={base} />
      {body}
    </main>
  );
}
