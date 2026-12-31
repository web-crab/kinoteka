import { RotateCw } from 'lucide-react';
import { useEffect, useEffectEvent } from 'react';
import { usePageFocus } from '../../shared/lib/useFocusBack';
import { WAY_OUT } from '../../shared/ui/buttonClass';

/**
 * На месте поля пароля, когда файл входа не пришёл: под тем же логотипом. Сеть вернулась —
 * спрашивает сам.
 */
export function LateLogin(props: { onRetry(): void }) {
  const retry = usePageFocus<HTMLButtonElement>();
  const onOnline = useEffectEvent(() => props.onRetry());
  useEffect(() => {
    const online = () => onOnline();
    window.addEventListener('online', online);
    return () => window.removeEventListener('online', online);
  }, []);
  return (
    <main className="fixed inset-0 z-[101]">
      <h1 className="sr-only">Кинотека</h1>
      <div className="login-form absolute inset-x-0 top-[calc(50%-4px)] mx-auto flex w-82 max-w-[calc(100%-32px)] flex-col items-center text-center tv:w-[420px]">
        <div role="alert">
          <p className="mb-1 text-lg font-medium text-mauve-200 tv:text-[22px]">
            Интернет пропал
          </p>
          <p className="mb-4 text-mauve-400 tv:text-xl">
            Проверьте его или загляните чуть позже
          </p>
        </div>
        <button
          ref={retry}
          type="button"
          className={WAY_OUT}
          onClick={props.onRetry}
        >
          <RotateCw
            aria-hidden
            className="size-4 tv:size-5"
            strokeWidth={2.2}
          />
          Ещё раз
        </button>
      </div>
    </main>
  );
}
