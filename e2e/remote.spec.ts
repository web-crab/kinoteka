import { cards, expect, login, test } from './fixtures';

// The TV's remote: the browser's own spatial navigation moves the focus with the arrows. It
// takes the nearest thing in the arrow's direction, and a TV's screen is wide: what stands
// far along a row loses to a card under it.
test.use({
  launchOptions: { args: ['--enable-spatial-navigation'] },
  viewport: { width: 1920, height: 1080 },
});

test("the remote walks a list's head by rows: along the types to the order, down the filters row by row to the cards", async ({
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

  // The types end far from the order at the right, and the third card stands nearer.
  await lastType.focus();
  await press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Недавние' })).toBeFocused();
  await press('ArrowLeft');
  await expect(lastType).toBeFocused();
  // A type has filters: from a type ↓ is their first row, not the card under the type.
  await page.getByRole('link', { name: /^Фильмы/ }).focus();
  await press('Enter');
  await expect(cards(page)).toHaveCount(2);
  await press('ArrowDown');
  await expect(choice('Напряжённое')).toBeFocused();
  // A row ends where it ends: no card far below it.
  await press('ArrowRight');
  await expect(choice('Серьёзное')).toBeFocused();
  await press('ArrowRight');
  await expect(choice('Серьёзное')).toBeFocused();
  // Each ↓ is the next row, wherever its choices stand; under the last one, the cards.
  for (const name of ['1990–2014', 'Долгие', 'Признанное']) {
    await press('ArrowDown');
    await expect(choice(name)).toBeFocused();
  }
  await press('ArrowDown');
  await expect(cards(page).first()).toBeFocused();
  await press('ArrowUp');
  await expect(choice('Признанное')).toBeFocused();
  // «Сбросить» ends the last row; pressed, it is gone, and the first choice has the focus.
  await press('Enter');
  await press('ArrowRight');
  await expect(choice('Сбросить')).toBeFocused();
  await press('Enter');
  await expect(choice('Напряжённое')).toBeFocused();
});
