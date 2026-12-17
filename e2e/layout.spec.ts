import { expect, login, test } from './fixtures';

test('the lists sit in a bar at the bottom of a phone and in a column on the left of a computer', async ({
  page,
}, info) => {
  await page.goto('');
  await login(page);
  const lists = await page
    .getByRole('navigation', { name: 'Статусы' })
    .boundingBox();
  const main = await page.getByRole('main').boundingBox();
  const viewport = page.viewportSize();
  if (!lists || !main || !viewport) throw new Error('no layout');
  if (info.project.name === 'mobile') {
    expect(Math.round(lists.y + lists.height)).toBe(viewport.height);
    expect(Math.round(lists.width)).toBe(viewport.width);
  } else {
    expect(lists.x + lists.width).toBeLessThanOrEqual(260);
    expect(main.x).toBeGreaterThanOrEqual(248);
    const card = await page
      .getByRole('main')
      .getByRole('button')
      .first()
      .boundingBox();
    // At least 172 px; the row's columns share the leftover (5 of them at 1280 px).
    expect(card?.width).toBeGreaterThanOrEqual(172);
    expect(card?.width).toBeLessThan(190);
    // The list title stands on one line with the logo: same top, same size.
    const logo = await page.getByRole('heading', { level: 1 }).boundingBox();
    const title = await page
      .getByRole('main')
      .getByRole('heading', { level: 2 })
      .boundingBox();
    expect(title?.y).toBe(logo?.y);
    expect(title?.height).toBe(logo?.height);
    // So does the first title of the search results.
    await page.getByRole('searchbox', { name: 'Поиск' }).fill('мат');
    const found = await page
      .getByRole('main')
      .getByRole('heading', { level: 2, name: /^В каталоге/ })
      .boundingBox();
    expect(found?.y).toBe(logo?.y);
    expect(found?.height).toBe(logo?.height);
    // And the title of the search page.
    await page.getByRole('button', { name: 'Очистить', exact: true }).click();
    const home = await page
      .getByRole('main')
      .getByRole('heading', { level: 2, name: 'Поиск', exact: true })
      .boundingBox();
    expect(home?.y).toBe(logo?.y);
    expect(home?.height).toBe(logo?.height);
  }
});

test('from 1440 px wide the cards are at least 240 px, narrower screens keep 172', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'mobile', 'computer screens only');
  await page.goto('');
  await login(page);
  const card = page.getByRole('main').getByRole('button').first();
  const widthAt = async (width: number) => {
    await page.setViewportSize({ width, height: 900 });
    return (await card.boundingBox())?.width ?? 0;
  };
  expect(await widthAt(1439)).toBeLessThan(200);
  for (const width of [1440, 1920, 2560]) {
    const w = await widthAt(width);
    expect(w, `${width} px`).toBeGreaterThanOrEqual(240);
    expect(w, `${width} px`).toBeLessThan(310);
  }
});
