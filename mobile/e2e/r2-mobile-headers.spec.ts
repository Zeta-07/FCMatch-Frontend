import { test, expect, type Page, type Route } from '@playwright/test';

// R2 móvil: comparación de cabeceras principales y distribución de acciones.
// Transporte sintético; no usa la base demo.
const uuid = (n: number) => `f47ac10b-58cc-4372-a567-${String(n).padStart(12, '0')}`;
const stamp = '2026-12-13T04:00:00.000Z';
const notifications = [
  {
    id: uuid(1),
    type: 'participation_withdrawn',
    target: { kind: 'tournament', id: uuid(900), section: 'overview' },
    readAt: null,
    createdAt: stamp,
    updatedAt: stamp,
  },
];
const answer = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

async function stub(page: Page, theme: 'dark' | 'light') {
  await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
  const proof = { csrfToken: 'r2m-csrf', csrfExpiresAt: stamp };
  await page.context().route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return route.abort();
    if (!url.pathname.startsWith('/api/v1/')) return route.fallback();
    if (request.method() === 'OPTIONS') return answer(route, undefined, 204);
    if (url.pathname.endsWith('/health'))
      return answer(route, { status: 'ok', service: 'fcmatch-api', database: 'connected' });
    if (url.pathname.endsWith('/auth/csrf')) return answer(route, proof);
    if (/\/auth\/(refresh|login)$/.test(url.pathname))
      return answer(route, {
        ...proof,
        accessToken: 'r2m.access',
        tokenType: 'Bearer',
        expiresIn: 900,
        sessionExpiresAt: new Date(Date.now() + 86400000).toISOString(),
      });
    if (/\/auth\/logout(-all)?$/.test(url.pathname)) return answer(route, undefined, 204);
    if (url.pathname === '/api/v1/users/me')
      return answer(route, {
        email: 'r2m@fcmatch.test',
        emailVerifiedAt: stamp,
        profile: {
          publicId: uuid(1),
          publicNumber: '12345678',
          username: 'JugadorDemo',
          leagueName: null,
          avatar: null,
          statistics: null,
          history: [],
        },
      });
    if (url.pathname.endsWith('/unread-count')) return answer(route, { unreadCount: 1 });
    if (url.pathname === '/api/v1/notifications')
      return answer(route, {
        items: url.searchParams.get('filter') === 'read' ? [] : notifications,
        nextCursor: null,
      });
    if (url.pathname === '/api/v1/tournaments')
      return answer(route, { page: 1, limit: 20, total: 0, items: [] });
    if (/^\/api\/v1\/tournaments\/[^/]+$/.test(url.pathname))
      return answer(route, {
        id: uuid(900),
        name: 'Liga sintética R2',
        description: '',
        badge: 'generic',
        format: 'league',
        maxParticipants: 8,
        advanceMode: 'free',
        startDate: null,
        status: 'open',
        participantCount: 0,
        createdAt: stamp,
        updatedAt: stamp,
        inviteCode: 'r2',
        joinLink: '/join/r2',
      });
    return answer(
      route,
      { error: { code: 'NOT_FOUND', message: 'Ruta no prevista.', details: [] } },
      404,
    );
  });
}

