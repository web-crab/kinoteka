import type { ComponentProps } from 'react';
import { cx } from '../lib/cx';
import { stepInRow } from '../lib/stepInRow';
import { toFullSight } from '../lib/toFullSight';
import { COUNT, INK, SEGMENTS, segmentClass } from './buttonClass';
import type { Tabs } from './Tabs';

/**
 * Видов вкладок три, пропы у всех одни: `Tabs` — словами, `SegmentTabs` — в рамке,
 * `PillTabs` — плашкой (решение пользователя 25.12.2026). Для программы чтения с экрана это
 * настоящие вкладки: панель — `TabPanel`; ← и → ведут по ряду. Где ряд может не поместиться, его
 * оборачивают в `max-w-full overflow-x-auto`.
 */
type Props = ComponentProps<typeof Tabs>;

const LOOKS = {
  frame: {
    // Линия и поле вместе 4 px: ряд той же высоты, что у плашки.
    row: 'gap-1 rounded-xl border border-mauve-800 bg-mauve-950 p-[3px]',
    on: 'bg-mauve-800 text-mauve-50',
    count: 'text-mauve-400',
  },
  pill: {
    row: SEGMENTS,
    on: cx('bg-mauve-100', INK),
    count: 'text-mauve-600',
  },
};

function Segments(props: Props & { look: keyof typeof LOOKS }) {
  const look = LOOKS[props.look];
  return (
    <div
      role="tablist"
      aria-label={props.label}
      onKeyDown={(e) => stepInRow(e, '[role=tab]')}
      onFocus={toFullSight}
      className={cx('inline-flex flex-none', look.row, props.className)}
    >
      {props.tabs.map((t) => {
        const on = t.key === props.value;
        return (
          <button
            key={t.key}
            id={`${props.idPrefix}-tab-${t.key}`}
            type="button"
            role="tab"
            aria-selected={on}
            aria-controls={`${props.idPrefix}-panel`}
            onClick={() => props.onChange(t.key)}
            className={segmentClass(on, cx('group gap-2', on && look.on))}
          >
            {t.name}
            {t.count !== undefined && (
              <>
                {' '}
                <i
                  className={cx(
                    'not-italic',
                    on
                      ? cx('font-medium', look.count)
                      : cx(COUNT, 'group-hover:text-mauve-400'),
                  )}
                >
                  {t.count}
                </i>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Вкладки в общей рамке, выбранная на сером: спокойный вид, раньше стоял у профессий. */
export function SegmentTabs(props: Props) {
  return <Segments {...props} look="frame" />;
}

/** Вкладки плашкой, выбранная светлая с тёмным текстом, как выбранный фильтр или тег. */
export function PillTabs(props: Props) {
  return <Segments {...props} look="pill" />;
}
