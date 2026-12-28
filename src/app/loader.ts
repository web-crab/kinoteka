import { sleep } from '../shared/lib/sleep';
import { firstScreen } from './firstScreen';
import { picturesReady } from './pictures';
import type { Services } from './services';

/** Подъём подхватывает последнюю букву, пока она садится на место: за столько до её конца, мс. */
const LAP = 382;
/** Опустившись после входа, логотип столько стоит на середине и только потом может уйти. */
const PAUSE = 100;
/**
 * Сколько он стоит там ещё, пока главная не готова; дальше по буквам бежит волна. Столько же —
 * у первой волны, после сборки логотипа (задержка `.ld-w` в index.html).
 */
const STILL = 400;
/** Шрифты ждут не дольше. */
const FONTS = 2000;
/** Длина ухода (`.out` в index.html), после неё загрузки на странице нет. */
const GONE = 650;

/** Логотип из index.html: на экране раньше скриптов. В тестах его нет. */
const loader = document.getElementById('loader');
/** Волну остановили. */
let calm = false;
/** Растёт с каждой командой: начатое прежней уже не закончится. */
let turn = 0;

const parts = (selector: string) => [
  ...(loader?.querySelectorAll<HTMLElement>(selector) ?? []),
];

/**
 * Через сколько миллисекунд доиграют анимации и переходы этих частей; длины знает CSS. Сколько
 * прошло — по часам от начала: `currentTime` стоит на последнем кадре, и после долгой задачи
 * собранный логотип ждал бы ещё до 100 мс. Начала нет — анимация ещё не пошла.
 */
const left = (selector: string) =>
  Math.max(
    0,
    ...parts(selector)
      .flatMap((part) => part.getAnimations())
      .map(
        (move) =>
          Number(move.effect?.getComputedTiming().endTime ?? 0) -
          (move.startTime == null
            ? Number(move.currentTime ?? 0)
            : performance.now() - Number(move.startTime)),
      ),
  );

/** Волна бежит, пока чего-то ждут. Первую, со своей задержкой, начинает сам index.html. */
export function startWave(): void {
  if (!calm) return;
  calm = false;
  const letters = parts('.ld-w');
  for (const letter of letters) letter.style.animation = 'none';
  // Без пересчёта стилей браузер не заметил бы, что анимацию снимали.
  void loader?.offsetWidth;
  for (const letter of letters) {
    letter.style.animation = '';
    letter.style.animationDelay = 'calc(var(--i) * 90ms)';
  }
}

/**
 * Останавливает волну: каждая буква доезжает до места, а не начатая уже не начнётся. Через
 * сколько миллисекунд буквы встанут, говорит ответ.
 */
export function stopWave(): number {
  calm = true;
  for (const wave of parts('.ld-w').flatMap((part) => part.getAnimations())) {
    const at = wave.effect?.getComputedTiming();
    if (at?.currentIteration == null) wave.cancel();
    else {
      // Буква на месте в начале и в середине круга.
      const half = (at.progress ?? 0) <= 0.5 ? 0.5 : 1;
      wave.effect?.updateTiming({ iterations: at.currentIteration + half });
    }
  }
  return left('.ld-w');
}

/**
 * Под загрузкой страница не прокручивается (`html[data-loading]` в index.html, там он стоит с
 * начала). Атрибут, а не `html:has(#loader)`: `:has` браузер проверял бы на каждой вставке — у
 * каждого нового ряда карточек — и после того, как загрузки давно нет.
 */
const hold = (on: boolean) =>
  document.documentElement.toggleAttribute('data-loading', on);

/** Логотип на экране; убранный (вышли из кинотеки) собирается заново. */
function show(on: HTMLElement) {
  hold(true);
  // Вход бывает нужен, и пока загрузка ещё тает: логотип проступает обратно.
  on.classList.remove('out');
  if (on.isConnected) return;
  document.body.append(on);
  // Вставленный заново элемент браузер анимирует с начала: и волну, которую останавливали.
  for (const letter of parts('.ld-w')) letter.style.animationDelay = '';
  calm = false;
}

/** Ещё неизвестно, что показать. */
export function showLoader(): void {
  turn++;
  if (!loader) return;
  show(loader);
  startWave();
}

/**
 * Экран входа: волны нет, логотип приподнимается одним движением с последней буквой. Вместе
 * с ним, по классу `login`, проступает поле (`.login-form` в index.css).
 */
export async function showLogin(): Promise<void> {
  const mine = ++turn;
  if (!loader) return;
  show(loader);
  await sleep(Math.max(stopWave(), left('.ld-l') - LAP));
  if (turn === mine) loader.classList.add('login');
}

/**
 * Загрузка уходит, когда первый экран цел: данные, картинки на виду и шрифты. Не раньше, чем
 * логотип собрался, иначе он только мигнул бы.
 */
export async function hideLoader(services: Services): Promise<void> {
  const mine = ++turn;
  if (!loader?.isConnected) return;
  let settled: Promise<void> | undefined;
  if (loader.classList.contains('login')) {
    loader.classList.remove('login');
    settled = sleep(left('.ld-logo') + PAUSE);
    // Едет слово целиком, буквы стоят. Главная готова сразу — волны не будет вовсе.
    stopWave();
    void settled
      .then(() => sleep(STILL))
      .then(() => {
        if (turn === mine && !loader.classList.contains('out')) startWave();
      });
  } else startWave();
  await firstScreen(services);
  await Promise.all([
    Promise.race([document.fonts.ready, sleep(FONTS)]),
    picturesReady(services),
    settled,
  ]);
  await sleep(left('.ld-l'));
  if (turn !== mine) return;
  // Тает спокойно: волна, которая ещё не началась, посреди ухода уже не побежит.
  stopWave();
  loader.classList.add('out');
  hold(false);
  await sleep(GONE);
  if (turn === mine) loader.remove();
}
