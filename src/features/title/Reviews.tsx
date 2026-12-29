import { Link, useNavigate } from '@tanstack/react-router';
import {
  MessageSquareText,
  Minus,
  ThumbsDown,
  ThumbsUp,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { STAY, useClose } from '../../app/pages';
import { plural } from '../../shared/domain/titleMeta';
import type { Media } from '../../shared/domain/types';
import { useHasReviews, useReviews, type Review } from '../../shared/reviews';
import { Button } from '../../shared/ui/Button';
import { ICON_BUTTON } from '../../shared/ui/buttonClass';
import { EmptyState } from '../../shared/ui/EmptyState';
import { CHIP } from '../../shared/ui/OutLink';
import { Sheet } from './Sheet';

/** «Рецензии» рядом с трейлером. Кинопоиск спрашивает открытая панель, а не кнопка. */
export function ReviewsButton(props: { media: Media; id: number }) {
  const navigate = useNavigate();
  if (!useHasReviews()) return null;
  return (
    <button
      type="button"
      onClick={() =>
        void navigate({
          to: '/$media/$id/reviews',
          params: { media: props.media, id: props.id },
          search: true,
          ...STAY,
        })
      }
      className={CHIP}
    >
      <MessageSquareText
        size={14}
        strokeWidth={2.2}
        aria-hidden="true"
        className="flex-none text-mauve-400"
      />
      Рецензии
    </button>
  );
}

const TONES: Record<
  NonNullable<Review['tone']>,
  { name: string; icon: LucideIcon }
> = {
  good: { name: 'Хвалит', icon: ThumbsUp },
  bad: { name: 'Ругает', icon: ThumbsDown },
  even: { name: 'Нейтрально', icon: Minus },
};

/** Длиннее этого, в знаках, рецензия показана началом: строк восемь на компьютере. */
const LONG = 420;

function ReviewCard(props: { review: Review }) {
  const { tone, title, text, author, date, useful, votes } = props.review;
  const [open, setOpen] = useState(false);
  const mark = tone && TONES[tone];
  const long = text.length > LONG;
  return (
    <article className="border-t border-mauve-800 py-5">
      <div className="flex items-center gap-1.5 text-sm font-medium text-mauve-400">
        {mark && (
          <>
            <mark.icon size={14} strokeWidth={2.2} aria-hidden="true" />
            <span className="text-mauve-200">{mark.name}</span>
          </>
        )}
        {votes > 0 && (
          <span className="ml-auto tabular-nums">
            Полезно: {useful} из {votes}
          </span>
        )}
      </div>
      {title && (
        <h3 className="m-0 mt-2 text-base leading-snug font-semibold text-mauve-50">
          {title}
        </h3>
      )}
      <p
        className={
          long && !open
            ? 'm-0 mt-2 line-clamp-8 text-[15px] leading-relaxed whitespace-pre-line text-mauve-100'
            : 'm-0 mt-2 text-[15px] leading-relaxed whitespace-pre-line text-mauve-100'
        }
      >
        {text}
      </p>
      {long && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="-mx-2 mt-1 h-9 rounded-lg px-2 text-sm font-semibold text-mauve-300 hover:text-mauve-50"
        >
          {open ? 'Свернуть' : 'Читать дальше'}
        </button>
      )}
      <p className="m-0 mt-2 text-sm text-mauve-400">
        {[author, date].filter(Boolean).join(', ')}
      </p>
    </article>
  );
}

/**
 * Рецензии Кинопоиска, выезжают справа поверх страницы: шаг истории, как трейлер. Закрывают их
 * «Назад», Esc, крестик и щелчок мимо.
 */
export function ReviewsPanel(props: { media: Media; id: number }) {
  const { page, list, trouble, more, busy, ask } = useReviews(
    props.media,
    props.id,
  );
  const close = useClose();
  return (
    <Sheet
      label="Рецензии"
      className="justify-end!"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="side-panel flex h-full w-full flex-col bg-mauve-950 sm:max-w-[520px] sm:border-l sm:border-mauve-800">
        <header className="flex flex-none items-center gap-3 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-3 sm:px-6">
          <div className="min-w-0 flex-1">
            <h2 className="m-0 text-xl leading-tight font-semibold text-mauve-50">
              Рецензии
              {page && page.total > 0 && (
                <span className="font-medium text-mauve-500 tabular-nums">
                  {' '}
                  {page.total}
                </span>
              )}
            </h2>
            {page && page.total > 0 && (
              <p className="m-0 mt-1 text-sm text-mauve-400 tabular-nums">
                Кинопоиск: {plural(page.good, 'хвалит', 'хвалят', 'хвалят')},{' '}
                {plural(page.bad, 'ругает', 'ругают', 'ругают')}
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label="Закрыть"
            onClick={close}
            className={ICON_BUTTON}
          >
            <X size={18} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-[max(24px,env(safe-area-inset-bottom))] sm:px-6">
          {list.map((review) => (
            <ReviewCard key={review.id} review={review} />
          ))}
          {trouble === 'noKey' ? (
            <EmptyState title="Нужен ключ Кинопоиска">
              Добавьте его <Link to="/settings">в настройках</Link>.
            </EmptyState>
          ) : trouble ? (
            <div className="flex flex-col items-start gap-3 border-t border-mauve-800 py-5">
              <p className="m-0 text-[15px] text-mauve-300">
                {trouble.message}
              </p>
              <Button variant="ghost" aria-busy={busy} onClick={ask}>
                Повторить
              </Button>
            </div>
          ) : !page ? (
            <p role="status" className="m-0 py-5 text-[15px] text-mauve-400">
              Спрашиваем Кинопоиск…
            </p>
          ) : more ? (
            <Button
              variant="ghost"
              className="w-full"
              aria-busy={busy}
              onClick={ask}
            >
              Ещё
            </Button>
          ) : (
            list.length === 0 && (
              <EmptyState title="Рецензий нет">
                На Кинопоиске об этом пока не писали.
              </EmptyState>
            )
          )}
        </div>
      </div>
    </Sheet>
  );
}