test.use({ trace: 'off', video: 'off' });
test.describe('R2 móvil: cabeceras y avisos', () => {
  for (const theme of ['dark', 'light'] as const)
    for (const width of [320, 390]) {
      test(`${theme} ${width}: cabeceras principales comparables y avisos ordenados`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 844 });
        await stub(page, theme);
        const metrics: {
          name: string;
          header: { height: number; shadow: string };
          logo: { width: number; height: number };
          brand: { size: number; family: string; text: string };
          toggle: { width: number; height: number; top: number; right: number };
          title: { size: number; family: string; style: string; weight: string };
        }[] = [];
        for (const [name, path, selector] of [
          ['torneos', '/torneos', 'app-tournament-list-page:visible'],
          ['perfil', '/perfil', 'app-profile-page:visible'],
          ['avisos', '/notificaciones', 'app-notifications-page:visible'],
        ] as const) {
          await page.goto(path);
          await expect(page.locator(selector)).toHaveCount(1);
          await page.waitForTimeout(250);
          const root = page.locator(selector);
          const header = root.locator('fc-brand-header ion-header').first();
          const brand = root.locator('fc-brand-header .brand-name').first();
          const toggle = root
            .locator('fc-brand-header fc-theme-toggle')
            .first()
            .getByRole('button');
          const title = root.locator('.page-title, main h1').first();
          const headerBox = (await header.boundingBox())!;
          const logoBox = (await root
            .locator('fc-brand-header fc-brand-logo')
            .first()
            .boundingBox())!;
          const nameBox = (await brand.boundingBox())!;
          const brandBox = (await root
            .locator('fc-brand-header .brand-title')
            .first()
            .boundingBox())!;
          // La cresta visible empieza tras 864/2752 del lienzo; debe quedar
          // pegada al inicio del bloque de marca y a ~8px del nombre.
          const crestLeft = logoBox.x + (logoBox.width * 864) / 2752;
          const crestRight = logoBox.x + (logoBox.width * (864 + 1024)) / 2752;
          expect(Math.abs(crestLeft - brandBox.x)).toBeLessThanOrEqual(1.5);
          expect(nameBox.x - crestRight).toBeGreaterThanOrEqual(6);
          expect(nameBox.x - crestRight).toBeLessThanOrEqual(10);
          const toggleBox = (await toggle.boundingBox())!;
          await expect(toggle).toHaveAccessibleName(/Activar tema (claro|oscuro)/);
          metrics.push({
            name,
            header: {
              height: headerBox.height,
              shadow: await header.evaluate((el) => getComputedStyle(el).boxShadow),
            },
            logo: { width: logoBox.width, height: logoBox.height },
            brand: await brand.evaluate((el) => {
              const style = getComputedStyle(el);
              return {
                size: Number.parseFloat(style.fontSize),
                family: style.fontFamily,
                text: el.textContent?.trim() ?? '',
              };
            }),
            toggle: {
              width: toggleBox.width,
              height: toggleBox.height,
              top: toggleBox.y,
              right: width - (toggleBox.x + toggleBox.width),
            },
            title: await title.evaluate((el) => {
              const style = getComputedStyle(el);
              return {
                size: Number.parseFloat(style.fontSize),
                family: style.fontFamily,
                style: style.fontStyle,
                weight: style.fontWeight,
              };
            }),
          });
          if (name === 'avisos') {
            const actions = page.locator('.inbox-actions');
            await expect(actions).toHaveCSS('display', 'grid');
            const buttons = actions.getByRole('button');
            const boxes = await Promise.all(
              (await buttons.all()).map(async (button) => (await button.boundingBox())!),
            );
            expect(boxes[0]!.width).toBeGreaterThan(boxes[1]!.width * 1.8);
            expect(Math.abs(boxes[1]!.width - boxes[2]!.width)).toBeLessThanOrEqual(1);
            for (const box of boxes) expect(box.height).toBeGreaterThanOrEqual(44);
          }
          await page.screenshot({ path: `../.local/r2m-review/${theme}-${width}-${name}.png` });
        }
        const [base, perfil, avisos] = metrics;
        // El PNG conserva ~37 % de ancho útil: 8.5rem de contenedor recuperan
        // el tamaño visible que tenía Perfil antes de unificar la cabecera.
        expect(base!.logo.width).toBeGreaterThanOrEqual(130);
        expect(base!.logo.width).toBeLessThanOrEqual(138);
        for (const current of [perfil!, avisos!]) {
          expect(Math.abs(current.header.height - base!.header.height)).toBeLessThanOrEqual(0.5);
          expect(current.header.height).toBeLessThanOrEqual(80);
          expect(current.header.shadow).toBe(base!.header.shadow);
          expect(current.logo).toEqual(base!.logo);
          expect(current.brand.text).toBe('FCMatch');
          expect(current.brand.size).toBe(base!.brand.size);
          expect(current.brand.family).toBe(base!.brand.family);
          expect(current.toggle.width).toBeGreaterThanOrEqual(44);
          expect(current.toggle.height).toBeGreaterThanOrEqual(44);
          expect(Math.abs(current.toggle.top - base!.toggle.top)).toBeLessThanOrEqual(0.5);
          expect(Math.abs(current.toggle.right - base!.toggle.right)).toBeLessThanOrEqual(0.5);
          expect(current.title.family).toContain('Barlow Condensed');
          expect(current.title.style).toBe('italic');
          expect(Math.abs(current.title.size - base!.title.size)).toBeLessThanOrEqual(0.6);
        }
        // Con «Volver» el ancho es más ajustado: la marca no debe desbordar y
        // el control debe navegar realmente de vuelta a Perfil.
        await page.goto('/editar-perfil');
        await expect(page.locator('app-account-form-page:visible')).toHaveCount(1);
        const detailHeader = page
          .locator('app-account-form-page:visible fc-brand-header ion-header')
          .first();
        expect(
          await detailHeader.evaluate((element) => element.scrollWidth <= element.clientWidth + 1),
        ).toBe(true);
        const editBack = detailHeader.getByRole('link', { name: 'Volver', exact: true });
        await expect(editBack).toBeVisible();
        await editBack.click();
        await expect(page).toHaveURL(/\/perfil$/);
        await expect(page.locator('app-profile-page:visible')).toHaveCount(1);
        await page.screenshot({
          path: `../.local/r2m-review/${theme}-${width}-editar.png`,
        });
      });
    }
});
