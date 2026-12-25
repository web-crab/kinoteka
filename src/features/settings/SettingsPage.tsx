import { useState } from 'react';
import { useCatalog, useCfg, useServices } from '../../app/context';
import { useOverlay } from '../../app/overlay';
import { commitMessage } from '../../shared/domain/catalog';
import { DEFAULT_REPO } from '../../shared/domain/labels';
import { rezkaHost, rezkaOf, setRezka } from '../../shared/domain/rezka';
import { downloadText } from '../../shared/lib/download';
import { Button } from '../../shared/ui/Button';
import { ConfirmButton } from '../../shared/ui/ConfirmButton';
import { Field } from '../../shared/ui/Field';
import { NavRow } from '../../shared/ui/NavRow';
import { PasswordFileForm } from './PasswordFileForm';

/** Ключи этого устройства, выгрузка, файл для входа и выход. */
export default function SettingsPage() {
  const services = useServices();
  const cfg = useCfg();
  const { catalog } = useCatalog();
  const nav = useOverlay();
  const [tmdb, setTmdb] = useState(cfg.tmdb);
  const [omdb, setOmdb] = useState(cfg.omdb ?? '');
  const [mirror, setMirror] = useState(rezkaOf(catalog));
  const [gh, setGh] = useState(cfg.gh);
  const [repo, setRepo] = useState(cfg.repo);
  const signedIn = cfg.tmdb !== '' && cfg.gh !== '';

  return (
    <>
      <h2
        id="sheet-title"
        className="m-0 font-display text-xl leading-[1.15] font-bold"
      >
        Настройки
      </h2>
      <Field
        label="Ключ TMDB"
        hint="API Key или API Read Access Token со страницы themoviedb.org/settings/api"
        autoComplete="off"
        spellCheck={false}
        value={tmdb}
        onChange={(e) => setTmdb(e.target.value)}
      />
      <Field
        label="Ключ OMDb"
        hint="Бесплатный ключ с omdbapi.com/apikey.aspx: «Эмми» на карточках сериалов"
        autoComplete="off"
        spellCheck={false}
        value={omdb}
        onChange={(e) => setOmdb(e.target.value)}
      />
      <Field
        label="Токен GitHub"
        hint="Fine-grained token с доступом Contents: Read and write к репозиторию ниже"
        type="password"
        autoComplete="off"
        spellCheck={false}
        value={gh}
        onChange={(e) => setGh(e.target.value)}
      />
      <Field
        label="Репозиторий с данными"
        autoComplete="off"
        spellCheck={false}
        value={repo}
        onChange={(e) => setRepo(e.target.value)}
      />
      {/* Поле каталога, а не ключ: появляется вместе с каталогом. */}
      {signedIn && (
        <Field
          label="Зеркало HDRezka"
          hint="Адрес зеркала, которое у вас открывается, например rezka.ag: в окне фильма появится ссылка на поиск по названию. Пусто — ссылки нет. Хранится вместе с кинотекой: одно на всех устройствах"
          autoComplete="off"
          spellCheck={false}
          inputMode="url"
          value={mirror}
          onChange={(e) => setMirror(e.target.value)}
        />
      )}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Button
          onClick={() => {
            services.config.set({
              tmdb: tmdb.trim(),
              gh: gh.trim(),
              repo: repo.trim() || DEFAULT_REPO,
              omdb: omdb.trim(),
            });
            const host = rezkaHost(mirror);
            if (signedIn && host !== rezkaOf(catalog)) {
              services.catalog.change(
                setRezka(host),
                commitMessage.rezka(host),
              );
            }
            services.notify('Сохранено');
            nav.back();
          }}
        >
          Сохранить
        </Button>
        <Button
          variant="ghost"
          onClick={() =>
            downloadText(
              `kinoteka-${new Date().toLocaleDateString('sv')}.json`,
              JSON.stringify(catalog, null, 1),
            )
          }
        >
          Скачать кинотеку
        </Button>
      </div>
      {signedIn && <PasswordFileForm />}
      <NavRow
        extra={
          signedIn && (
            <ConfirmButton
              label="Выйти на этом устройстве"
              confirmLabel="Точно выйти?"
              onConfirm={() => {
                services.config.set((c) => ({
                  tmdb: '',
                  gh: '',
                  repo: c.repo,
                  omdb: '',
                }));
                services.catalog.reset();
                void services.clearTmdbCache();
                services.notify('Вы вышли');
                nav.back();
              }}
            />
          )
        }
      />
    </>
  );
}
