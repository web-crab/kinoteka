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
    const cards = page.getByRole('main').getByRole('link');
    const card = await cards.first().boundingBox();
    const next = await cards.nth(1).boundingBox();
    // At least 200 px; the row's columns share the leftover (4 of them at 1280 px).
    expect(card?.width).toBeGreaterThanOrEqual(200);
    expect(card?.width).toBeLessThan(240);
    // 24 px between the cards of a row.
    if (!card || !next) throw new Error('no cards');
    expect(next.y).toBe(card.y);
    expect(Math.round(next.x - (card.x + card.width))).toBe(24);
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
      .getByRole('heading', { level: 2, name: /^В кинотеке/ })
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

test('cards are at least 200 px wide on any computer screen, the row shares the rest', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'mobile', 'computer screens only');
  await page.goto('');
  await login(page);
  const card = page.getByRole('main').getByRole('link').first();
  const widthAt = async (width: number) => {
    await page.setViewportSize({ width, height: 900 });
    return (await card.boundingBox())?.width ?? 0;
  };
  for (const width of [1024, 1439, 1440, 1920, 2560]) {
    const w = await widthAt(width);
    expect(w, `${width} px`).toBeGreaterThanOrEqual(200);
    // One more column would not fit: what is left is shared, less than a card and a gap.
    expect(w, `${width} px`).toBeLessThan(260);
  }
});
