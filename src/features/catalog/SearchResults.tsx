import type { ReactNode } from 'react';
import { useCatalog, useCfg, useRecent, useViewState } from '../../app/context';
import {
  kindMatches,
  searchCatalog,
  tagsMatch,
} from '../../shared/domain/filters';
import { addTitle } from '../../shared/domain/recent';
import type { Item } from '../../shared/domain/types';
import { CatalogGrid } from './CatalogGrid';
import { PlaceTitle } from './PlaceTitle';
import type { SearchFound } from './useSearchFound';
import { Avatar } from '../../shared/ui/Avatar';
import { Strip } from '../../shared/ui/Block';
import { EmptyState } from '../../shared/ui/EmptyState';

/** A part of the results; the region is named without the count, which changes as you type. */
function Block(props: { title: string; count?: number; children: ReactNode }) {
  return (
    <section aria-label={props.title} className="mt-10 first:mt-0">
      <PlaceTitle name={props.title} count={props.count || undefined} />
      {props.children}
    </section>
  );
}

/**
 * Own titles first, then the people TMDB found, then TMDB titles without the own ones. The
 * type applies to both kinds of titles; the tag choice to own titles, and TMDB titles have no
 * tags: a chosen tag hides them, «Без тегов» keeps them. People have neither: a chosen type
 * or tag hides them, «Без тегов» keeps them.
 */
export function SearchResults(props: { found: SearchFound }) {
  const { catalog } = useCatalog();
  const [view] = useViewState();
  const hasKey = useCfg().tmdb !== '';
  const [, setRecent] = useRecent();
  const opened = (item: Item) => setRecent((r) => addTitle(r, item));
  const search = props.found;
  const { query, current } = search;
  const mine = searchCatalog(catalog.items, query, view.kd).filter((i) =>
    tagsMatch(i, view),
  );
  const found = search.items.filter((i) => kindMatches(i, view.kd));
  const people = view.kd === 'all' && !view.tg.length ? search.people : [];

  let tmdb: ReactNode = null;
  if (view.tg.length) {
    tmdb = null;
  } else if (!found.length && people.length) {
    // TMDB found people only: no titles block says «Пока ничего» under them.
    tmdb = null;
  } else if (!hasKey) {
    tmdb = (
      <EmptyState title="Нужен ключ TMDB">
        Чтобы искать по базе фильмов, добавьте ключ в настройках.
      </EmptyState>
    );
  } else if (query.length >= 2) {
    tmdb = (
      <Block title="Найдено в TMDB" count={found.length}>
        {found.length ? (
          <CatalogGrid items={found} onOpen={opened} />
        ) : (
          <p className="m-0 text-base leading-tight text-mauve-400">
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
        <Block title="В каталоге" count={mine.length}>
          <CatalogGrid items={mine} showStatus onOpen={opened} />
        </Block>
      )}
      {people.length > 0 && (
        <Block title="Люди" count={people.length}>
          <Strip>
            {people.map((p) => (
              <Avatar key={p.id} person={p} />
            ))}
          </Strip>
        </Block>
      )}
      {tmdb}
    </>
  );
}
