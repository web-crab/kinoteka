import { ChevronDown, ChevronUp } from 'lucide-react';
import { buttonClass } from './buttonClass';

/** The button under a grid's first rows, as it stands there. */
const UNDER = 'mt-4 h-10 px-4 text-sm hover:bg-mauve-900';

/**
 * «Все N» under the first rows of a grid, «Свернуть» once the rest is shown: the cast, the
 * seasons, the titles a search found in the catalog.
 */
export function FoldButton(props: {
  open: boolean;
  /** How many there are in all. */
  count: number;
  onClick: () => void;
  /** The id of the grid it opens. */
  controls?: string;
}) {
  const Icon = props.open ? ChevronUp : ChevronDown;
  return (
    <button
      type="button"
      aria-expanded={props.open}
      aria-controls={props.controls}
      onClick={props.onClick}
      className={buttonClass('ghost', UNDER)}
    >
      {props.open ? (
        'Свернуть'
      ) : (
        <span>
          Все <span className="text-mauve-400">{props.count}</span>
        </span>
      )}
      <Icon size={16} strokeWidth={2.2} aria-hidden="true" />
    </button>
  );
}
