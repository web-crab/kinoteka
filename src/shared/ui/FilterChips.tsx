import { cx } from '../lib/cx';

export interface FilterChip {
  key: string;
  name: string;
  /** How many titles the chip would leave; zero — nothing to find, the chip is off. */
  count: number;
}

/**
 * Chips of filters, for a future screen: each inner list is one filter («Настроение»,
 * «Годы»), its options stand 2 px apart and share one rounded outline; a filter of one
 * option is a lone pill. Any number of chips may be chosen (`aria-pressed`); the chosen
 * one is light with dark text.
 *
 * A chip that would find nothing (`count` 0) is drawn as an outline and cannot be pressed:
 * a remote and Tab pass it. A chosen one stays pressable whatever its count, or it could
 * not be taken off.
 *
 * The row wraps; where it must stay one line, the caller wraps it in
 * `max-w-full overflow-x-auto` and passes `className="flex-nowrap"`.
 */
export function FilterChips(props: {
  /** What the chips filter, for a screen reader: «Фильтры». */
  label: string;
  groups: readonly (readonly FilterChip[])[];
  /** The keys of the chosen chips. */
  value: ReadonlySet<string>;
  onToggle(key: string): void;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={props.label}
      className={cx('flex flex-wrap items-center gap-2', props.className)}
    >
      {props.groups.map((chips) => (
        <div key={chips[0]?.key} className="inline-flex flex-none gap-0.5">
          {chips.map((c) => {
            const on = props.value.has(c.key);
            return (
              <button
                key={c.key}
                type="button"
                aria-pressed={on}
                disabled={c.count === 0 && !on}
                onClick={() => props.onToggle(c.key)}
                className="group inline-flex h-10 flex-none items-center gap-[7px] rounded-md bg-mauve-900 px-[15px] text-[15px] font-semibold whitespace-nowrap text-mauve-100 first:rounded-l-[20px] first:pl-[18px] last:rounded-r-[20px] last:pr-[18px] not-aria-pressed:hover:bg-mauve-800 active:scale-[0.97] disabled:cursor-default disabled:bg-transparent disabled:font-medium disabled:text-mauve-600 disabled:shadow-[inset_0_0_0_1px_var(--color-mauve-800)] aria-pressed:bg-mauve-100 aria-pressed:text-mauve-950 motion-safe:transition-transform"
              >
                {c.name}
                <i className="text-[13px] font-medium text-mauve-500 not-italic tabular-nums group-disabled:text-mauve-700 group-aria-pressed:text-mauve-600">
                  {c.count}
                </i>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
