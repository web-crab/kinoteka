import { useId, type ReactNode } from 'react';
import { useCatalog, useCfg, useViewState } from '../../app/context';
import {
  kindMatches,
  searchCatalog,
  tagsMatch,
} from '../../shared/domain/filters';
import { CatalogGrid } from './CatalogGrid';
import { useSearchFound } from './useSearchFound';
import { EmptyState } from '../../shared/ui/EmptyState';

function Block(props: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <h2
        id={id}
        className="mt-6 mb-3 font-display text-lg leading-tight font-bold"
      >
        {props.title}
      </h2>
      {props.children}
    </section>
  );
}

/**
 * Own titles first, then TMDB without them. The type applies to both; the tag choice to own
 * titles, and TMDB titles have no tags: a chosen tag hides them, «Без тегов» keeps them.
 */
export function SearchResults(props: { q: string }) {
  const { catalog } = useCatalog();
  const [view] = useViewState();
  const hasKey = useCfg().tmdb !== '';
  const search = useSearchFound(props.q);
  const { query, current } = search;
  const mine = searchCatalog(catalog.items, query, view.kd).filter((i) =>
    tagsMatch(i, view),
  );
  const found = search.items.filter((i) => kindMatches(i, view.kd));

  let tmdb: ReactNode = null;
  if (view.tg.length) {
    tmdb = null;
  } else if (!hasKey) {
    tmdb = (
      <EmptyState title="Нужен ключ TMDB">
        Чтобы искать по базе фильмов, добавьте ключ в настройках.
      </EmptyState>
    );
  } else if (query.length >= 2) {
    tmdb = (
      <Block title="Найдено в TMDB">
        {found.length ? (
          <CatalogGrid items={found} />
        ) : (
          <p className="m-0 text-[13px] leading-tight text-mauve-400">
            {!current
              ? 'Ищу…'
              : search.error
                ? search.error.message
                : 'Пока ничего — продолжайте печатать.'}
          </p>
        )}
      </Block>
    );
  }

  return (
    <>
      {mine.length > 0 && (
        <Block title="В ваших списках">
          <CatalogGrid items={mine} showStatus />
        </Block>
      )}
      {tmdb}
    </>
  );
}
