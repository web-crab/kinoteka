import { ChevronDown } from 'lucide-react';
import { buttonClass } from './buttonClass';
import { cx } from '../lib/cx';

/** «Ещё»: следующая порция списка TMDB. */
export function MoreButton(props: {
  busy: boolean;
  onClick(): void;
  className?: string;
}) {
  return (
    <button
      type="button"
      disabled={props.busy}
      onClick={props.onClick}
      className={buttonClass('ghost', cx('text-sm', props.className))}
    >
      {props.busy ? 'Загружаю…' : 'Ещё'}
      <ChevronDown size={16} strokeWidth={2.2} aria-hidden="true" />
    </button>
  );
}
