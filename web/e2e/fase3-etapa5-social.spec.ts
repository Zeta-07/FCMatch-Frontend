import { test, expect, type Page, type Route } from '@playwright/test';

// Fase 3 — Etapa 5 (Web): RF-08 (Mis amigos, Solicitudes recibidas/enviadas,
// Buscar con relación, Perfil público y restringido), Bloqueados en Ajustes y
// modal de Denuncias con API mockeada conforme al contrato OpenAPI.
const uuid = (n: number) => `f47ac10b-58cc-4372-a567-${String(n).padStart(12, '0')}`;
const stamp = '2026-12-20T12:00:00.000Z';

const answer = (route: Route, body: unknown, status = 200) =>
  route.fulfill({
    status,
    contentType: 'application/json',
    body: body === undefined ? '' : JSON.stringify(body),
  });

interface SocialMockState {
  friends: Array<{
    friendshipId: string;
    since: string;
    user: {
      publicId: string;
      publicNumber: string;
      username: string;
      leagueName: string | null;
      avatar: null;
      avatarSuppressed: boolean;
    };
  }>;
  received: Array<{
    id: string;
    direction: 'received';
    status: 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'invalidated';
    counterpart: {
      publicId: string;
      publicNumber: string;
      username: string;
      leagueName: string | null;
      avatar: null;
      avatarSuppressed: boolean;
    };
    createdAt: string;
    respondedAt: string | null;
  }>;
  sent: Array<{
    id: string;
    direction: 'sent';
    status: 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'invalidated';
    counterpart: {
      publicId: string;
      publicNumber: string;
      username: string;
      leagueName: string | null;
      avatar: null;
      avatarSuppressed: boolean;
    };
    createdAt: string;
    respondedAt: string | null;
  }>;
  blocked: Array<{
    publicId: string;
    publicNumber: string;
    username: string;
    blockedAt: string;
  }>;
  reportMode: 'ok' | 'duplicate' | 'rate_limit';
  submittedReports: unknown[];
}

function createState(): SocialMockState {
  return {
    friends: [1, 2, 3, 4, 5].map((i) => ({
      friendshipId: uuid(500 + i),
      since: stamp,
      user: {
        publicId: uuid(10 + i),
        publicNumber: `2000000${i}`,
        username: `Amigo${i}`,
        leagueName: `Liga ${i}`,
        avatar: null,
        avatarSuppressed: false,
      },
    })),
    received: [
      {
        id: uuid(601),
        direction: 'received',
        status: 'pending',
        counterpart: {
          publicId: uuid(31),
          publicNumber: '30000001',
          username: 'Entrante1',
          leagueName: 'Liga Este',
          avatar: null,
          avatarSuppressed: false,
        },
        createdAt: stamp,
        respondedAt: null,
      },
    ],
    sent: [
      {
        id: uuid(701),
        direction: 'sent',
        status: 'pending',
        counterpart: {
          publicId: uuid(41),
          publicNumber: '40000001',
          username: 'Enviado1',
          leagueName: 'Liga Oeste',
          avatar: null,
          avatarSuppressed: false,
        },
        createdAt: stamp,
        respondedAt: null,
      },
    ],
    blocked: [
      {
        publicId: uuid(51),
        publicNumber: '50000001',
        username: 'Bloqueado1',
        blockedAt: stamp,
      },
    ],
    reportMode: 'ok',
    submittedReports: [],
  };
}

