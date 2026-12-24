import { cards, expect, login, test } from './fixtures';

// The TV's remote: the browser's own spatial navigation moves the focus with the arrows. It
// takes the nearest thing in the arrow's direction, and a TV's screen is wide: what stands
// far along a row loses to a card under it.
test.use({
  launchOptions: { args: ['--enable-spatial-navigation'] },
  viewport: { width: 1920, height: 1080 },
});

test("the remote walks a list's head by rows: along the types to «Фильтры», down the open filters row by row to the cards", async ({
  page,
}, info) => {
  test.skip(info.project.name === 'mobile', 'a TV is a big screen');
  await page.goto('?st=liked');
  await login(page);
  await expect(cards(page)).toHaveCount(3);
  const press = (key: string) => page.keyboard.press(key);
  const choice = (name: string) =>
    page.getByRole('link', { name, exact: true });
  const lastType = page.getByRole('link', { name: /^Мультсериалы/ });
  const filters = page.getByRole('button', { name: /^Фильтры/ });

  // The types end far from the buttons at the right, and the third card stands nearer.
  await lastType.focus();
  await press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Недавние' })).toBeFocused();
  await press('ArrowLeft');
  await expect(lastType).toBeFocused();
  await page.getByRole('link', { name: /^Фильмы/ }).focus();
  await press('Enter');
  await expect(cards(page)).toHaveCount(2);
  await lastType.focus();
  await press('ArrowRight');
  await expect(filters).toBeFocused();
  // Opened, the filters take the focus. A row ends where it ends: no card far below it.
  await press('Enter');
  await expect(choice('Зрелище')).toBeFocused();
  await press('ArrowRight');
  await expect(choice('Зрелище')).toBeFocused();
  // Each ↓ is the next row, wherever its choices stand; under the last one, the cards.
  for (const name of ['1990–2014', 'Долгие', 'Признанное']) {
    await press('ArrowDown');
    await expect(choice(name)).toBeFocused();
  }
  await press('ArrowDown');
  await expect(cards(page).first()).toBeFocused();
  // From any type ↓ is the filters' first row, not the card under the type.
  await page.getByRole('link', { name: /^Всё/ }).focus();
  await press('ArrowDown');
  await expect(choice('Зрелище')).toBeFocused();
  // Chosen and closed: the labels of the chosen are the row under the types.
  await press('Enter');
  await press('ArrowUp');
  await press('ArrowRight');
  await expect(filters).toBeFocused();
  await press('Enter');
  await expect(filters).toBeFocused();
  // ↓ is the row's stop nearest to the button: its last one.
  const chosen = page.getByRole('group', { name: 'Выбранные фильтры' });
  await press('ArrowDown');
  await expect(chosen.getByRole('link', { name: 'Сбросить' })).toBeFocused();
  await press('ArrowLeft');
  await expect(chosen.getByRole('link', { name: 'Зрелище' })).toBeFocused();
  // Taken off, the label is gone, and its row with it: the focus is the button's.
  await press('Enter');
  await expect(filters).toBeFocused();
});
