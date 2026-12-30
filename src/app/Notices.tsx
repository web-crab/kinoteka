import { CloudAlert, Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';
import { useCatalog, useServices } from './context';
import { useUpdateReady } from './updates';

const ACTION =
  'flex-none rounded-lg bg-mauve-100 px-3 py-1.5 font-semibold text-mauve-950 hover:bg-white active:scale-[0.97] motion-safe:transition-transform';

function Notice(props: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="pointer-events-auto flex max-w-[92vw] items-center gap-3 rounded-2xl border border-mauve-700 bg-mauve-900 py-2 pr-2 pl-3.5 text-sm font-medium text-mauve-100 shadow-xl shadow-black/50">
      {props.icon}
      {props.children}
    </div>
  );
}

const reload = () => location.reload();

/**
 * Новая версия сайта, на компьютере и телевизоре: карточка у самого низа левой колонки, она
 * остаётся там, пока колонка листается: фон под ней — цвет колонки, но непрозрачный. Закрыть её
 * нельзя, только послушаться.
 */
export function UpdateCard() {
  if (!useUpdateReady()) return null;
  return (
    <div className="hidden lg:sticky lg:-bottom-5 lg:-mb-5 lg:block lg:bg-[color-mix(in_srgb,var(--color-mauve-900)_50%,var(--color-mauve-950))] lg:pt-3 lg:pb-5">
      <div className="rounded-xl bg-mauve-900 p-3">
        <p className="flex items-center gap-2 text-sm font-semibold text-mauve-50 wide:text-base">
          <Sparkles
            aria-hidden="true"
            size={16}
            strokeWidth={2.2}
            className="flex-none text-accent"
          />
          Новая версия
        </p>
        <button
          type="button"
          className="mt-2.5 h-9 w-full rounded-lg bg-accent text-sm font-semibold text-mauve-950 wide:h-11 wide:text-base active:scale-[0.97] motion-safe:transition-transform"
          onClick={reload}
        >
          Обновить
        </button>
      </div>
    </div>
  );
}

/**
 * Что остаётся на виду, пока с ним не разберутся, над местом тоста: «Не сохранено» с
 * «Повторить», пока правки нет на GitHub; на телефоне ещё и новая версия (у компьютера в
 * колонке `UpdateCard`). Как и тост, стоит над загрузкой и входом.
 */
export function Notices() {
  const { catalog } = useServices();
  const { unsaved } = useCatalog();
  const update = useUpdateReady();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(118px+env(safe-area-inset-bottom))] z-[102] flex flex-col items-center gap-2 lg:bottom-[calc(68px+env(safe-area-inset-bottom))]">
      {unsaved > 0 && (
        <Notice
          icon={
            <CloudAlert
              aria-hidden="true"
              size={18}
              strokeWidth={2.2}
              className="flex-none text-accent"
            />
          }
        >
          <span role="alert">Не сохранено</span>
          <button type="button" className={ACTION} onClick={catalog.retry}>
            Повторить
          </button>
        </Notice>
      )}
      {update && (
        <div className="contents lg:hidden">
          <Notice
            icon={
              <Sparkles
                aria-hidden="true"
                size={18}
                strokeWidth={2.2}
                className="flex-none text-accent"
              />
            }
          >
            <span>Новая версия</span>
            <button
              type="button"
              className="flex-none rounded-lg bg-accent px-3 py-1.5 font-semibold text-mauve-950 active:scale-[0.97] motion-safe:transition-transform"
              onClick={reload}
            >
              Обновить
            </button>
          </Notice>
        </div>
      )}
    </div>
  );
}
