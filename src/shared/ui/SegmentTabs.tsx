import { cx } from '../lib/cx';
import { SEGMENTS, segmentClass } from './buttonClass';
import type { TabItem } from './Tabs';

/**
 * Видов вкладок три, пропы у всех одни: `Tabs` — словами, `SegmentTabs` — в рамке,
 * `PillTabs` — плашкой (решение пользователя 25.12.2026). Для программы чтения с экрана это
 * настоящие вкладки: панель `${idPrefix}-panel` рисует тот, кто их зовёт; своих стрелок нет,
 * между ними ходит пульт. Где ряд может не поместиться, его оборачивают в
 * `max-w-full overflow-x-auto`.
 */
interface Props {
  idPrefix: string;
  /** Что выбирают вкладки, для программы чтения с экрана: «Профессии». */
  label: string;
  tabs: readonly TabItem[];
  value: string;
  onChange(key: string): void;
  className?: string;
}

const LOOKS = {
  frame: {
    row: 'gap-0.5 rounded-xl border border-mauve-800 bg-mauve-950 p-0.5',
    on: 'bg-mauve-800',
    count: 'text-mauve-300',
  },
  pill: {
    row: SEGMENTS,
    on: 'bg-mauve-100 text-mauve-950!',
    count: 'text-mauve-600',
  },
};

function Segments(props: Props & { look: keyof typeof LOOKS }) {
  const look = LOOKS[props.look];
  return (
    <div
      role="tablist"
      aria-label={props.label}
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
            className={segmentClass(
              on,
              cx('group gap-2 max-[480px]:text-[13px]', on && look.on),
            )}
          >
            {t.name}
            {t.count !== undefined && (
              <>
                {' '}
                <i
                  className={cx(
                    'font-medium not-italic',
                    on
                      ? look.count
                      : 'text-mauve-500 group-hover:text-mauve-400',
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
