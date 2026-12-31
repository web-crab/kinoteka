import { useNavigate } from '@tanstack/react-router';
import { useState, type ReactNode } from 'react';
import { useCatalog, useCfg, useServices } from '../../app/context';
import { useBack } from '../../app/pages';
import { commitMessage } from '../../shared/domain/catalog';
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
import { Section } from './Section';

/** Адрес в подсказке: где взять ключ. */
function Out(props: { href: string; children: ReactNode }) {
  return (
    <a
      href={props.href}
      target="_blank"
      rel="noopener noreferrer"
      className="underline underline-offset-4 hover:text-mauve-200"
    >
      {props.children}
    </a>
  );
}

/** Ключи и поля каталога под одной кнопкой; ниже каждое дело своим разделом, выход последним. */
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
  const signedIn = cfg.tmdb !== '' && cfg.gh !== '';
  const [wrong, setWrong] = useState<{ tmdb?: string; gh?: string }>({});

  const save = () => {
    const next = { ...cfg, tmdb: tmdb.trim(), gh: gh.trim() };
    if (!next.tmdb || !next.gh) {
      const need = 'Сюда нужен ключ';
      setWrong({
        tmdb: next.tmdb ? undefined : need,
        gh: next.gh ? undefined : need,
      });
      return;
    }
    services.config.set(next);
    const host = rezkaHost(mirror);
    if (signedIn && host !== rezkaOf(catalog)) {
      services.catalog.change(setRezka(host), commitMessage.rezka(host));
    }
    if (signedIn && kinopoisk.trim() !== kinopoiskKeyOf(catalog)) {
      services.catalog.change(
        setKinopoiskKey(kinopoisk),
        commitMessage.kinopoisk(kinopoisk.trim() !== ''),
      );
    }
    services.notify('Сохранено');
    back();
  };

  const logOut = () => {
    services.config.set((c) => ({ tmdb: '', gh: '', repo: c.repo }));
    services.catalog.reset();
    // «Отменить» в тосте вернуло бы правку в каталог, которого здесь уже нет.
    services.hideToast();
    void services.clearCache();
    void services.forgetFollow();
    // Не «Назад»: прошлый шаг бывает тоже настройками (открыли их дважды), а на них
    // входа нет.
    void navigate({ to: '/', replace: true });
  };

  return (
    <main className={PLACE}>
      <TabTitle name="Настройки" />
      <PlaceTitle name="Настройки" />
      <div className="max-w-[560px] tv:max-w-[700px]">
        {/* Не <form>: после отправки менеджер паролей предложил бы запомнить ключ вместо
            пароля сайта. */}
        <div
          // Одна кнопка на оба раздела: между ними просвет, а не черта.
          className="*:border-0 *:pt-0 *:first:mt-0"
          onKeyDown={(e) => {
            if (
              e.key === 'Enter' &&
              !e.nativeEvent.isComposing &&
              e.target instanceof HTMLInputElement
            ) {
              save();
            }
          }}
        >
          <Section
            title="Ключи"
            note={!signedIn && 'Впишите оба, и кинотека откроется'}
          >
            <Field
              label="Ключ TMDB"
              hint={
                <>
                  Отсюда названия, постеры и поиск. Берётся на{' '}
                  <Out href="https://www.themoviedb.org/settings/api">
                    themoviedb.org
                  </Out>
                  , подойдёт и API Key, и Read Access Token
                </>
              }
              error={wrong.tmdb}
              autoComplete="off"
              spellCheck={false}
              value={tmdb}
              onChange={(e) => setTmdb(e.target.value)}
            />
            <Field
              label="Ключ GitHub"
              hint={
                <>
                  Здесь хранится кинотека. Берётся на{' '}
                  <Out href="https://github.com/settings/personal-access-tokens">
                    github.com
                  </Out>
                  : Fine-grained token, доступ Contents: Read and write к
                  репозиторию {cfg.repo}
                </>
              }
              error={wrong.gh}
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={gh}
              onChange={(e) => setGh(e.target.value)}
            />
          </Section>
          {/* Поля каталога, а не этого устройства: появляются вместе с ним. */}
          {signedIn && (
            <Section
              title="На странице фильма"
              note="Впишите один раз, появится на всех устройствах"
            >
              <Field
                label="Ключ Кинопоиска"
                hint={
                  <>
                    Чтобы читать рецензии. Берётся на{' '}
                    <Out href="https://kinopoiskapiunofficial.tech">
                      kinopoiskapiunofficial.tech
                    </Out>
                  </>
                }
                type="password"
                autoComplete="off"
                spellCheck={false}
                value={kinopoisk}
                onChange={(e) => setKinopoisk(e.target.value)}
              />
              <Field
                label="Зеркало HDRezka"
                hint="Чтобы сразу искать там фильм. Впишите адрес, который у вас открывается, например rezka.ag"
                autoComplete="off"
                spellCheck={false}
                inputMode="url"
                value={mirror}
                onChange={(e) => setMirror(e.target.value)}
              />
            </Section>
          )}
          <Button className="mt-6" onClick={save}>
            Сохранить
          </Button>
        </div>
        {signedIn && <PasswordFileForm />}
        {signedIn && (
          <Section
            title="Копия кинотеки"
            note="Все списки и теги одним файлом, на всякий случай"
          >
            <Button
              variant="ghost"
              className="mt-4"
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
          </Section>
        )}
        {signedIn && (
          <Section
            title="Выход"
            note="Кинотека не пускает? Выйдите и войдите снова. Фильмы и списки останутся"
          >
            <div className="mt-4">
              <ConfirmButton
                label="Выйти на этом устройстве"
                confirmLabel="Точно выйти?"
                onConfirm={logOut}
              />
            </div>
          </Section>
        )}
      </div>
    </main>
  );
}
