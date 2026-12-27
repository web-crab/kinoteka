import { cx } from '../../shared/lib/cx';

/**
 * Что вышло (`out`) и что дальше (`line`) у записи и выключатель «Следить», между списками и
 * тегами. Вышедшее остаётся в словах и после того, как плашка на карточке погасла. '' — сказать
 * нечего; `on` undefined — выключателя нет; ни `line`, ни его — нет и блока.
 */
export function FollowSwitch(props: {
  out: string;
  line: string;
  on: boolean | undefined;
  onToggle(): void;
}) {
  const { out, line, on } = props;
  if (!line && on === undefined) return null;
  return (
    <div className="flex min-h-12 w-full items-center gap-3.5 rounded-xl bg-mauve-900 px-3.5 py-1 lg:w-auto lg:self-start">
      {(out || line) && (
        <span className="flex min-w-0 flex-1 flex-col text-sm font-semibold text-balance text-mauve-50">
          {out && <span>{out}</span>}
          {line && <span className={cx(out && 'text-mauve-400')}>{line}</span>}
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
