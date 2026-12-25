import { cx } from '../../shared/lib/cx';
import { segmentClass } from '../../shared/ui/buttonClass';

export interface TabInfo {
  key: string;
  name: string;
  count: number;
}

/** Прежняя рамка переключателя: общая (`SEGMENTS`) теперь без неё. */
const FRAME = 'gap-0.5 rounded-xl border border-mauve-800 bg-mauve-950 p-0.5';

/**
 * Прежние вкладки профессий: кнопки в общей рамке, выбранная на сером. Окно человека
 * показывает `PillTabs`; эти оставлены по просьбе пользователя (25.12.2026).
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
      className={cx(FRAME, 'inline-flex flex-none')}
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
              cx('group gap-2 max-[480px]:text-[13px]', on && 'bg-mauve-800'),
            )}
          >
            {t.name}{' '}
            <i
              className={cx(
                'font-medium not-italic',
                on
                  ? 'text-mauve-300'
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
