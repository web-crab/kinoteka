import { Navigate, useNavigate } from '@tanstack/react-router';
import { ChevronLeft, ChevronRight, Clapperboard } from 'lucide-react';
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import { useServices } from '../../app/context';
import { STAY, TO_PAGE, useClose } from '../../app/pages';
import type { Media } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { useColumns } from '../../shared/lib/useColumns';
import { useStills } from '../../shared/title';
import { SECTION_HEAD as HEAD } from '../../shared/ui/Block';
import { TAP } from '../../shared/ui/buttonClass';
import { EASE_OUT, PLATE } from '../../shared/ui/plate';
import { GRID, GRID_SIZES } from '../../shared/ui/grid';
import { NO_PICTURE, TmdbImage } from '../../shared/ui/TmdbImage';
import { CardFrame, PICTURE } from '../catalog/CardFrame';
import { CloseButton, FADE_IN, Sheet } from './Sheet';
import { usePull } from './usePull';
import { FRAMES, type ViewerKind } from './viewerKinds';

/** Больше всего колонок у `GRID`: ряд, пока он не измерен. */
const ROW = 5;

/**
 * Ширина картинки в дорожке просмотрщика. `clientWidth` округлён, а шаг прокрутки дробный; размер
 * на экране (`getBoundingClientRect`) меньше, пока кадр тянут вниз (`usePull`).
 */
const step = (track: Element) =>
  Number.parseFloat(getComputedStyle(track).width);

/** Нажали на чёрное вокруг картинки: она вписана в клетку, и поля по краям — тоже её элемент. */
function onBlack({ target, clientX, clientY }: MouseEvent): boolean {
  if (!(target instanceof HTMLImageElement)) return true;
  // Меряем по первой в клетке, малой: большая, пока грузится, своих размеров не знает.
  const { naturalWidth: w, naturalHeight: h } =
    target.parentElement?.querySelector('img') ?? target;
  const box = target.getBoundingClientRect();
  const scale = Math.min(box.width / w, box.height / h);
  return (
    Math.abs(clientX - box.left - box.width / 2) > (w * scale) / 2 ||
    Math.abs(clientY - box.top - box.height / 2) > (h * scale) / 2
  );
}

/** Клетка просмотрщика: малая картинка, большая и значок лежат друг на друге. */
const CELL = '[grid-area:1/1]';
const noPicture = (
  <Clapperboard strokeWidth={2.2} className={cx(NO_PICTURE, CELL)} />
);
/**
 * Движение ленты просмотрщика: им едут и яркость меняют миниатюры, у них же время и кривую
 * берёт сдвиг самой ленты.
 */
const GLIDE =
  'motion-safe:transition-[translate,scale,opacity] motion-safe:duration-200 motion-safe:ease-[ease]';

/**
 * Кадры записи на её странице: один ряд в сетке карточек, сколько в ней колонок, остальные
 * сосчитаны на последнем. Кадр открывает все поверх страницы, во весь экран, на себе.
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
      to: '/$media/$id/stills',
      params: { media, id },
      search: (s: object) => ({ ...s, n }),
      ...STAY,
    });
  return (
    <section aria-label="Кадры" className="relative mt-8">
      <h2 className={HEAD}>Кадры</h2>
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
              <span className="relative isolate grid aspect-video place-items-center overflow-hidden rounded-xl bg-mauve-900 text-mauve-400">
                <TmdbImage
                  src={backend.imageUrl(path, 'w300')}
                  // w500 — телефону, с запасом в подписи, как у постеров (`Poster`): нужно 522 точки.
                  srcSet={`${backend.imageUrl(path, 'w300')} 300w, ${backend.imageUrl(path, 'w500')} 540w, ${backend.imageUrl(path, 'w780')} 780w`}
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
                    className="absolute inset-0 grid place-items-center bg-mauve-950/70 text-xl font-medium text-mauve-50 tv:text-2xl"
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
 * 30 % экрана сбоку: щелчок там — кадр раньше или позже. На телефоне, и лежащем, вместо этого
 * листают пальцем: начатое на боку касание кадры не двигало бы. Ширина, тень и тёмный ореол
 * стрелки — в style. У крайнего кадра (`end`) бок пустой: ещё один щелчок там, где листали, попал
 * бы в чёрное и закрыл просмотр.
 */
