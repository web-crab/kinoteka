import { usePhotos } from '../../shared/person';
import { Viewer } from '../title/Stills';
import { PHOTOS } from '../title/viewerKinds';

/**
 * Фото человека поверх его страницы, во весь экран, с фото `n` (от 1): просмотрщик кадров записи.
 */
export function PhotoViewer(props: { id: number; n?: number }) {
  return <Viewer kind={PHOTOS} pictures={usePhotos(props.id)} n={props.n} />;
}
