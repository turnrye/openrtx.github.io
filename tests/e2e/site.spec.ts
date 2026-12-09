/**
 * The website: the old docsify addresses, the sidebar, where pages are edited, the footer,
 * and the home page with the flasher's radios. The base address is the site's top.
 */
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

/** The flasher's list as this build saved it (scripts/radios.mjs). */
const list = JSON.parse(
  readFileSync(new URL('../../public/flasher/radios.json', import.meta.url), 'utf8'),
) as {
  flasher: string;
  radios: { id: string; name: string; inRelease: boolean }[];
};

test('every page says whose it is, the firmware’s licence, and which commit it was built from', async ({
  page,
}) => {
  for (const address of ['user_guide/', '', 'hardware/c62/']) {
    await page.goto(address);
    const footer = page.getByTestId('site-licence');
    await expect(footer, address).toContainText('© OpenRTX contributors');
    await expect(footer.getByRole('link', { name: 'GPL-3.0-or-later' })).toBeVisible();
    // The website's own text has no licence yet, and the footer does not claim one.
    await expect(footer).toContainText('licence not chosen yet');
    await expect(footer.getByRole('link', { name: '#19' })).toHaveAttribute(
      'href',
      'https://github.com/OpenRTX/openrtx.github.io/issues/19',
    );
    const build = page.getByTestId('site-build');
    await expect(build, address).toHaveText(/^Build [0-9a-f]{7}\.$/);
    const commit = (await build.textContent())!.replace(/^Build |\.$/g, '');
    await expect(build.getByRole('link')).toHaveAttribute(
      'href',
      `https://github.com/OpenRTX/openrtx.github.io/commit/${commit}`,
    );
  }
  await page.getByTestId('site-licence').getByRole('link', { name: 'credits' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Credits');
});

test('every page of the old website is in the sidebar, and the flasher is one link away', async ({
  page,
}) => {
  await page.goto('user_guide/');
  const sidebar = page.locator('#starlight__sidebar');
  // The old site's sidebar, its orphans, and the developers' guide's pages.
  for (const slug of [
    'about',
    'get_in_touch',
    'posts',
    'dev_status',
    'user_guide',
    'developers_guide',
    'hardware/hardware',
    'accessibility',
    'm17/m17',
    'binary_cps_format',
    'docrepository',
    'posts/2025-01-31-hackathon-before-fosdem',
    'get_started',
    'supported_radios',
    'compiling',
    'tests',
    'linux',
    'software',
    'nvm',
    'software_modes',
    'coding_style',
    'peripheral_table',
    'rtxlink',
    'website',
    'at1846_registers',
  ]) {
    await expect(sidebar.locator(`a[href$="/${slug}/"]`), slug).toHaveCount(1);
  }
  await expect(sidebar.locator('a[href="https://github.com/OpenRTX/OpenRTX-external-docs"]')).toHaveCount(1);
  await expect(sidebar.getByRole('link', { name: 'Flash your radio' })).toHaveAttribute('href', list.flasher);
});

test('the old website’s files that are not pages are served where they were', async ({ request }) => {
  // Matrix finds openrtx.org's server here; the emulator, the icons and the manifest have their own addresses.
  const matrix = await request.get('.well-known/matrix/server');
  expect(matrix.status()).toBe(200);
  expect(await matrix.json()).toHaveProperty(['m.server']);
  for (const path of [
    'emulator/',
    'emulator/openrtx_linux.wasm',
    'favicon.ico',
    'icons/favicon-32x32.png',
    'site.webmanifest',
    'browserconfig.xml',
    'CNAME',
  ]) {
    expect((await request.get(path)).status(), path).toBe(200);
  }
});

test('an address of the old docsify site lands on the new page, at the heading it named', async ({
  page,
}) => {
  await page.goto('#/user_guide?id=flashing-openrtx-to-your-radio');
  await expect(page).toHaveURL(/\/user_guide\/#flashing-openrtx-to-your-radio$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Users guide');

  await page.goto('#/hardware/ttwrplus');
  await expect(page).toHaveURL(/\/hardware\/ttwrplus\/$/);
  // The old folder name had capitals; addresses here do not.
  await page.goto('#/M17/m17?id=hardware-modifications');
  await expect(page).toHaveURL(/\/m17\/m17\/#hardware-modifications$/);
  // The old site's own redirects, to the M17 folder, still lead there.
  await page.goto('#/md380_mods');
  await expect(page).toHaveURL(/\/m17\/md380_mods\/$/);
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
});

test('every page is edited where it is kept, in this repository', async ({ page }) => {
  for (const [address, file] of [
    ['user_guide/', 'src/content/docs/user_guide.md'],
    ['hardware/c62/', 'src/content/docs/hardware/c62.md'],
    ['contribute/', 'src/content/docs/contribute.mdx'],
  ]) {
    await page.goto(address);
    await expect(page.getByRole('link', { name: 'Edit page' }), address).toHaveAttribute(
      'href',
      `https://github.com/OpenRTX/openrtx.github.io/edit/master/${file}`,
    );
  }
});

test('the home page leads with a photo, the radio’s own screen and figures counted at build time', async ({
  page,
}) => {
  await page.goto('');
  const hero = page.getByTestId('home-hero');
  await expect(hero.getByRole('heading', { level: 1 })).toHaveText('Firmware that frees your radio');
  await expect(hero).toContainText('OpenRTX is community-built firmware for');
  await expect(hero).toContainText('Free your radio');
  // The photo and the screen both load, the screen at whole pixels.
  const screen = hero.getByTestId('screen-colour').getByRole('img');
  for (const image of [hero.getByRole('img', { name: /T-TWR Plus running OpenRTX/ }), screen]) {
    await expect(image).toBeVisible();
    expect(await image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  }
  await expect(screen).toHaveCSS('image-rendering', 'pixelated');
  const stats = page.getByTestId('home-stats');
  await expect(stats).toContainText(`Radios in the flasher${list.radios.length}`);
  await expect(stats).toContainText(/v\d+\.\d+\.\d+/);
  // The gold button keeps its own colours inside the page's markup, and leads to the flasher.
  const flash = hero.getByRole('link', { name: 'Flash your radio' });
  await expect(flash).toHaveCSS('color', 'rgb(0, 0, 0)');
  await expect(flash).toHaveAttribute('href', list.flasher);
  await expect(hero.getByRole('link', { name: 'Is my radio supported?' })).toHaveAttribute(
    'href',
    /supported_radios\/$/,
  );
});

test('the home page’s radios are the flasher’s released ones, with what each needs for M17', async ({
  page,
}) => {
  await page.goto('');
  const section = page.getByTestId('home-runs-on');
  await expect(section.getByRole('heading', { level: 2 })).toHaveText('Radios that are supported today');
  await expect(section).toContainText('These radios have a supported release.');
  const cards = page.getByTestId('home-radios').getByRole('link');
  await expect(cards).toHaveCount(list.radios.filter((r) => r.inRelease).length);
  // M17 as they come first; no card says whether it was checked.
  await expect(cards.first().getByTestId('home-m17')).toContainText('M17 built in');
  await expect(cards.filter({ hasText: 'MD-UV380' }).getByTestId('home-m17')).toContainText(
    'after a hardware mod',
  );
  await expect(section.getByText(/checked/i)).toHaveCount(0);
  // Each card leads to that radio in the flasher, and its drawing is served by this site.
  await expect(cards.filter({ hasText: 'Module 17' })).toHaveAttribute('href', `${list.flasher}#mod17`);
  const drawing = cards.first().getByRole('img');
  if ((await drawing.count()) > 0) {
    expect(await drawing.evaluate((img: HTMLImageElement) => new URL(img.src).host)).toBe(
      new URL(page.url()).host,
    );
    expect(await drawing.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  }
});

test('the home page names the people behind OpenRTX and its newest posts', async ({ page }) => {
  await page.goto('');
  const people = page.getByTestId('home-people');
  for (const call of ['IU2KIN', 'IU2KWO', 'IU2NUO', 'IU2NRO']) await expect(people).toContainText(call);
  // The team's photos, each with a caption and a description for screen readers.
  const team = page.getByTestId('home-team-photos');
  await expect(team.getByRole('img')).toHaveCount(5);
  await expect(team).toContainText('Ham Radio, Friedrichshafen');
  for (const img of await team.getByRole('img').all()) expect(await img.getAttribute('alt')).toBeTruthy();
  // Contributors only when the build could ask GitHub, each picture served by the site itself.
  const pictures = page.getByTestId('home-contributors').getByRole('img');
  if ((await pictures.count()) > 0) {
    const host = await pictures.first().evaluate((img: HTMLImageElement) => new URL(img.src).host);
    expect(host).toBe(new URL(page.url()).host);
  }
  const news = page.getByTestId('home-news').getByRole('link');
  await expect(news).toHaveCount(3);
  await news.first().click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Office Hours');
});

test('the home page asks for photos through this repository’s issues', async ({ page }) => {
  await page.goto('');
  await expect(page.getByTestId('home-bench').getByRole('link', { name: 'Send a photo' })).toHaveAttribute(
    'href',
    'https://github.com/OpenRTX/openrtx.github.io/issues/new',
  );
  await expect(
    page.getByTestId('home-community').getByRole('link', { name: 'Join on Discord' }),
  ).toBeVisible();
});

test('the home page and a page of the guide load with no failed requests or console errors', async ({
  page,
}) => {
  const problems: string[] = [];
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`));
  for (const address of ['', 'user_guide/', 'hardware/c62/', 'm17/mduv380_mods/']) {
    await page.goto(address, { waitUntil: 'networkidle' });
  }
  expect(problems).toEqual([]);
});

test('the supported radios page lists the flasher’s radios, released ones leading into the flasher', async ({
  page,
}) => {
  await page.goto('supported_radios/');
  const released = page.getByTestId('radios-released');
  const upcoming = page.getByTestId('radios-upcoming');
  for (const radio of list.radios) {
    if (radio.inRelease) {
      await expect(released.getByRole('link', { name: radio.name, exact: true })).toHaveAttribute(
        'href',
        new RegExp(`^${list.flasher.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`),
      );
    } else {
      await expect(upcoming, radio.name).toContainText(radio.name);
    }
  }
});

test('get started leads to the flasher and to the supported radios', async ({ page }) => {
  await page.goto('get_started/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Get started');
  await expect(page.getByRole('link', { name: 'flasher', exact: true })).toHaveAttribute(
    'href',
    list.flasher,
  );
  await page.getByRole('link', { name: 'supported radios' }).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Supported radios');
});
