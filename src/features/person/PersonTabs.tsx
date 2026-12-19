import { cx } from '../../shared/lib/cx';
import { SEGMENTS, segmentClass } from '../../shared/ui/buttonClass';

export interface TabInfo {
  key: string;
  name: string;
  count: number;
}

/**
 * The professions over the filmography: buttons in one frame, the chosen one on a grey
 * ground; the switch of a title's lists. Real tabs for a screen reader; no own arrow keys:
 * a remote moves between them.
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
              cx('group gap-2 max-[480px]:text-[13px]', on && 'bg-mauve-800'),
            )}
          >
            {t.name}{' '}
            <i
              className={cx(
                'font-semibold not-italic',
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
