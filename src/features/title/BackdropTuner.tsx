import { useState } from 'react';
import { useWide } from '../../shared/lib/useWide';
import { SEGMENTS, segmentClass } from '../../shared/ui/buttonClass';

// Только dev-сервер (`DEV`): подобрать на глаз затемнение кадра и вид корзины со стрелками.
// Настройка одна на все окна. Подобранное переносится в `.window-backdrop` (src/index.css)
// и в `TOOL` (buttonClass.ts), после чего файл убирают вместе с его вызовом в TitlePage.

const KEY = 'kt-tuner';

/** Ползунки: имя, наименьшее, наибольшее и то, что стоит в index.css сейчас. */
const KNOBS = {
  shift: ['Сдвиг кадра слева, %', 0, 60, 30],
  light: ['Яркость кадра, %', 20, 100, 100],
  left: ['Затемнение слева, %', 0, 100, 88],
  leftTo: ['Слева гаснет к, %', 30, 100, 100],
  down: ['Затемнение снизу, %', 0, 100, 60],
  downTo: ['Снизу гаснет к, %', 10, 100, 55],
  y: ['Кадр по высоте, %', 0, 100, 25],
} as const;

/** Корзина и стрелки: «Как списки» — нынешний вид. */
const LOOKS = {
  plate: 'Как списки',
  glass: 'Стекло',
  bare: 'Без плашки',
} as const;

type Knob = keyof typeof KNOBS;
type Look = keyof typeof LOOKS;
type Values = Record<Knob, number>;

const names = Object.keys(KNOBS) as Knob[];
const looks = Object.keys(LOOKS) as Look[];
const START = Object.fromEntries(names.map((k) => [k, KNOBS[k][3]])) as Values;

interface Saved {
  open: boolean;
  look: Look;
  values: Values;
}

function read(): Saved {
  const base: Saved = { open: true, look: 'plate', values: START };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Saved;
    return { ...base, ...saved, values: { ...START, ...saved.values } };
  } catch {
    return base;
  }
}

/** Те же градиенты, что в index.css, с числами ползунков; только широкий экран. */
function css({ look, values: v }: Saved): string {
  const dark = (a: number) => `rgb(12 9 12 / ${(a / 100).toFixed(3)})`;
  const at = (part: number, to: number) => `${(part * to).toFixed(1)}%`;
  const tool = {
    plate: '',
    glass:
      '.window-tool{background:rgb(0 0 0/.45)!important;color:var(--color-mauve-50)}',
    bare: '.window-tool{background:none!important;color:var(--color-mauve-50)}.window-tool svg{filter:drop-shadow(0 1px 2px rgb(0 0 0/.8))}.window-tool span{text-shadow:0 1px 3px rgb(0 0 0/.9)}',
  }[look];
  return `@media (min-width:1024px){
.window-backdrop{left:${v.shift}%!important}
.window-backdrop img{opacity:${v.light / 100}!important;object-position:center ${v.y}%!important}
.window-backdrop::after{background:linear-gradient(to right,var(--color-mauve-950) 1%,${dark(v.left)} ${at(0.24, v.leftTo)},${dark(v.left * 0.7)} ${at(0.48, v.leftTo)},${dark(v.left * 0.2)} ${at(0.74, v.leftTo)},${dark(0)} ${v.leftTo}%),linear-gradient(to top,var(--color-mauve-950) 1%,${dark(v.down)} ${at(0.4, v.downTo)},${dark(0)} ${v.downTo}%)!important}
${tool}}`;
}

export function BackdropTuner() {
  const [saved, setSaved] = useState(read);
  const wide = useWide();
  const save = (next: Partial<Saved>) => {
    const all = { ...saved, ...next };
    setSaved(all);
    localStorage.setItem(KEY, JSON.stringify(all));
  };
  if (!wide) return null;
  const { open, look, values } = saved;
  const text = [
    ...names.map((k) => `${KNOBS[k][0].replace(', %', '')} ${values[k]}`),
    `кнопки «${LOOKS[look]}»`,
  ].join(', ');
  return (
    <>
      <style>{css(saved)}</style>
      <div
        role="group"
        aria-label="Регуляторы кадра"
        className="fixed right-4 bottom-4 z-50 w-[300px] rounded-[14px] bg-mauve-900 p-3 text-[13px] text-mauve-200 shadow-[0_16px_40px_rgb(0_0_0/0.6)]"
      >
        <button
          type="button"
          aria-expanded={open}
          onClick={() => save({ open: !open })}
          className="flex w-full justify-between font-semibold text-mauve-50"
        >
          Регуляторы кадра <span>{open ? 'Свернуть' : 'Открыть'}</span>
        </button>
        {open && (
          <div className="mt-3 flex flex-col gap-2">
            {names.map((k) => {
              const [name, min, max] = KNOBS[k];
              return (
                <label key={k} className="block">
                  <span className="flex justify-between">
                    {name}
                    <b className="font-semibold text-mauve-50 tabular-nums">
                      {values[k]}
                    </b>
                  </span>
                  <input
                    type="range"
                    min={min}
                    max={max}
                    value={values[k]}
                    onChange={(e) =>
                      save({
                        values: { ...values, [k]: Number(e.target.value) },
                      })
                    }
                    className="block w-full accent-mauve-200"
                  />
                </label>
              );
            })}
            <div>
              Корзина и стрелки
              <div className={`${SEGMENTS} mt-1 -ml-[3px] flex`}>
                {looks.map((l) => (
                  <button
                    key={l}
                    type="button"
                    aria-pressed={l === look}
                    onClick={() => save({ look: l })}
                    className={segmentClass(
                      l === look,
                      l === look
                        ? 'bg-mauve-100 px-2! text-[13px]! text-mauve-950!'
                        : 'px-2! text-[13px]!',
                    )}
                  >
                    {LOOKS[l]}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-1 flex justify-between font-semibold text-mauve-50">
              <button
                type="button"
                onClick={() => void navigator.clipboard.writeText(text)}
                className="hover:text-mauve-300"
              >
                Скопировать цифры
              </button>
              <button
                type="button"
                onClick={() => save({ values: START })}
                className="text-mauve-400 hover:text-mauve-200"
              >
                Сбросить
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
