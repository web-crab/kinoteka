import type { Catalog, Recipe } from './types';

// Ключ Кинопоиска — поле каталога (`kinopoisk` в data.json), как зеркало HDRezka: введённый на
// одном устройстве, он есть на всех, и на телевизоре его не набирать. Репозиторий с данными
// приватный, а сам ключ даёт только 500 запросов в сутки.

/** Ключ из каталога; '' — его нет. */
export const kinopoiskKeyOf = (c: Catalog): string =>
  typeof c.kinopoisk === 'string' ? c.kinopoisk.trim() : '';

/** Кладёт ключ в каталог; пустой убирает его. */
export function setKinopoiskKey(input: string): Recipe {
  const key = input.trim();
  return (c) => {
    if (key) c.kinopoisk = key;
    else delete c.kinopoisk;
  };
}
