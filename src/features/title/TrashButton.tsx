import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { cx } from '../../shared/lib/cx';

/**
 * The basket at the right of the tags' row (not in the window's corner, where «закрыть»
 * is looked for): the first tap asks «Точно убрать?», the second removes.
 */
export function TrashButton(props: { onConfirm(): void }) {
  const [armed, setArmed] = useState(false);
  return (
    <button
      type="button"
      aria-label={armed ? undefined : 'Убрать из кинотеки'}
      title="Убрать из кинотеки"
      onBlur={() => setArmed(false)}
      onClick={() => {
        if (!armed) {
          setArmed(true);
          return;
        }
        setArmed(false);
        props.onConfirm();
      }}
      className={cx(
        'flex h-10 min-w-10 flex-none items-center justify-center gap-1.5 rounded-[10px] border bg-mauve-950/85 text-sm font-semibold active:scale-[0.97] motion-safe:transition-transform',
        armed
          ? 'border-accent px-3 text-accent'
          : 'border-mauve-800 text-mauve-400 hover:text-mauve-200',
      )}
    >
      <Trash2 size={16} strokeWidth={2.2} aria-hidden="true" />
      {armed && 'Точно убрать?'}
    </button>
  );
}
