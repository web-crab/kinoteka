import { cx } from '../../shared/lib/cx';

export interface TabInfo {
  key: string;
  name: string;
  count: number;
}

/**
 * The professions over the filmography: buttons in one frame, the chosen one on a grey
 * ground. Real tabs for a screen reader; no own arrow keys: a remote moves between them.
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
      className="inline-flex flex-none gap-0.5 rounded-xl border border-mauve-800 bg-mauve-950 p-0.5"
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
            className={cx(
              'inline-flex h-[34px] items-center gap-[7px] rounded-[9px] px-[13px] text-sm font-bold whitespace-nowrap max-[480px]:px-2.5 max-[480px]:text-[13px]',
              on ? 'bg-mauve-800 text-mauve-50' : 'text-mauve-300',
            )}
          >
            {t.name}{' '}
            <i
              className={cx(
                'font-semibold not-italic',
                on ? 'text-mauve-300' : 'text-mauve-500',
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
