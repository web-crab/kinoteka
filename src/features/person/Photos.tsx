import { usePersonWindow } from '../../shared/tmdb/windowQueries';
import { Viewer, type ViewerKind } from '../title/Stills';

const NO_PHOTOS: readonly string[] = [];

const PHOTOS: ViewerKind = {
  all: 'Фото',
  strip: 'Все фото',
  one: 'Фото',
  prev: 'Предыдущее фото',
  next: 'Следующее фото',
  thumb: 'h-11.25 w-7.5',
  big: (url) => ({
    src: url('h632'),
    srcSet: `${url('h632')} 421w, ${url('original')} 1400w`,
  }),
  // Фото 2:3 во всю высоту: ширина — около двух третей её.
  sizes: () => '(min-aspect-ratio: 2/3) 67vh, 100vw',
  small: 'w185',
};

/**
 * Фото человека поверх его страницы, во весь экран, с фото `n` (от 1): просмотрщик кадров записи.
 */
export function PhotoViewer(props: { id: number; n?: number }) {
  const photos = usePersonWindow(props.id).data?.photos ?? NO_PHOTOS;
  return <Viewer kind={PHOTOS} pictures={photos} n={props.n} />;
}
