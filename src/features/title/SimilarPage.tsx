import { useLocation } from '@tanstack/react-router';
import type { ReactNode } from 'react';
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
  refineCards,
  refineFor,
  sortCards,
} from '../../shared/domain/refine';
import type { Item, Kind } from '../../shared/domain/types';
import { useSimilarList, type SimilarList } from '../../shared/similar';
import { usePageFocus } from '../../shared/lib/useFocusBack';
import { useTitle } from '../../shared/title';
import type { TitleWindow } from '../../shared/tmdb/window';
import { NOTE } from '../../shared/ui/Block';
import { PLACE } from '../../shared/ui/grid';
import { TabTitle } from '../../shared/ui/TabTitle';
import { WindowTrouble } from '../../shared/ui/WindowTitle';
import { CatalogGrid } from '../catalog/CatalogGrid';
import { CHIPS_GAP, CHIPS_ROW, Filters, OrderMenu } from '../catalog/ListTools';
import { MoreButton } from '../catalog/MoreButton';
import { cx } from '../../shared/lib/cx';
import { PlaceTitle } from '../catalog/PlaceTitle';
import { SimilarLead } from './SimilarLead';

/** «Похожие на фильм «Матрица»»: ссылка туда — только название. */
function Heading({ base }: { base: Item | undefined }) {
  const ref = usePageFocus<HTMLHeadingElement>();
  return (
    <div className="mb-5 flex flex-wrap items-baseline gap-1.5">
      <PlaceTitle
        id="similar-name"
        name="Похожие"
        className="mb-0!"
        ref={ref}
      />
      {base && (
        <p className="max-w-full text-base leading-snug font-medium text-mauve-400 tv:text-xl">
          на {KIND_NAMES[base.kind].toLowerCase()}{' '}
          <TitleLink
            title={base}
            item={base}
            // Поле под палец: у строчной ссылки оно строку не раздвигает.
            className="-mx-1 rounded-sm box-decoration-clone px-1 max-lg:py-2.5 text-mauve-200 hover:text-mauve-50 active:opacity-70"
          >
            «{base.title}»
          </TitleLink>
        </p>
      )}
    </div>
  );
}

/** Баннер, фильтры с порядком и карточки. */
function List(props: { page: Page; kind: Kind; list: SimilarList }) {
  const { page, kind } = props;
  const { lead, cards } = props.list;
  const refine = refineFor(page.search, kind);
  const order = orderOf(page.search);
  return (
    <>
      {lead && <SimilarLead {...lead} />}
      <div
        className={cx(
          CHIPS_ROW,
          CHIPS_GAP,
          'flex items-start gap-3 lg:justify-between',
        )}
      >
        <div className="flex h-10 flex-none items-center max-lg:-ml-3 lg:order-1 tv:h-12">
          <OrderMenu
            order={order}
            first="Похожие"
            searchOf={(o) => refineSearch(refine, o)}
            nav={STAY}
          />
        </div>
        <Filters
          groups={chipGroups(cards, refine, kind)}
          refine={refine}
          searchOf={(next) => refineSearch(next, order)}
          nav={STAY}
          className="max-lg:flex-none max-lg:flex-nowrap"
        />
      </div>
      <CatalogGrid
        cards={sortCards(refineCards(cards, refine, kind), order)}
        long
        dimSeen
      />
    </>
  );
}

/** Список или слова, что его нет; пока показывать рано (`pending`) — ничего. */
function Similar(props: { page: Page; kind: Kind; data: TitleWindow }) {
  const list = useSimilarList(props.data);
  if (list.pending) return null;
  const empty = !list.lead && !list.cards.length;
  return (
    <>
      {!empty && <List page={props.page} kind={props.kind} list={list} />}
      {list.failed ? (
        <MoreButton
          busy={list.busy}
          failed={
            empty ? 'Похожие задерживаются' : 'Остальные похожие задерживаются'
          }
          onClick={list.retry}
          apart={!empty}
        />
      ) : (
        empty && <p className={NOTE}>Таких больше нет</p>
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
  const { base, data, trouble, retry } = useTitle(
    props.media,
    props.id,
    passed,
  );
  // Своего скелетона нет: прямую ссылку закрывает экран загрузки, пока данные в пути, а со
  // страницы фильма они уже здесь (решение пользователя 28.12.2026).
  let body: ReactNode = null;
  if (trouble) {
    body = (
      <WindowTrouble
        trouble={trouble}
        missing="Похожих не нашлось"
        late="Похожие задерживаются"
        onRetry={retry}
      />
    );
  } else if (base && data) {
    body = <Similar page={props} kind={base.kind} data={data} />;
  }
  return (
    <main aria-labelledby="similar-name" className={PLACE}>
      <TabTitle name={base ? `Похожие на «${base.title}»` : 'Похожие'} />
      <Heading base={base} />
      {body}
    </main>
  );
}
