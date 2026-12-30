import { STATUSES, type StatusInfo } from '../../shared/domain/labels';
import type { Status } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { SEGMENTS, segmentClass } from '../../shared/ui/buttonClass';
import { StatusIcon } from '../../shared/ui/StatusIcon';

/** Ширина ряда списков на компьютере и телевизоре; по ней же «Следить» и меню тегов под ним. */
export const LISTS_WIDTH = 'lg:w-[440px] @min-[1400px]:w-[540px]';

/**
 * Четыре списка одной плашкой, у каждого значок и имя; нажатый — список записи, залит своим
 * цветом, значок сплошной, как уголок её карточки; второе нажатие убирает из него. Кнопки, а
 * не радио: стрелки пульта не должны менять список. На телефоне четыре ячейки во всю ширину,
 * значок над именем; на компьютере ряд 440 px, как меню тегов под ним (`TagMenu`), значок
 * рядом с именем.
 */
export function StatusRow(props: {
  value: Status | undefined;
  /** Нажали список, свой тоже. */
  onPick(s: StatusInfo): void;
  /**
   * В липкой полосе: одни значки, все одной ширины, чтобы снятый список не сдвигал соседей под
   * курсор. Стрелки пульта и Tab их обходят: у шапки полоса исчезает, и фокус пропал бы с ней.
   */
  compact?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label="Список"
      className={cx(
        SEGMENTS,
        props.compact
          ? 'inline-flex flex-none'
          : cx('grid w-full grid-cols-4 lg:flex', LISTS_WIDTH),
      )}
    >
      {STATUSES.map((s) => {
        const on = props.value === s.key;
        return (
          <button
            key={s.key}
            type="button"
            tabIndex={props.compact ? -1 : undefined}
            aria-pressed={on}
            // Второе нажатие снимает список, поэтому двойной щелчок — одно нажатие, и удержанный
            // Enter (OK пульта) тоже: браузер нажимал бы кнопку, пока его держат.
            onClick={(e) => {
              if (e.detail < 2) props.onPick(s);
            }}
            onKeyDown={(e) => {
              if (e.repeat && e.key === 'Enter') e.preventDefault();
            }}
            style={on ? { background: s.color } : undefined}
            title={
              on ? `Убрать из «${s.name}»` : props.compact ? s.name : undefined
            }
            className={segmentClass(
              on,
              cx(
                'group justify-center',
                on && 'on-fill text-mauve-950',
                props.compact
                  ? 'w-[34px] max-lg:size-11'
                  : 'h-[54px] flex-col gap-0.5 text-xs lg:h-10 lg:flex-auto lg:flex-row lg:gap-1.5 lg:text-[15px] @min-[1400px]:h-12 @min-[1400px]:text-lg',
              ),
            )}
          >
            <StatusIcon
              status={s.key}
              size={18}
              solid={on}
              className={cx(
                'flex-none',
                !on && 'text-mauve-400 group-hover:text-mauve-200',
              )}
            />
            {props.compact ? <span className="sr-only">{s.name}</span> : s.name}
          </button>
        );
      })}
    </div>
  );
}
