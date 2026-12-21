import { CloudAlert, RefreshCw, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { plural } from '../shared/domain/titleMeta';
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

/**
 * What stays in sight until it is dealt with, over the toast's place: the changes GitHub
 * does not have, with «Повторить», and a new version of the site, with «Обновить».
 */
export function Notices() {
  const { catalog } = useServices();
  const { unsaved } = useCatalog();
  const update = useUpdateReady();
  const [later, setLater] = useState(false);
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
          <span role="alert">
            Не сохранено:{' '}
            {plural(unsaved, 'правка', 'правки', 'правок')}
          </span>
          <button type="button" className={ACTION} onClick={catalog.retry}>
            Повторить
          </button>
        </Notice>
      )}
      {update && !later && (
        <Notice
          icon={
            <RefreshCw
              aria-hidden="true"
              size={18}
              strokeWidth={2.2}
              className="flex-none text-mauve-300"
            />
          }
        >
          <span>Вышло обновление</span>
          <button
            type="button"
            className={ACTION}
            onClick={() => location.reload()}
          >
            Обновить
          </button>
          <button
            type="button"
            aria-label="Не сейчас"
            className="grid size-8 flex-none place-items-center rounded-lg text-mauve-300 hover:bg-mauve-800 hover:text-mauve-100"
            onClick={() => setLater(true)}
          >
            <X aria-hidden="true" size={16} strokeWidth={2.2} />
          </button>
        </Notice>
      )}
    </div>
  );
}
