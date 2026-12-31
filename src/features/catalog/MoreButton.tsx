import { ChevronDown } from 'lucide-react';
import { cx } from '../../shared/lib/cx';
import { buttonClass } from '../../shared/ui/buttonClass';
import { SwapLabel } from '../../shared/ui/SwapLabel';

/**
 * «Ещё»: следующая порция списка TMDB; не пришла — рядом сказано об этом, а кнопка зовётся
 * «Ещё раз». Кнопка одна и та же: фокус пульта остаётся на ней. Пока порция в пути, она
 * занята, а не выключена: выключенная гаснет и теряет фокус.
 */
export function MoreButton(props: {
  busy: boolean;
  /** Что не пришло, одной строкой; почему — не говорим: служебное. */
  failed: string | false;
  onClick(): void;
  /** Над ней что-то есть: отступ. */
  apart: boolean;
}) {
  const { busy, failed } = props;
  return (
    <div
      className={cx(
        'flex flex-wrap items-center gap-x-4 gap-y-3',
        props.apart && 'mt-4',
      )}
    >
      {failed && (
        <p role="alert" className="leading-snug text-mauve-200">
          {failed}
        </p>
      )}
      <button
        type="button"
        aria-busy={busy}
        onClick={() => {
          if (!busy) props.onClick();
        }}
        className={buttonClass('ghost')}
      >
        <SwapLabel other="Секунду…" swapped={busy}>
          {failed ? (
            'Ещё раз'
          ) : (
            <>
              Ещё
              <ChevronDown size={16} strokeWidth={2.2} aria-hidden="true" />
            </>
          )}
        </SwapLabel>
      </button>
    </div>
  );
}
