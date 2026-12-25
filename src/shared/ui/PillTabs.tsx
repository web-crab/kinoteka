import { cx } from '../lib/cx';
import { SEGMENTS, segmentClass } from './buttonClass';
import type { TabItem } from './Tabs';

/**
 * Вкладки плашкой: выбранная светлая с тёмным текстом, как выбранный фильтр или тег. Те же
 * вкладки, что `Tabs` (там — словами), и так же слышны программе чтения с экрана: панель
 * `${idPrefix}-panel` рисует тот, кто их зовёт; своих стрелок нет, между ними ходит пульт.
 * Где ряд может не поместиться, его оборачивают в `max-w-full overflow-x-auto`.
 */
export function PillTabs(props: {
  idPrefix: string;
  /** Что выбирают вкладки, для программы чтения с экрана: «Профессии». */
  label: string;
  tabs: readonly TabItem[];
  value: string;
  onChange(key: string): void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={props.label}
      className={cx(SEGMENTS, 'inline-flex flex-none', props.className)}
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
              cx(
                'group gap-2 max-[480px]:text-[13px]',
                on && 'bg-mauve-100 text-mauve-950!',
              ),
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
                      ? 'text-mauve-600'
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