async function setupSocialStub(
  page: Page,
  state: SocialMockState,
  theme: 'dark' | 'light' = 'dark',
) {
  await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
  const proof = { csrfToken: 'etapa5-csrf', csrfExpiresAt: stamp };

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
        accessToken: 'etapa5.access',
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
    if (url.pathname === '/api/v1/tournaments') {
      return answer(route, { page: 1, limit: 20, total: 0, items: [] });
    }

    // Friends list & removal
    if (url.pathname === '/api/v1/friends' && request.method() === 'GET') {
      const pageNum = Number(url.searchParams.get('page') ?? '1');
      const limit = Number(url.searchParams.get('limit') ?? '4');
      const start = (pageNum - 1) * limit;
      return answer(route, {
        page: pageNum,
        limit,
        total: state.friends.length,
        items: state.friends.slice(start, start + limit),
      });
    }
    if (url.pathname.startsWith('/api/v1/friends/') && request.method() === 'DELETE') {
      const pub = url.pathname.split('/')[4];
      state.friends = state.friends.filter((f) => f.user.publicNumber !== pub);
      return answer(route, undefined, 204);
    }

    // Friend requests
    if (url.pathname === '/api/v1/friends/requests' && request.method() === 'GET') {
      const direction = url.searchParams.get('direction') ?? 'received';
      const pageNum = Number(url.searchParams.get('page') ?? '1');
      const limit = Number(url.searchParams.get('limit') ?? '4');
      const list = (direction === 'sent' ? state.sent : state.received).filter(
        (r) => r.status === 'pending',
      );
      const start = (pageNum - 1) * limit;
      return answer(route, {
        page: pageNum,
        limit,
        total: list.length,
        items: list.slice(start, start + limit),
      });
    }
    if (url.pathname === '/api/v1/friends/requests' && request.method() === 'POST') {
      const body = request.postDataJSON() as { targetPublicId: string };
      const created = {
        id: uuid(799),
        direction: 'sent' as const,
        status: 'pending' as const,
        counterpart: {
          publicId: uuid(99),
          publicNumber: body.targetPublicId,
          username: 'NuevoRival',
          leagueName: 'Liga Nueva',
          avatar: null,
          avatarSuppressed: false,
        },
        createdAt: stamp,
        respondedAt: null,
      };
      state.sent = [created, ...state.sent];
      return answer(route, created, 201);
    }
    const reqDetailMatch = /^\/api\/v1\/friends\/requests\/([^/]+)$/.exec(url.pathname);
    if (reqDetailMatch && request.method() === 'GET') {
      const id = reqDetailMatch[1];
      const found = [...state.received, ...state.sent].find((r) => r.id === id);
      if (!found) {
        return answer(
          route,
          { error: { code: 'NOT_FOUND', message: 'Solicitud no encontrada', details: [] } },
          404,
        );
      }
      return answer(route, found);
    }
    const reqActionMatch = /^\/api\/v1\/friends\/requests\/([^/]+)\/(accept|reject|cancel)$/.exec(
      url.pathname,
    );
    if (reqActionMatch && request.method() === 'POST') {
      const [, id, action] = reqActionMatch;
      const found = [...state.received, ...state.sent].find((r) => r.id === id);
      if (!found) {
        return answer(
          route,
          { error: { code: 'NOT_FOUND', message: 'No encontrada', details: [] } },
          404,
        );
      }
      found.status =
        action === 'accept' ? 'accepted' : action === 'reject' ? 'rejected' : 'cancelled';
      found.respondedAt = stamp;
      if (action === 'accept') {
        state.friends = [
          {
            friendshipId: uuid(850),
            since: stamp,
            user: found.counterpart,
          },
          ...state.friends,
        ];
      }
      return answer(route, found);
    }

    // Blocks
    if (url.pathname === '/api/v1/blocks' && request.method() === 'GET') {
      const pageNum = Number(url.searchParams.get('page') ?? '1');
      const limit = Number(url.searchParams.get('limit') ?? '4');
      const start = (pageNum - 1) * limit;
      return answer(route, {
        page: pageNum,
        limit,
        total: state.blocked.length,
        items: state.blocked.slice(start, start + limit),
      });
    }
    if (url.pathname === '/api/v1/blocks' && request.method() === 'POST') {
      const body = request.postDataJSON() as { targetPublicId: string };
      const friend = state.friends.find((f) => f.user.publicNumber === body.targetPublicId);
      const item = {
        publicId: friend?.user.publicId ?? uuid(900),
        publicNumber: body.targetPublicId,
        username: friend?.user.username ?? 'RivalBloqueado',
        blockedAt: stamp,
      };
      state.friends = state.friends.filter((f) => f.user.publicNumber !== body.targetPublicId);
      state.blocked = [item, ...state.blocked];
      return answer(route, { blocked: item }, 201);
    }
    if (url.pathname.startsWith('/api/v1/blocks/') && request.method() === 'DELETE') {
      const pub = url.pathname.split('/')[4];
      state.blocked = state.blocked.filter((b) => b.publicNumber !== pub);
      return answer(route, undefined, 204);
    }

    // Safety reports
    if (url.pathname === '/api/v1/reports' && request.method() === 'POST') {
      const body = request.postDataJSON();
      if (state.reportMode === 'duplicate') {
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
      if (state.reportMode === 'rate_limit') {
        return answer(
          route,
          {
            error: {
              code: 'RATE_LIMITED',
              message: 'Has alcanzado el límite horario de denuncias.',
              details: [],
            },
          },
          429,
        );
      }
      state.submittedReports.push(body);
      return answer(route, { id: uuid(950), status: 'received', createdAt: stamp }, 201);
    }

    // Search users with relationship
    if (url.pathname === '/api/v1/users' && request.method() === 'GET') {
      return answer(route, {
        items: [
          {
            publicNumber: '90000001',
            username: 'NuevoRival',
            leagueName: 'Liga Nueva',
            avatar: null,
            statistics: null,
            history: [],
            relationship: {
              status: 'none',
              requestId: null,
              canSendRequest: true,
              cooldownUntil: null,
            },
          },
          {
            publicNumber: '30000001',
            username: 'Entrante1',
            leagueName: 'Liga Este',
            avatar: null,
            statistics: null,
            history: [],
            relationship: {
              status: 'incoming_request',
              requestId: uuid(601),
              canSendRequest: false,
              cooldownUntil: null,
            },
          },
          {
            publicNumber: '90000002',
            username: 'EnEspera',
            leagueName: null,
            avatar: null,
            statistics: null,
            history: [],
            relationship: {
              status: 'none',
              requestId: null,
              canSendRequest: false,
              cooldownUntil: '2026-12-21T15:30:00.000Z',
            },
          },
        ],
        nextCursor: null,
      });
    }

    // Public profiles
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
    if (url.pathname === '/api/v1/users/20000001') {
      const stillFriend = state.friends.some((f) => f.user.publicNumber === '20000001');
      return answer(route, {
        publicNumber: '20000001',
        username: 'Amigo1',
        leagueName: 'Liga 1',
        avatar: null,
        statistics: null,
        history: [],
        relationship: {
          status: stillFriend ? 'friends' : 'none',
          requestId: null,
          canSendRequest: !stillFriend,
          cooldownUntil: null,
        },
      });
    }

    return answer(
      route,
      { error: { code: 'NOT_FOUND', message: 'No encontrado', details: [] } },
      404,
    );
  });
}

