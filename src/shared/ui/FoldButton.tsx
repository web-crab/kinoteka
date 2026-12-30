import { ChevronDown, ChevronUp } from 'lucide-react';
import { buttonClass } from './buttonClass';

/** Кнопка под первыми рядами сетки. */
const UNDER = 'mt-4 text-sm';
/**
 * Она же словом справа от названия раздела (`SECTION_HEAD`), на одной линии с ним: 44 px под
 * палец, а строка выше не становится.
 */
const BESIDE =
  '-mt-1 inline-flex h-11 flex-none items-center gap-1.5 pl-4 text-sm font-semibold text-mauve-100 active:opacity-70 motion-safe:transition-opacity lg:mt-1';

/**
 * «Все N» под первыми рядами сетки или рядом с названием, «Свернуть» — когда показано остальное: актёры, сезоны,
 * найденное поиском в каталоге.
 */
export function FoldButton(props: {
  open: boolean;
  /** Сколько всего. */
  count: number;
  onClick: () => void;
  /** id сетки, которую она раскрывает. */
  controls?: string;
  /** Не под сеткой, а в строке названия раздела. */
  beside?: boolean;
}) {
  const Icon = props.open ? ChevronUp : ChevronDown;
  return (
    <button
      type="button"
      aria-expanded={props.open}
      aria-controls={props.controls}
      onClick={props.onClick}
      className={props.beside ? BESIDE : buttonClass('ghost', UNDER)}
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
