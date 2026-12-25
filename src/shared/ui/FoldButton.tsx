import { ChevronDown, ChevronUp } from 'lucide-react';
import { buttonClass } from './buttonClass';

/** Кнопка под первыми рядами сетки. */
const UNDER = 'mt-4 h-10 px-4 text-sm';

/**
 * «Все N» под первыми рядами сетки, «Свернуть» — когда показано остальное: актёры, сезоны,
 * найденное поиском в каталоге.
 */
export function FoldButton(props: {
  open: boolean;
  /** Сколько всего. */
  count: number;
  onClick: () => void;
  /** id сетки, которую она раскрывает. */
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
