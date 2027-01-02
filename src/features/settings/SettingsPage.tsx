import { useNavigate } from '@tanstack/react-router';
import { useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { useCatalog, useCfg, useServices } from '../../app/context';
import { useBack } from '../../app/pages';
import { commitMessage } from '../../shared/domain/catalog';
import { kinopoiskKeyOf, setKinopoiskKey } from '../../shared/domain/kinopoisk';
import { rezkaHost, rezkaOf, setRezka } from '../../shared/domain/rezka';
import { hasKeys, refusedKeys } from '../../shared/keys';
import { downloadText } from '../../shared/lib/download';
import { Button } from '../../shared/ui/Button';
import { ConfirmButton } from '../../shared/ui/ConfirmButton';
import { Field } from '../../shared/ui/Field';
import { PLACE } from '../../shared/ui/grid';
import { SwapLabel } from '../../shared/ui/SwapLabel';
import { TabTitle } from '../../shared/ui/TabTitle';
import { PlaceTitle } from '../catalog/PlaceTitle';
import { PasswordFileForm } from './PasswordFileForm';
import { Section } from './Section';

/** Что не так с введённым, у своего поля. */
type Wrong = Partial<Record<'tmdb' | 'gh' | 'mirror', string>>;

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

/**
 * Ключи и поля каталога под одной кнопкой; ниже каждое дело своим разделом. Выход первым: за ним
 * сюда ведёт «Кинотека не пускает».
 */
export function SettingsPage() {
  const services = useServices();
  const cfg = useCfg();
  const { catalog, unsaved, refused } = useCatalog();
  const back = useBack();
  const navigate = useNavigate();
  const form = useRef<HTMLDivElement>(null);
  // Поля помнят только набранное. Каталог приходит и при открытых настройках, и прежнее значение
  // стёрло бы новое на всех устройствах; а выйдут в соседней вкладке — ключи уйдут и отсюда.
  const { tmdb: savedTmdb, gh: savedGh } = cfg;
  const [tmdb = savedTmdb, setTmdb] = useState<string>();
  const [gh = savedGh, setGh] = useState<string>();
  const [mirror = rezkaOf(catalog), setMirror] = useState<string>();
  const [kinopoisk = kinopoiskKeyOf(catalog), setKinopoisk] =
    useState<string>();
  const [wrong, setWrong] = useState<Wrong>({});
  const [busy, setBusy] = useState(false);
  const signedIn = hasKeys(cfg);
  const next = { ...cfg, tmdb: tmdb.trim(), gh: gh.trim() };

  /** «Сохранить» не вышло: курсор встаёт в первое поле, которое надо поправить. */
  const refuse = (words: Wrong) => {
    flushSync(() => setWrong(words));
    form.current
      ?.querySelector<HTMLInputElement>('[aria-invalid="true"]')
      ?.focus();
  };

  /** Набранное меняют — слова об ошибке у этого поля уходят, у соседних остаются. */
  const typed =
    (set: (value: string) => void, field?: keyof Wrong) =>
    (e: ChangeEvent<HTMLInputElement>) => {
      set(e.target.value);
      if (field && wrong[field]) setWrong({ ...wrong, [field]: undefined });
    };

  const save = async () => {
    if (busy) return;
    const host = rezkaHost(mirror);
    if (mirror.trim() && !host) {
      refuse({ mirror: 'Не похоже на адрес. Нужен вроде rezka.ag' });
      return;
    }
    if (!next.tmdb || !next.gh) {
      const need = 'Сюда нужен ключ';
      refuse({
        tmdb: next.tmdb ? undefined : need,
        gh: next.gh ? undefined : need,
      });
      return;
    }
    setBusy(true);
    const refused = await refusedKeys(services.backend, next, cfg);
    setBusy(false);
    // Пока ключи проверялись, с устройства вышли: новые открыли бы сайт снова.
    if (services.config.get() !== cfg) return;
    if (refused.tmdb || refused.gh) {
      const words = {
        tmdb: refused.tmdb ? 'Ключ не подошёл. Скопируйте его ещё раз' : '',
        gh: refused.gh ? 'Ключ не подошёл. Проверьте срок и доступ' : '',
      };
      refuse(words);
      // Ушли на другую страницу: поля, у которого стояли бы эти слова, нет.
      if (!form.current)
        services.notify(words.tmdb || words.gh, {
          settings: true,
          mark: 'trouble',
        });
      return;
    }
    services.config.set(next);
    if (host !== rezkaOf(catalog)) {
      services.catalog.change(setRezka(host), commitMessage.rezka(host));
    }
    if (kinopoisk.trim() !== kinopoiskKeyOf(catalog)) {
      services.catalog.change(
        setKinopoiskKey(kinopoisk),
        commitMessage.kinopoisk(kinopoisk.trim() !== ''),
      );
    }
    services.notify('Сохранено');
    // Пока ключи проверялись, могли уйти на другую страницу: с неё не уводим.
    if (form.current) back();
  };

  const logOut = async () => {
    // Выйдут все вкладки: правки, которые не дослала соседняя, берёт эта.
    void services.catalog.refresh();
    // Выход выбросил бы правки, которые ещё в пути.
    if (services.catalog.busy()) {
      services.notify('Дошлём последние правки и выйдем');
      do {
        await services.catalog.idle();
        // Не дошли: остаёмся, и «Выход» уже говорит, что они пропадут.
        if (services.catalog.get().unsaved) return;
        // Тем временем в соседней могли сделать новые.
        void services.catalog.refresh();
      } while (services.catalog.busy());
    }
    services.config.set((c) => ({ tmdb: '', gh: '', repo: c.repo }));
    // Не «Назад»: прошлый шаг бывает тоже настройками (открыли их дважды), а на них
    // входа нет.
    void navigate({ to: '/', replace: true });
  };

  return (
    <main className={PLACE}>
      <TabTitle name="Настройки" />
      <PlaceTitle name="Настройки" />
      <div className="max-w-[560px] tv:max-w-[700px]">
        {signedIn && (
          <Section
            title="Выход"
            note={
              <>
                {(refused || !unsaved) &&
                  'Кинотека не пускает? Выйдите и войдите снова. '}
                {unsaved > 0 ? (
                  // Сброс каталога выбрасывает и неотправленное.
                  <span className="text-mauve-200">
                    Последние правки ещё не сохранились и пропадут
                  </span>
                ) : (
                  'Фильмы и списки останутся'
                )}
              </>
            }
          >
            <div className="mt-4">
              <ConfirmButton
                label="Выйти на этом устройстве"
                confirmLabel="Точно выйти?"
                onConfirm={() => void logOut()}
              />
            </div>
          </Section>
        )}
        {/* Не <form>: после отправки менеджер паролей предложил бы запомнить ключ вместо
            пароля сайта. */}
        <div
          ref={form}
          className="mt-8 first:mt-0"
          onKeyDown={(e) => {
            if (
              e.key === 'Enter' &&
              !e.nativeEvent.isComposing &&
              e.target instanceof HTMLInputElement
            ) {
              void save();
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
              onChange={typed(setTmdb, 'tmdb')}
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
              onChange={typed(setGh, 'gh')}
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
                onChange={typed(setKinopoisk)}
              />
              <Field
                label="Зеркало HDRezka"
                hint="Чтобы сразу искать там фильм. Впишите адрес, который у вас открывается, например rezka.ag"
                error={wrong.mirror}
                autoComplete="off"
                spellCheck={false}
                inputMode="url"
                value={mirror}
                onChange={typed(setMirror, 'mirror')}
              />
            </Section>
          )}
          <Button className="mt-6" aria-busy={busy} onClick={() => void save()}>
            <SwapLabel other="Проверяем…" swapped={busy}>
              Сохранить
            </SwapLabel>
          </Button>
        </div>
        {signedIn && (
          <PasswordFileForm
            stale={next.tmdb !== cfg.tmdb || next.gh !== cfg.gh}
          />
        )}
        {signedIn && (
          <Section
            line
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
      </div>
    </main>
  );
}
