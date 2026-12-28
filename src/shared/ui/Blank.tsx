import { cx } from '../lib/cx';

/**
 * Полоска на месте строки, которой ещё нет: в высоту строки без двух пикселей сверху и снизу.
 * Ширину задаёт `className`. Мигает тот, кто ставит полоски, разом.
 */
export function Blank(props: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx('block h-[1lh] max-w-full py-0.5', props.className)}
    >
      <span className="block h-full rounded-md bg-mauve-800" />
    </span>
  );
}
