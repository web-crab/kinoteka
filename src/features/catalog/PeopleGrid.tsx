import { useId } from 'react';
import { useFold } from '../../app/pages';
import { toFullSight } from '../../shared/lib/toFullSight';
import { useColumns } from '../../shared/lib/useColumns';
import { usePersonCards } from '../../shared/person';
import type { PersonRef } from '../../shared/tmdb/map';
import { FoldButton } from '../../shared/ui/FoldButton';
import { PEOPLE, PEOPLE_ROW } from '../../shared/ui/grid';
import { PersonCard } from './PersonCard';

/**
 * Люди карточками в своей сетке: два ряда, на телефоне три по двое (создатели) или один, который
 * листается вбок со всеми (`row`: актёры и люди из поиска). «Все N» под ними показывает остальных,
 * если кто-то не поместился, «Свернуть» убирает их обратно.
 */
export function PeopleGrid(props: {
  people: readonly PersonRef[];
  /** На телефоне — один ряд, который листается вбок; по этому имени роутер помнит его место. */
  row?: string;
  /**
   * Страница фильма: имя места, где помнить «Все N» ({@link useFold}). Рядов там два и у `row`;
   * без имени (поиск, люди над фильмами) — один.
   */
  fold?: string;
}) {
  const cards = usePersonCards(props.people);
  const [columns, grid] = useColumns();
  const [all, setAll] = useFold<boolean>(props.fold, false);
  const id = useId();
  // Все, пока сетка не измерена, и в ряду, который листается: столбцов у него нет.
  let rows = cards.length;
  if (columns) rows = props.fold ? Math.max(2 * columns, 6) : columns;
  const shown = all ? cards : cards.slice(0, rows);
  return (
    <>
      <div
        ref={grid}
        id={id}
        onFocus={props.row ? toFullSight : undefined}
        data-scroll-restoration-id={props.row}
        className={props.row ? PEOPLE_ROW : PEOPLE}
      >
        {shown.map(({ person, awards }) => (
          <PersonCard key={person.id} person={person} awards={awards} />
        ))}
      </div>
      {cards.length > rows && (
        <FoldButton
          open={all}
          count={cards.length}
          controls={id}
          onClick={() => setAll(!all)}
        />
      )}
    </>
  );
}
