import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const packageName = (JSON.parse(readFileSync('package.json', 'utf8')) as { name: string }).name;
const infrastructurePath = packageName === 'fcmatch-admin' ? '/sistema' : '/estado';

// CI de cada cliente es independiente. En local, por defecto, se usa la API real.
if (packageName === 'fcmatch-admin' && process.env['FCMATCH_E2E_STUB_API'] === '1') {
  test.beforeEach(async ({ context }) => {
    const future = new Date(Date.now() + 7 * 3_600_000).toISOString();
    const idle = new Date(Date.now() + 1_800_000).toISOString();
    const recent = new Date(Date.now() + 900_000).toISOString();
    await context.route('**/api/v1/admin/auth/csrf', (route) =>
      route.fulfill({ json: { csrfToken: 'c'.repeat(43), csrfExpiresAt: future } }),
    );
    await context.route('**/api/v1/admin/auth/refresh', (route) =>
      route.fulfill({
        json: {
          accessToken: 'a'.repeat(40),
          tokenType: 'Bearer',
          expiresIn: 600,
          sessionExpiresAt: future,
          idleExpiresAt: idle,
          recentAuthExpiresAt: recent,
          csrfToken: 'c'.repeat(43),
          csrfExpiresAt: future,
        },
      }),
    );
    await context.route('**/api/v1/admin/auth/session', (route) =>
      route.fulfill({
        json: {
          admin: {
            id: '00000000-0000-4000-8000-000000000001',
            displayName: 'Propietario FCMatch',
            role: 'platform_owner',
          },
          sessionExpiresAt: future,
          idleExpiresAt: idle,
          recentAuthExpiresAt: recent,
          authMethod: 'totp',
          totpConfigured: true,
          remainingRecoveryCodes: 10,
          capabilities: ['admin.session.manage', 'admin.security.manage', 'admin.system.read'],
        },
      }),
    );
  });
}

if (process.env['FCMATCH_E2E_STUB_API'] === '1') {
  test.beforeEach(async ({ context }) => {
    await context.route('**/api/v1/health', (route) =>
      route.fulfill({
        json: { status: 'ok', service: 'fcmatch-api', database: 'connected' },
      }),
    );
  });
}

