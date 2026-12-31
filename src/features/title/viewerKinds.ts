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
  thumb: 'h-10 w-14 tv:h-14 tv:w-20',
  big: (url) => ({
    src: url('w1280'),
    // w1920 — экранам, где кадр шире 1280 точек: телевизору и почти всем компьютерам.
    // Оригинал (до 3840 px) занял бы вчетверо больше памяти, а на телевизоре от w1920 не
    // отличается.
    srcSet: `${url('w780')} 780w, ${url('w1280')} 1280w, ${url('w1920')} 1920w`,
  }),
  // Кадр 16:9 ограничен и высотой: под ним лента, 64 px. Минус 4 % — чтобы большой телефон
  // (до 1320 точек) не брал w1920 вдвое тяжелее ради незаметной разницы.
  sizes: () => {
    const width = Math.min(innerWidth, ((innerHeight - 64) * 16) / 9);
    return `${Math.round(width * 0.96)}px`;
  },
  small: 'w300',
};

export const PHOTOS: ViewerKind = {
  all: 'Фото',
  strip: 'Все фото',
  one: 'Фото',
  prev: 'Предыдущее фото',
  next: 'Следующее фото',
  thumb: 'h-12 w-8 tv:h-15 tv:w-10',
  big: (url) => ({
    src: url('h632'),
    srcSet: `${url('h632')} 421w, ${url('original')} 1400w`,
  }),
  // Фото 2:3 во всю высоту: ширина — около двух третей её.
  sizes: () => '(min-aspect-ratio: 2/3) 67vh, 100vw',
  small: 'w185',
};
