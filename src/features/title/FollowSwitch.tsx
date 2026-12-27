import { Hourglass } from 'lucide-react';
import { useId } from 'react';
import { cx } from '../../shared/lib/cx';

const ROW =
  'flex min-h-12 w-full items-center gap-3 rounded-xl bg-mauve-900 px-3.5 py-2 text-left lg:w-[440px]';

/**
 * Выключатель «Следить» и «что дальше» у записи, между списками и тегами, шириной в ряд списков.
 * Нажимается вся строка; часы — значок «Ждётся», при нажатии переворачиваются. `line` '' — сказать
 * нечего; `on` undefined — выключателя нет; без того и другого нет и блока.
 */
export function FollowSwitch(props: {
  line: string;
  on: boolean | undefined;
  onToggle(): void;
}) {
  const { line, on } = props;
  const lineId = useId();
  if (!line && on === undefined) return null;
  const icon = (
    <Hourglass
      aria-hidden="true"
      size={18}
      strokeWidth={2.2}
      className={cx(
        'flex-none motion-safe:transition-transform motion-safe:duration-300',
        on ? 'rotate-180 text-mauve-50' : 'text-mauve-400',
      )}
    />
  );
  if (on === undefined) {
    return (
      <div className={ROW}>
        {icon}
        <span className="min-w-0 text-sm font-medium text-mauve-100">
          {line}
        </span>
      </div>
    );
  }
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label="Следить"
      aria-describedby={line ? lineId : undefined}
      onClick={props.onToggle}
      className={cx(
        ROW,
        'hover:bg-mauve-800 active:scale-[0.99] motion-safe:transition-transform',
      )}
    >
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-mauve-50">
          Следить
        </span>
        {line && (
          <span
            id={lineId}
            className="mt-0.5 block text-[13px] leading-tight text-mauve-300"
          >
            {line}
          </span>
        )}
      </span>
      {/* Серый, как любой выбор: коралловый над ним — список «Топчик». */}
      <span
        aria-hidden="true"
        className={cx(
          'flex h-5 w-9 flex-none rounded-full p-0.5',
          on ? 'bg-mauve-50' : 'bg-mauve-700',
        )}
      >
        <span
          className={cx(
            'size-4 rounded-full motion-safe:transition-transform',
            on ? 'translate-x-4 bg-mauve-950' : 'bg-mauve-300',
          )}
        />
      </span>
    </button>
  );
}
