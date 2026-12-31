import { Link, useLocation } from '@tanstack/react-router';
import { CloudAlert, KeyRound, Sparkles, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useCatalog, useServices } from './context';
import { useUpdateReady } from './updates';
import { cx } from '../shared/lib/cx';
import { ACTION, INK, TAP } from '../shared/ui/buttonClass';
import { RAISED } from '../shared/ui/plate';
import { SwapLabel } from '../shared/ui/SwapLabel';

const BUTTON = cx(
  TAP,
  ACTION,
  INK,
  'inline-flex h-9 flex-none items-center justify-center rounded-lg px-3 active:scale-[0.97] motion-safe:transition-transform tv:h-12',
);
const LIGHT = 'bg-mauve-100 hover:bg-mauve-200';

function Notice(props: { icon: LucideIcon; children: ReactNode }) {
  const Icon = props.icon;
  return (
    <div
      className={cx(
        RAISED,
        'pointer-events-auto flex max-w-[92vw] items-center gap-3 rounded-2xl border border-mauve-700 bg-mauve-900 py-2 pr-2 pl-4 text-sm font-medium text-mauve-50 tv:text-lg',
      )}
    >
      <Icon
        aria-hidden="true"
        size={18}
        strokeWidth={2.2}
        className="flex-none text-accent"
      />
      {props.children}
    </div>
  );
}

const reload = () => location.reload();

/**
 * Новая версия сайта, на компьютере и телевизоре: карточка у низа левой колонки (`Header`), под
 * «Новым тегом»: новые теги её не сдвигают, пока им хватает места. Закрыть её нельзя, только
 * послушаться.
 */
export function UpdateCard() {
  if (!useUpdateReady()) return null;
  return (
    <div className="mt-auto hidden rounded-xl bg-mauve-900 p-3 lg:block">
      <p className="flex items-center gap-2 text-sm font-semibold text-mauve-50 tv:text-lg">
        <Sparkles
          aria-hidden="true"
          size={16}
          strokeWidth={2.2}
          className="flex-none text-accent"
        />
        Сайт похорошел
      </p>
      <button
        type="button"
        className={cx(BUTTON, 'mt-2.5 w-full bg-accent')}
        onClick={reload}
      >
        Обновить
      </button>
    </div>
  );
}

/** Правки не ушли. Пока идёт повтор, плашка на месте, и фокус остаётся на кнопке. */
function Stuck() {
  const { catalog, notify } = useServices();
  const [busy, setBusy] = useState(false);
  const again = async () => {
    if (busy) return;
    setBusy(true);
    await catalog.retry();
    setBusy(false);
    if (!catalog.get().unsaved) notify('Сохранено');
  };
  return (
    <Notice icon={CloudAlert}>
      <span role="alert">
        Застряло в пути
        <span className="block font-normal text-mauve-400">
          Ничего не пропало
        </span>
      </span>
      <button
        type="button"
        aria-busy={busy}
        className={cx(BUTTON, LIGHT)}
        onClick={() => void again()}
      >
        <SwapLabel other="Секунду…" swapped={busy}>
          Ещё раз
        </SwapLabel>
      </button>
    </Notice>
  );
}

/** GitHub не принял ключ. Адрес спрашивает сама: `Notices` рисовался бы на каждый переход. */
function Refused() {
  // В самих настройках об этом первая строка.
  if (useLocation({ select: (l) => l.pathname === '/settings' })) return null;
  return (
    <Notice icon={KeyRound}>
      <span role="alert">Кинотека не пускает</span>
      <Link to="/settings" className={cx(BUTTON, LIGHT)}>
        Настройки
      </Link>
    </Notice>
  );
}

/**
 * Что остаётся на виду, пока с ним не разберутся, над местом тоста: «Застряло в пути» с
 * «Ещё раз», пока правки нет на GitHub, а если не подошёл ключ — «Кинотека не пускает» с дорогой
 * в настройки, пока GitHub не впустит (решение пользователя 31.12.2026); на телефоне ещё и новая
 * версия (у компьютера в колонке `UpdateCard`). Как и тост, стоит над загрузкой и входом.
 */
export function Notices() {
  const { unsaved, refused } = useCatalog();
  const update = useUpdateReady();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(116px+env(safe-area-inset-bottom))] z-[102] flex flex-col items-center gap-2 lg:bottom-[calc(68px+env(safe-area-inset-bottom))]">
      {refused && <Refused />}
      {unsaved > 0 && !refused && <Stuck />}
      {update && (
        <div className="contents lg:hidden">
          <Notice icon={Sparkles}>
            <span>Сайт похорошел</span>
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
