import { useNavigate, useRouter } from '@tanstack/react-router';
import { ChevronLeft, ChevronRight, Clapperboard, X } from 'lucide-react';
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useServices } from '../../app/context';
import type { ImageSize } from '../../backend/types';
import { back } from '../../app/overlay';
import type { CatalogSearch } from '../../shared/domain/place';
import type { Media } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { useColumns } from '../../shared/lib/useColumns';
import { useStills } from '../../shared/title';
import { SECTION_HEAD as HEAD } from '../../shared/ui/Block';
import { ICON_BUTTON } from '../../shared/ui/buttonClass';
import { GRID, GRID_SIZES } from '../../shared/ui/grid';
import { useModal } from '../../shared/ui/useModal';
import { NO_PICTURE, TmdbImage } from '../../shared/ui/TmdbImage';
import { ToastViewport } from '../../shared/ui/ToastViewport';
import { CardFrame, PICTURE } from '../catalog/CardFrame';

/** Больше всего колонок у `GRID`: ряд, пока он не измерен. */
const ROW = 5;

/** Ширина картинки в дорожке просмотрщика; `clientWidth` округлён, а шаг прокрутки дробный. */
const step = (track: Element) => track.getBoundingClientRect().width;

const noPicture = <Clapperboard strokeWidth={2.2} className={NO_PICTURE} />;
/**
 * Движение ленты просмотрщика: им едут и яркость меняют миниатюры, у них же время и кривую
 * берёт сдвиг самой ленты.
 */
const GLIDE =
  'motion-safe:transition-[translate,scale,opacity] motion-safe:duration-200 motion-safe:ease-[ease]';

/**
 * Кадры записи внизу её окна: один ряд в сетке карточек, сколько в ней колонок, остальные
 * сосчитаны на последнем. Кадр открывает все поверх окна, во весь экран, на себе.
 */
export function Stills(props: {
  media: Media;
  id: number;
  stills: readonly string[];
}) {
  const { media, id, stills } = props;
  const { backend } = useServices();
  const navigate = useNavigate();
  const [columns, grid] = useColumns();
  const row = columns || ROW;
  if (!stills.length) return null;
  const of = stills.length;
  const open = (n: number) =>
    void navigate({
      to: media === 'tv' ? '/tv/$id/stills' : '/movie/$id/stills',
      params: { id },
      search: (s: CatalogSearch) => ({ ...s, n }),
      state: true,
    });
  return (
    <section aria-label="Кадры" className="relative mt-8">
      <h3 className={HEAD}>Кадры</h3>
      <div ref={grid} className={GRID}>
        {stills.slice(0, row).map((path, i) => (
          <button
            key={path}
            type="button"
            aria-label={`Кадр ${i + 1} из ${of}`}
            onClick={() => open(i + 1)}
            className="group relative block outline-none"
          >
            {/* Как карточка записи. */}
            <CardFrame className="block">
              <span className="relative isolate grid aspect-video place-items-center overflow-hidden rounded-xl bg-mauve-800 text-mauve-400">
                <TmdbImage
                  src={backend.imageUrl(path, 'w300')}
                  srcSet={`${backend.imageUrl(path, 'w300')} 300w, ${backend.imageUrl(path, 'w780')} 780w`}
                  sizes={GRID_SIZES}
                  fallback={noPicture}
                  className={cx(
                    'absolute inset-0 size-full object-cover',
                    PICTURE,
                  )}
                />
                {/* «+15» на последнем: кадры, которым не хватило места. */}
                {i === row - 1 && of > row && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 grid place-items-center bg-mauve-950/70 text-xl font-medium text-mauve-50"
                  >
                    +{of - row}
                  </span>
                )}
              </span>
            </CardFrame>
          </button>
        ))}
      </div>
    </section>
  );
}

/**
 * 30 % экрана сбоку: щелчок там — кадр раньше или позже. На телефоне вместо этого листают
 * пальцем: касание сбоку кадры не двигало бы. Ширина, тень и тёмный ореол стрелки — в style.
 */
