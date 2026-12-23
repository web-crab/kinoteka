import { Trash2, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { cx } from '../../shared/lib/cx';

/**
 * The basket at the end of the tags' row (not in the window's corner, where «закрыть» is
 * looked for): the first tap asks «Точно убрать?», the second removes.
 */
export function TrashButton(props: { onConfirm(): void; className?: string }) {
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
        'flex h-10 min-w-10 flex-none items-center justify-center gap-1.5 rounded-[10px] border bg-mauve-950/85 text-sm font-bold active:scale-[0.97] motion-safe:transition-transform',
        armed
          ? 'border-accent px-3 text-accent'
          : 'border-mauve-800 text-mauve-400 hover:text-mauve-200',
        props.className,
      )}
    >
      <Trash2 size={16} strokeWidth={2.2} aria-hidden="true" />
      {armed && 'Точно убрать?'}
    </button>
  );
}

/**
 * In the basket's place once the title is removed: «Убрано» and «Отменить»,
 * which puts the record back as it was. It stays while the window is open and the title
 * is not saved again.
 */
export function Removed(props: { onUndo(): void; className?: string }) {
  return (
    <div
      className={cx(
        'flex h-10 flex-none items-center gap-2.5 text-sm font-semibold text-mauve-400',
        props.className,
      )}
    >
      <span className="whitespace-nowrap">Убрано</span>
      <button
        type="button"
        onClick={props.onUndo}
        className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-mauve-800 bg-mauve-950/85 px-3.5 text-sm font-bold text-mauve-100 hover:bg-mauve-900 active:scale-[0.97] motion-safe:transition-transform"
      >
        <Undo2 size={16} strokeWidth={2.2} aria-hidden="true" />
        Отменить
      </button>
    </div>
  );
}
