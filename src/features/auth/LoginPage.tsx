import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { useServices } from '../../app/context';
import { startWave, stopWave } from '../../app/loader';
import { unseal, type SealedBox } from '../../shared/crypto/seal';
import { cx } from '../../shared/lib/cx';
import { TAP_40 } from '../../shared/ui/buttonClass';
import { sleep } from '../../shared/lib/sleep';

const text = (v: unknown) => (typeof v === 'string' ? v : '');

/** Поле гаснет, потом логотип едет на его место: ms, как `duration-200`. */
const LEAVE = 200;
/** Проверка дольше — по логотипу бежит волна; на компьютере она короче, и буквы только дёрнулись бы. */
const SLOW = 500;

/**
 * Вход — продолжение загрузки: логотип тот же самый (#loader в index.html), он приподнялся, и
 * под ним поле пароля. Проверяют пароль долго — по логотипу бежит волна, подошёл — поле
 * гаснет, а логотип ждёт главную, как при обычном старте. Пароль открывает ключи,
 * запечатанные в access.json; этот браузер их запоминает.
 */
export function LoginPage(props: { box: SealedBox }) {
  const { backend, config } = useServices();
  const passwordRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<'ask' | 'check' | 'done'>('ask');
  const [error, setError] = useState('');
  const [shown, setShown] = useState(false);

  useLayoutEffect(() => {
    passwordRef.current?.focus({ preventScroll: true });
  }, []);

  const submit = async () => {
    // Из самого поля, не из состояния: менеджер паролей заполняет его без события ввода, и
    // React узнал бы о пароле, только когда фокус уйдёт.
    const password = passwordRef.current?.value;
    if (step !== 'ask' || !password) return;
    setStep('check');
    // Менеджер паролей запоминает только поле с точками.
    setShown(false);
    setError('');
    const slow = setTimeout(startWave, SLOW);
    try {
      const keys = await unseal<Record<string, unknown>>(
        password,
        props.box,
      ).finally(() => clearTimeout(slow));
      setStep('done');
      await sleep(LEAVE);
      config.set((cfg) => ({
        tmdb: text(keys.tmdb),
        gh: text(keys.gh),
        repo: text(keys.repo) || cfg.repo,
      }));
    } catch {
      stopWave();
      setStep('ask');
      setError('Пароль не подошёл');
      passwordRef.current?.select();
    }
  };

  return (
    // Над логотипом (у него z-index 100), прозрачная.
    <main className="fixed inset-0 z-[101]">
      <h1 className="sr-only">Кинотека</h1>
      <form
        aria-label="Вход"
        autoComplete="on"
        className={cx(
          'login-form absolute inset-x-0 top-[calc(50%-4px)] mx-auto w-80 tv:w-[400px] max-w-[calc(100%-32px)] transition-opacity duration-200',
          step === 'done' && 'opacity-0',
        )}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <input
          type="text"
          name="username"
          autoComplete="username"
          defaultValue="kinoteka"
          hidden
        />
        <div className="relative">
          <input
            ref={passwordRef}
            type={shown ? 'text' : 'password'}
            autoCapitalize="none"
            spellCheck={false}
            name="password"
            aria-label="Пароль"
            placeholder="Пароль"
            autoComplete="current-password"
            enterKeyHint="go"
            aria-invalid={error !== ''}
            aria-describedby="login-error"
            onChange={() => setError('')}
            // Сам, не дожидаясь браузера: расширения с паролями отменяют Enter в поле, которое
            // взяло фокус при загрузке, и форма молчала, пока в поле не щёлкнут ещё раз.
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
              e.preventDefault();
              void submit();
            }}
            className="peer block h-14 w-full rounded-2xl border border-mauve-800 bg-mauve-900 pr-26 pl-5 text-lg tv:h-16 tv:pr-30 tv:pl-6 tv:text-[22px] text-mauve-50 caret-accent placeholder:text-mauve-400"
          />
          <button
            type="button"
            aria-label="Показать пароль"
            aria-pressed={shown}
            // Фокус остаётся в поле: на телефоне иначе пряталась бы клавиатура.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setShown(!shown)}
            className={cx(
              TAP_40,
              'absolute top-2 right-13 grid size-10 place-items-center rounded-xl text-mauve-200 hover:text-mauve-50 active:scale-[0.94] active:duration-150 transition-[opacity,visibility] duration-200 motion-safe:transition-[opacity,visibility,scale] peer-placeholder-shown:invisible peer-placeholder-shown:opacity-0 motion-safe:peer-placeholder-shown:scale-[0.94] tv:right-16 tv:size-12 tv:[&>svg]:size-6',
            )}
          >
            {shown ? (
              <EyeOff aria-hidden="true" size={20} strokeWidth={2.2} />
            ) : (
              <Eye aria-hidden="true" size={20} strokeWidth={2.2} />
            )}
          </button>
          <button
            type="submit"
            aria-label={step === 'ask' ? 'Войти' : 'Проверяем…'}
            aria-busy={step !== 'ask'}
            // Пустое поле — кнопки нет: ни фокуса, ни Tab, а нажатие достаётся полю под ней. Видна
            // только серая плашка внутри. Не `disabled`: пароль от менеджера приходит без события
            // ввода, и о нём знает только браузер.
            className={cx(
              TAP_40,
              'on-fill absolute top-2 right-2 size-10 rounded-xl tv:size-12 tv:[&_svg]:size-6 peer-placeholder-shown:pointer-events-none peer-placeholder-shown:invisible peer-placeholder-shown:*:bg-mauve-800 peer-placeholder-shown:*:text-mauve-400 active:scale-[0.94] aria-busy:cursor-progress motion-safe:transition-transform',
            )}
          >
            <span className="visible grid size-full place-items-center rounded-xl bg-accent text-mauve-950 transition-colors duration-200">
              {/* Жирнее остальных значков сайта (2.2): так просил пользователь. */}
              <ArrowRight aria-hidden="true" size={20} strokeWidth={2.6} />
            </span>
          </button>
        </div>
        <p
          id="login-error"
          role="alert"
          className="mt-2.5 min-h-5 text-center text-sm leading-5 text-red-400 tv:text-lg"
        >
          {error}
        </p>
        {backend.testPassword && (
          <p className="mt-2 text-center text-sm text-mauve-400 tv:text-lg">
            Тестовый режим — пароль: {backend.testPassword}
          </p>
        )}
      </form>
    </main>
  );
}
