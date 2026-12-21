import { ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
import { cx } from '../../shared/lib/cx';

/**
 * «О чём»: the plot, hidden till asked for — a window opens without spoilers. Nothing
 * when TMDB has no plot in Russian.
 */
export function About(props: { text: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  if (!props.text) return null;
  return (
    <div className={cx('min-w-0', props.className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className="-my-1 inline-flex items-center gap-1 py-1 text-sm font-bold text-mauve-100 hover:text-mauve-50 lg:text-[15px]"
      >
        О чём
        <ChevronDown
          size={16}
          strokeWidth={2.2}
          aria-hidden="true"
          className={cx(
            'text-mauve-400 motion-safe:transition-transform',
            open && 'rotate-180',
          )}
        />
      </button>
      <p
        id={id}
        hidden={!open}
        className="m-0 mt-1.5 max-w-[64ch] text-sm leading-relaxed text-mauve-200 lg:text-[15px]"
      >
        {props.text}
      </p>
    </div>
  );
}
