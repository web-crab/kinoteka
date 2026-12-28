import type { ImageSize } from '../../backend/types';

/** Как просмотрщик (`Viewer`) называет свои картинки и как их рисует. */
export interface ViewerKind {
  /** Диалог: «Кадры». */
  all: string;
  /** Лента: «Все кадры». */
  strip: string;
  /** Одна из них: «Кадр». */
  one: string;
  prev: string;
  next: string;
  /** Размер миниатюры в ленте, классами. */
  thumb: string;
  /** Адреса большой картинки и той, что в ленте. */
  big(url: (size: ImageSize) => string): {
    src: string;
    srcSet: string;
  };
  /** Ширина большой картинки (`sizes`): её спрашивают один раз, при открытии. */
  sizes(): string;
  small: ImageSize;
}

export const FRAMES: ViewerKind = {
  all: 'Кадры',
  strip: 'Все кадры',
  one: 'Кадр',
  prev: 'Предыдущий кадр',
  next: 'Следующий кадр',
  thumb: 'h-9.5 w-14',
  big: (url) => ({
    src: url('w1280'),
    // w1920 — экранам, где кадр шире 1280 точек: телевизору и почти всем компьютерам.
    // Оригинал (до 3840 px) занял бы вчетверо больше памяти, а на телевизоре от w1920 не
    // отличается.
    srcSet: `${url('w780')} 780w, ${url('w1280')} 1280w, ${url('w1920')} 1920w`,
  }),
  // Кадр 16:9 ограничен и высотой: под ним лента, 62 px. Минус 4 % — чтобы большой телефон
  // (до 1320 точек) не брал w1920 вдвое тяжелее ради незаметной разницы.
  sizes: () => {
    const width = Math.min(innerWidth, ((innerHeight - 62) * 16) / 9);
    return `${Math.round(width * 0.96)}px`;
  },
  small: 'w300',
};

/** Фото и постер, 2:3: большая картинка — во всю высоту, ширина — около двух третей её. */
const UPRIGHT = {
  thumb: 'h-11.25 w-7.5',
  sizes: () => '(min-aspect-ratio: 2/3) 67vh, 100vw',
  small: 'w185',
} satisfies Partial<ViewerKind>;

export const PHOTOS: ViewerKind = {
  ...UPRIGHT,
  all: 'Фото',
  strip: 'Все фото',
  one: 'Фото',
  prev: 'Предыдущее фото',
  next: 'Следующее фото',
  big: (url) => ({
    src: url('h632'),
    srcSet: `${url('h632')} 421w, ${url('original')} 1400w`,
  }),
};

export const POSTERS: ViewerKind = {
  ...UPRIGHT,
  all: 'Постеры',
  strip: 'Все постеры',
  one: 'Постер',
  prev: 'Предыдущий постер',
  next: 'Следующий постер',
  big: (url) => ({
    src: url('w780'),
    srcSet: `${url('w780')} 780w, ${url('w1280')} 1280w`,
  }),
};
