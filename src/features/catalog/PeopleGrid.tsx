import { useId, useState } from 'react';
import { useColumns } from '../../shared/lib/useColumns';
import { usePersonLaurels } from '../../shared/person';
import type { PersonRef } from '../../shared/tmdb/map';
import { FoldButton } from '../../shared/ui/FoldButton';
import { PEOPLE } from '../../shared/ui/grid';
import { PersonCard } from './PersonCard';

/**
 * Люди карточками в своей сетке: два ряда, на телефоне три по двое (состав фильма), или один
 * (люди, найденные поиском). «Все N» под ними показывает остальных, если кто-то не поместился,
 * «Свернуть» убирает их обратно.
 */
export function PeopleGrid(props: {
  people: readonly PersonRef[];
  /** Только один ряд (люди в поиске, над его фильмами). */
  row?: boolean;
}) {
  const { people } = props;
  const laurelsOf = usePersonLaurels();
  const [columns, grid] = useColumns();
  const [all, setAll] = useState(false);
  const id = useId();
  // Все, пока сетка не измерена.
  let rows = people.length;
  if (columns) rows = props.row ? columns : Math.max(2 * columns, 6);
  const shown = all ? people : people.slice(0, rows);
  return (
    <>
      <div ref={grid} id={id} className={PEOPLE}>
        {shown.map((p) => (
          <PersonCard key={p.id} person={p} awards={laurelsOf(p.id)} />
        ))}
      </div>
      {people.length > rows && (
        <FoldButton
          open={all}
          count={people.length}
          controls={id}
          onClick={() => setAll(!all)}
        />
      )}
    </>
  );
}
