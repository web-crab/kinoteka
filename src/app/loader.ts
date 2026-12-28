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
/** После входа логотип возвращается на середину и только потом может уйти. */
const SETTLE = 900;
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
  if (on !== calm) return 0;
  calm = !on;
  let left = 0;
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
        left = Math.max(left, (half - progress) * Number(at.duration));
      }
    }
  }
  return left;
}

/** Логотип на экране; убранный (вышли из кинотеки) собирается заново. */
function show(on: HTMLElement) {
  if (on.isConnected) return;
  on.classList.remove('out');
  document.body.append(on);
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
  }
  setWave(true);
  await firstScreen(services);
  await Promise.race([document.fonts.ready, wait(FONTS)]);
  await picturesReady(services);
  await wait(rest());
  if (turn !== mine) return;
  loader.classList.add('out');
  await wait(GONE);
  if (turn === mine) loader.remove();
}
