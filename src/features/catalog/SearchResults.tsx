import { useId, type ReactNode } from 'react';
import { useCatalog, useCfg, useViewState } from '../../app/context';
import { kindMatches, searchCatalog } from '../../shared/domain/filters';
import { useDebounced } from '../../shared/lib/useDebounced';
import { useSearchItems } from '../../shared/tmdb/queries';
import { CatalogGrid } from './CatalogGrid';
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

/** Own titles first, then TMDB without them; the kind filter applies to both. */
export function SearchResults(props: { q: string }) {
  const { catalog } = useCatalog();
  const [view] = useViewState();
  const hasKey = useCfg().tmdb !== '';
  const query = props.q.trim();
  const debounced = useDebounced(query, 350);
  const search = useSearchItems(debounced);
  // While the debounce or the request runs, the shown results would belong to another query.
  const current = debounced === query && !search.pending;
  const mine = searchCatalog(catalog.items, query, view.kd);
  const own = new Set(catalog.items.map((i) => i.id));
  const found = (current ? search.items : []).filter(
    (i) => !own.has(i.id) && kindMatches(i, view.kd),
  );

  let tmdb: ReactNode = null;
  if (!hasKey) {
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
          <p className="m-0 text-[13px] leading-tight text-violet-300">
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
