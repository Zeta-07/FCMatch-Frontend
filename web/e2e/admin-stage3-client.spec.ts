import { expect, test } from '@playwright/test';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_ID = '22222222-2222-4222-8222-222222222222';
const FUTURE = new Date(Date.now() + 24 * 3_600_000).toISOString();
const NOW = new Date().toISOString();

async function mockAuthenticatedBase(
  page: import('@playwright/test').Page,
  options: {
    restricted?: boolean;
    moderated?: boolean;
    suspendOnAction?: boolean;
  } = {},
) {
  await page.route('**/api/v1/health', (route) =>
    route.fulfill({ json: { status: 'ok', service: 'fcmatch-api', database: 'connected' } }),
  );
  await page.route('**/api/v1/auth/csrf', (route) =>
    route.fulfill({ json: { csrfToken: 'c'.repeat(43), csrfExpiresAt: FUTURE } }),
  );
  await page.route('**/api/v1/auth/refresh', (route) =>
    route.fulfill({
      json: {
        accessToken: 'a'.repeat(40),
        tokenType: 'Bearer',
        expiresIn: 600,
        sessionExpiresAt: FUTURE,
        csrfToken: 'c'.repeat(43),
        csrfExpiresAt: FUTURE,
      },
    }),
  );
  await page.route('**/api/v1/users/me', (route) => {
    if (options.suspendOnAction) {
      return route.fulfill({
        status: 403,
        json: {
          error: {
            code: 'ACCOUNT_SUSPENDED',
            message: 'Tu cuenta está suspendida temporalmente.',
            details: [
              {
                mode: 'full_block',
                expiresAt: FUTURE,
                supportContact: 'soporte@fcmatch.test',
              },
            ],
          },
        },
      });
    }
    return route.fulfill({
      json: {
        profile: {
          publicId: USER_ID,
          publicNumber: '10001001',
          username: 'JugadorCliente3',
          leagueName: options.moderated ? 'Liga oculta por moderación' : 'Liga Arena',
          avatar: null,
          ...(options.moderated ? { avatarSuppressed: true, leagueNameModerated: true } : {}),
          statistics: null,
          history: [],
        },
        email: 'cliente3@fcmatch.test',
        emailVerifiedAt: NOW,
        accountRestriction: options.restricted
          ? {
              mode: 'restricted',
              expiresAt: FUTURE,
              supportContact: 'soporte@fcmatch.test',
            }
          : null,
      },
    });
  });
  await page.route('**/api/v1/notifications/unread-count', (route) =>
    route.fulfill({ json: { unreadCount: 1 } }),
  );
  await page.route('**/api/v1/notifications?**', (route) =>
    route.fulfill({
      json: {
        nextCursor: null,
        items: [
          {
            id: '33333333-3333-4333-8333-333333333333',
            type: 'account_restricted',
            target: { kind: 'account', id: USER_ID },
            readAt: null,
            createdAt: NOW,
          },
          {
            id: '44444444-4444-4444-8444-444444444444',
            type: 'content_moderated',
            target: { kind: 'account', id: USER_ID },
            readAt: NOW,
            createdAt: NOW,
          },
        ],
      },
    }),
  );
  await page.route('**/api/v1/notifications/*/read', (route) =>
    route.fulfill({
      json: {
        id: '33333333-3333-4333-8333-333333333333',
        type: 'account_restricted',
        target: { kind: 'account', id: USER_ID },
        readAt: NOW,
        createdAt: NOW,
      },
    }),
  );
}

