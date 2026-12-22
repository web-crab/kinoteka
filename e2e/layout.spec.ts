import { expect, login, test } from './fixtures';

test('the lists sit in a bar at the bottom of a phone and in a column on the left of a computer', async ({
  page,
}, info) => {
  // A list: the home page has no title.
  await page.goto('?st=later');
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

test('title cards: 2 to 5 columns by the width of their page, 140 to 390 px wide; on a wider screen the page stands in the middle', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'mobile', 'the test sets the widths itself');
  await page.goto('?st=later');
  await login(page);
  const main = page.getByRole('main');
  const card = main.getByRole('link').first();
  const columns = () =>
    card.evaluate((c) => {
      // The grid around the card: its corner shares a box with the link.
      let grid = c.parentElement!;
      while (getComputedStyle(grid).display !== 'grid') {
        grid = grid.parentElement!;
      }
      return getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    });
  // The left column at 1024 px takes a column away: the cards keep their width.
  for (const [width, n] of [
    [390, 2],
    [475, 2],
    [476, 3],
    [639, 3],
    [640, 4],
    [935, 4],
    [936, 5],
    [1023, 5],
    [1024, 4],
    [1199, 4],
    [1200, 5],
    [1920, 5],
    [2560, 5],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    expect(await columns(), `${width} px`).toBe(n);
    expect((await card.boundingBox())!.width).toBeGreaterThanOrEqual(140);
  }
  // 1920 px: the page fills the space right of the left column.
  await page.setViewportSize({ width: 1920, height: 900 });
  let box = (await main.boundingBox())!;
  expect(box.x).toBe(248);
  expect(box.x + box.width).toBe(1920);
  expect((await card.boundingBox())!.width).toBeLessThan(390);
  // 2560 px: the cards stop at 390 px, half TMDB's widest poster; the rest is shared
  // on both sides of the page.
  await page.setViewportSize({ width: 2560, height: 900 });
  expect((await card.boundingBox())!.width).toBeCloseTo(390, 0);
  box = (await main.boundingBox())!;
  const left = box.x - 248;
  expect(left).toBeGreaterThan(0);
  expect(2560 - (box.x + box.width)).toBeCloseTo(left, 0);
});
