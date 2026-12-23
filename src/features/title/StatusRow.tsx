import type { CSSProperties } from 'react';
import { STATUSES, type StatusInfo } from '../../shared/domain/labels';
import type { Status } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { SEGMENTS, segmentClass } from '../../shared/ui/buttonClass';
import { StatusIcon } from '../../shared/ui/StatusIcon';

/**
 * The four lists in one frame, each with its icon and name; the pressed one is the title's.
 * Buttons, not radios: a remote's arrows must not change the list. The icon over the name:
 * four cells across a phone, a row as wide as its names on a computer.
 */
export function StatusRow(props: {
  value: Status | undefined;
  onPick(s: StatusInfo): void;
  /**
   * In the sticky bar: the icons alone, in a row as wide as they are; a computer names the
   * chosen list.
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
          : 'grid w-full grid-cols-4 lg:inline-flex lg:w-auto lg:self-start',
      )}
    >
      {STATUSES.map((s) => {
        const on = props.value === s.key;
        return (
          <button
            key={s.key}
            type="button"
            aria-pressed={on}
            onClick={() => {
              if (!on) props.onPick(s);
            }}
            // The chosen list's own colour, faint: inline, a utility class would weigh more.
            style={
              {
                '--status': s.color,
                background: on
                  ? 'color-mix(in oklab, var(--status) 18%, transparent)'
                  : undefined,
              } as CSSProperties
            }
            title={props.compact ? s.name : undefined}
            className={segmentClass(
              on,
              props.compact
                ? cx(
                    'group justify-center gap-1.5',
                    on ? 'max-lg:w-[34px] max-lg:px-0' : 'w-[34px] px-0',
                  )
                : 'group h-[54px] flex-col justify-center gap-0.5 px-0 text-xs lg:min-w-[78px] lg:px-3',
            )}
          >
            <StatusIcon
              status={s.key}
              size={18}
              className={cx(
                'flex-none',
                on
                  ? 'text-(--status)'
                  : 'text-mauve-400 group-hover:text-mauve-200',
              )}
            />
            {props.compact ? (
              <span className={on ? 'max-lg:sr-only' : 'sr-only'}>
                {s.name}
              </span>
            ) : (
              s.name
            )}
          </button>
        );
      })}
    </div>
  );
}
