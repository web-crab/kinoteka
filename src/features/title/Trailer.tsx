import { useNavigate, useRouter } from '@tanstack/react-router';
import { Play, X } from 'lucide-react';
import { useId, useLayoutEffect, useRef } from 'react';
import { back } from '../../app/overlay';
import type { Media } from '../../shared/domain/types';
import { useTrailer } from '../../shared/title';
import { sheetStack } from '../../shared/ui/layers';

/** YouTube's player without its cookies; it starts at once and stops when it is taken away. */
const playerUrl = (key: string) =>
  `https://www.youtube-nocookie.com/embed/${encodeURIComponent(key)}?autoplay=1&rel=0&playsinline=1&hl=ru`;

/** «Трейлер» beside the score: the trailer over the window, a step of history. */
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
        })
      }
      className="inline-flex h-8 items-center gap-[5px] rounded-full border border-mauve-800 bg-mauve-900 px-3 text-sm font-bold text-mauve-50 hover:bg-mauve-800 active:scale-[0.97] motion-safe:transition-transform"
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
 * A title's trailer over its window: YouTube's player in the middle of the screen and
 * «Закрыть» over it. A step of history: Esc, «Закрыть», a click beside the player and
 * «Назад» close it, and the player goes with it.
 */
export function Trailer(props: { media: Media; id: number }) {
  const trailer = useTrailer(props.media, props.id);
  const router = useRouter();
  const key = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    // The window's Esc waits while a dialog is over it.
    sheetStack.set((stack) => [...stack, key]);
    return () => {
      sheetStack.set((stack) => stack.filter((x) => x !== key));
      if (dialog.open) dialog.close();
    };
  }, [key]);
  return (
    <dialog
      ref={dialogRef}
      aria-label="Трейлер"
      className="sheet items-center! bg-mauve-950/85!"
      onCancel={(e) => {
        e.preventDefault();
        back(router);
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) back(router);
      }}
    >
      {/* As wide as the screen lets a 16:9 player be, the button's row over it. */}
      <div
        style={{ width: 'min(1100px, 100% - 24px, (100dvh - 120px) * 16 / 9)' }}
        className="flex flex-col gap-2.5"
      >
        <button
          type="button"
          aria-label="Закрыть"
          onClick={() => back(router)}
          className="grid size-10 place-items-center self-end rounded-[10px] border border-mauve-800 bg-mauve-950/85 hover:bg-mauve-800 active:scale-[0.97] motion-safe:transition-transform"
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
