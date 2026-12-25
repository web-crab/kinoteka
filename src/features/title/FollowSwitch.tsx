import { cx } from '../../shared/lib/cx';

/**
 * «Что дальше» у записи и выключатель «Следить», между списками и тегами. `line` '' — сказать
 * нечего; `on` undefined — выключателя нет; без того и другого нет и блока.
 */
export function FollowSwitch(props: {
  line: string;
  on: boolean | undefined;
  onToggle(): void;
}) {
  const { line, on } = props;
  if (!line && on === undefined) return null;
  return (
    <div className="flex min-h-12 w-full items-center gap-3.5 rounded-xl bg-mauve-900 px-3.5 py-1 lg:w-auto lg:self-start">
      {line && (
        <span className="min-w-0 flex-1 text-sm font-semibold text-mauve-50">
          {line}
        </span>
      )}
      {on !== undefined && (
        <button
          type="button"
          role="switch"
          aria-checked={on}
          onClick={props.onToggle}
          className="ml-auto flex h-10 flex-none items-center gap-2 text-sm font-semibold text-mauve-300 hover:text-mauve-100 active:scale-[0.97] motion-safe:transition-transform"
        >
          Следить
          <span
            aria-hidden="true"
            className={cx(
              'flex h-5 w-9 rounded-full p-0.5',
              on ? 'bg-accent' : 'bg-mauve-700',
            )}
          >
            <span
              className={cx(
                'size-4 rounded-full bg-mauve-50 motion-safe:transition-transform',
                on && 'translate-x-4',
              )}
            />
          </span>
        </button>
      )}
    </div>
  );
}
