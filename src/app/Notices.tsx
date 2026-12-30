import { CloudAlert, Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';
import { useCatalog, useServices } from './context';
import { useUpdateReady } from './updates';
import { cx } from '../shared/lib/cx';
import { ACTION, INK } from '../shared/ui/buttonClass';
import { RAISED } from '../shared/ui/plate';

const BUTTON = cx(
  ACTION,
  INK,
  'h-9 flex-none rounded-lg px-3 active:scale-[0.97] motion-safe:transition-transform tv:h-12',
);
const LIGHT = 'bg-mauve-100 hover:bg-mauve-200';

function Notice(props: { icon: ReactNode; children: ReactNode }) {
  return (
    <div
      className={cx(
        RAISED,
        'pointer-events-auto flex max-w-[92vw] items-center gap-3 rounded-2xl border border-mauve-700 bg-mauve-900 py-2 pr-2 pl-4 text-sm font-medium text-mauve-50 tv:text-lg',
      )}
    >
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
        <p className="flex items-center gap-2 text-sm font-semibold text-mauve-50 tv:text-lg">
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
          className={cx(BUTTON, 'mt-2.5 w-full bg-accent')}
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
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(116px+env(safe-area-inset-bottom))] z-[102] flex flex-col items-center gap-2 lg:bottom-[calc(68px+env(safe-area-inset-bottom))]">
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
          <button
            type="button"
            className={cx(BUTTON, LIGHT)}
            onClick={catalog.retry}
          >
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
              className={cx(BUTTON, 'bg-accent')}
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
