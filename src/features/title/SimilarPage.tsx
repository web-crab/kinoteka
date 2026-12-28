import { useLocation, useNavigate } from '@tanstack/react-router';
import { useEffect, useEffectEvent, useRef, type KeyboardEvent } from 'react';
import { useServices } from '../../app/context';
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
import type { Item, Kind } from '../../shared/domain/types';
import { focusLost } from '../../shared/lib/useFocusBack';
import { CHOICE, lines, stops, walk } from '../../shared/lib/walk';
import { useSimilarList, type SimilarList } from '../../shared/similar';
import { useTitle } from '../../shared/title';
import { EmptyState } from '../../shared/ui/EmptyState';
import { NOTE } from '../../shared/ui/Block';
import { Button } from '../../shared/ui/Button';
import { GRID, PLACE } from '../../shared/ui/grid';
import { MoreButton } from '../../shared/ui/MoreButton';
import { CatalogGrid } from '../catalog/CatalogGrid';
import { Filters, OrderMenu } from '../catalog/ListTools';
import { PlaceTitle } from '../catalog/PlaceTitle';
import { LeadSkeleton, SimilarLead } from './SimilarLead';

/** «Похожее на фильм «Матрица»»: ссылка туда — только название. */
function Heading({ base }: { base: Item | undefined }) {
  return (
    <div className="mb-5 flex flex-wrap items-baseline gap-x-3 gap-y-1.5">
      <PlaceTitle
        id="similar-name"
        name="Похожее"
        className="mb-0!"
        takesFocus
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

/** Место баннера, чипов и карточек, пока список в пути: страница не прыгнет, когда он придёт. */
function Skeleton() {
  return (
    <div
      data-testid="similar-skeleton"
      aria-hidden="true"
      className="motion-safe:animate-pulse"
    >
      <LeadSkeleton />
      <div className="mb-4 flex gap-2 overflow-hidden lg:mb-5">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className="h-10 w-28 flex-none rounded-full bg-mauve-900"
          />
        ))}
      </div>
      <div className={GRID}>
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="aspect-[2/3] rounded-xl bg-mauve-900" />
        ))}
      </div>
    </div>
  );
}

/** Баннер, фильтры с порядком, карточки и «Ещё»; список уже пришёл. */
function List(props: { page: Page; kind: Kind; list: SimilarList }) {
  const { page, kind } = props;
  const { lead, portions, more, loadingMore, error } = props.list;
  const services = useServices();
  const tools = useRef<HTMLDivElement>(null);
  const filters = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const all = portions.flat();
  const refine = refineFor(page.search, kind);
  const order = page.search.by ?? 'recent';
  // Фильтры и порядок — внутри порции: «Ещё» добавляет снизу, показанное стоит на месте.
  const shown = portions.map((p) =>
    sortCards(refineCards(p, refine, kind), order),
  );
  const cards = shown.flat();
  // Пришла следующая порция. Фокус с «Ещё» — на первую новую карточку: кнопка уехала вниз
  // на десятки карточек, а то и пропала. Под фильтры ничего не подошло — на экране ничего не
  // изменилось, и об этом надо сказать.
  const was = useRef(portions.length);
  const grown = useEffectEvent(() => {
    const first = shown.at(-1)?.[0]?.item;
    if (!first) {
      services.notify('Среди новых под фильтры ничего не подошло');
    } else if (focusLost() || document.activeElement === button.current) {
      grid.current
        ?.querySelector<HTMLElement>(`a[href$="/${first.media}/${first.tmdb}"]`)
        ?.focus({ preventScroll: true });
    }
  });
  useEffect(() => {
    if (portions.length > was.current) grown();
    was.current = portions.length;
  }, [portions.length]);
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
      <div ref={grid}>
        <CatalogGrid cards={cards} long dimSeen />
      </div>
      {error && !loadingMore && (
        <p className={`${NOTE} mt-8 text-center`}>{error.message}</p>
      )}
      {more && (
        <div className="mt-8 flex justify-center">
          <MoreButton ref={button} busy={loadingMore} onClick={more} />
        </div>
      )}
    </>
  );
}

/** Список, его скелет или почему его нет. */
function Similar(props: { page: Page; kind: Kind; hidden: readonly Item[] }) {
  const { page } = props;
  const navigate = useNavigate();
  const list = useSimilarList(
    page.media,
    page.id,
    props.hidden,
    page.shown,
    (shown) =>
      void navigate({
        to: '.',
        search: true,
        replace: true,
        ...STAY,
        state: (s) => ({ ...s, shown }),
      }),
  );
  if (list.pending) return <Skeleton />;
  if (!list.lead && !list.portions.length) {
    if (!list.error) {
      return <p className={NOTE}>TMDB не знает ничего похожего.</p>;
    }
    return (
      <>
        <p className={`${NOTE} mb-4`}>{list.error.message}</p>
        <Button variant="ghost" onClick={list.retry}>
          Попробовать снова
        </Button>
      </>
    );
  }
  return <List page={page} kind={props.kind} list={list} />;
}

/**
 * Всё похожее на фильм или сериал (`/movie/603/similar`). Типа у списка нет: TMDB советует к
 * фильму фильмы, к сериалу сериалы, а фильтры — как у списка типа самой записи.
 */
export function SimilarPage(props: Page) {
  const passed = useLocation({ select: (l) => l.state.item });
  const { base, data, noKey, error } = useTitle(props.media, props.id, passed);
  let body = <Skeleton />;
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
    body = <Similar page={props} kind={base.kind} hidden={data.parts} />;
  }
  return (
    <main aria-labelledby="similar-name" className={PLACE}>
      <Heading base={base} />
      {body}
    </main>
  );
}
