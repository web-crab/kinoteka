/** Dev-сервер (`dev` и `dev:real`), но не тесты и не сборка: там инструментов проверки нет. */
export const DEV = import.meta.env.DEV && import.meta.env.MODE !== 'test';
/** Событие кнопки «Скринсейвер» в левой колонке: показать заставку сейчас. */
export const START = 'kt-screensaver';
