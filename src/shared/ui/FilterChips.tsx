import type { ReactNode, Ref } from 'react';
import { cx } from '../lib/cx';
import { ACTION } from './buttonClass';

export interface FilterChip {
  key: string;
  label: string;
  /** Сколько записей оставит чип: на экране числа нет, но при нуле чип выключен. */
  count: number;
  selected: boolean;
  /** Подсказка: что значит слово. */
  hint?: string;
}

export interface FilterChipGroup {
  key: string;
  /** Что выбирает группа, для программы чтения с экрана: «Тон». */
  label: string;
  chips: readonly FilterChip[];
}

/**
 * Один чип; последним и первым в своём ряду он скруглён. `counted` — с числом, тихо после слова.
 * На телефоне виден 40 px, а нажимается 44.
 */
export function Chip(props: {
  chip: FilterChip;
  counted?: boolean;
  onToggle(): void;
}) {
  const { chip } = props;
  return (
    <button
      type="button"
      aria-pressed={chip.selected}
      title={chip.hint}
      disabled={chip.count === 0 && !chip.selected}
      onClick={props.onToggle}
      className={cx(
        ACTION,
        'group/chip relative inline-flex h-10 flex-none items-center rounded-sm bg-mauve-800 px-3.5 whitespace-nowrap text-mauve-200 first:rounded-l-3xl first:pl-4.5 last:rounded-r-3xl last:pr-4.5 enabled:not-aria-pressed:hover:bg-mauve-700 enabled:not-aria-pressed:hover:text-mauve-50 enabled:active:scale-[0.97] disabled:cursor-default disabled:opacity-50 aria-pressed:bg-mauve-100 aria-pressed:font-semibold aria-pressed:text-mauve-950 motion-safe:transition-transform max-lg:after:absolute max-lg:after:inset-x-0 max-lg:after:-inset-y-0.5 tv:h-12 tv:px-4.5 tv:first:pl-5.5 tv:last:pr-5.5',
      )}
    >
      {chip.label}
      {props.counted && (
        <>
          {' '}
          <span className="ml-2 font-medium text-mauve-400 tabular-nums group-aria-pressed/chip:text-mauve-600">
            {chip.count}
          </span>
        </>
      )}
    </button>
  );
}

/**
 * Чипы фильтров. Группа — один фильтр («Тон», «Эпоха»): её чипы стоят в 2 px друг от друга
 * и вместе закруглены; фильтр из одного варианта — отдельная пилюля. Выбранный чип
 * светлый, с тёмным текстом (`aria-pressed`).
 *
 * Чип, который ничего не найдёт (`count` 0), бледнее остальных и не нажимается: ни наведения,
 * ни нажатия, пульт и Tab его обходят. Выбранный нажимается с любым числом, иначе его было
 * бы не снять.
 *
 * Круглые концы 24 px — под чип телевизора (48 px): у обычного, 40 px, браузер ужимает их сам.
 */
export function FilterChips<G extends FilterChipGroup>({
  ref,
  ...props
}: {
  ref?: Ref<HTMLDivElement>;
  /** Что это за ряд, для программы чтения с экрана: «Фильтры». */
  label: string;
  groups: readonly G[];
  onToggle(chip: G['chips'][number]): void;
  className?: string;
  /** `data-scroll-restoration-id` ряда. */
  scrollId?: string;
  /** Что стоит в ряду после чипов: «Сбросить». */
  children?: ReactNode;
}) {
  return (
    <div
      ref={ref}
      role="group"
      aria-label={props.label}
      data-scroll-restoration-id={props.scrollId}
      className={cx('flex flex-wrap items-center gap-2', props.className)}
    >
      {props.groups.map((group) => (
        <div
          key={group.key}
          role="group"
          aria-label={group.label}
          className="inline-flex flex-none gap-0.5"
        >
          {group.chips.map((chip) => (
            <Chip
              key={chip.key}
              chip={chip}
              onToggle={() => props.onToggle(chip)}
            />
          ))}
        </div>
      ))}
      {props.children}
    </div>
  );
}
