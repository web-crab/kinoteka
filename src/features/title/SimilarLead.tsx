import { Star } from 'lucide-react';
import { useState } from 'react';
import { useServices } from '../../app/context';
import { TitleLink } from '../../app/PageLinks';
import type { Card } from '../../shared/domain/card';
import { statusInfo } from '../../shared/domain/labels';
import { cx } from '../../shared/lib/cx';
import { Button } from '../../shared/ui/Button';
import { buttonClass } from '../../shared/ui/buttonClass';
import { StatusIcon } from '../../shared/ui/StatusIcon';
import { titleSize } from '../../shared/ui/titleSize';
import { TmdbImage } from '../../shared/ui/TmdbImage';
import { GOOD } from '../catalog/PosterInfo';
import { removeLater } from '../catalog/removeLater';
import { useLater } from '../catalog/useLater';

/** Плашка баннера и место слов и кадра на ней: скелет держит те же. */
const PLATE = 'mb-6 rounded-2xl lg:mb-7';
const LAYOUT =
  'flex flex-col-reverse gap-4 p-3 pb-4 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-center lg:gap-10 lg:p-4 lg:pl-9';

/** На телефоне кнопки делят ряд поровну. */
const BUTTON = 'max-lg:flex-1 max-lg:px-3';

/**
 * «Напотом». Нажатая того же цвета, меняются слова и значок: синяя спорила бы с цветом
 * кадра (решение пользователя 28.12.2026). На записи с тегами второе нажатие спрашивает, и
 * убирает третье. В другом списке — его имя, уже не кнопка.
 */
function Later({ card }: { card: Card }) {
  const services = useServices();
  const [asking, setAsking] = useState(false);
  const { saved, toggle } = useLater(card, () => setAsking(true));
  const { status } = card;
  if (status && status !== 'later') {
    return (
      <span
        className={cx(
          'inline-flex h-11 items-center justify-center gap-2 px-2 font-semibold text-mauve-50',
          BUTTON,
        )}
      >
        <StatusIcon status={status} size={18} solid />
        {statusInfo(status).name}
      </span>
    );
  }
  const question = asking && saved;
  return (
    <Button
      variant="veil"
      aria-pressed={saved}
      onBlur={() => setAsking(false)}
      onClick={() => {
        if (!question) return void toggle();
        setAsking(false);
        removeLater(services, card.item);
      }}
      className={cx('pointer-events-auto', BUTTON)}
    >
      {!question && <StatusIcon status="later" size={18} solid={saved} />}
      {question ? 'Убрать с тегами?' : saved ? 'В «Напотом»' : 'Напотом'}
    </Button>
  );
}

/**
 * Лучшее из похожего баннером над списком, от фильтров не зависит. Вид «Цвет кадра» (выбор
 * пользователя 28.12.2026): фон — тот же кадр, размытый и притушенный до 35 %, резкий стоит
 * рядом целиком. Ссылка — весь баннер: под указателем и с фокусом внутри кадр ближе, его свет
 * на фоне ярче. Жанра и места в топе нет: жанр
 * у похожего почти всегда тот же, а место повторяет оценку.
 */
export function SimilarLead(props: {
  card: Card;
  backdrop: string;
  about: string;
}) {
  const { card, backdrop, about } = props;
  const { item, rating } = card;
  const { backend } = useServices();
  const src = (size: 'w300' | 'w780' | 'w1280') =>
    backend.imageUrl(backdrop, size);
  return (
    <section
      aria-label={item.title}
      className={cx('lead relative overflow-hidden', PLATE)}
    >
      {/* Запас по краям: у края размытие смешалось бы с пустотой и посветлело. */}
      <div
        aria-hidden="true"
        className="absolute -inset-16 blur-3xl brightness-60 saturate-[1.35]"
      >
        <TmdbImage
          src={src('w300')}
          srcSet={`${src('w300')} 300w`}
          sizes="300px"
          fallback={null}
          className="size-full object-cover"
        />
      </div>
      {/* 60 % под ней дают 35 %. Кадр «зажигается», когда она светлеет (index.css): гаснет
          непрозрачность, а размытие второй раз не считается. */}
      <div
        aria-hidden="true"
        className="lead-shade absolute inset-0 bg-black"
      />
      {/* Ссылка — весь баннер. Она лежит под содержимым, а не вокруг него: кнопку внутрь ссылки
          класть нельзя. Содержимое нажатия пропускает, кнопки ловят свои. */}
      <TitleLink
        title={item}
        item={item}
        twin
        className="lead-link absolute inset-0 rounded-2xl"
      >
        {null}
      </TitleLink>
      <div className={cx('pointer-events-none relative', LAYOUT)}>
        <div className="flex min-w-0 flex-col gap-3 max-lg:px-1.5 lg:gap-4 lg:py-3">
          <h3
            className={cx(
              'm-0 line-clamp-2 pb-[0.06em] text-balance break-words',
              titleSize(item.title),
            )}
          >
            {item.title}
          </h3>
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[15px] text-mauve-100 lg:text-base @min-[1400px]:text-lg">
            {rating !== undefined && (
              <span className="inline-flex flex-none items-center gap-1.5 font-semibold text-mauve-50 tabular-nums">
                <Star
                  size="1em"
                  strokeWidth={1}
                  aria-hidden="true"
                  className={cx(
                    'fill-current',
                    rating === null || rating < GOOD
                      ? 'text-mauve-400'
                      : 'text-accent',
                  )}
                />
                {rating === null ? '—' : rating.toFixed(1)}
              </span>
            )}
            {card.years && <span>{card.years}</span>}
            {card.more && <span>{card.more}</span>}
          </div>
          {about && (
            <p className="m-0 line-clamp-3 max-w-[50ch] text-[15px] leading-normal text-mauve-100 lg:line-clamp-4 @min-[1400px]:text-lg @min-[1400px]:leading-normal">
              {about}
            </p>
          )}
          <div className="mt-1 flex gap-2.5 lg:mt-2">
            <TitleLink
              title={item}
              item={item}
              className={buttonClass(
                'light',
                cx('pointer-events-auto', BUTTON),
              )}
            >
              Подробнее
            </TitleLink>
            <Later card={card} />
          </div>
        </div>
        <div className="lead-box relative aspect-video overflow-hidden rounded-xl transition-[scale] duration-200 ease-in-out">
          <TmdbImage
            src={src('w1280')}
            srcSet={`${src('w780')} 780w, ${src('w1280')} 1280w`}
            sizes="(max-width: 1023px) calc(100vw - 56px), calc(54vw - 190px)"
            fallback={null}
            className="lead-frame size-full object-cover"
          />
          <span className="absolute inset-0 rounded-xl ring-1 ring-mauve-50/8 ring-inset" />
        </div>
      </div>
      <span className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-mauve-50/8 ring-inset" />
    </section>
  );
}

const BONE = 'block rounded-md bg-mauve-800';

/** Место баннера, пока список в пути. */
export function LeadSkeleton() {
  return (
    <div className={cx('bg-mauve-900', PLATE, LAYOUT)}>
      <div className="flex flex-col gap-3 max-lg:px-1.5 lg:gap-4">
        <span className={cx(BONE, 'h-8 w-3/4 lg:h-12')} />
        <span className={cx(BONE, 'h-5 w-1/2')} />
        <span className={cx(BONE, 'h-[68px] w-11/12 lg:h-20')} />
        <span className={cx(BONE, 'mt-1 h-11 w-full rounded-xl lg:w-64')} />
      </div>
      <span className={cx(BONE, 'aspect-video rounded-xl')} />
    </div>
  );
}
