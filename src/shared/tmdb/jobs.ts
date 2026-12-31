// Работы TMDB, строкой целиком: одно место для создателей фильма (`window.ts`, `writers.ts`) и
// вкладок человека (`person.ts`). Не отделы TMDB: в Writing ещё и раскадровка, песни и вся
// группа, придумавшая сюжет мультфильма, до тридцати человек.

/** «Series Director» — режиссёр аниме. */
export const DIRECTING = ['Director', 'Series Director'];
/** Сам сценарий. */
export const SCRIPT = ['Screenplay', 'Writer', 'Teleplay', 'Scenario Writer'];
/** Главный сценарист аниме, записан за весь сезон. */
export const HEAD = ['Series Composition'];
/** Книга, по которой снято. */
export const BOOK = ['Novel', 'Book'];
/** Музыка: по ней композитора отличают от прочих в отделе звука. */
export const MUSIC = ['Original Music Composer', 'Music'];
