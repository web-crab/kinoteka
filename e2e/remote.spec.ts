import { cards, expect, login, test } from './fixtures';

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
  const filters = page.getByRole('group', { name: 'Фильтры' });
  const choice = (name: string) =>
    filters.getByRole('link', { name, exact: true });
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
  await expect(choice('Напряжённый')).toBeFocused();
  // → goes chip by chip, over those that are not to be pressed, and the row ends where it
  // ends: no card far below it.
  for (const name of ['Серьёзный', 'Признан', '1990–2014', '1990–2014']) {
    await press('ArrowRight');
    await expect(choice(name)).toBeFocused();
  }
  // Under the row, the cards; over them, the row.
  await press('ArrowDown');
  await expect(cards(page).and(focused)).toHaveCount(1);
  await press('ArrowUp');
  await expect(filters.locator('a').and(focused)).toHaveCount(1);
  // «Сбросить» ends the row; pressed, it is gone, and the first choice has the focus.
  await choice('Признан').focus();
  await press('Enter');
  await press('ArrowRight');
  await press('ArrowRight');
  await expect(choice('Сбросить')).toBeFocused();
  await press('Enter');
  await expect(choice('Напряжённый')).toBeFocused();
});