test('Web Etapa 5: Mis amigos paginado por 4, Solicitudes recibidas/enviadas, modal de detalle y Buscar con relación', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const state = createState();
  await setupSocialStub(page, state, 'dark');

  // 1. Mis amigos muestra 4 elementos y paginador a página 2.
  await page.goto('/amigos');
  await expect(page.getByRole('heading', { name: 'Mis amigos (5)' })).toBeVisible();
  await expect(page.locator('ul[aria-label="Mis amigos"] li.social-row')).toHaveCount(4);
  await page.getByLabel('Página siguiente').click();
  await expect(page).toHaveURL(/pagina=2/);
  await expect(page.locator('ul[aria-label="Mis amigos"] li.social-row')).toHaveCount(1);
  await expect(page.getByText('@Amigo5')).toBeVisible();

  // Eliminar el único amigo de la página 2 regresa automáticamente a la página 1.
  await page.getByRole('button', { name: 'Más opciones para Amigo5' }).click();
  await page.getByRole('menuitem', { name: 'Eliminar amistad' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.getByRole('button', { name: 'Eliminar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Mis amigos (4)' })).toBeVisible();

  // 2. Solicitudes: abrir por deep-link ?detalle= abre fc-request-modal y aceptar actualiza lista.
  await page.goto(`/amigos?vista=solicitudes&tipo=recibidas&detalle=${uuid(601)}`);
  const reqDialog = page.locator('ion-modal.request-modal');
  await expect(reqDialog.getByText('@Entrante1')).toBeVisible();
  await reqDialog.getByRole('button', { name: 'Aceptar', exact: true }).click();
  await expect(reqDialog.getByText('Ahora son amigos')).toBeVisible();
  await reqDialog.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(page).not.toHaveURL(/detalle=/);

  // 3. Solicitudes enviadas: cancelar con confirmación.
  await page.locator('ion-segment.inner-segment ion-segment-button[value="enviadas"]').click();
  await expect(page.getByText('@Enviado1')).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar solicitud' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar solicitud' }).click();
  await expect(page.getByText('Sin solicitudes enviadas')).toBeVisible();

  // 4. Buscar con relaciones del Backend y envío de solicitud.
  await page.locator('ion-segment.amigos-segment ion-segment-button[value="buscar"]').click();
  await page.getByRole('searchbox').fill('Nuevo');
  await page.getByRole('button', { name: 'Buscar' }).click();
  await expect(page.getByText('@NuevoRival')).toBeVisible();
  await expect(page.getByText('@EnEspera')).toBeVisible();
  await page.getByRole('button', { name: 'Añadir amigo' }).click();
  await expect(page.getByText('Enviada', { exact: true })).toBeVisible();
});

