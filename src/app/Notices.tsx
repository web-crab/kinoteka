import { CloudAlert, Sparkles } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useCatalog, useServices } from './context';
import { watchUpdates } from './updates';

const ACTION =
  'flex-none rounded-lg bg-mauve-100 px-3 py-1.5 font-bold text-mauve-950 hover:bg-white active:scale-[0.97] motion-safe:transition-transform';

function Notice(props: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="pointer-events-auto flex max-w-[92vw] items-center gap-3 rounded-2xl border border-mauve-700 bg-mauve-900 py-2 pr-2 pl-3.5 text-sm font-semibold text-mauve-100 shadow-xl shadow-black/50">
      {props.icon}
      {props.children}
    </div>
  );
}

/** True once a new version of the site has come under the open page. */
function useUpdateReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => watchUpdates(() => setReady(true)), []);
  return ready;
}

const reload = () => location.reload();

/**
 * A new version of the site, on a computer and a TV: a card at the very bottom of the left
 * column, held there while the column scrolls. It cannot be closed, only obeyed.
 */
export function UpdateCard() {
  if (!useUpdateReady()) return null;
  return (
    <div className="hidden lg:sticky lg:-bottom-5 lg:order-last lg:-mb-5 lg:block lg:bg-mauve-950 lg:pt-3 lg:pb-5">
      <div className="rounded-xl bg-mauve-900 p-3 ring-1 ring-mauve-700 ring-inset">
        <p className="flex items-center gap-2 text-sm font-bold text-mauve-50">
          <Sparkles
            aria-hidden="true"
            size={16}
            strokeWidth={2.2}
            className="flex-none text-accent"
          />
          Новая версия!
        </p>
        <button
          type="button"
          className="mt-2.5 h-9 w-full rounded-lg bg-accent text-sm font-bold text-mauve-950 active:scale-[0.97] motion-safe:transition-transform"
          onClick={reload}
        >
          Обновить
        </button>
      </div>
    </div>
  );
}

/**
 * What stays in sight until it is dealt with, over the toast's place: «Не сохранено» while
 * GitHub does not have a change, with «Повторить»; on a phone, the new version too (a
 * computer has `UpdateCard` in its column).
 */
export function Notices() {
  const { catalog } = useServices();
  const { unsaved } = useCatalog();
  const update = useUpdateReady();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(118px+env(safe-area-inset-bottom))] z-30 flex flex-col items-center gap-2 lg:bottom-[calc(68px+env(safe-area-inset-bottom))]">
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
            <span>Новая версия!</span>
            <button
              type="button"
              className="flex-none rounded-lg bg-accent px-3 py-1.5 font-bold text-mauve-950 active:scale-[0.97] motion-safe:transition-transform"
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
