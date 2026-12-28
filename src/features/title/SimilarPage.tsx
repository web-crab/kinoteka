import { useLocation } from '@tanstack/react-router';
import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { STAY } from '../../app/pages';
import { TitleLink } from '../../app/PageLinks';
import { KIND_NAMES } from '../../shared/domain/labels';
import {
  refineSearch,
  type SimilarPage as Page,
} from '../../shared/domain/place';
import {
  chipGroups,
  refineCards,
  refineFor,
  sortCards,
} from '../../shared/domain/refine';
import type { Item } from '../../shared/domain/types';
import { useSimilarList } from '../../shared/similar';
import { useTitle } from '../../shared/title';
import { EmptyState } from '../../shared/ui/EmptyState';
import { PLACE } from '../../shared/ui/grid';
import { MoreButton } from '../../shared/ui/MoreButton';
import { CatalogGrid } from '../catalog/CatalogGrid';
import {
  CHOICE,
  Filters,
  lines,
  OrderMenu,
  stops,
  walk,
} from '../catalog/ListTools';
import { PlaceTitle } from '../catalog/PlaceTitle';
import { SimilarLead } from './SimilarLead';

const NOTE = 'm-0 text-base leading-tight text-mauve-400';

/** «Похожее на фильм «Матрица»»: на что похоже — тише названия места, ссылкой туда. */
function Heading({ base }: { base: Item | undefined }) {
  return (
    <div className="mb-5 flex flex-wrap items-baseline gap-x-3 gap-y-1.5">
      <PlaceTitle id="similar-name" name="Похожее" className="mb-0!" />
      {base && (
        <TitleLink
          title={base}
          item={base}
          className="group -mx-1.5 max-w-[calc(100%+12px)] rounded-md px-1.5 text-[17px] leading-snug font-medium text-mauve-400 no-underline"
        >
          на {KIND_NAMES[base.kind].toLowerCase()}{' '}
          <span className="text-mauve-200 group-hover:text-mauve-50">
            «{base.title}»
          </span>
        </TitleLink>
      )}
    </div>
  );
}

/** Баннер, фильтры с порядком, карточки и «Ещё»: тип известен. */
function List(props: { page: Page; base: Item; hidden: readonly Item[] }) {
  const { page, base } = props;
  const { lead, portions, pending, more, loadingMore, error } = useSimilarList(
    page.media,
    page.id,
    props.hidden,
  );
  const tools = useRef<HTMLDivElement>(null);
  const filters = useRef<HTMLDivElement>(null);
  if (error && !portions.length) return <p className={NOTE}>{error.message}</p>;
  if (pending) {
    return (
      <div
        aria-hidden="true"
        className="h-[450px] rounded-2xl bg-mauve-900 motion-safe:animate-pulse lg:aspect-[3.2] lg:h-auto"
      />
    );
  }
  const all = portions.flat();
  if (!lead && !all.length) {
    return <p className={NOTE}>TMDB не знает ничего похожего.</p>;
  }
  const { kind } = base;
  const refine = refineFor(page.search, kind);
  const order = page.search.by ?? 'recent';
  // Фильтры и порядок — внутри порции: «Ещё» добавляет снизу, показанное стоит на месте.
  const cards = portions.flatMap((p) =>
    sortCards(refineCards(p, refine, kind), order),
  );
  // Порядок в разметке первый, а на широком экране стоит справа, в строке первых чипов.
  const onKeyDown = (e: KeyboardEvent) => {
    const [first = [], ...rest] = lines(stops(filters.current, CHOICE));
    walk(e, [[...first, ...stops(tools.current, 'button')], ...rest]);
  };
  return (
    <>
      {lead && <SimilarLead {...lead} />}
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
          groups={chipGroups(all, refine, kind)}
          refine={refine}
          searchOf={(next) => refineSearch(next, order)}
          nav={STAY}
          className="max-lg:flex-none max-lg:flex-nowrap lg:min-w-0"
        />
      </div>
      <CatalogGrid cards={cards} long dimSeen />
      {error && <p className={`${NOTE} mt-8 text-center`}>{error.message}</p>}
      {more && (
        <div className="mt-8 flex justify-center">
          <MoreButton busy={loadingMore} onClick={more} />
        </div>
      )}
    </>
  );
}

/**
 * Всё похожее на фильм или сериал (`/movie/603/similar`). Типа у списка нет: TMDB советует к
 * фильму фильмы, к сериалу сериалы, а фильтры — как у списка типа самой записи.
 */
export function SimilarPage(props: Page) {
  const passed = useLocation({ select: (l) => l.state.item });
  const { base, data, parts, noKey, error } = useTitle(
    props.media,
    props.id,
    passed,
  );
  let body: ReactNode = null;
  if (noKey) {
    body = (
      <EmptyState title="Нужен ключ TMDB">
        Чтобы увидеть похожее, добавьте ключ в настройках.
      </EmptyState>
    );
  } else if (error && !data) {
    body = <p className={NOTE}>{error}</p>;
  } else if (base && data) {
    // Ответ окна нужен для частей коллекции: их среди похожего нет.
    body = <List page={props} base={base} hidden={parts.map((c) => c.item)} />;
  }
  return (
    <main aria-labelledby="similar-name" className={PLACE}>
      <Heading base={base} />
      {body}
    </main>
  );
}
