import { ChevronDown, ChevronUp } from 'lucide-react';
import { useId, useState } from 'react';
import { cx } from '../../shared/lib/cx';
import type { PersonRef } from '../../shared/tmdb/map';
import { buttonClass } from '../../shared/ui/buttonClass';
import { PEOPLE, PEOPLE_FOLD, peopleMore } from '../../shared/ui/grid';
import { PersonCard } from './PersonCard';

/**
 * People as cards in their grid, two rows of them; «Все N» under them shows the rest (only
 * where some do not fit), «Свернуть» folds them again. The cast of a title, the people a
 * search found.
 */
export function PeopleGrid(props: { people: readonly PersonRef[] }) {
  const { people } = props;
  const [all, setAll] = useState(false);
  const id = useId();
  const more = peopleMore(people.length);
  const Icon = all ? ChevronUp : ChevronDown;
  return (
    <>
      <div id={id} className={cx(PEOPLE, !all && PEOPLE_FOLD)}>
        {people.map((p) => (
          <PersonCard key={p.id} person={p} />
        ))}
      </div>
      {more !== null && (
        <button
          type="button"
          aria-expanded={all}
          aria-controls={id}
          onClick={() => setAll(!all)}
          className={buttonClass(
            'ghost',
            cx('mt-4 h-10 px-4 text-sm hover:bg-mauve-900', more),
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
