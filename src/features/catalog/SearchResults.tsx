import type { ReactNode } from 'react';
import { useCatalogPlace, useCfg, useRecent } from '../../app/context';
import { useCards } from '../../shared/cards';
import { addTitle } from '../../shared/domain/recent';
import type { Item } from '../../shared/domain/types';
import type { Search } from '../../shared/search';
import { CatalogGrid, GRID } from './CatalogGrid';
import { PersonCard } from './PersonCard';
import { PlaceTitle } from './PlaceTitle';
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
 * tags: a chosen tag hides them, «Без тегов» keeps them. People stay whatever the type and
 * the tags.
 */
export function SearchResults(props: { search: Search }) {
  const { view } = useCatalogPlace();
  const hasKey = useCfg().tmdb !== '';
  const [, setRecent] = useRecent();
  const opened = (item: Item) => setRecent((r) => addTitle(r, item));
  const { search } = props;
  const { query, current, people } = search;
  const own = useCards(search.own, { status: true }).cards;
  const found = useCards(search.found).cards;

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
      <Block title="В каталоге" count={found.length}>
        {found.length ? (
          <CatalogGrid cards={found} onOpen={opened} />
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
      {own.length > 0 && (
        <Block title="В кинотеке" count={own.length}>
          <CatalogGrid cards={own} onOpen={opened} long />
        </Block>
      )}
      {people.length > 0 && (
        <Block title="Люди" count={people.length}>
          <div className={GRID}>
            {people.map((p) => (
              <PersonCard key={p.id} person={p} />
            ))}
          </div>
        </Block>
      )}
      {tmdb}
    </>
  );
}
