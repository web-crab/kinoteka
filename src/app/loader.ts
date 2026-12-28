import { firstScreen } from './firstScreen';
import { picturesReady } from './pictures';
import type { Services } from './services';

/**
 * За сколько собирается логотип, мс: последняя буква начинает на 7 × 55 мс и всплывает
 * 950 мс, с запасом на первую отрисовку (index.html, #loader).
 */
const INTRO = 1500;
/** Подъём подхватывает последнюю букву, пока она садится на место: за столько до её конца, мс. */
const LAP = 350;
/** После входа логотип опускается на середину и только потом может уйти (CSS .ld-logo). */
const SETTLE = 850;
/** Сколько он стоит там спокойно, пока главная ещё не готова; дальше по буквам бежит волна. */
const STILL = 400;
/** Шрифты ждут не дольше. */
const FONTS = 2000;
/** Длина ухода (`.out` в index.html), после неё загрузки на странице нет. */
const GONE = 650;

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, Math.max(0, ms)));

/** Логотип из index.html: на экране раньше скриптов. В тестах его нет. */
const loader = document.getElementById('loader');
/** Раньше этого времени логотип не трогают: он ещё собирается или едет. */
let busyTill = INTRO;
/** Волна по буквам остановлена. */
let calm = false;
/** Когда встанет последняя буква остановленной волны. */
let stillAt = 0;
/** Растёт с каждой командой: начатое прежней уже не закончится. */
let turn = 0;

const rest = () =>
  matchMedia('(prefers-reduced-motion: reduce)').matches
    ? 0
    : Math.max(0, busyTill - performance.now());

const letters = () => loader?.querySelectorAll<HTMLElement>('.ld-w') ?? [];

/**
 * Волна бежит, пока чего-то ждут; остановленная, она доводит каждую букву до места, а не
 * начатая уже не начнётся. Через сколько миллисекунд буквы встанут, говорит ответ.
 */
export function setWave(on: boolean): number {
  const now = performance.now();
  if (on !== calm) return on ? 0 : Math.max(0, stillAt - now);
  calm = !on;
  stillAt = now;
  for (const letter of letters()) {
    if (on) {
      letter.style.animation = 'none';
      void letter.offsetWidth;
      letter.style.animation = '';
      letter.style.animationDelay = 'calc(var(--i) * 90ms)';
      continue;
    }
    for (const wave of letter.getAnimations()) {
      const at = wave.effect?.getComputedTiming();
      if (at?.currentIteration == null) wave.cancel();
      else {
        // Буква на месте в начале и в середине круга.
        const progress = at.progress ?? 0;
        const half = progress <= 0.5 ? 0.5 : 1;
        wave.effect?.updateTiming({ iterations: at.currentIteration + half });
        const left = (half - progress) * Number(at.duration);
        stillAt = Math.max(stillAt, now + left);
      }
    }
  }
  return stillAt - now;
}

/** Логотип на экране; убранный (вышли из кинотеки) собирается заново. */
function show(on: HTMLElement) {
  if (on.isConnected) return;
  on.classList.remove('out');
  document.body.append(on);
  // Вставленный заново элемент браузер анимирует с начала: и волну, которую останавливали.
  for (const letter of letters()) letter.style.animationDelay = '';
  calm = false;
  busyTill = performance.now() + INTRO;
}

/** Ещё неизвестно, что показать. */
export function showLoader(): void {
  turn++;
  if (!loader) return;
  show(loader);
  loader.classList.remove('login');
  setWave(true);
}

/** Через сколько миллисекунд сядет последняя буква: от первой отрисовки, а не от старта. */
function landing(): number {
  const letter = [...(loader?.querySelectorAll('.ld-l') ?? [])].at(-1);
  const left = (letter?.getAnimations() ?? []).map(
    (rise) =>
      Number(rise.effect?.getComputedTiming().endTime ?? 0) -
      Number(rise.currentTime ?? 0),
  );
  return Math.max(0, ...left);
}

/**
 * Экран входа: волны нет, логотип приподнимается одним движением с последней буквой, под ним
 * — поле. Через сколько миллисекунд ему появиться, говорит ответ.
 */
export function showLogin(): number {
  const mine = ++turn;
  if (!loader) return 0;
  show(loader);
  const ms = Math.max(setWave(false), landing() - LAP, 0);
  void wait(ms).then(() => {
    if (turn === mine) loader.classList.add('login');
  });
  return ms;
}

/**
 * Загрузка уходит, когда первый экран цел: данные, картинки на виду и шрифты. Не раньше, чем
 * логотип собрался, иначе он только мигнул бы.
 */
export async function hideLoader(services: Services): Promise<void> {
  const mine = ++turn;
  if (!loader?.isConnected) return;
  if (loader.classList.contains('login')) {
    loader.classList.remove('login');
    busyTill = performance.now() + SETTLE;
    // Едет слово целиком, буквы стоят. Главная готова сразу — волны не будет вовсе.
    setWave(false);
    void wait(SETTLE + STILL).then(() => {
      if (turn === mine && !loader.classList.contains('out')) setWave(true);
    });
  } else setWave(true);
  await firstScreen(services);
  await Promise.race([document.fonts.ready, wait(FONTS)]);
  await picturesReady(services);
  await wait(rest());
  if (turn !== mine) return;
  loader.classList.add('out');
  await wait(GONE);
  if (turn === mine) loader.remove();
}