function Side(props: {
  label: string;
  next?: boolean;
  end: boolean;
  onClick(): void;
}) {
  const Icon = props.next ? ChevronRight : ChevronLeft;
  const box = cx(
    'absolute max-[480px]:hidden max-lg:pointer-coarse:hidden',
    // inset-0 с шириной встаёт слева.
    props.next ? 'top-0 right-0 bottom-0' : 'inset-0',
  );
  if (props.end)
    return (
      <div style={{ width: '30%' }} className={box} onClick={props.onClick} />
    );
  return (
    <button
      type="button"
      aria-label={props.label}
      onClick={props.onClick}
      style={{ width: '30%' }}
      className={cx('group flex items-center px-3', box)}
    >
      {/* Под указателем край темнеет: щелчок там листает кадр. */}
      <span
        aria-hidden="true"
        style={{
          backgroundImage: `linear-gradient(to ${props.next ? 'left' : 'right'}, color-mix(in srgb, var(--color-mauve-950) 70%, transparent), transparent)`,
        }}
        className="absolute inset-0 opacity-0 group-hover:opacity-100"
      />
      {/* Просто стрелка. Тень двойная: узкая обводит её на белом кадре, широкая отделяет от
          пёстрого. */}
      <span
        aria-hidden="true"
        style={{
          filter:
            'drop-shadow(0 0 1px rgb(0 0 0 / 0.9)) drop-shadow(0 1px 4px rgb(0 0 0 / 0.6))',
        }}
        className={cx(
          'relative text-mauve-50 group-active:scale-[0.94] motion-safe:transition-transform',
          props.next && 'ml-auto',
        )}
      >
        <Icon size={32} strokeWidth={2.2} />
      </span>
    </button>
  );
}

/** Кадры записи поверх её страницы. */
export function StillViewer(props: { media: Media; id: number; n?: number }) {
  const stills = useStills(props.media, props.id);
  return <Viewer kind={FRAMES} pictures={stills} n={props.n} />;
}

/**
 * Картинки поверх страницы; показывать нечего — остаётся она сама и говорит почему. Ответ ещё в
 * пути — тоже она: просмотр без картинок закрывал бы её чёрным.
 */
export function Viewer(props: {
  kind: ViewerKind;
  /** null — ответ ещё в пути. */
  pictures: readonly string[] | null;
  n?: number;
}) {
  const { pictures } = props;
  if (!pictures) return null;
  if (!pictures.length) return <Navigate {...TO_PAGE} />;
  return <Pictures {...props} pictures={pictures} />;
}

/**
 * Картинки поверх страницы, во весь экран, с картинки `n` (от 1): шаг истории, поэтому Esc,
 * «Закрыть», «Назад» браузера и пульта закрывают их. Между ними ходят ← и → (клавиши и по
 * 30 % экрана с боков), на телефоне — палец. Картинка переключается сразу, без анимации;
 * движется только лента миниатюр. Кадры записи, фото человека.
 */