test('Web Etapa 5: Perfil público con acciones/bloqueo/denuncia, perfil restringido neutro y Usuarios bloqueados en Ajustes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const state = createState();
  await setupSocialStub(page, state, 'light');

  // 1. Perfil restringido por bloqueo bilateral (403 PROFILE_UNAVAILABLE) muestra panel neutro.
  await page.goto('/usuarios/50000001?origen=amigos');
  await expect(page.getByRole('heading', { name: 'Este perfil no está disponible' })).toBeVisible();
  await expect(page.getByText('No puedes consultar la información de este usuario.')).toBeVisible();

  // 2. Perfil público de amigo: menú Más opciones -> Denunciar (5 categorías, descarte interno y envío 201).
  await page.goto('/usuarios/20000001?origen=amigos');
  await expect(page.locator('.profile-social-bar .row-state', { hasText: 'Amigos' })).toBeVisible();
  await page.getByRole('button', { name: 'Más opciones' }).click();
  await page.getByRole('menuitem', { name: 'Denunciar' }).click();

  const reportModal = page.locator('ion-modal.report-modal');
  await expect(reportModal.getByRole('heading', { name: 'Denunciar usuario' })).toBeVisible();
  await reportModal.locator('ion-textarea textarea').fill('Mensaje ofensivo de prueba');
  await reportModal.getByRole('button', { name: 'Cancelar' }).click();
  await expect(reportModal.getByRole('heading', { name: '¿Descartar denuncia?' })).toBeVisible();
  await reportModal.getByRole('button', { name: 'Seguir editando' }).click();

  // Seleccionar una de las 5 categorías aprobadas y enviar.
  await reportModal.locator('ion-select[label="Motivo *"]').click();
  await page.getByRole('radio', { name: 'Acoso, discriminación o amenazas' }).click();
  await reportModal.getByRole('button', { name: 'Enviar denuncia' }).click();
  await expect(reportModal.getByRole('heading', { name: 'Denuncia recibida' })).toBeVisible();
  expect(state.submittedReports).toHaveLength(1);
  await reportModal.getByRole('button', { name: 'Cerrar', exact: true }).click();

  // 3. Bloquear desde Perfil público cambia a estado neutro.
  await page.getByRole('button', { name: 'Más opciones' }).click();
  await page.getByRole('menuitem', { name: 'Bloquear usuario' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Bloquear' }).click();
  await expect(page.getByRole('heading', { name: 'Este perfil no está disponible' })).toBeVisible();

  // 4. Ajustes -> Usuarios bloqueados mantiene Perfil activo, usa avatar genérico y permite desbloquear.
  await page.goto('/ajustes');
  await expect(page.getByText('2 cuentas bloqueadas.')).toBeVisible();
  await page.getByLabel('Usuarios bloqueados').click();
  await expect(page).toHaveURL(/\/ajustes\/bloqueados$/);
  await expect(page.locator('app-bloqueados-page nav.top-nav a').nth(3)).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.locator('app-bloqueados-page fc-social-avatar img')).toHaveCount(0);
  await page.getByRole('button', { name: 'Desbloquear' }).first().click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Desbloquear' }).click();
  await expect(page.getByRole('heading', { name: 'Cuentas bloqueadas (1)' })).toBeVisible();
});

test('Web Etapa 5: 320px sin desbordamiento en Amigos y Bloqueados en tema oscuro y claro', async ({
  page,
}) => {
  for (const theme of ['dark', 'light'] as const) {
    await page.setViewportSize({ width: 320, height: 640 });
    const state = createState();
    await setupSocialStub(page, state, theme);
    for (const path of ['/amigos', '/ajustes/bloqueados']) {
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
    }
  }
});
