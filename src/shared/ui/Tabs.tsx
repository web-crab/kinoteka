import type { ReactNode } from 'react';
import { cx } from '../lib/cx';
import { stepInRow } from '../lib/stepInRow';
import { toFullSight } from '../lib/toFullSight';
import { ACTION, COUNT } from './buttonClass';

export interface TabItem {
  key: string;
  name: string;
  /** Сколько во вкладке записей; нет — одно название. */
  count?: number;
}

/**
 * Вкладки словами: у выбранной текст светлый, а счётчик коралловый. Для программы чтения с
 * экрана это настоящие вкладки (`tablist`, `tab`, `aria-controls` → `${idPrefix}-panel`:
 * панель — `TabPanel`): ← и → ведут по ряду, выбирает Enter, Tab останавливается на каждой.
 *
 * Сам ряд не листается: где он может не поместиться, его оборачивают в
 * `max-w-full overflow-x-auto`. У слова нет отступов, поэтому рамка фокуса нарисована шире
 * него (`before`), но не выше ряда: прокрутка её не срежет. Слова жирнее, чем на кнопках: они
 * стоят без плашки и держат весь ряд (решение пользователя 30.12.2026).
 */
export function Tabs(props: {
  idPrefix: string;
  /** Что выбирают вкладки, для программы чтения с экрана: «Тип». */
  label: string;
  tabs: readonly TabItem[];
  value: string;
  onChange(key: string): void;
  /** Счётчик выбранной — серый, как у остальных. */
  quiet?: boolean;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={props.label}
      onKeyDown={(e) => stepInRow(e, '[role=tab]')}
      onFocus={toFullSight}
      className={cx('inline-flex gap-5 sm:gap-6 tv:gap-8', props.className)}
    >
      {props.tabs.map((t) => (
        <button
          key={t.key}
          id={`${props.idPrefix}-tab-${t.key}`}
          type="button"
          role="tab"
          aria-selected={t.key === props.value}
          aria-controls={`${props.idPrefix}-panel`}
          onClick={() => props.onChange(t.key)}
          className={cx(
            ACTION,
            'group relative inline-flex h-10 flex-none items-center gap-2 font-semibold whitespace-nowrap text-mauve-400 outline-none before:pointer-events-none before:absolute before:-inset-x-2.5 before:inset-y-0.5 before:rounded-lg not-aria-selected:hover:text-mauve-200 focus-visible:before:ring-2 focus-visible:before:ring-accent focus-visible:before:ring-inset active:scale-[0.97] aria-selected:text-mauve-50 motion-safe:transition-transform max-lg:h-11 tv:h-12',
          )}
        >
          {t.name}
          {t.count !== undefined && (
            <>
              {' '}
              <i
                className={cx(
                  COUNT,
                  'not-italic',
                  !props.quiet && 'group-aria-selected:text-accent',
                )}
              >
                {t.count}
              </i>
            </>
          )}
        </button>
      ))}
    </div>
  );
}

/**
 * То, что под вкладками любого вида. Вкладок нет (`tab` — null) — простая обёртка, а не пустое
 * место: иначе с первой вкладкой всё под ней рисовалось бы заново.
 */
export function TabPanel(props: {
  /** Как у вкладок. */
  idPrefix: string;
  tab: string | null;
  /** В ней ещё прежнее: новое рисуется. */
  busy?: boolean;
  children: ReactNode;
}) {
  const { idPrefix, tab } = props;
  return (
    <div
      aria-busy={props.busy}
      {...(tab !== null && {
        id: `${idPrefix}-panel`,
        role: 'tabpanel',
        'aria-labelledby': `${idPrefix}-tab-${tab}`,
      })}
    >
      {props.children}
    </div>
  );
}