function Side(props: { label: string; next?: boolean; onClick(): void }) {
  const Icon = props.next ? ChevronRight : ChevronLeft;
  return (
    <button
      type="button"
      aria-label={props.label}
      onClick={props.onClick}
      style={{ width: '30%' }}
      className={cx(
        'group absolute flex items-center px-3 max-[480px]:hidden',
        // inset-0 с шириной встаёт слева.
        props.next ? 'top-0 right-0 bottom-0' : 'inset-0',
      )}
    >
      {/* Под указателем край темнеет, а стрелка, до того полупрозрачная, проступает: щелчок
          там листает кадр. */}
      <span
        aria-hidden="true"
        style={{
          backgroundImage: `linear-gradient(to ${props.next ? 'left' : 'right'}, color-mix(in srgb, var(--color-mauve-950) 70%, transparent), transparent)`,
        }}
        className="absolute inset-0 opacity-0 group-hover:opacity-100"
      />
      {/* Просто стрелка; мягкий тёмный ореол — чтобы её было видно на светлом кадре. */}
      <span
        aria-hidden="true"
        style={{ filter: 'drop-shadow(0 1px 3px rgb(0 0 0 / 0.6))' }}
        className={cx(
          'relative text-mauve-50 opacity-60 group-hover:opacity-100',
          props.next && 'ml-auto',
        )}
      >
        <Icon size={32} strokeWidth={2.2} />
      </span>
    </button>
  );
}

/** Как просмотрщик называет свои картинки и как их рисует. */
export interface ViewerKind {
  /** Диалог: «Кадры». */
  all: string;
  /** Лента: «Все кадры». */
  strip: string;
  /** Одна из них: «Кадр». */
  one: string;
  prev: string;
  next: string;
  /** Размер миниатюры в ленте, классами. */
  thumb: string;
  /** Адреса большой картинки и той, что в ленте. */
  big(url: (size: ImageSize) => string): {
    src: string;
    srcSet: string;
  };
  /** Ширина большой картинки (`sizes`): её спрашивают один раз, при открытии. */
  sizes(): string;
  small: ImageSize;
}

const FRAMES: ViewerKind = {
  all: 'Кадры',
  strip: 'Все кадры',
  one: 'Кадр',
  prev: 'Предыдущий кадр',
  next: 'Следующий кадр',
  thumb: 'h-9.5 w-14',
  big: (url) => ({
    src: url('w1280'),
    // w1920 — экранам, где кадр шире 1280 точек: телевизору и почти всем компьютерам.
    // Оригинал (до 3840 px) занял бы вчетверо больше памяти, а на телевизоре от w1920 не
    // отличается.
    srcSet: `${url('w780')} 780w, ${url('w1280')} 1280w, ${url('w1920')} 1920w`,
  }),
  // Кадр 16:9 ограничен и высотой: под ним лента, 62 px. Минус 4 % — чтобы большой телефон
  // (до 1320 точек) не брал w1920 вдвое тяжелее ради незаметной разницы.
  sizes: () => {
    const width = Math.min(innerWidth, ((innerHeight - 62) * 16) / 9);
    return `${Math.round(width * 0.96)}px`;
  },
  small: 'w300',
};

/** Кадры записи поверх её окна. */
export function StillViewer(props: { media: Media; id: number; n: number }) {
  const stills = useStills(props.media, props.id);
  return <Viewer kind={FRAMES} pictures={stills} n={props.n} />;
}

/**
 * Картинки поверх окна, во весь экран, с картинки `n` (от 1): шаг истории, поэтому Esc,
 * «Закрыть», «Назад» браузера и пульта закрывают их. Между ними ходят ← и → (клавиши и по
 * 30 % экрана с боков), на телефоне — палец. Картинка переключается сразу, без анимации;
 * движется только лента миниатюр. Кадры записи, фото человека.
 */
