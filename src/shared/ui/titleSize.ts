/**
 * Кегль названия фильма, сериала или имени человека: в окне и в карусели главной. Имя кино —
 * самое крупное на экране, крупнее логотипа и названий списков. Короткое набрано крупно,
 * длинное держится двух строк; на компьютере кегль растёт с шириной страницы (`PAGE` —
 * контейнер, отсюда `cqi`), поэтому на телевизоре имя видно с дивана.
 */
export function titleSize(title: string): string {
  if (title.length <= 14) {
    return 'text-[28px] lg:text-[clamp(36px,4.2cqi,72px)]';
  }
  if (title.length <= 28) {
    return 'text-2xl lg:text-[clamp(30px,3.2cqi,54px)]';
  }
  return 'text-xl lg:text-[clamp(24px,2.5cqi,42px)]';
}
