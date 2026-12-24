import { expect } from 'vitest';

/** Заглушка на месте постера или фото: 'film', 'woman'…; undefined — стоит картинка TMDB. */
export const placeholderIn = (box: Element) =>
  box.querySelector<HTMLElement>('img[data-placeholder]')?.dataset.placeholder;

/** Картинки TMDB нет: вместо неё одна заглушка `of`, без текста. */
export function expectPlaceholder(box: HTMLElement, of: string) {
  expect(box.querySelectorAll('img')).toHaveLength(1);
  expect(placeholderIn(box)).toBe(of);
  expect(box).toHaveTextContent('');
}
