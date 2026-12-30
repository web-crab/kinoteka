import { useId, useState } from 'react';
import { useCfg } from '../../app/context';
import { seal } from '../../shared/crypto/seal';
import { downloadText } from '../../shared/lib/download';
import { Button } from '../../shared/ui/Button';
import { Field } from '../../shared/ui/Field';

const DONE =
  'Файл access.json скачан. Выложите его рядом с сайтом — после этого на новых устройствах будет спрашиваться только пароль.';

/** Шифрует ключи этого устройства новым паролем в access.json. */
export function PasswordFileForm() {
  const cfg = useCfg();
  const titleId = useId();
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [message, setMessage] = useState<{ text: string; error?: boolean }>({
    text: '',
  });
  return (
    <form
      aria-labelledby={titleId}
      autoComplete="on"
      className="mt-7 border-t border-mauve-800 pt-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (first !== second) {
          setMessage({ text: 'Пароли не совпадают', error: true });
          return;
        }
        setMessage({ text: 'Шифрую…' });
        const box = await seal(first, {
          tmdb: cfg.tmdb,
          gh: cfg.gh,
          repo: cfg.repo,
        });
        downloadText('access.json', JSON.stringify(box, null, 1) + '\n');
        setMessage({ text: DONE });
      }}
    >
      <h3
        id={titleId}
        className="m-0 text-[13px] font-semibold text-mauve-400 tv:text-base"
      >
        Пароль для входа с других устройств
      </h3>
      <p className="m-0 mt-1 text-[13px] text-mauve-400 tv:text-base">
        Шифрует ключи выше этим паролем и скачивает файл access.json — его нужно
        выложить рядом с сайтом. Чем длиннее пароль, тем лучше: Safari может
        предложить надёжный и сохранить его в Связке ключей.
      </p>
      <input
        type="text"
        name="username"
        autoComplete="username"
        defaultValue="kinoteka"
        hidden
      />
      <Field
        label="Новый пароль"
        name="new-password"
        type="password"
        autoComplete="new-password"
        minLength={10}
        required
        value={first}
        onChange={(e) => setFirst(e.target.value)}
      />
      <Field
        label="Ещё раз"
        type="password"
        autoComplete="new-password"
        required
        value={second}
        onChange={(e) => setSecond(e.target.value)}
      />
      <p
        role="status"
        className={
          message.error
            ? 'm-0 mt-1 min-h-5 text-[13px] text-red-400 tv:text-base'
            : 'm-0 mt-1 min-h-5 text-[13px] text-mauve-400 tv:text-base'
        }
      >
        {message.text}
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Button type="submit" variant="ghost">
          Создать файл входа
        </Button>
      </div>
    </form>
  );
}
