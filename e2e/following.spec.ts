import type { Page } from '@playwright/test';
import catalog from '../src/backend/fixtures/catalog.json' with { type: 'json' };
import { expect, login, statusTab, test } from './fixtures';

// «Ждётся» насквозь: ссылка, список, страница фильма и выключатель «Следить».

/** Подписи, по которым тесты находят своё. */
const WAIT = /Ждётся/;
const FOLLOW = 'Следить';
/** Слово для чтения с экрана у неувиденной новости карточки. */
const FRESH = 'Новое:';
/** Плашка новой серии на слайде карусели. */
const FRESH_BADGE = 'Новая серия';
/** Счётчик нового у ссылки: в колонке число, в нижней полосе телефона точка. */
const FRESH_COUNT = /новых: 1|есть новое/;

/** Ссылка в колонке компьютера или пятая ячейка полосы телефона. */
const waitLink = (page: Page) => page.getByRole('link', { name: WAIT });
const followSwitch = (page: Page) =>
  page.getByRole('main').getByRole('switch', { name: FOLLOW });
const card = (page: Page, path: string) =>
  page.getByRole('main').locator(`a[href*="${path}"]`);
/** Сериал с идущим сезоном: серия вышла позавчера, следующая через пять дней. */
const SERIES = '/tv/100088';
/** Выдуманный фильм фейкового TMDB: в кино через три месяца. */
const FILM = '/movie/900001';

/**
 * Малый каталог и сериал «Топчика», добавленный давно: сегодняшняя серия у него новая. Кладётся
 * в фейковый репозиторий до старта сайта и только раз: правки теста переживают переход.
 */
async function withAiringSeries(page: Page) {
  const series = {
    id: 'tv:100088',
    tmdb: 100088,
    media: 'tv',
    kind: 'series',
    title: 'Одни из нас',
    orig: 'The Last of Us',
    year: '2023',
    poster: '',
    overview: '',
    status: 'liked',
    added: '2026-10-01T10:00:00.000Z',
    updated: '2026-10-01T10:00:00.000Z',
  };
  const remote = {
    catalog: { ...catalog, items: [...catalog.items, series] },
    sha: 'fake-1',
    log: [],
  };
  await page.addInitScript((json) => {
    if (!localStorage.getItem('kt-dev.remote')) {
      localStorage.setItem('kt-dev.remote', json);
    }
  }, JSON.stringify(remote));
}

test('«Ждётся» opens its list; a title with something new is no longer new once its page was open', async ({
  page,
}) => {
  await withAiringSeries(page);
  await page.goto('');
  await login(page);
  await expect(waitLink(page)).toHaveAccessibleName(FRESH_COUNT);
  await waitLink(page).click();
  await expect(page).toHaveURL(/\/wait$/);
  await expect(card(page, SERIES)).toContainText(FRESH);

  await card(page, SERIES).click();
  await expect(followSwitch(page)).toBeChecked();
  await page.goBack();

  // «Назад» — на тот же список: запись в нём, но уже не новая.
  await expect(page).toHaveURL(/\/wait$/);
  await expect(card(page, SERIES)).toBeVisible();
  await expect(card(page, SERIES)).not.toContainText(FRESH);
  await expect(waitLink(page)).not.toHaveAccessibleName(FRESH_COUNT);
});

test('the type is in the address and takes no step back; the menu opens every type', async ({
  page,
}) => {
  await withAiringSeries(page);
  await page.goto('');
  await login(page);
  await waitLink(page).click();
  await page.getByRole('tab', { name: /^Фильмы/ }).click();
  await expect(page).toHaveURL(/\/wait\?kind=film$/);
  await expect(card(page, SERIES)).toHaveCount(0);
  await page.getByRole('tab', { name: /^Сериалы/ }).click();
  await expect(card(page, SERIES)).toBeVisible();

  await waitLink(page).click();
  await expect(page).toHaveURL(/\/wait$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/wait\?kind=series$/);
  await page.goBack();
  await expect(
    page.getByRole('region', { name: 'Что посмотреть' }),
  ).toBeVisible();
});

test('the home carousel starts with what is new, though follow.json came after the page', async ({
  page,
}) => {
  // Без движения карусель не листает сама: видно то, на чём она встала.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await withAiringSeries(page);
  // Файл «Ждётся» приходит, когда случайные слайды уже на странице.
  await page.addInitScript(() =>
    localStorage.setItem('kt-dev.followDelay', '1500'),
  );
  await page.goto('');
  await login(page);
  await expect(waitLink(page)).toHaveAccessibleName(FRESH_COUNT);
  const slide = page
    .getByRole('region', { name: 'Что посмотреть' })
    .locator(`a[href*="${SERIES}"]`);
  await expect(slide).toContainText(FRESH_BADGE);
  await expect(slide).toBeInViewport({ ratio: 0.9 });
});

test('«Следить» off on the page takes the title off the list', async ({
  page,
}) => {
  await withAiringSeries(page);
  await page.goto('wait');
  await login(page);
  await card(page, SERIES).click();
  await expect(followSwitch(page)).toBeChecked();
  await followSwitch(page).click();
  await expect(followSwitch(page)).not.toBeChecked();
  await page.goBack();
  await expect(page).toHaveURL(/\/wait$/);
  await expect(card(page, SERIES)).toHaveCount(0);
});

test('«Следить» on a title outside the catalog puts it into «Напотом»', async ({
  page,
}) => {
  await page.goto(FILM.slice(1));
  await login(page);
  await expect(followSwitch(page)).not.toBeChecked();
  await followSwitch(page).click();
  await expect(followSwitch(page)).toBeChecked();
  // На телефоне у страницы фильма нет полосы списков: дальше — с главной. Правка к этому
  // времени уже в репозитории.
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('kt-dev.remote')))
    .toContain('movie:900001');
  await page.goto('');

  await statusTab(page, 'Напотом').click();
  // В «Ждётся» он встанет со следующим прогоном задачи.
  await expect(card(page, FILM)).toBeVisible();
});
