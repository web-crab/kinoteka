import { useEffect, useId, useRef, useState } from 'react';
import { useServices } from '../../app/context';
import { useOpen } from '../../app/overlay';
import { unseal, type SealedBox } from '../../shared/crypto/seal';
import { Button } from '../../shared/ui/Button';
import { Field } from '../../shared/ui/Field';
import { Sheet } from '../../shared/ui/Sheet';

const text = (v: unknown) => (typeof v === 'string' ? v : '');

/** The password opens the keys sealed in access.json; this browser keeps them. */
export default function LoginSheet(props: { box: SealedBox; onDone(): void }) {
  const { backend, config, notify } = useServices();
  const open = useOpen();
  const titleId = useId();
  const passwordRef = useRef<HTMLInputElement>(null);
  const [password, setPassword] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');

  // After the sheet's showModal(): the password field gets the focus.
  useEffect(() => passwordRef.current?.focus(), []);

  return (
    <Sheet open onClose={props.onDone} labelledBy={titleId}>
      <form
        autoComplete="on"
        onSubmit={async (e) => {
          e.preventDefault();
          if (checking) return;
          setChecking(true);
          setError('');
          try {
            const keys = await unseal<Record<string, unknown>>(
              password,
              props.box,
            );
            config.set((cfg) => ({
              tmdb: text(keys.tmdb),
              gh: text(keys.gh),
              repo: text(keys.repo) || cfg.repo,
              omdb: text(keys.omdb),
            }));
            props.onDone();
            notify('Вход выполнен');
          } catch {
            setError('Неверный пароль');
            setChecking(false);
          }
        }}
      >
        <h2
          id={titleId}
          className="m-0 font-display text-xl leading-[1.15] font-bold"
        >
          Вход
        </h2>
        <p className="m-0 mt-1 text-[13px] text-mauve-400">
          Введите пароль один раз — этот браузер запомнит вход.
        </p>
        {backend.testPassword && (
          <p className="m-0 mt-1 text-[13px] font-semibold text-mauve-300">
            Тестовый режим — пароль: {backend.testPassword}
          </p>
        )}
        <input
          type="text"
          name="username"
          autoComplete="username"
          defaultValue="kinoteka"
          hidden
        />
        <Field
          ref={passwordRef}
          label="Пароль"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <p role="alert" className="m-0 mt-1 min-h-5 text-[13px] text-red-400">
          {error}
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Button type="submit" aria-busy={checking}>
            {checking ? 'Проверяю…' : 'Войти'}
          </Button>
          <span className="flex-1" />
          <Button
            variant="ghost"
            onClick={() => {
              props.onDone();
              open({ to: '/settings' });
            }}
          >
            Ввести ключи вручную
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
