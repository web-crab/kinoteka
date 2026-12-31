import { useId, useState } from 'react';
import { useCfg } from '../../app/context';
import { seal } from '../../shared/crypto/seal';
import { downloadText } from '../../shared/lib/download';
import { cx } from '../../shared/lib/cx';
import { Button } from '../../shared/ui/Button';
import { Field } from '../../shared/ui/Field';
import { Section } from './Section';

const DONE =
  'Файл access.json скачан. Положите его в папку deploy вместо прежнего, и на новых устройствах хватит пароля';

/** Шифрует ключи этого устройства новым паролем в access.json. */
export function PasswordFileForm() {
  const cfg = useCfg();
  const titleId = useId();
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [busy, setBusy] = useState(false);
  const [differ, setDiffer] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean }>({
    text: '',
  });

  const submit = async () => {
    if (busy) return;
    if (first !== second) {
      setDiffer(true);
      return;
    }
    setMessage({ text: 'Секунду…' });
    setBusy(true);
    try {
      const box = await seal(first, {
        tmdb: cfg.tmdb,
        gh: cfg.gh,
        repo: cfg.repo,
      });
      downloadText('access.json', JSON.stringify(box, null, 1) + '\n');
      setMessage({ text: DONE });
    } catch {
      setMessage({
        text: 'Файл не получился. Обновите страницу и попробуйте ещё раз',
        error: true,
      });
    }
    setBusy(false);
  };

  return (
    <Section
      id={titleId}
      title="Вход с других устройств"
      note="Придумайте пароль, и ключи там не понадобятся"
    >
      <form
        aria-labelledby={titleId}
        autoComplete="on"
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
        <Field
          label="Новый пароль"
          hint="Не короче 10 знаков. Браузер предложит надёжный и запомнит его"
          name="new-password"
          type="password"
          autoComplete="new-password"
          minLength={10}
          required
          value={first}
          onChange={(e) => {
            setFirst(e.target.value);
            setDiffer(false);
          }}
        />
        <Field
          label="Пароль ещё раз"
          error={differ ? 'Пароли разные' : undefined}
          type="password"
          autoComplete="new-password"
          required
          value={second}
          onChange={(e) => {
            setSecond(e.target.value);
            setDiffer(false);
          }}
        />
        <Button type="submit" variant="ghost" aria-busy={busy} className="mt-4">
          Скачать файл входа
        </Button>
        <p
          role="status"
          className={cx(
            'tv:text-xl',
            message.text && 'mt-3',
            message.error ? 'text-red-400' : 'text-mauve-400',
          )}
        >
          {message.text}
        </p>
      </form>
    </Section>
  );
}
