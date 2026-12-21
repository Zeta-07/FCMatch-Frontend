import { test, expect, type Page, type Route } from '@playwright/test';

// Fase 3 — Etapa 4 (Web): navegación definitiva de 4 destinos (sin campana
// separada), Buscar integrado en Amigos, Ajustes en Perfil, ajustes visuales
// aprobados y enrutamiento/etiquetas de Avisos con transporte sintético.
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
  {
    id: uuid(104),
    type: 'tournament_invitation_accepted',
    target: { kind: 'tournament_invitation', id: uuid(302) },
    readAt: stamp,
    createdAt: stamp,
    updatedAt: stamp,
  },
];

async function stub(page: Page, theme: 'dark' | 'light' = 'dark', unreadCount = 3) {
  await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
  const proof = { csrfToken: 'etapa4-csrf', csrfExpiresAt: stamp };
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
        accessToken: 'etapa4.access',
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
    if (url.pathname === `/api/v1/invitations/${uuid(302)}`)
      return answer(route, {
        id: uuid(302),
        tournamentId: uuid(900),
        tournamentName: 'Copa Aceptada',
        tournamentFormat: 'knockout',
        tournamentStatus: 'open',
        maxParticipants: 8,
        occupiedSlots: 4,
        status: 'accepted',
        inviter: {
          publicId: uuid(1),
          publicNumber: '12345678',
          username: 'JugadorDemo',
          leagueName: 'Liga Norte',
          avatar: null,
          avatarSuppressed: false,
        },
        currentOrganizer: {
          publicId: uuid(1),
          publicNumber: '12345678',
          username: 'JugadorDemo',
          leagueName: 'Liga Norte',
          avatar: null,
          avatarSuppressed: false,
        },
        invitee: {
          publicId: uuid(2),
          publicNumber: '87654321',
          username: 'RivalPrueba',
          leagueName: 'Liga Sur',
          avatar: null,
          avatarSuppressed: false,
        },
        canAccept: false,
        alreadyMember: true,
        createdAt: stamp,
        respondedAt: stamp,
        updatedAt: stamp,
      });
    if (url.pathname === '/api/v1/tournaments')
      return answer(route, { page: 1, limit: 20, total: 0, items: [] });
    return answer(
      route,
      { error: { code: 'NOT_FOUND', message: 'No encontrado', details: [] } },
      404,
    );
  });
}

test('Web Etapa 4: 4 destinos exactos sin campana separada, badge en Avisos, Buscar en Amigos y Ajustes en Perfil', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await stub(page, 'dark', 3);
  await page.goto('/torneos');

  // 1. Exactamente 4 destinos en orden Torneos · Amigos · Avisos · Perfil y cero campana separada.
  const navLinks = page.locator('nav.top-nav a');
  await expect(navLinks).toHaveCount(4);
  await expect(navLinks.nth(0).locator('.nav-label')).toHaveText('Torneos');
  await expect(navLinks.nth(1).locator('.nav-label')).toHaveText('Amigos');
  await expect(navLinks.nth(2).locator('.nav-label')).toHaveText('Avisos');
  await expect(navLinks.nth(3).locator('.nav-label')).toHaveText('Perfil');
  await expect(page.locator('.notification-bell')).toHaveCount(0);
  await expect(navLinks.nth(2).locator('.nav-badge')).toHaveText('3');

  // 2. /buscar redirige a /amigos?vista=buscar y el buscador funciona con padding interior y retorno.
  await page.goto('/buscar');
  await expect(page).toHaveURL(/\/amigos\?vista=buscar/);
  await expect(navLinks.nth(1)).toHaveAttribute('aria-current', 'page');

  const searchInput = page.locator('ion-input[type="search"]');
  await expect(searchInput).toBeVisible();
  const paddingStart = await searchInput.evaluate((el) =>
    getComputedStyle(el).getPropertyValue('--padding-start').trim(),
  );
  expect(paddingStart).toMatch(/^(1rem|16px)$/);

  await page.getByRole('searchbox').fill('Rival');
  await page.getByRole('button', { name: 'Buscar' }).click();
  await expect(page.getByText('RivalPrueba')).toBeVisible();
  await page.getByRole('link', { name: 'Ver perfil de RivalPrueba' }).click();
  await expect(page).toHaveURL(/\/usuarios\/87654321/);
  await page.getByLabel('Volver').click();
  await expect(page).toHaveURL(/\/amigos\?vista=buscar/);

  // 3. Ajustes vive dentro de Perfil y mantiene activa la sección Perfil.
  await page.locator('app-amigos-page nav.top-nav a').nth(3).click();
  await expect(page).toHaveURL(/\/perfil$/);
  await expect(
    page.locator('app-profile-page').getByRole('link', { name: 'Ajustes' }),
  ).toBeVisible();
  await page.locator('app-profile-page').getByRole('link', { name: 'Ajustes' }).click();
  await expect(page).toHaveURL(/\/ajustes$/);
  await expect(page.locator('app-settings-page nav.top-nav a').nth(3)).toHaveAttribute(
    'aria-current',
    'page',
  );
});

test('Web Etapa 4: Avisos redirige /notificaciones -> /avisos, muestra etiquetas y abre destinos reales de Fase 3', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await stub(page, 'light', 120);
  await page.goto('/notificaciones');
  await expect(page).toHaveURL(/\/avisos$/);
  await expect(page.locator('nav.top-nav .nav-badge')).toHaveText('99+');

  await expect(page.getByText('Tienes una solicitud de amistad')).toBeVisible();
  await expect(page.getByText('Aceptaron tu solicitud de amistad')).toBeVisible();
  await expect(page.getByText('Tienes una invitación a un torneo')).toBeVisible();
  await expect(page.getByText('Aceptaron tu invitación a un torneo')).toBeVisible();

  await page.getByRole('button', { name: 'Abrir: Tienes una solicitud de amistad' }).click();
  await expect(page).toHaveURL(
    new RegExp(`/amigos\\?vista=solicitudes&tipo=recibidas&detalle=${uuid(201)}`),
  );

  await page.goto('/avisos');
  await page.getByRole('button', { name: 'Abrir: Aceptaron tu solicitud de amistad' }).click();
  await expect(page).toHaveURL(new RegExp(`/amigos\\?vista=mis-amigos&detalle=${uuid(202)}`));

  await page.goto('/avisos');
  await page.getByRole('button', { name: 'Abrir: Tienes una invitación a un torneo' }).click();
  await expect(page).toHaveURL(new RegExp(`/torneos\\?vista=invitaciones&detalle=${uuid(301)}`));

  await page.goto('/avisos');
  await page.getByRole('button', { name: 'Abrir: Aceptaron tu invitación a un torneo' }).click();
  await expect(page).toHaveURL(new RegExp(`/torneos/${uuid(900)}\\?ver=jugadores`));
});

test('Web Etapa 4: ancho 320px sin desbordamiento y badge visible en ambos temas', async ({
  page,
}) => {
  for (const theme of ['dark', 'light'] as const) {
    await page.setViewportSize({ width: 320, height: 640 });
    await stub(page, theme, 4);
    await page.goto('/amigos?vista=buscar');
    await expect(page.locator('nav.top-nav .nav-badge')).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  }
});
