import type { Page } from '@playwright/test';
import catalog from '../src/backend/fixtures/catalog.json' with { type: 'json' };
import { expect, login, statusTab, test } from './fixtures';

// «Ждётся» насквозь: ссылка, список, окно и выключатель «Следить».

/** Подписи, по которым тесты находят своё. */
const WAIT = /Ждётся/;
const FOLLOW = 'Следить';
/** Коралловая плашка серии: увиденную сменяет плашка с датой. */
const FRESH_BADGE = 'Новая серия';
/** Счётчик нового у ссылки: в колонке число, в нижней полосе телефона точка. */
const FRESH_COUNT = /новых: 1|Есть новое/;

/** Ссылка в колонке компьютера или пятая ячейка полосы телефона. */
const waitLink = (page: Page) => page.getByRole('link', { name: WAIT });
const followSwitch = (page: Page) =>
  page.getByRole('dialog').getByRole('switch', { name: FOLLOW });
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

test('«Ждётся» opens its list; a title with something new is no longer new once its window was open', async ({
  page,
}) => {
  await withAiringSeries(page);
  await page.goto('');
  await login(page);
  await expect(waitLink(page)).toHaveAccessibleName(FRESH_COUNT);
  await waitLink(page).click();
  await expect(page).toHaveURL(/[?&]wait=/);
  await expect(card(page, SERIES)).toContainText(FRESH_BADGE);

  await card(page, SERIES).click();
  await expect(followSwitch(page)).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  // Окно закрылось на тот же список: запись в нём, но уже не новая.
  await expect(page).toHaveURL(/[?&]wait=/);
  await expect(card(page, SERIES)).toBeVisible();
  await expect(card(page, SERIES)).not.toContainText(FRESH_BADGE);
  await expect(waitLink(page)).not.toHaveAccessibleName(FRESH_COUNT);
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
    .getByRole('region', { name: 'Наугад' })
    .locator(`a[href*="${SERIES}"]`);
  await expect(slide).toContainText(FRESH_BADGE);
  await expect(slide).toBeInViewport({ ratio: 0.9 });
});

test('«Следить» off in the window takes the title off the list', async ({
  page,
}) => {
  await withAiringSeries(page);
  await page.goto('?wait=1');
  await login(page);
  await card(page, SERIES).click();
  await expect(followSwitch(page)).toBeChecked();
  await followSwitch(page).click();
  await expect(followSwitch(page)).not.toBeChecked();
  // «Назад» уводит из окна, как из любого другого.
  await page.goBack();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/[?&]wait=/);
  await expect(card(page, SERIES)).toHaveCount(0);
});

test('«Следить» on a title outside the catalog puts it into «Напотом» and into «Ждётся»', async ({
  page,
}) => {
  await page.goto(FILM.slice(1));
  await login(page);
  await expect(followSwitch(page)).not.toBeChecked();
  await followSwitch(page).click();
  await expect(followSwitch(page)).toBeChecked();
  // Окно открыто по ссылке: Esc меняет его на каталог.
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  await statusTab(page, 'Напотом').click();
  await expect(card(page, FILM)).toBeVisible();
  await waitLink(page).click();
  await expect(card(page, FILM)).toBeVisible();
});
