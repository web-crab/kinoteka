import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useCatalog, useCfg, useServices } from '../../app/context';
import { useBack } from '../../app/pages';
import { commitMessage } from '../../shared/domain/catalog';
import { DEFAULT_REPO } from '../../shared/domain/labels';
import { kinopoiskKeyOf, setKinopoiskKey } from '../../shared/domain/kinopoisk';
import { rezkaHost, rezkaOf, setRezka } from '../../shared/domain/rezka';
import { downloadText } from '../../shared/lib/download';
import { Button } from '../../shared/ui/Button';
import { ConfirmButton } from '../../shared/ui/ConfirmButton';
import { Field } from '../../shared/ui/Field';
import { PLACE } from '../../shared/ui/grid';
import { TabTitle } from '../../shared/ui/TabTitle';
import { PlaceTitle } from '../catalog/PlaceTitle';
import { PasswordFileForm } from './PasswordFileForm';

/** Ключи этого устройства, выгрузка, файл для входа и выход. */
export function SettingsPage() {
  const services = useServices();
  const cfg = useCfg();
  const { catalog } = useCatalog();
  const back = useBack();
  const navigate = useNavigate();
  const [tmdb, setTmdb] = useState(cfg.tmdb);
  // Поля каталога помнят только набранное: каталог приходит и при открытых настройках, и прежнее
  // значение стёрло бы новое на всех устройствах.
  const [mirror = rezkaOf(catalog), setMirror] = useState<string>();
  const [kinopoisk = kinopoiskKeyOf(catalog), setKinopoisk] =
    useState<string>();
  const [gh, setGh] = useState(cfg.gh);
  const [repo, setRepo] = useState(cfg.repo);
  const signedIn = cfg.tmdb !== '' && cfg.gh !== '';
  // И с одним ключом вход уже не показывают (`AuthGate`): вернуться к нему можно только выходом.
  const anyKey = cfg.tmdb !== '' || cfg.gh !== '';

  return (
    <main className={PLACE}>
      <TabTitle name="Настройки" />
      <PlaceTitle name="Настройки" />
      <div className="max-w-[560px] tv:max-w-[700px]">
        <Field
          label="Ключ TMDB"
          hint="API Key или API Read Access Token со страницы themoviedb.org/settings/api"
          autoComplete="off"
          spellCheck={false}
          value={tmdb}
          onChange={(e) => setTmdb(e.target.value)}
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
        {/* Поля каталога, а не этого устройства: появляются вместе с ним. */}
        {signedIn && (
          <Field
            label="Ключ Кинопоиска"
            hint="С сайта kinopoiskapiunofficial.tech, чтобы читать рецензии на странице фильма. Хранится вместе с кинотекой: один на всех устройствах"
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={kinopoisk}
            onChange={(e) => setKinopoisk(e.target.value)}
          />
        )}
        {signedIn && (
          <Field
            label="Зеркало HDRezka"
            hint="Адрес зеркала, которое у вас открывается, например rezka.ag: на странице фильма появится ссылка на поиск по названию. Пусто — ссылки нет. Хранится вместе с кинотекой: одно на всех устройствах"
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
              });
              const host = rezkaHost(mirror);
              if (signedIn && host !== rezkaOf(catalog)) {
                services.catalog.change(
                  setRezka(host),
                  commitMessage.rezka(host),
                );
              }
              if (signedIn && kinopoisk.trim() !== kinopoiskKeyOf(catalog)) {
                services.catalog.change(
                  setKinopoiskKey(kinopoisk),
                  commitMessage.kinopoisk(kinopoisk.trim() !== ''),
                );
              }
              services.notify('Сохранено');
              back();
            }}
          >
            Сохранить
          </Button>
          <Button
            variant="ghost"
            onClick={() =>
              downloadText(
                `kinoteka-${new Date().toLocaleDateString('sv')}.json`,
                // Файл может уйти к кому угодно, ключ — нет.
                JSON.stringify({ ...catalog, kinopoisk: undefined }, null, 1),
              )
            }
          >
            Скачать кинотеку
          </Button>
        </div>
        {signedIn && <PasswordFileForm />}
        {anyKey && (
          <div className="mt-7 border-t border-mauve-800 pt-5">
            <ConfirmButton
              label="Выйти на этом устройстве"
              confirmLabel="Точно выйти?"
              onConfirm={() => {
                services.config.set((c) => ({
                  tmdb: '',
                  gh: '',
                  repo: c.repo,
                }));
                services.catalog.reset();
                void services.clearCache();
                void services.forgetFollow();
                // Не «Назад»: прошлый шаг бывает тоже настройками (шестерёнку нажали
                // дважды), а на них входа нет.
                void navigate({ to: '/', replace: true });
              }}
            />
          </div>
        )}
      </div>
    </main>
  );
}
