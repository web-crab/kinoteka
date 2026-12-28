import { useLocation, useNavigate } from '@tanstack/react-router';
import { STAY } from '../../app/pages';
import type { Item, Media } from '../../shared/domain/types';
import { usePosters } from '../../shared/title';
import { GRID_SIZES } from '../../shared/ui/grid';
import { Poster } from '../../shared/ui/Poster';
import { PICTURE } from '../catalog/CardFrame';
import { HeadPicture } from './HeadPicture';
import { Viewer } from './Stills';
import { POSTERS } from './viewerKinds';

/** Постер записи в шапке; если их больше одного — кнопка ко всем (шаг истории). */
export function HeadPoster(props: { item: Item }) {
  const { item } = props;
  const posters = usePosters(item.media, item.tmdb, item);
  const navigate = useNavigate();
  return (
    <HeadPicture
      name="Постеры"
      count={posters.length}
      onOpen={() =>
        void navigate({
          to: '/$media/$id/posters',
          params: { media: item.media, id: item.tmdb },
          // С того постера, что в шапке: у записи каталога он бывает не главным у TMDB.
          search: (s: object) => ({
            ...s,
            n: posters.indexOf(item.poster) + 1 || 1,
          }),
          ...STAY,
          // Просмотр собирает тот же список: запись шапки могла уже уйти из каталога.
          state: (s) => ({ ...s, item }),
        })
      }
    >
      <Poster
        item={item}
        sizes={GRID_SIZES}
        testId="title-poster"
        imgClassName={PICTURE}
      />
    </HeadPicture>
  );
}

/** Постеры записи поверх её страницы. */
export function PosterViewer(props: { media: Media; id: number; n?: number }) {
  const item = useLocation({ select: (l) => l.state.item });
  const posters = usePosters(props.media, props.id, item);
  return <Viewer kind={POSTERS} pictures={posters} n={props.n} />;
}