test('Etapa 3 cliente: aviso neutro de restricción, contenido moderado, 403 ACCOUNT_RESTRICTED sin logout y avisos de moderación', async ({
  page,
}) => {
  await mockAuthenticatedBase(page, { restricted: true, moderated: true });

  await page.route(`**/api/v1/users/${OTHER_ID}`, (route) =>
    route.fulfill({
      json: {
        publicId: OTHER_ID,
        publicNumber: '10002002',
        username: 'RivalCliente3',
        leagueName: 'Liga Rival',
        avatar: null,
        statistics: null,
        history: [],
        relationship: {
          status: 'none',
          canSendRequest: true,
          requestId: null,
          cooldownUntil: null,
        },
      },
    }),
  );
  await page.route('**/api/v1/friends/requests', (route) =>
    route.fulfill({
      status: 403,
      json: {
        error: {
          code: 'ACCOUNT_RESTRICTED',
          message: 'Tu cuenta tiene restricciones temporales.',
          details: [
            {
              mode: 'restricted',
              expiresAt: FUTURE,
              supportContact: 'soporte@fcmatch.test',
            },
          ],
        },
      },
    }),
  );

  // 1) Mi perfil muestra el banner neutro de restricción y proyección moderada
  await page.goto('/perfil');
  await expect(page.getByText('Cuenta con restricciones temporales')).toBeVisible();
  await expect(page.getByText(/soporte@fcmatch\.test/)).toBeVisible();
  await expect(page.getByText('Liga oculta por moderación')).toBeVisible();
  await expect(page.locator('fc-profile-details ion-avatar img')).toHaveCount(0);

  // 2) Solicitud de amistad rechazada con 403 ACCOUNT_RESTRICTED NO cierra sesión ni borra perfil
  await page.goto(`/usuarios/${OTHER_ID}`);
  await expect(page.getByRole('heading', { level: 2, name: 'RivalCliente3' })).toBeVisible();
  await page.getByRole('button', { name: 'Añadir amigo' }).click();
  await expect(page).toHaveURL(new RegExp(`/usuarios/${OTHER_ID}`));

  // 3) Bandeja de avisos muestra etiquetas de moderación y abre destino account -> /perfil
  await page.goto('/avisos');
  await expect(page.getByText('Restricción temporal en tu cuenta')).toBeVisible();
  await expect(page.getByText('Moderación aplicada en un contenido')).toBeVisible();
  await page.getByRole('button', { name: 'Abrir: Restricción temporal en tu cuenta' }).click();
  await expect(page).toHaveURL(/\/perfil/);
});

test('Etapa 3 cliente: 403 ACCOUNT_SUSPENDED en login muestra aviso neutro con soporte y en sesión activa redirige a /iniciar-sesion', async ({
  page,
}) => {
  await page.route('**/api/v1/auth/csrf', (route) =>
    route.fulfill({ json: { csrfToken: 'c'.repeat(43), csrfExpiresAt: FUTURE } }),
  );
  await page.route('**/api/v1/auth/login', (route) =>
    route.fulfill({
      status: 403,
      json: {
        error: {
          code: 'ACCOUNT_SUSPENDED',
          message: 'Tu cuenta está suspendida temporalmente.',
          details: [
            {
              mode: 'full_block',
              expiresAt: FUTURE,
              supportContact: 'soporte@fcmatch.test',
            },
          ],
        },
      },
    }),
  );

  await page.goto('/iniciar-sesion');
  await page.getByRole('textbox', { name: 'Correo' }).fill('suspendido@fcmatch.test');
  await page.getByRole('textbox', { name: 'Contraseña' }).fill('PlayerStrongPassword!2026');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByText(/Tu cuenta está suspendida temporalmente/)).toBeVisible();
  await expect(page.getByText(/soporte@fcmatch\.test/)).toBeVisible();
});

test('Etapa 3 cliente (AUD3-06): 403 ACCOUNT_SUSPENDED en /auth/refresh propaga aviso neutro en /iniciar-sesion', async ({
  page,
}) => {
  await page.route('**/api/v1/health', (route) =>
    route.fulfill({ json: { status: 'ok', service: 'fcmatch-api', database: 'connected' } }),
  );
  await page.route('**/api/v1/auth/csrf', (route) =>
    route.fulfill({ json: { csrfToken: 'c'.repeat(43), csrfExpiresAt: FUTURE } }),
  );
  await page.route('**/api/v1/auth/refresh', (route) =>
    route.fulfill({
      status: 403,
      json: {
        error: {
          code: 'ACCOUNT_SUSPENDED',
          message: 'Tu cuenta está suspendida temporalmente.',
          details: [
            {
              mode: 'full_block',
              expiresAt: FUTURE,
              supportContact: 'soporte@fcmatch.test',
            },
          ],
        },
      },
    }),
  );

  await page.goto('/perfil');
  await expect(page).toHaveURL(/\/iniciar-sesion/);
  await expect(page.getByText(/Tu cuenta está suspendida temporalmente/)).toBeVisible();
  await expect(page.getByText(/soporte@fcmatch\.test/)).toBeVisible();
});
