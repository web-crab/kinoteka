import { Hourglass } from 'lucide-react';
import { useId } from 'react';
import { cx } from '../../shared/lib/cx';
import { LISTS_WIDTH } from './StatusRow';

const ROW = cx(
  'flex min-h-12 w-full items-center gap-3 rounded-xl bg-mauve-900 px-4 py-2 text-left',
  LISTS_WIDTH,
);

/**
 * Выключатель «Следить», что вышло (`out`) и что дальше (`line`) у записи, между списками и
 * тегами, шириной в ряд списков. Вышедшее остаётся в словах и после того, как плашка на карточке
 * погасла. Нажимается вся строка; часы — значок «Ждётся», при нажатии переворачиваются. '' —
 * сказать нечего; `on` undefined — выключателя нет; ни `line`, ни его — нет и блока.
 */
export function FollowSwitch(props: {
  out: string;
  line: string;
  on: boolean | undefined;
  onToggle(): void;
}) {
  const { out, line, on } = props;
  const wordsId = useId();
  if (!line && on === undefined) return null;
  const words = (out || line) && (
    <span
      id={wordsId}
      className="block text-[13px] leading-tight text-balance tv:text-base"
    >
      {out && <span className="mt-0.5 block text-mauve-200">{out}</span>}
      {line && <span className="mt-0.5 block text-mauve-400">{line}</span>}
    </span>
  );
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
        <span className="font-medium">{words}</span>
      </div>
    );
  }
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label="Следить"
      aria-describedby={words ? wordsId : undefined}
      onClick={props.onToggle}
      className={cx(
        ROW,
        'hover:bg-mauve-800 active:scale-[0.99] motion-safe:transition-transform',
      )}
    >
      {icon}
      <span className="flex-1">
        <span className="block text-[15px] leading-snug font-medium text-mauve-50 tv:text-lg">
          Следить
        </span>
        {words}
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
            on ? 'translate-x-4 bg-mauve-950' : 'bg-mauve-200',
          )}
        />
      </span>
    </button>
  );
}
