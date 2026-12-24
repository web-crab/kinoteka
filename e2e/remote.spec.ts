import { cards, choice, expect, filters, login, test } from './fixtures';

// The TV's remote: the browser's own spatial navigation moves the focus with the arrows. It
// takes the nearest thing in the arrow's direction, and a TV's screen is wide: what stands
// far along a row loses to a card under it.
test.use({
  launchOptions: { args: ['--enable-spatial-navigation'] },
  viewport: { width: 1920, height: 1080 },
});

test("the remote walks a list's head by rows: along the types to the order, down to the filters' row, along it and down to the cards", async ({
  page,
}, info) => {
  test.skip(info.project.name === 'mobile', 'a TV is a big screen');
  await page.goto('?st=liked');
  await login(page);
  await expect(cards(page)).toHaveCount(3);
  const press = (key: string) => page.keyboard.press(key);
  // What the row has to press, in its order: a chip that would leave nothing is no stop.
  const stops = filters(page).locator('a:visible');
  const focused = page.locator(':focus');
  const lastType = page.getByRole('link', { name: /^Мультсериалы/ });

  // The types end far from the order at the right, and the third card stands nearer.
  await lastType.focus();
  await press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Недавние' })).toBeFocused();
  await press('ArrowLeft');
  await expect(lastType).toBeFocused();
  // From a type ↓ is the filters' row, not the card under the type.
  await page.getByRole('link', { name: /^Фильмы/ }).focus();
  await press('Enter');
  await expect(cards(page)).toHaveCount(2);
  await press('ArrowDown');
  await expect(stops.first()).toBeFocused();
  // → goes chip by chip, over those that are not to be pressed, and the row ends where it
  // ends: no card far below it.
  const last = (await stops.count()) - 1;
  expect(last).toBeGreaterThan(1);
  for (let i = 1; i <= last; i++) {
    await press('ArrowRight');
    await expect(stops.nth(i)).toBeFocused();
  }
  await press('ArrowRight');
  await expect(stops.nth(last)).toBeFocused();
  // Under the row, the cards; over them, the row.
  await press('ArrowDown');
  await expect(cards(page).and(focused)).toHaveCount(1);
  await press('ArrowUp');
  await expect(stops.and(focused)).toHaveCount(1);
  // «Сбросить» ends the row; pressed, it is gone, and the first choice has the focus.
  await choice(page, 'Признан').focus();
  await press('Enter');
  await expect(choice(page, 'Сбросить')).toBeVisible();
  for (let i = await stops.count(); i > 0; i--) await press('ArrowRight');
  await expect(choice(page, 'Сбросить')).toBeFocused();
  await press('Enter');
  await expect(choice(page, 'Сбросить')).toBeHidden();
  await expect(stops.first()).toBeFocused();
});

test('the remote reaches «⋯» of an own list from its types and walks its menu and its question', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'mobile', 'a TV is a big screen');
  await page.goto(`?tag=${encodeURIComponent('["с друзьями"]')}`);
  await login(page);
  await expect(cards(page)).toHaveCount(2);
  const press = (key: string) => page.keyboard.press(key);
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });

  await page.getByRole('link', { name: /^Всё/ }).focus();
  await press('ArrowUp');
  await expect(button('Изменить список')).toBeFocused();
  await press('ArrowDown');
  await expect(page.getByRole('main').locator('a:focus')).toHaveCount(1);
  await button('Изменить список').focus();
  await press('Enter');
  await press('ArrowDown');
  await expect(button('Переименовать')).toBeFocused();
  await press('ArrowDown');
  await expect(button('Удалить список')).toBeFocused();
  await press('Enter');
  // Вопрос начинается с «Отмена»: лишнее нажатие ничего не удалит.
  await expect(button('Отмена')).toBeFocused();
  await press('ArrowLeft');
  await expect(button('Удалить')).toBeFocused();
  await press('ArrowRight');
  await press('Enter');
  await expect(button('Изменить список')).toBeFocused();
});
