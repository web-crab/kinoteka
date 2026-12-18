/**
 * A name in two lines: everything but the last word, then the last word (usually the
 * surname): «Лана / Вачовски», «Д. Б. / Уайсс». One word stays on the first line.
 */
export function nameLines(name: string): [string, string] {
  const words = name.trim().split(/\s+/);
  if (words.length < 2) return [words[0] ?? '', ''];
  const last = words.pop() ?? '';
  return [words.join(' '), last];
}
