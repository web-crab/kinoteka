import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useCatalogPlace, useCfg, useRecent } from '../../app/context';
import { useCards } from '../../shared/cards';
import { addTitle } from '../../shared/domain/recent';
import type { Card } from '../../shared/domain/card';
import type { Item } from '../../shared/domain/types';
import { useColumns } from '../../shared/lib/useColumns';
import type { Search } from '../../shared/search';
import { CatalogGrid } from './CatalogGrid';
import { PeopleGrid } from './PeopleGrid';
import { PlaceTitle } from './PlaceTitle';
import { cx } from '../../shared/lib/cx';
import { buttonClass } from '../../shared/ui/buttonClass';
import { EmptyState } from '../../shared/ui/EmptyState';
import { GRID, GRID_SIZES } from '../../shared/ui/grid';
import { TitleCard } from './TitleCard';

/**
 * A part of the results. No count by its name: TMDB's is known only for the pages read, and
 * a row folded says how many it holds on «Все N».
 */
function Block(props: { title: string; children: ReactNode }) {
  return (
    <section aria-label={props.title} className="mt-10 first:mt-0">
      <PlaceTitle name={props.title} />
      {props.children}
    </section>
  );
}

/** The most columns the grid of titles has. */
const WIDEST = 5;
const FOLD = 'mt-4 h-10 px-4 text-sm hover:bg-mauve-900';

/**
 * Own titles of a query: one row of them, as the people under them; «Все N» shows the rest
 * (they may be hundreds: only the rows near the screen are drawn), «Свернуть» folds them.
 */
function OwnRow(props: { cards: readonly Card[]; onOpen(item: Item): void }) {
  const { cards } = props;
  const [columns, grid] = useColumns();
  const [all, setAll] = useState(false);
  // Till the grid is measured (before the first paint), no more than its widest row: own
  // titles of one letter are hundreds.
  const row = columns || Math.min(cards.length, WIDEST);
  const Icon = all ? ChevronUp : ChevronDown;
  return (
    <>
      {all ? (
        <CatalogGrid cards={cards} onOpen={props.onOpen} long />
      ) : (
        <div ref={grid} className={GRID}>
          {cards.slice(0, row).map((c) => (
            <TitleCard
              key={c.item.id}
              card={c}
              sizes={GRID_SIZES}
              onOpen={props.onOpen}
            />
          ))}
        </div>
      )}
      {cards.length > row && (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll(!all)}
          className={buttonClass('ghost', FOLD)}
        >
          {all ? (
            'Свернуть'
          ) : (
            <span>
              Все <span className="text-mauve-400">{cards.length}</span>
            </span>
          )}
          <Icon size={16} strokeWidth={2.2} aria-hidden="true" />
        </button>
      )}
    </>
  );
}

/**
 * Own titles first, one row of them; then the people TMDB found, one row too; then all of
 * TMDB's titles, the own ones among them, twenty at a time: «Ещё» asks for the next page. The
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
      <Block title="Все результаты">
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
              cx(
                'h-10 px-4 text-sm hover:bg-mauve-900',
                found.length > 0 && 'mt-4',
              ),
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
      {own.length > 0 && (
        <Block title="Добавлено">
          <OwnRow cards={own} onOpen={opened} />
        </Block>
      )}
      {people.length > 0 && (
        <Block title="Люди">
          <PeopleGrid people={people} row />
        </Block>
      )}
      {tmdb}
    </>
  );
}
