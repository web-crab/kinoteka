/**
 * Телевизор любой марки, по строке браузера: другого признака нет. «TV» пишут LG, Samsung, Android
 * TV и почти все остальные, а Fire TV, Sony, Chromecast и Roku — только своё имя.
 */
export const isTv = (userAgent: string) =>
  /TV|\bAFT|BRAVIA|CrKey|Roku/.test(userAgent);
