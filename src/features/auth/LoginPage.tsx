import { ArrowRight } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { useServices } from '../../app/context';
import { setWave, showLogin } from '../../app/loader';
import { unseal, type SealedBox } from '../../shared/crypto/seal';
import { cx } from '../../shared/lib/cx';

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
  const formRef = useRef<HTMLFormElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<'ask' | 'check' | 'done'>('ask');
  const [error, setError] = useState('');

  useLayoutEffect(() => {
    formRef.current?.style.setProperty('--after', `${showLogin()}ms`);
    passwordRef.current?.focus({ preventScroll: true });
  }, []);

  const submit = async () => {
    // Из самого поля, не из состояния: менеджер паролей заполняет его без события ввода, и
    // React узнал бы о пароле, только когда фокус уйдёт.
    const password = passwordRef.current?.value;
    if (step !== 'ask' || !password) return;
    setStep('check');
    setError('');
    const slow = setTimeout(() => setWave(true), SLOW);
    try {
      const keys = await unseal<Record<string, unknown>>(password, props.box);
      clearTimeout(slow);
      setStep('done');
      await new Promise((done) => setTimeout(done, LEAVE));
      config.set((cfg) => ({
        tmdb: text(keys.tmdb),
        gh: text(keys.gh),
        repo: text(keys.repo) || cfg.repo,
      }));
    } catch {
      clearTimeout(slow);
      setWave(false);
      setStep('ask');
      setError('Неверный пароль');
      passwordRef.current?.select();
    }
  };

  return (
    // Над логотипом (у него z-index 100), прозрачная.
    <main className="fixed inset-0 z-[101]">
      <h1 className="sr-only">Кинотека</h1>
      <form
        ref={formRef}
        aria-label="Вход"
        autoComplete="on"
        className={cx(
          'login-form absolute inset-x-0 top-[calc(50%-4px)] mx-auto w-80 max-w-[calc(100%-32px)] transition-opacity duration-200',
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
            type="password"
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
            className="peer block h-14 w-full rounded-2xl border border-mauve-800 bg-mauve-900 pr-14 pl-5 text-lg text-mauve-50 caret-accent placeholder:text-mauve-400"
          />
          <button
            type="submit"
            aria-label={step === 'ask' ? 'Войти' : 'Проверяю…'}
            aria-busy={step !== 'ask'}
            // Коралловая, когда есть что отправить: это знает браузер, поле неуправляемое.
            className="absolute top-2 right-2 grid size-10 place-items-center rounded-xl bg-accent text-mauve-950 peer-placeholder-shown:bg-mauve-800 peer-placeholder-shown:text-mauve-400 active:scale-[0.94] aria-busy:cursor-progress motion-safe:transition-transform"
          >
            {/* Жирнее остальных значков сайта (2.2): так просил пользователь. */}
            <ArrowRight aria-hidden="true" size={20} strokeWidth={2.6} />
          </button>
        </div>
        <p
          id="login-error"
          role="alert"
          className="m-0 mt-2.5 min-h-5 text-center text-sm leading-5 text-red-400"
        >
          {error}
        </p>
        {backend.testPassword && (
          <p className="m-0 mt-2 text-center text-sm text-mauve-400">
            Тестовый режим — пароль: {backend.testPassword}
          </p>
        )}
      </form>
    </main>
  );
}
