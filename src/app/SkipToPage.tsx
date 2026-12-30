/** Первая карточка открытой страницы, а где вкладок типа нет — первая ссылка или кнопка. */
function toPage() {
  const main = document.querySelector('main:not(.kept-under *)');
  const first =
    main?.querySelector<HTMLElement>('[role=tabpanel] a') ??
    main?.querySelector<HTMLElement>('a, button:enabled');
  first?.focus();
}

/**
 * Первая остановка Tab, видна только в фокусе: мимо левой колонки и шапки списка, до первой
 * карточки там больше тридцати остановок.
 */
export function SkipToPage() {
  return (
    <button
      type="button"
      onClick={toPage}
      className="sr-only rounded-xl bg-mauve-100 text-[15px] font-semibold text-mauve-950 focus:not-sr-only focus:px-4 focus:py-2.5 focus:fixed focus:top-3 focus:left-3 focus:z-20"
    >
      К содержанию
    </button>
  );
}
