/** Название для сравнения: без диакритики, знаков и артикля. */
export const nameKey = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[&+]/g, ' and ')
    .replace(/(?<=\p{L})\$/gu, 's')
    .replace(/\.{2,}/g, ' ')
    .replace(/['’`.]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/^(the|a|an) (?=.)/, '')
    .replace(/\btheater\b/g, 'theatre')
    .replace(/^mister\b/, 'mr');

/**
 * Своя копия строки. Вырезанный кусок в V8 держит в памяти весь текст, из которого он взят:
 * одно имя из набора IMDb — 64 КБ файла, а у задачи на GitHub всего 2 ГБ.
 */
export const own = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
