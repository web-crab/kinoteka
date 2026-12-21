import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { useCatalogPlace, useCfg, useRecent } from '../../app/context';
import { useCards } from '../../shared/cards';
import { addTitle } from '../../shared/domain/recent';
import type { Item } from '../../shared/domain/types';
import type { Search } from '../../shared/search';
import { CatalogGrid } from './CatalogGrid';
import { PeopleGrid } from './PeopleGrid';
import { PlaceTitle } from './PlaceTitle';
import { cx } from '../../shared/lib/cx';
import { buttonClass } from '../../shared/ui/buttonClass';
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
 * The people TMDB found first, one row of them; then own titles; then TMDB titles without
 * the own ones, twenty at a time: «Ещё» asks for the next page. The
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
  const found = useCards(search.found, { status: true }).cards;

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
          // A first page of own titles only says nothing: «Ещё» is under it.
          !search.more && (
            <p className="m-0 text-base leading-tight text-mauve-400">
              {!current
                ? 'Ищу…'
                : search.error
                  ? search.error.message
                  : 'Пока ничего — продолжайте печатать.'}
            </p>
          )
        )}
        {search.more && (
          <button
            type="button"
            disabled={search.loadingMore}
            onClick={search.more}
            className={buttonClass(
              'ghost',
              cx('h-10 px-4 text-sm hover:bg-mauve-900', found.length > 0 && 'mt-4'),
            )}
          >
            {search.loadingMore ? 'Загружаю…' : 'Ещё'}
            <ChevronDown size={16} strokeWidth={2.2} aria-hidden="true" />
          </button>
        )}
      </Block>
    );
  }

  return (
    <>
      {people.length > 0 && (
        <Block title="Люди" count={people.length}>
          <PeopleGrid people={people} row />
        </Block>
      )}
      {own.length > 0 && (
        <Block title="В кинотеке" count={own.length}>
          <CatalogGrid cards={own} onOpen={opened} long />
        </Block>
      )}
      {tmdb}
    </>
  );
}
