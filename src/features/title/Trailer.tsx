import { useNavigate } from '@tanstack/react-router';
import { Play, X } from 'lucide-react';
import { useClose } from '../../app/pages';
import type { Media } from '../../shared/domain/types';
import { useTrailer } from '../../shared/title';
import { CHIP } from '../../shared/ui/OutLink';
import { useModal } from '../../shared/ui/useModal';
import { cx } from '../../shared/lib/cx';
import { ICON_BUTTON } from '../../shared/ui/buttonClass';

/** Плеер YouTube без его cookie; начинает сразу и умолкает, когда его убирают. */
const playerUrl = (key: string) =>
  `https://www.youtube-nocookie.com/embed/${encodeURIComponent(key)}?autoplay=1&rel=0&playsinline=1&hl=ru`;

/** «Трейлер» рядом с оценкой: трейлер поверх страницы, шаг истории. */
export function TrailerButton(props: { media: Media; id: number }) {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() =>
        void navigate({
          to: props.media === 'tv' ? '/tv/$id/trailer' : '/movie/$id/trailer',
          params: { id: props.id },
          search: true,
          state: true,
          resetScroll: false,
        })
      }
      className={CHIP}
    >
      <Play
        size={13}
        strokeWidth={2.2}
        aria-hidden="true"
        className="flex-none fill-current text-accent"
      />
      Трейлер
    </button>
  );
}

/**
 * Трейлер поверх страницы: плеер YouTube посередине экрана, над ним «Закрыть». Шаг истории:
 * Esc, «Закрыть», щелчок мимо плеера и «Назад» закрывают его, и плеер исчезает с ним.
 */
export function Trailer(props: { media: Media; id: number }) {
  const trailer = useTrailer(props.media, props.id);
  const close = useClose();
  const [dialogRef] = useModal();
  return (
    <dialog
      ref={dialogRef}
      aria-label="Трейлер"
      className="sheet items-center! bg-mauve-950/85!"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      {/* Шириной, какую экран даёт плееру 16:9, с рядом кнопки над ним. */}
      <div
        style={{ width: 'min(1100px, 100% - 24px, (100dvh - 120px) * 16 / 9)' }}
        className="flex flex-col gap-2.5"
      >
        <button
          type="button"
          aria-label="Закрыть"
          onClick={close}
          className={cx('self-end', ICON_BUTTON)}
        >
          <X size={18} strokeWidth={2.2} aria-hidden="true" />
        </button>
        <div
          style={{ aspectRatio: '16 / 9' }}
          className="overflow-hidden rounded-xl bg-black"
        >
          {trailer && (
            <iframe
              title="Трейлер"
              src={playerUrl(trailer)}
              allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              className="size-full border-0"
            />
          )}
        </div>
      </div>
    </dialog>
  );
}