test('cliente real conecta con API/PostgreSQL y conserva tema en escritorio y móvil', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(infrastructurePath);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('API y PostgreSQL conectados.');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const logo = page.getByRole('img', { name: 'FCMatch', exact: true });
  await expect(logo).toBeVisible();
  expect(await logo.evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(
    0,
  );
  await page.getByRole('button', { name: 'Activar tema claro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  const lightBackground = await page
    .locator('ion-content')
    .evaluate((element) =>
      getComputedStyle(element).getPropertyValue('--ion-background-color').trim(),
    );
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.screenshot({ path: 'test-results/infra-light-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('status')).toHaveText('API y PostgreSQL conectados.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.getByRole('button', { name: 'Activar tema oscuro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const darkBackground = await page
    .locator('ion-content')
    .evaluate((element) =>
      getComputedStyle(element).getPropertyValue('--ion-background-color').trim(),
    );
  expect(lightBackground).not.toBe(darkBackground);
  await page.screenshot({ path: 'test-results/infra-dark-mobile.png', fullPage: true });
  expect(errors).toEqual([]);
});

test('logo y favicon siguen el tema al alternar y recargar sin deformar los originales', async ({
  page,
}) => {
  await page.goto(infrastructurePath);
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const theme of ['dark', 'light', 'dark']) {
      if ((await page.locator('html').getAttribute('data-theme')) !== theme) {
        await page.getByRole('button', { name: /Activar tema (claro|oscuro)/ }).click();
      }
      const source = `assets/branding/${theme === 'light' ? 'Logo.png' : 'Logo-modo-oscuro.png'}`;
      for (const reload of [false, true]) {
        if (reload) await page.reload();
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const logo = page.getByRole('img', { name: 'FCMatch', exact: true });
        await expect(logo).toHaveCount(1);
        await expect(logo).toBeVisible();
        await expect(logo).toHaveAttribute('src', source);
        await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', source);
        await expect
          .poll(() => logo.evaluate((image) => (image as HTMLImageElement).naturalWidth))
          .toBe(2752);
        const dimensions = await logo.evaluate((element) => {
          const image = element as HTMLImageElement;
          return {
            height: image.naturalHeight,
            ratio: image.getBoundingClientRect().width / image.getBoundingClientRect().height,
          };
        });
        expect(dimensions.height).toBe(1536);
        expect(dimensions.ratio).toBeCloseTo(2752 / 1536, 2);
      }
      await page.screenshot({ path: `test-results/logo-${theme}-${width}.png`, fullPage: true });
    }
  }
});

test('muestra error real si la API está inaccesible y permite reintentar', async ({ page }) => {
  await page.route('**/api/v1/health', (route) => route.abort());
  await page.goto(infrastructurePath);
  await expect(page.getByRole('status')).toHaveText('No se pudo conectar con la API.');
  await page.unroute('**/api/v1/health');
  await page.getByRole('button', { name: 'Comprobar conexión' }).click();
  await expect(page.getByRole('status')).toHaveText('API y PostgreSQL conectados.');
});

for (const theme of ['dark', 'light']) {
  test(`S7-D: contraste efectivo de textos y controles de infraestructura ${theme}`, async ({
    page,
  }) => {
    await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
    await page.goto(infrastructurePath);
    await expect(page.getByRole('status')).toHaveText('API y PostgreSQL conectados.');
    await expect
      .poll(() =>
        page.evaluate(() => {
          const luminance = (color: string) => {
            const channels = color
              .match(/[\d.]+/g)!
              .slice(0, 3)
              .map(Number)
              .map((value) =>
                value / 255 <= 0.04045
                  ? value / 255 / 12.92
                  : ((value / 255 + 0.055) / 1.055) ** 2.4,
              );
            return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
          };
          const nodes: Element[] = [
            ...document.querySelectorAll('main h1, main .muted, main [role="status"]'),
          ];
          for (const host of document.querySelectorAll('main ion-button')) {
            const button = host.shadowRoot?.querySelector('button');
            if (button) nodes.push(button);
          }
          return Math.min(
            ...nodes.map((node) => {
              let ancestor: Element | null = node;
              let background = '';
              while (ancestor) {
                const color = getComputedStyle(ancestor).backgroundColor;
                if (color !== 'transparent' && color !== 'rgba(0, 0, 0, 0)') {
                  background = color;
                  break;
                }
                ancestor =
                  ancestor.parentElement ?? (ancestor.getRootNode() as ShadowRoot).host ?? null;
              }
              if (!background) background = getComputedStyle(document.body).backgroundColor;
              const text = luminance(getComputedStyle(node).color);
              const surface = luminance(background);
              return (Math.max(text, surface) + 0.05) / (Math.min(text, surface) + 0.05);
            }),
          );
        }),
      )
      .toBeGreaterThanOrEqual(4.5);
  });

  test(`S7-D: tema ${theme} aplicado antes del render de Angular`, async ({ page }) => {
    await page.addInitScript((value) => {
      if (value === 'light') localStorage.setItem('fcmatch-theme', value);
      else localStorage.removeItem('fcmatch-theme');
    }, theme);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route('**/config.json', async (route) => {
      await gate;
      await route.continue();
    });
    try {
      await page.goto(infrastructurePath, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expect(page.locator('app-root')).toBeEmpty();
      await expect(page.locator('link[rel="icon"]')).toHaveAttribute(
        'href',
        `assets/branding/${theme === 'light' ? 'Logo.png' : 'Logo-modo-oscuro.png'}`,
      );
      release();
      await expect(page.getByRole('status')).toHaveText('API y PostgreSQL conectados.');
    } finally {
      release();
    }
  });
}

test('S7-D: infraestructura responsiva, teclado, objetivos y zoom CSS en ambos temas', async ({
  page,
}) => {
  await page.goto(infrastructurePath);
  await expect(page.getByRole('status')).toHaveText('API y PostgreSQL conectados.');
  for (const theme of ['dark', 'light']) {
    if ((await page.locator('html').getAttribute('data-theme')) !== theme)
      await page.getByRole('button', { name: /Activar tema/ }).click();
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const main = page.locator('main');
      expect(await main.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      for (const button of await page.getByRole('button').all()) {
        if (!(await button.isVisible())) continue;
        await button.scrollIntoViewIfNeeded();
        const box = await button.boundingBox();
        expect(box!.width).toBeGreaterThanOrEqual(24);
        expect(box!.height).toBeGreaterThanOrEqual(24);
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1);
      }
    }
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.evaluate(() => {
      document.documentElement.style.zoom = '2';
    });
    expect(await page.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(
      true,
    );
    await page.evaluate(() => {
      document.documentElement.style.zoom = '';
    });
  }
  await page.reload();
  await expect(page.getByRole('status')).toHaveText('API y PostgreSQL conectados.');
  const check = page.getByRole('button', { name: 'Comprobar conexión', exact: true });
  // Status and Ionic's native disabled binding settle on separate renders.
  // Do not Tab past a legitimately disabled button before checking its focus.
  await expect(check).toBeEnabled();
  const toggle = page.getByRole('button', { name: /Activar tema/ });
  if (packageName === 'fcmatch-admin') {
    await toggle.focus();
    await expect(toggle).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await check.focus();
    await expect(check).toBeFocused();
    await page.keyboard.press('Enter');
  } else {
    await page.keyboard.press('Tab');
    await expect(toggle).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.keyboard.press('Tab');
    await expect(check).toBeFocused();
    await page.keyboard.press('Enter');
  }
  await expect(page.getByRole('status')).toHaveText('API y PostgreSQL conectados.');
});
