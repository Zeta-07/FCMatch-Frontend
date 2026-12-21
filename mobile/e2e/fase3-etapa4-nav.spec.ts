import { test, expect, type Page, type Route } from '@playwright/test';

// Fase 3 — Etapa 4 (móvil): 4 pestañas definitivas (Torneos · Amigos · Avisos · Perfil),
// Buscar integrado en Amigos, Ajustes integrado en Perfil y enrutamiento de Avisos.
const uuid = (n: number) => `f47ac10b-58cc-4372-a567-${String(n).padStart(12, '0')}`;
const stamp = '2026-12-20T12:00:00.000Z';

const answer = (route: Route, body: unknown, status = 200) =>
  route.fulfill({
    status,
    contentType: 'application/json',
    body: body === undefined ? '' : JSON.stringify(body),
  });

const notifications = [
  {
    id: uuid(101),
    type: 'friend_request',
    target: { kind: 'friend_request', id: uuid(201) },
    readAt: null,
    createdAt: stamp,
    updatedAt: stamp,
  },
  {
    id: uuid(102),
    type: 'friend_request_accepted',
    target: { kind: 'friend_request', id: uuid(202) },
    readAt: null,
    createdAt: stamp,
    updatedAt: stamp,
  },
  {
    id: uuid(103),
    type: 'tournament_invitation',
    target: { kind: 'tournament_invitation', id: uuid(301) },
    readAt: null,
    createdAt: stamp,
    updatedAt: stamp,
  },
];

async function stub(page: Page, theme: 'dark' | 'light' = 'dark', unreadCount = 5) {
  await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
  const proof = { csrfToken: 'etapa4-mobile-csrf', csrfExpiresAt: stamp };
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
        accessToken: 'etapa4.mobile.access',
        tokenType: 'Bearer',
        expiresIn: 900,
        sessionExpiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      });
    if (url.pathname === '/api/v1/users/me')
      return answer(route, {
        email: 'etapa4@fcmatch.test',
        emailVerifiedAt: stamp,
        profile: {
          publicId: uuid(1),
          publicNumber: '12345678',
          username: 'JugadorDemo',
          leagueName: 'Liga Norte',
          avatar: null,
          statistics: null,
          history: [],
        },
      });
    if (url.pathname === '/api/v1/users')
      return answer(route, {
        items: [
          {
            publicId: uuid(2),
            publicNumber: '87654321',
            username: 'RivalPrueba',
            leagueName: 'Liga Sur',
            avatar: null,
            statistics: null,
            history: [],
          },
        ],
        nextCursor: null,
      });
    if (url.pathname === '/api/v1/users/87654321')
      return answer(route, {
        publicId: uuid(2),
        publicNumber: '87654321',
        username: 'RivalPrueba',
        leagueName: 'Liga Sur',
        avatar: null,
        statistics: null,
        history: [],
      });
    if (url.pathname.endsWith('/unread-count')) return answer(route, { unreadCount });
    if (url.pathname === '/api/v1/notifications')
      return answer(route, { items: notifications, nextCursor: null });
    if (/\/notifications\/[^/]+\/read$/.test(url.pathname)) {
      const id = url.pathname.split('/')[4];
      const match = notifications.find((n) => n.id === id) ?? notifications[0];
      return answer(route, { ...match, readAt: stamp });
    }
    if (url.pathname === '/api/v1/tournaments')
      return answer(route, { page: 1, limit: 20, total: 0, items: [] });
    return answer(
      route,
      { error: { code: 'NOT_FOUND', message: 'No encontrado', details: [] } },
      404,
    );
  });
}

test('Móvil Etapa 4: 4 pestañas Torneos · Amigos · Avisos · Perfil, Ajustes en Perfil y Buscar en Amigos', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stub(page, 'dark', 5);
  await page.goto('/torneos');

  const tabs = page.locator('ion-tab-bar ion-tab-button');
  await expect(tabs).toHaveCount(4);
  await expect(tabs.nth(0)).toContainText('Torneos');
  await expect(tabs.nth(1)).toContainText('Amigos');
  await expect(tabs.nth(2)).toContainText('Avisos');
  await expect(tabs.nth(3)).toContainText('Perfil');
  await expect(tabs.nth(2).locator('ion-badge')).toHaveText('5');

  // /buscar redirige a /amigos?vista=buscar y mantiene padding interior del buscador.
  await page.goto('/buscar');
  await expect(page).toHaveURL(/\/amigos\?vista=buscar/);
  await expect(tabs.nth(1)).toHaveAttribute('aria-current', 'page');
  const paddingStart = await page
    .locator('ion-input[type="search"]')
    .evaluate((el) => getComputedStyle(el).getPropertyValue('--padding-start').trim());
  expect(paddingStart).toMatch(/^(1rem|16px)$/);

  // Perfil incluye Ajustes y abrir Ajustes mantiene activa la pestaña Perfil con vuelta R2.
  await tabs.nth(3).click();
  await expect(page).toHaveURL(/\/perfil$/);
  await page.getByRole('link', { name: 'Ajustes' }).click();
  await expect(page).toHaveURL(/\/ajustes$/);
  await expect(tabs.nth(3)).toHaveAttribute('aria-current', 'page');
  await expect(page.getByLabel('Volver')).toBeVisible();
});

test('Móvil Etapa 4: Avisos abre destinos reales de Fase 3 y 320px sin desbordamiento en ambos temas', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const theme of ['dark', 'light'] as const) {
    await stub(page, theme, 3);
    await page.goto('/notificaciones');
    await expect(page).toHaveURL(/\/avisos$/);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  }

  await page.getByRole('button', { name: 'Abrir: Tienes una solicitud de amistad' }).click();
  await expect(page).toHaveURL(
    new RegExp(`/amigos\\?vista=solicitudes&tipo=recibidas&detalle=${uuid(201)}`),
  );

  await page.goto('/avisos');
  await page.getByRole('button', { name: 'Abrir: Tienes una invitación a un torneo' }).click();
  await expect(page).toHaveURL(new RegExp(`/torneos\\?vista=invitaciones&detalle=${uuid(301)}`));
});
