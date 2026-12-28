import type { Ref } from 'react';
import { ChevronDown } from 'lucide-react';
import { buttonClass } from './buttonClass';
import { cx } from '../lib/cx';

/**
 * «Ещё»: следующая порция списка TMDB. Пока она в пути, кнопка занята, а не выключена:
 * выключенная гаснет и теряет фокус пульта. Ширина не меняется.
 */
export function MoreButton({
  ref,
  ...props
}: {
  ref?: Ref<HTMLButtonElement>;
  busy: boolean;
  onClick(): void;
  className?: string;
}) {
  return (
    <button
      type="button"
      ref={ref}
      aria-busy={props.busy}
      onClick={() => {
        if (!props.busy) props.onClick();
      }}
      className={buttonClass('ghost', cx('text-sm', props.className))}
    >
      <span className="grid place-items-center">
        <span
          className={cx(
            'col-start-1 row-start-1 inline-flex items-center gap-2',
            props.busy && 'invisible',
          )}
        >
          Ещё
          <ChevronDown size={16} strokeWidth={2.2} aria-hidden="true" />
        </span>
        <span
          className={cx('col-start-1 row-start-1', !props.busy && 'invisible')}
        >
          Загружаю…
        </span>
      </span>
    </button>
  );
}
