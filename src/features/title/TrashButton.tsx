import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { cx } from '../../shared/lib/cx';

/** The basket at the top right: the first tap asks «Точно убрать?», the second removes. */
export function TrashButton(props: { onConfirm(): void }) {
  const [armed, setArmed] = useState(false);
  return (
    <button
      type="button"
      aria-label={armed ? undefined : 'Убрать из каталога'}
      title="Убрать из каталога"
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
        'flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-[10px] border bg-mauve-950/60 text-sm font-bold active:scale-[0.97] motion-safe:transition-transform lg:h-9 lg:min-w-9',
        armed
          ? 'border-accent px-3 text-accent'
          : 'border-mauve-800 text-mauve-200',
      )}
    >
      <Trash2 size={16} strokeWidth={2.2} aria-hidden="true" />
      {armed && 'Точно убрать?'}
    </button>
  );
}
