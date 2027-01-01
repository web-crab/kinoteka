/** Заглушка на месте постера или фото: 'film', 'woman'…; undefined — стоит картинка TMDB. */
export const placeholderIn = (box: Element) =>
  box.querySelector<HTMLElement>('img[data-placeholder]')?.dataset.placeholder;
