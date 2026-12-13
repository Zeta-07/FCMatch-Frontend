import { test, expect, type Page, type Route } from '@playwright/test';

// R2: cabecera Web compacta, notificaciones sin redundancias y acciones
// contenidas. Transporte sintético explícito; no usa la base demo.
const uuid = (n: number) => `f47ac10b-58cc-4372-a567-${String(n).padStart(12, '0')}`;
const stamp = '2026-12-12T12:00:00.000Z';
const item = (n: number, read = false) => ({
  id: uuid(n),
  type: n === 1 ? 'participation_withdrawn' : 'match_created',
  target: { kind: 'tournament', id: uuid(900), section: 'overview' },
  readAt: read ? stamp : null,
  createdAt: stamp,
  updatedAt: stamp,
});
const answer = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

async function stub(page: Page, theme: 'dark' | 'light') {
  await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
  const proof = { csrfToken: 'r2-csrf', csrfExpiresAt: stamp };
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
        accessToken: 'r2.access',
        tokenType: 'Bearer',
        expiresIn: 900,
        sessionExpiresAt: new Date(Date.now() + 86400000).toISOString(),
      });
    if (/\/auth\/logout(-all)?$/.test(url.pathname)) return answer(route, undefined, 204);
    if (url.pathname === '/api/v1/users/me')
      return answer(route, {
        email: 'r2@fcmatch.test',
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
    if (url.pathname.endsWith('/unread-count')) return answer(route, { unreadCount: 2 });
    if (url.pathname === '/api/v1/notifications')
      return answer(route, {
        items:
          url.searchParams.get('filter') === 'read' ? [item(2, true)] : [item(1), item(2, true)],
        nextCursor: null,
      });
    if (/\/notifications\/[^/]+\/read$/.test(url.pathname)) return answer(route, item(1, true));
    if (url.pathname.endsWith('/read-all')) return answer(route, { updatedCount: 2 });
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

const header = (page: Page) => page.locator('fc-page-frame .identity-header');

test.use({ trace: 'off', video: 'off' });
test.describe('R2: cabecera y notificaciones', () => {
  for (const theme of ['dark', 'light'] as const)
    for (const width of [320, 390, 768, 1440]) {
      test(`${theme} ${width}: cabecera compacta, una sola cabecera de página y acciones contenidas`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 900 });
        await stub(page, theme);
        await page.goto('/notificaciones');
        const screen = page.locator('app-notifications-page:visible');
        const title = screen.getByRole('heading', { level: 1, name: 'Tu actividad, al día.' });
        await expect(title).toBeVisible();
        await expect(title).toBeFocused();
        // Sin segundo título que repita la pantalla.
        await expect(screen.getByRole('heading', { level: 2, name: 'Notificaciones' })).toHaveCount(
          0,
        );
        await expect(header(page)).toBeVisible();
        const height = (await header(page).boundingBox())!.height;
        console.info(`R2 ${theme} ${width}: cabecera ${height}px`);
        expect(height).toBeLessThanOrEqual(width <= 480 ? 120 : width <= 900 ? 140 : 90);
        expect(
          await header(page).evaluate((element) => element.scrollWidth <= element.clientWidth + 1),
        ).toBe(true);
        const nav = page.getByRole('navigation', { name: 'Principal' });
        const links = nav.locator('a');
        await expect(links).toHaveCount(4);
        for (const link of await links.all()) {
          const box = (await link.boundingBox())!;
          expect(box.height).toBeGreaterThanOrEqual(44);
          expect(box.width).toBeGreaterThanOrEqual(44);
        }
        const label = nav.locator('a').filter({ hasText: 'Ajustes' }).locator('.nav-label');
        if (width <= 390) await expect(label).toHaveCSS('position', 'absolute');
        else await expect(label).not.toHaveCSS('position', 'absolute');
        const group = screen.getByRole('group', { name: 'Acciones de la bandeja' });
        await expect(group).toBeVisible();
        for (const control of await group.getByRole('button').all()) {
          const box = (await control.boundingBox())!;
          expect(box.height).toBeGreaterThanOrEqual(44);
          if (width === 1440) expect(box.width).toBeLessThanOrEqual(280);
        }
        const open = screen
          .locator('ion-item')
          .first()
          .getByRole('button', { name: /^Abrir:/ });
        await expect(open).toBeInViewport({ ratio: 1 });
        expect((await open.boundingBox())!.width).toBeLessThanOrEqual(200);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        await page.screenshot({
          path: `../.local/r2-review/web/${theme}-${width}-notifications.png`,
          fullPage: false,
        });
        // Coherencia entre cabecera principal y de detalle.
        await page.goto('/torneos');
        await expect(page.locator('app-tournament-list-page:visible')).toHaveCount(1);
        const mainHeight = (await header(page).boundingBox())!.height;
        expect(Math.abs(mainHeight - height)).toBeLessThanOrEqual(2);
        await page.goto('/torneos/crear');
        await expect(page.locator('app-tournament-form-page:visible')).toHaveCount(1);
        const detailHeight = (await header(page).boundingBox())!.height;
        expect(detailHeight).toBeLessThanOrEqual(mainHeight);
        if (width === 1440) expect(detailHeight).toBeLessThanOrEqual(mainHeight - 6);
        await page.screenshot({
          path: `../.local/r2-review/web/${theme}-${width}-header.png`,
          clip: { x: 0, y: 0, width, height: Math.ceil(mainHeight) },
        });
      });
    }
});
