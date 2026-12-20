import { test, expect, type Page, type Route } from '@playwright/test';

// Fase 3 — Etapa 5 (móvil): RF-08 (Amigos, Solicitudes, Buscar), Perfil público/restringido,
// Ajustes → Usuarios bloqueados (pestaña Perfil activa, vuelta R2, avatar genérico) y Denuncias.
const uuid = (n: number) => `f47ac10b-58cc-4372-a567-${String(n).padStart(12, '0')}`;
const stamp = '2026-12-20T12:00:00.000Z';

const answer = (route: Route, body: unknown, status = 200) =>
  route.fulfill({
    status,
    contentType: 'application/json',
    body: body === undefined ? '' : JSON.stringify(body),
  });

async function setupMobileSocialStub(page: Page, theme: 'dark' | 'light' = 'dark') {
  await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
  const proof = { csrfToken: 'etapa5-mobile-csrf', csrfExpiresAt: stamp };

  let friends = [
    {
      friendshipId: uuid(501),
      since: stamp,
      user: {
        publicId: uuid(11),
        publicNumber: '20000001',
        username: 'AmigoMovil',
        leagueName: 'Liga Movil',
        avatar: null,
        avatarSuppressed: false,
      },
    },
  ];
  let blocked = [
    {
      publicId: uuid(51),
      publicNumber: '50000001',
      username: 'BloqueadoMovil',
      blockedAt: stamp,
    },
  ];
  const received = [
    {
      id: uuid(601),
      direction: 'received' as const,
      status: 'pending' as 'pending' | 'accepted' | 'rejected',
      counterpart: {
        publicId: uuid(31),
        publicNumber: '30000001',
        username: 'EntranteMovil',
        leagueName: 'Liga Sur',
        avatar: null,
        avatarSuppressed: false,
      },
      createdAt: stamp,
      respondedAt: null as string | null,
    },
  ];

  await page.context().route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return route.abort();
    if (!url.pathname.startsWith('/api/v1/')) return route.fallback();
    if (request.method() === 'OPTIONS') return answer(route, undefined, 204);
    if (url.pathname.endsWith('/auth/csrf')) return answer(route, proof);
    if (/\/auth\/(refresh|login)$/.test(url.pathname)) {
      return answer(route, {
        ...proof,
        accessToken: 'etapa5.mobile.access',
        tokenType: 'Bearer',
        expiresIn: 900,
        sessionExpiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      });
    }
    if (url.pathname === '/api/v1/users/me') {
      return answer(route, {
        email: 'etapa5@fcmatch.test',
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
    }
    if (url.pathname.endsWith('/unread-count')) return answer(route, { unreadCount: 1 });
    if (url.pathname === '/api/v1/friends' && request.method() === 'GET') {
      return answer(route, { page: 1, limit: 4, total: friends.length, items: friends });
    }
    if (url.pathname === '/api/v1/friends/requests' && request.method() === 'GET') {
      const dir = url.searchParams.get('direction') ?? 'received';
      const list = dir === 'received' ? received.filter((r) => r.status === 'pending') : [];
      return answer(route, { page: 1, limit: 4, total: list.length, items: list });
    }
    if (url.pathname === `/api/v1/friends/requests/${uuid(601)}` && request.method() === 'GET') {
      return answer(route, received[0]);
    }
    if (
      url.pathname === `/api/v1/friends/requests/${uuid(601)}/accept` &&
      request.method() === 'POST'
    ) {
      received[0].status = 'accepted';
      received[0].respondedAt = stamp;
      friends = [
        { friendshipId: uuid(502), since: stamp, user: received[0].counterpart },
        ...friends,
      ];
      return answer(route, received[0]);
    }
    if (url.pathname === '/api/v1/blocks' && request.method() === 'GET') {
      return answer(route, { page: 1, limit: 4, total: blocked.length, items: blocked });
    }
    if (url.pathname.startsWith('/api/v1/blocks/') && request.method() === 'DELETE') {
      const pub = url.pathname.split('/')[4];
      blocked = blocked.filter((b) => b.publicNumber !== pub);
      return answer(route, undefined, 204);
    }
    if (url.pathname === '/api/v1/reports' && request.method() === 'POST') {
      return answer(
        route,
        {
          error: {
            code: 'REPORT_ALREADY_SUBMITTED',
            message: 'Ya denunciaste este contenido.',
            details: [],
          },
        },
        409,
      );
    }
    if (url.pathname === '/api/v1/users/50000001') {
      return answer(
        route,
        {
          error: {
            code: 'PROFILE_UNAVAILABLE',
            message: 'Este perfil no está disponible.',
            details: [],
          },
        },
        403,
      );
    }
    return answer(
      route,
      { error: { code: 'NOT_FOUND', message: 'No encontrado', details: [] } },
      404,
    );
  });
}

