const TYPE =
  'font-display leading-[1.08] font-bold tracking-[-0.02em] text-mauve-50';

/**
 * Набор и кегль названия фильма, сериала или имени человека: в окне, в карусели главной и на
 * заставке. Имя кино — самое крупное на экране, крупнее логотипа и названий списков. Короткое
 * набрано крупно, длинное держится двух строк; на компьютере кегль растёт с шириной страницы
 * (`PAGE` — контейнер, отсюда `cqi`; у заставки это весь экран), поэтому на телевизоре имя
 * видно с дивана.
 */
export function titleSize(title: string): string {
  if (title.length <= 14) {
    return `${TYPE} text-[28px] lg:text-[clamp(36px,3.6cqi,72px)]`;
  }
  if (title.length <= 28) {
    return `${TYPE} text-2xl lg:text-[clamp(30px,3.2cqi,54px)]`;
  }
  return `${TYPE} text-xl lg:text-[clamp(24px,2.5cqi,42px)]`;
}
