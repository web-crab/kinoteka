import { cx } from '../../shared/lib/cx';
import { SEGMENTS, segmentClass } from '../../shared/ui/buttonClass';

export interface TabInfo {
  key: string;
  name: string;
  count: number;
}

/**
 * Профессии над фильмографией: кнопки на одной плашке, выбранная светлая с тёмным текстом,
 * как выбранный фильтр или тег. Для программы чтения с экрана — настоящие вкладки; своих
 * стрелок нет: между ними ходит пульт.
 */
export function PersonTabs(props: {
  idPrefix: string;
  tabs: readonly TabInfo[];
  value: string;
  onChange(key: string): void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Профессии"
      className={cx(SEGMENTS, 'inline-flex flex-none')}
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
            {t.name}{' '}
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
          </button>
        );
      })}
    </div>
  );
}