test('Móvil Etapa 5: Amigos, Solicitudes, Denuncia duplicada 409, Perfil restringido y Bloqueados con pestaña Perfil activa', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setupMobileSocialStub(page, 'dark');

  await page.goto('/amigos');
  await expect(page.getByRole('heading', { name: 'Mis amigos (1)' })).toBeVisible();
  await expect(page.getByText('@AmigoMovil')).toBeVisible();

  // Denuncia duplicada (409 REPORT_ALREADY_SUBMITTED) desde menú de amigo.
  await page.getByRole('button', { name: 'Más opciones para AmigoMovil' }).click();
  await page.getByRole('menuitem', { name: 'Denunciar' }).click();
  const reportModal = page.locator('ion-modal.report-modal');
  await reportModal.locator('ion-select[label="Motivo *"]').click();
  await page.getByRole('radio', { name: 'Spam u otros motivos' }).click();
  await reportModal.getByRole('button', { name: 'Enviar denuncia' }).click();
  await expect(
    reportModal.getByText('Ya denunciaste este contenido. Tu denuncia ya fue registrada.'),
  ).toBeVisible();
  await reportModal.getByLabel('Cerrar denuncia').click();
  await reportModal.getByRole('button', { name: 'Descartar' }).click();

  // Aceptar solicitud desde Solicitudes.
  await page.locator('ion-segment.amigos-segment ion-segment-button[value="solicitudes"]').click();
  await expect(page.getByText('@EntranteMovil')).toBeVisible();
  await page.getByRole('button', { name: 'Aceptar', exact: true }).click();
  await expect(page.getByText('Sin solicitudes recibidas')).toBeVisible();

  // Ajustes -> Usuarios bloqueados conserva pestaña Perfil activa y avatar genérico.
  await page.goto('/ajustes');
  await expect(page.getByText('1 cuenta bloqueada.')).toBeVisible();
  await page.getByLabel('Usuarios bloqueados').click();
  await expect(page).toHaveURL(/\/ajustes\/bloqueados$/);
  const tabs = page.locator('ion-tab-bar ion-tab-button');
  await expect(tabs.nth(3)).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('app-bloqueados-page fc-social-avatar img')).toHaveCount(0);
  await page.getByRole('button', { name: 'Desbloquear' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Desbloquear' }).click();
  await expect(page.getByRole('heading', { name: 'No has bloqueado usuarios' })).toBeVisible();
});

test('Móvil Etapa 5: Perfil restringido y 320px sin desbordamiento en tema oscuro y claro', async ({
  page,
}) => {
  for (const theme of ['dark', 'light'] as const) {
    await page.setViewportSize({ width: 320, height: 640 });
    await setupMobileSocialStub(page, theme);
    for (const path of ['/amigos', '/ajustes/bloqueados', '/usuarios/50000001?origen=amigos']) {
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
    }
    await expect(
      page.getByRole('heading', { name: 'Este perfil no está disponible' }),
    ).toBeVisible();
  }
});