export function Viewer(props: {
  kind: ViewerKind;
  pictures: readonly string[];
  n: number;
}) {
  const { backend } = useServices();
  const router = useRouter();
  const { kind, pictures: stills } = props;
  const of = stills.length;
  const [dialogRef, key] = useModal();
  const trackRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const placedRef = useRef(false);
  const [want, setWant] = useState(props.n - 1);
  // Пока просмотр открыт, размер не меняется. Иначе при повороте телефона или расширении окна
  // Chrome заново загружал бы все открытые кадры, а о неудаче не сообщал: события `error` тогда
  // нет, и вместо запасной картинки остался бы битый значок.
  const [sizes] = useState(kind.sizes);
  const at = Math.max(0, Math.min(want, of - 1));

  /** Картинка ленты: она же стоит под большой, пока та грузится. */
  const small = (path: string) => {
    const src = backend.imageUrl(path, kind.small);
    return { src, srcSet: `${src} 300w`, sizes: '72px' };
  };

  /** К кадру n, сразу. */
  const scrollTo = (n: number) => {
    const track = trackRef.current;
    track?.scrollTo({ left: n * step(track), behavior: 'instant' });
  };

  // Первый кадр — сразу, как только кадры есть.
  const place = useEffectEvent(() => scrollTo(at));
  useLayoutEffect(() => {
    if (of) place();
  }, [of]);

  // Лента держит открытый кадр посередине, пока ей есть куда листаться: прокручена она сразу, а
  // на глазах доезжает сдвигом. Плавная прокрутка браузера шла бы вразнобой с миниатюрами.
  // Фокус, если он на ленте, идёт за открытым: иначе он мог бы уехать с экрана.
  useLayoutEffect(() => {
    const strip = stripRef.current;
    const line = strip?.firstElementChild;
    const thumb = strip?.querySelector<HTMLElement>('[aria-current]');
    if (!strip || !line || !thumb) return;
    // Прошлый сдвиг мог не доехать: новый начинается с того места, где лента сейчас, и заменяет
    // его. Снять его надо до прокрутки: сдвинутая вправо, лента листалась бы дальше своего конца.
    const rest = parseFloat(getComputedStyle(line).translate) || 0;
    if (rest) for (const last of line.getAnimations()) last.cancel();
    const before = strip.scrollLeft;
    const left =
      thumb.offsetLeft + thumb.offsetWidth / 2 - strip.clientWidth / 2;
    strip.scrollTo({ left, behavior: 'instant' });
    const from = strip.scrollLeft - before + rest;
    if (placedRef.current && from) {
      // У тех, кто просил меньше движения, время здесь 0: лента просто на месте.
      const glide = getComputedStyle(thumb);
      line.animate([{ translate: `${from}px` }, { translate: '0px' }], {
        duration: parseFloat(glide.transitionDuration) * 1000,
        easing: glide.transitionTimingFunction,
      });
    }
    placedRef.current = true;
    if (strip.contains(document.activeElement))
      thumb.focus({ preventScroll: true });
  }, [at, of]);

  const go = (n: number) => {
    if (n < 0 || n >= of) return;
    setWant(n);
    scrollTo(n);
  };

  // Стрелки пульта тоже: они листают кадр, а не двигают фокус.
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    go(at + (e.key === 'ArrowLeft' ? -1 : 1));
  });
  useEffect(() => {
    const keys = (e: KeyboardEvent) => onKey(e);
    document.addEventListener('keydown', keys);
    return () => document.removeEventListener('keydown', keys);
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-label={kind.all}
      className="sheet bg-mauve-950"
      onCancel={(e) => {
        e.preventDefault();
        back(router);
      }}
    >
      {/* Кадр над лентой всех; лента — выше полосы телефона без кнопки «Домой». */}
      <div className="flex size-full flex-col pb-[env(safe-area-inset-bottom)]">
        {/* Со скрытым переполнением кадр уступает ленте место. */}
        <div className="relative flex-1 overflow-hidden">
          <div
            ref={trackRef}
            // Кадр, на котором остановился палец.
            onScroll={(e) => {
              const n = e.currentTarget.scrollLeft / step(e.currentTarget);
              const rest = Math.round(n);
              if (Math.abs(n - rest) > 0.02) return;
              setWant(rest);
            }}
            className="flex size-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] *:snap-start"
          >
            {stills.map((path) => {
              const big = {
                ...kind.big((size) => backend.imageUrl(path, size)),
                sizes,
              };
              const fit = 'size-full object-contain';
              return (
                <div
                  key={path}
                  className="grid size-full flex-none grid-rows-[minmax(0,1fr)] place-items-center text-mauve-400 *:[grid-area:1/1]"
                >
                  {/* Заранее загружены только соседние большие картинки: по щелчку на дальней
                      миниатюре экран на миг пустел. */}
                  <TmdbImage {...small(path)} fallback={null} className={fit} />
                  {/* Не загрузилась — то же место занимает `src`: его размер есть в
                      документации TMDB, а w1920 из набора нет, и он может пропасть. */}
                  <TmdbImage
                    {...big}
                    fallback={
                      <TmdbImage
                        {...big}
                        srcSet={big.src}
                        fallback={noPicture}
                        className={fit}
                      />
                    }
                    className={fit}
                  />
                </div>
              );
            })}
          </div>
          {/* Верхний ряд лежит под боками, «Закрыть» — над ними. */}
          <div className="absolute inset-x-0 top-0 flex items-center px-4 pt-3">
            {of > 0 && (
              <span className="rounded-full bg-mauve-950/70 px-3 py-1 text-sm font-semibold text-mauve-100 tabular-nums">
                {at + 1} / {of}
              </span>
            )}
            <button
              type="button"
              aria-label="Закрыть"
              onClick={() => back(router)}
              className={cx('relative z-[3] ml-auto', ICON_BUTTON)}
            >
              <X size={18} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </div>
          {at > 0 && <Side label={kind.prev} onClick={() => go(at - 1)} />}
          {at < of - 1 && (
            <Side label={kind.next} next onClick={() => go(at + 1)} />
          )}
        </div>
        {/* Ребёнок flex с автоотступами: посередине, пока лента помещается, с начала, когда
            она листается. Не сжимается: иначе у последней миниатюры пропало бы поле справа.
            Поля и `relative` — у него: пока он едет, место миниатюр считается от него, и с
            полями у самой ленты середина сбивалась бы на поле. */}
        <div
          ref={stripRef}
          role="group"
          aria-label={kind.strip}
          className="flex flex-none overflow-x-auto py-3 [scrollbar-width:none]"
        >
          <div className="relative mx-auto flex flex-none gap-1 px-4">
            {stills.map((path, i) => (
              <button
                key={path}
                type="button"
                aria-label={`${kind.one} ${i + 1} из ${of}`}
                aria-current={i === at || undefined}
                // По Tab доступен только открытый: по ленте ходят стрелки.
                tabIndex={i === at ? 0 : -1}
                onClick={() => go(i)}
                // Линза: соседи отступают на половину прироста открытого (14 %) и ещё на 2 px.
                // Рамки фокуса нет: он всегда на открытом, а его видно и так.
                className={cx(
                  'group relative grid flex-none place-items-center overflow-hidden rounded-md text-mauve-400 outline-none',
                  GLIDE,
                  kind.thumb,
                  i < at && '-translate-x-[calc(14%+2px)]',
                  i === at && 'scale-128',
                  i > at && 'translate-x-[calc(14%+2px)]',
                )}
              >
                <TmdbImage
                  {...small(path)}
                  fallback={noPicture}
                  className={cx(
                    'absolute inset-0 size-full object-cover',
                    GLIDE,
                    i !== at && 'opacity-50 group-hover:opacity-100',
                  )}
                />
                {/* Волосная линия, вдвое ярче, чем у карточки: тёмный кадр не сливается с фоном. */}
                {i === at && (
                  <span className="pointer-events-none absolute inset-0 rounded-md ring-1 ring-mauve-50/16 ring-inset" />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
      {/* Верхний слой: пока кадры открыты, сообщения видны здесь. */}
      <ToastViewport sheetId={key} />
    </dialog>
  );
}
