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
