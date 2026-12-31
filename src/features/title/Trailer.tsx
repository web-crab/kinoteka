import { Navigate, useNavigate } from '@tanstack/react-router';
import { Play } from 'lucide-react';
import { STAY, TO_PAGE, useClose } from '../../app/pages';
import type { Media } from '../../shared/domain/types';
import { useTrailer } from '../../shared/title';
import { cx } from '../../shared/lib/cx';
import { CHIP } from '../../shared/ui/buttonClass';
import { CloseButton, FADE_IN, Sheet } from './Sheet';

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
          to: '/$media/$id/trailer',
          params: { media: props.media, id: props.id },
          search: true,
          ...STAY,
        })
      }
      className={CHIP}
    >
      <Play
        size="0.95em"
        strokeWidth={2.2}
        aria-hidden="true"
        className="flex-none fill-current text-accent"
      />
      Трейлер
    </button>
  );
}

/**
 * Трейлер поверх страницы: плеер YouTube посередине экрана, «Закрыть» в углу. Шаг истории:
 * Esc, «Закрыть», щелчок мимо плеера и «Назад» закрывают его, и плеер исчезает с ним.
 */
export function Trailer(props: { media: Media; id: number }) {
  const trailer = useTrailer(props.media, props.id);
  const close = useClose();
  // Ответ ещё в пути или трейлера нет: страница под ним остаётся и сама говорит, что не так.
  if (trailer === null) return null;
  if (trailer === '') return <Navigate {...TO_PAGE} />;
  return (
    <Sheet
      label="Трейлер"
      // Поля держат место крестику: щелчок по ним — тоже мимо плеера.
      className={cx('bg-mauve-950/85 pt-16 pb-3', FADE_IN)}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <CloseButton onClick={close} />
      {/* Во весь экран, сколько даёт 16:9 под рядом крестика. */}
      <div
        style={{ width: 'min(100% - 24px, (100dvh - 76px) * 16 / 9)' }}
        className="aspect-video overflow-hidden rounded-xl bg-black"
      >
        <iframe
          title="Трейлер"
          src={playerUrl(trailer)}
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="size-full"
        />
      </div>
    </Sheet>
  );
}
