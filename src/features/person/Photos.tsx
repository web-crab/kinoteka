import { usePersonWindow } from '../../shared/tmdb/windowQueries';
import { Viewer } from '../title/Stills';
import { PHOTOS } from '../title/viewerKinds';

const NO_PHOTOS: readonly string[] = [];

/**
 * Фото человека поверх его страницы, во весь экран, с фото `n` (от 1): просмотрщик кадров записи.
 */
export function PhotoViewer(props: { id: number; n?: number }) {
  const photos = usePersonWindow(props.id).data?.photos ?? NO_PHOTOS;
  return <Viewer kind={PHOTOS} pictures={photos} n={props.n} />;
}
