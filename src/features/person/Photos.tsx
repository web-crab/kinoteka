import { usePersonWindow } from '../../shared/tmdb/windowQueries';
import { Viewer, type ViewerKind } from '../title/Stills';

const NO_PHOTOS: readonly string[] = [];

const PHOTOS: ViewerKind = {
  all: 'Фото',
  strip: 'Все фото',
  one: 'Фото',
  prev: 'Предыдущее фото',
  next: 'Следующее фото',
  thumb: { height: 'h-14', closed: 'w-7', open: { aspectRatio: '2 / 3' } },
  // A photo stands 2:3 and fills the height: about two thirds of it wide.
  big: (url) => ({
    src: url('h632'),
    srcSet: `${url('h632')} 421w, ${url('original')} 1400w`,
    sizes: '(min-aspect-ratio: 2/3) 67vh, 100vw',
  }),
  small: 'w185',
};

/**
 * A person's photos over the person's window, the whole screen, from photo `n` (from 1):
 * the viewer of a title's frames.
 */
export function PhotoViewer(props: { id: number; n: number }) {
  const photos = usePersonWindow(props.id).data?.photos ?? NO_PHOTOS;
  return <Viewer kind={PHOTOS} pictures={photos} n={props.n} />;
}