function Pictures(props: {
  kind: ViewerKind;
  pictures: readonly string[];
  n?: number;
}) {
  const { backend } = useServices();
  const close = useClose();
  const { kind, pictures: stills } = props;
  const of = stills.length;
  const stripRef = useRef<HTMLDivElement>(null);
  const placedRef = useRef(false);
  const { track: trackRef, back } = usePull(close);
  const [want, setWant] = useState((props.n ?? 1) - 1);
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

  // Первый кадр — сразу, как только кадры есть. Потом открыт тот, на котором остановился палец.
  // У экрана другая ширина — прокрутка сбита, и браузер сам встаёт на другой кадр: возвращаем.
  const place = useEffectEvent(() => scrollTo(at));
  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let width = 0;
    const read = () => {
      const now = step(track);
      if (now !== width) {
        width = now;
        place();
        return;
      }
      const n = track.scrollLeft / width;
      const rest = Math.round(n);
      if (Math.abs(n - rest) <= 0.02) setWant(rest);
    };
    read();
    track.addEventListener('scroll', read);
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(read);
    observer?.observe(track);
    return () => {
      track.removeEventListener('scroll', read);
      observer?.disconnect();
    };
  }, [of, trackRef]);

  // Лента держит открытый кадр посередине, пока ей есть куда листаться: прокручена она сразу, а
  // на глазах доезжает сдвигом. Плавная прокрутка браузера шла бы вразнобой с миниатюрами.
  // Фокус с начала на открытом кадре и идёт за ним; на «Закрыть» и боках остаётся, где был.
  // Бок у крайнего кадра исчезает вместе с фокусом: тогда он тоже здесь.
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
    if (
      !placedRef.current ||
      !document.activeElement?.closest('button') ||
      strip.contains(document.activeElement)
    )
      thumb.focus({ preventScroll: true });
    placedRef.current = true;
  }, [at, of]);

  const go = (n: number) => {
    setWant(n);
    scrollTo(n);
  };

  /** Дальше кадров нет: открытый подаётся за стрелкой и встаёт обратно. */
  const nudge = (by: number) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    trackRef.current?.animate(
      { translate: ['0px', `${by}px`, '0px'] },
      { duration: 200, easing: EASE_OUT },
    );
  };

  const turn = (by: 1 | -1) => {
    if (stills[at + by]) go(at + by);
    else nudge(-12 * by);
  };

  // С модификатором стрелка не наша: Alt+← и Cmd+← — «Назад» браузера.
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const by = e.key === 'ArrowLeft' ? -1 : 1;
    if (stills[at + by] || !e.repeat) turn(by);
  });
  useEffect(() => {
    const keys = (e: KeyboardEvent) => onKey(e);
    document.addEventListener('keydown', keys);
    return () => document.removeEventListener('keydown', keys);
  }, []);

  return (
    <Sheet label={kind.all} className={FADE_IN}>
      <div ref={back} className="absolute inset-0 bg-mauve-950" />
      {/* Кадр над лентой всех; лента — выше полосы телефона без кнопки «Домой». */}
      <div className="relative flex size-full flex-col pb-[env(safe-area-inset-bottom)]">
        {/* `min-h-0`: кадр уступает ленте место. Не обрезан: его тянут вниз, поверх неё. */}
        <div className="relative min-h-0 flex-1">
          <div
            ref={trackRef}
            // Листаемое браузер делает остановкой Tab, а кадры листают стрелки.
            tabIndex={-1}
            // Второй щелчок двойного по кадру страницы приходится уже сюда.
            onClick={(e) => {
              if (e.detail < 2 && onBlack(e)) close();
            }}
            className="flex size-full snap-x snap-mandatory overflow-x-auto outline-none [scrollbar-width:none]"
          >
            {stills.map((path) => {
              const big = {
                ...kind.big((size) => backend.imageUrl(path, size)),
                sizes,
              };
              const fit = cx('size-full object-contain', CELL);
              return (
                <div
                  key={path}
                  className="grid size-full flex-none snap-start grid-rows-[minmax(0,1fr)] place-items-center text-mauve-400"
                >
                  {/* Заранее загружены только соседние большие картинки: по щелчку на дальней
                      миниатюре экран на миг пустел. */}
                  <TmdbImage
                    {...small(path)}
                    fallback={noPicture}
                    className={fit}
                  />
                  <TmdbImage {...big} fallback={null} className={fit} />
                </div>
              );
            })}
          </div>
          {/* Номер и «Закрыть» — над боками: их темнота номера не гасит. */}
          <span
            data-fades
            className={cx(
              PLATE,
              'pointer-events-none absolute top-[calc(20px+env(safe-area-inset-top))] left-[max(16px,env(safe-area-inset-left))] z-[3] tv:mt-0.5',
            )}
          >
            {at + 1} / {of}
          </span>
          <CloseButton onClick={close} />
          <Side label={kind.prev} end={at === 0} onClick={() => turn(-1)} />
          <Side
            label={kind.next}
            next
            end={at === of - 1}
            onClick={() => turn(1)}
          />
        </div>
        {/* Ребёнок flex с автоотступами: посередине, пока лента помещается, с начала, когда
            она листается. Не сжимается: иначе у последней миниатюры пропало бы поле справа.
            Поля и `relative` — у него: пока он едет, место миниатюр считается от него, и с
            полями у самой ленты середина сбивалась бы на поле. */}
        <div
          ref={stripRef}
          data-fades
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
                  'group grid flex-none place-items-center text-mauve-400 outline-none',
                  TAP,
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
                    'absolute inset-0 size-full rounded-lg object-cover',
                    GLIDE,
                    i !== at && 'opacity-50 group-hover:opacity-100',
                  )}
                />
                {/* Волосная линия, вдвое ярче, чем у карточки: тёмный кадр не сливается с фоном. */}
                {i === at && (
                  <span className="pointer-events-none absolute inset-0 rounded-lg ring-1 ring-mauve-50/16 ring-inset" />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </Sheet>
  );
}
