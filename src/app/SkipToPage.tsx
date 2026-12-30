/** Первая карточка открытой страницы, а где вкладок типа нет — первая ссылка или кнопка. */
function toPage() {
  const main = [...document.querySelectorAll('main')].find(
    (el) => !el.closest('.kept-under'),
  );
  main
    ?.querySelector<HTMLElement>(
      main.querySelector('[role=tabpanel] a')
        ? '[role=tabpanel] a'
        : 'a, button:enabled',
    )
    ?.focus();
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
      className="sr-only rounded-xl bg-mauve-100 font-semibold text-mauve-950 focus:not-sr-only focus:px-4! focus:py-2.5! focus:fixed focus:top-3 focus:left-3 focus:z-20"
    >
      К содержанию
    </button>
  );
}
