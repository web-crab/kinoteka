import { ChevronDown, ChevronUp } from 'lucide-react';
import { useId, useState } from 'react';
import { useColumns } from '../../shared/lib/useColumns';
import type { PersonRef } from '../../shared/tmdb/map';
import { buttonClass } from '../../shared/ui/buttonClass';
import { PEOPLE } from '../../shared/ui/grid';
import { PersonCard } from './PersonCard';

/**
 * People as cards in their grid: two rows of them, three of two on a phone (the cast of a
 * title), or one (the people a search found). «Все N» under them shows the rest, where some
 * did not fit; «Свернуть» folds them again.
 */
export function PeopleGrid(props: {
  people: readonly PersonRef[];
  /** One row only (the people of a search, over its titles). */
  row?: boolean;
}) {
  const { people } = props;
  const [columns, grid] = useColumns();
  const [all, setAll] = useState(false);
  const id = useId();
  // All of them till the grid is measured.
  let rows = people.length;
  if (columns) rows = props.row ? columns : Math.max(2 * columns, 6);
  const shown = all ? people : people.slice(0, rows);
  const Icon = all ? ChevronUp : ChevronDown;
  return (
    <>
      <div ref={grid} id={id} className={PEOPLE}>
        {shown.map((p) => (
          <PersonCard key={p.id} person={p} />
        ))}
      </div>
      {people.length > rows && (
        <button
          type="button"
          aria-expanded={all}
          aria-controls={id}
          onClick={() => setAll(!all)}
          className={buttonClass(
            'ghost',
            'mt-4 h-10 px-4 text-sm hover:bg-mauve-900',
          )}
        >
          {all ? (
            'Свернуть'
          ) : (
            <span>
              Все <span className="text-mauve-400">{people.length}</span>
            </span>
          )}
          <Icon size={16} strokeWidth={2.2} aria-hidden="true" />
        </button>
      )}
    </>
  );
}
