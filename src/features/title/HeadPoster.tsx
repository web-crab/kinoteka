import { useNavigate } from '@tanstack/react-router';
import { X } from 'lucide-react';
import { useServices } from '../../app/context';
import { STAY, useClose, useHanded } from '../../app/pages';
import type { ImageSize } from '../../backend/types';
import type { Item, Media } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { usePosterItem } from '../../shared/title';
import { ICON_BUTTON } from '../../shared/ui/buttonClass';
import { GRID_SIZES } from '../../shared/ui/grid';
import { Poster } from '../../shared/ui/Poster';
import { TmdbImage } from '../../shared/ui/TmdbImage';
import { ToastViewport } from '../../shared/ui/ToastViewport';
import { useModal } from '../../shared/ui/useModal';
import { PICTURE } from '../catalog/CardFrame';
import { HeadPicture } from './HeadPicture';

/** Постер записи в шапке; нажатие открывает его во весь экран (шаг истории). */
export function HeadPoster(props: { item: Item }) {
  const { item } = props;
  const navigate = useNavigate();
  return (
    <HeadPicture
      label="Постер во весь экран"
      disabled={!item.poster}
      onOpen={() =>
        void navigate({
          to: '/$media/$id/poster',
          params: { media: item.media, id: item.tmdb },
          search: true,
          ...STAY,
          // Открыть тот же постер: запись шапки могла уже уйти из каталога.
          state: (s) => ({ ...s, item }),
        })
      }
    >
      <Poster
        item={item}
        sizes={GRID_SIZES}
        eager
        testId="title-poster"
        imgClassName={PICTURE}
      />
    </HeadPicture>
  );
}

/**
 * Постер поверх страницы, во всю высоту экрана (на телефоне — ширину). Шаг истории: Esc,
 * «Закрыть», щелчок где угодно и «Назад» закрывают его.
 */
export function PosterViewer(props: { media: Media; id: number }) {
  const { backend } = useServices();
  const item = usePosterItem(props.media, props.id, useHanded().item);
  const close = useClose();
  const [dialogRef, key] = useModal();
  const url = (size: ImageSize) => backend.imageUrl(item?.poster ?? '', size);
  return (
    <dialog
      ref={dialogRef}
      aria-label="Постер"
      className="sheet cursor-zoom-out bg-mauve-950"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      // «Закрыть» — тоже отсюда. Второй щелчок двойного по постеру шапки приходится уже сюда:
      // постер мелькнул бы и закрылся.
      onClick={(e) => {
        if (e.detail < 2) close();
      }}
    >
      {item && (
        <div
          style={{ width: 'min(100%, 100dvh * 2 / 3)' }}
          className="relative"
        >
          {/* Снизу та же картинка, что в шапке: она уже загружена и видна сразу, пока большая
              в пути или если та не пришла. */}
          <Poster
            item={item}
            sizes={GRID_SIZES}
            eager
            className="rounded-none!"
          />
          {item.poster && (
            <TmdbImage
              src={url('w780')}
              // Оригинал у TMDB почти всегда 2000×3000: он — экранам с плотными пикселями.
              srcSet={`${url('w780')} 780w, ${url('w1280')} 1280w, ${url('original')} 2000w`}
              sizes="(min-aspect-ratio: 2/3) 67vh, 100vw"
              eager
              fallback={null}
              className="absolute inset-0 size-full object-cover"
            />
          )}
        </div>
      )}
      <button
        type="button"
        aria-label="Закрыть"
        className={cx('absolute top-3 right-4', ICON_BUTTON)}
      >
        <X size={18} strokeWidth={2.2} aria-hidden="true" />
      </button>
      {/* Верхний слой: пока постер открыт, сообщения видны здесь. */}
      <ToastViewport sheetId={key} />
    </dialog>
  );
}
