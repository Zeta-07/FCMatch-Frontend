import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { Locator } from '@playwright/test';

// Deterministic UI/transport checks against an explicitly intercepted contract, not API acceptance.
const mobile =
  (JSON.parse(readFileSync('package.json', 'utf8')) as { name: string }).name === 'fcmatch-mobile';
const id = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
const publicNumber = '12345678';
const profile = {
  publicId: id,
  publicNumber,
  username: 'JugadorDemo',
  leagueName: 'Liga Demo',
  avatar: null,
  statistics: null,
  history: [],
};
const own = { profile, email: 'jugador@example.com', emailVerifiedAt: '2026-11-13T00:00:00Z' };
const proof = () => ({
  csrfToken: 'synthetic-csrf-proof',
  csrfExpiresAt: new Date(Date.now() + 3600000).toISOString(),
});
const grant = () => ({
  ...proof(),
  accessToken: 'synthetic.access.token',
  tokenType: 'Bearer',
  expiresIn: 900,
  sessionExpiresAt: new Date(Date.now() + 86400000).toISOString(),
});
const syntheticToken = 's'.repeat(43);
const forbidden =
  /REV[234]|Plataforma Oficial de Competición|Tu comunidad|Panel de control atlético|Cifrado de extremo a extremo|grado bancario|Identidad Deportiva Verificada|Seguridad de la cuenta|Protegida|Modo oscuro activo|Formulario de búsqueda|Coincidencia con/i;

test.beforeEach(async ({ context }) => {
  await context.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const headers = {
      'Access-Control-Allow-Origin': req.headers()['origin'] ?? '',
      'Access-Control-Allow-Credentials': 'true',
    };
    const send = (json: unknown, status = 200) => route.fulfill({ status, json, headers });
    if (req.method() === 'OPTIONS')
      return route.fulfill({
        status: 204,
        headers: {
          ...headers,
          'Access-Control-Allow-Headers': 'authorization,content-type,x-csrf-token',
          'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE',
        },
      });
    if (url.pathname.endsWith('/health'))
      return send({ status: 'ok', service: 'fcmatch-api', database: 'connected' });
    if (url.pathname.endsWith('/csrf')) return send(proof());
    if (url.pathname === '/api/v1/notifications/unread-count') return send({ unreadCount: 0 });
    if (url.pathname.endsWith('/login') || url.pathname.endsWith('/refresh')) return send(grant());
    if (url.pathname === '/api/v1/users')
      return send({
        items: url.searchParams.get('query') === 'zz' ? [] : [profile],
        nextCursor: null,
      });
    if (
      url.pathname === '/api/v1/users/me' ||
      url.pathname.endsWith('/email-change/confirm') ||
      (url.pathname.endsWith('/avatar') && req.method() === 'PUT')
    )
      return send(own);
    if (url.pathname === `/api/v1/users/${id}` || url.pathname === `/api/v1/users/${publicNumber}`)
      return send(profile);
    if (/\/(register|resend-verification|forgot-password|email-change)$/.test(url.pathname))
      return send(
        {
          message:
            'Si la solicitud es válida, recibirás instrucciones. Si no llegan, podrás solicitar un nuevo envío.',
        },
        202,
      );
    return route.fulfill({ status: 204, headers });
  });
});

async function generatedPng(page: Page, width: number, height: number) {
  const base64 = await page.evaluate(
    ([w, h]) => {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const context = canvas.getContext('2d')!;
      const style = getComputedStyle(document.documentElement);
      const gradient = context.createLinearGradient(0, 0, w, h);
      gradient.addColorStop(0, style.getPropertyValue('--color-primary').trim());
      gradient.addColorStop(1, style.getPropertyValue('--bg-primary').trim());
      context.fillStyle = gradient;
      context.fillRect(0, 0, w, h);
      return canvas.toDataURL('image/png').split(',')[1]!;
    },
    [width, height] as const,
  );
  return Buffer.from(base64, 'base64');
}

async function field(page: Page, name: string, value: string) {
  await page.getByLabel(name, { exact: true }).fill(value);
}

test.describe('AUTH-VERIFICATION', () => {
  for (const theme of ['dark', 'light']) {
    test(`${theme}: reenvío solo tras confirmación del Backend y aviso invalidado al editar`, async ({
      page,
    }) => {
      await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
      await page.route('**/auth/login', (route) =>
        route.fulfill({
          status: 401,
          json: {
            error: {
              code: 'EMAIL_VERIFICATION_REQUIRED',
              message: 'Verifica tu correo para iniciar sesión.',
              details: [],
            },
          },
        }),
      );
      let requests = 0;
      const ready = barrier();
      const release = barrier();
      await page.route('**/auth/resend-verification', async (route) => {
        requests++;
        expect(route.request().postDataJSON()).toEqual({ email: 'pendiente@example.com' });
        ready.release();
        await release.wait;
        await route.fulfill({ status: 202, json: { message: 'Solicitud aceptada.' } });
      });
      await page.goto('/iniciar-sesion');
      await expect(page.getByRole('link', { name: 'Verificar correo', exact: true })).toHaveCount(
        0,
      );
      const resend = page.getByRole('button', {
        name: 'Reenviar enlace de verificación',
        exact: true,
      });
      await expect(resend).toHaveCount(0);
      await field(page, 'Correo', 'pendiente@example.com');
      await field(page, 'Contraseña', 'frase de prueba válida');
      await page.getByRole('button', { name: 'Entrar', exact: true }).click();
      await expect(page.getByRole('alert')).toHaveCount(0);
      await expect(
        page.getByText('Tu correo está pendiente de verificación. Puedes solicitar otro enlace.', {
          exact: true,
        }),
      ).toBeVisible();
      await expect(page.getByLabel('Contraseña', { exact: true })).toHaveValue('');
      await expect(resend).toBeVisible();
      await resend.click();
      await ready.wait;
      await expect(resend).toBeDisabled();
      await resend.evaluate((button) => (button as HTMLElement).click());
      expect(requests).toBe(1);
      release.release();
      await expect(page.getByRole('status')).toHaveText(
        'Si corresponde, recibirás un correo. La recepción no está garantizada.',
      );
      await expect(page).toHaveURL(/iniciar-sesion$/);
      await field(page, 'Correo', 'otra@example.com');
      await expect(resend).toHaveCount(0);
      await expect(
        page.getByText('Tu correo está pendiente de verificación. Puedes solicitar otro enlace.', {
          exact: true,
        }),
      ).toHaveCount(0);
      await expect(page.getByRole('status')).toHaveCount(0);
      await field(page, 'Correo', 'pendiente@example.com');
      await expect(resend).toHaveCount(0);
      await field(page, 'Contraseña', 'frase de prueba válida');
      await page.getByRole('button', { name: 'Entrar', exact: true }).click();
      await expect(resend).toBeVisible();
      await field(page, 'Contraseña', 'Otra contraseña');
      await expect(resend).toHaveCount(0);
      await field(page, 'Contraseña', '');
      await expect(resend).toHaveCount(0);
      await expect(
        page.getByText('Tu correo está pendiente de verificación. Puedes solicitar otro enlace.', {
          exact: true,
        }),
      ).toHaveCount(0);
      expect(requests).toBe(1);
    });

    test(`${theme}: contraseña incorrecta y cuenta inexistente solo muestran error genérico`, async ({
      page,
    }) => {
      await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
      await page.route('**/auth/login', (route) =>
        route.fulfill({
          status: 401,
          json: { error: { code: 'UNAUTHENTICATED', message: 'No autenticado.', details: [] } },
        }),
      );
      let resends = 0;
      page.on('request', (request) => {
        if (request.url().endsWith('/auth/resend-verification')) resends++;
      });
      await page.goto('/iniciar-sesion');
      for (const email of ['pendiente@example.com', 'inexistente@example.com']) {
        await field(page, 'Correo', email);
        await field(page, 'Contraseña', 'Contraseña incorrecta');
        await page.getByRole('button', { name: 'Entrar', exact: true }).click();
        await expect(page.getByRole('alert')).toHaveText('Correo o contraseña incorrectos.');
        await expect(
          page.getByRole('button', { name: 'Reenviar enlace de verificación', exact: true }),
        ).toHaveCount(0);
        await expect(
          page.getByText(
            'Tu correo está pendiente de verificación. Puedes solicitar otro enlace.',
            { exact: true },
          ),
        ).toHaveCount(0);
        await expect(page.getByRole('status')).toHaveCount(0);
        await expect(page).toHaveURL(/iniciar-sesion$/);
      }
      expect(resends).toBe(0);
    });

    test(`${theme}: registro conserva verificación obligatoria`, async ({ page }) => {
      await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
      await page.goto('/registro');
      const verification = page.getByRole('link', { name: 'Verificar correo', exact: true });
      await expect(verification).toHaveCount(0);
      await field(page, 'Usuario', 'JugadorNuevo');
      await field(page, 'Correo', 'nuevo@example.com');
      await field(page, 'Contraseña', 'frase de prueba válida');
      await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
      await expect(verification).toBeVisible();
      await verification.click();
      await expect(
        page.getByRole('heading', { name: 'Verificar correo', exact: true }),
      ).toBeVisible();
    });

    test(`${theme}: límite de acceso no ofrece reenvío ni omite el error`, async ({ page }) => {
      await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
      await page.route('**/auth/login', (route) =>
        route.fulfill({
          status: 429,
          json: { error: { code: 'RATE_LIMITED', message: 'Demasiados intentos.', details: [] } },
        }),
      );
      await page.goto('/iniciar-sesion');
      await field(page, 'Correo', 'pendiente@example.com');
      await field(page, 'Contraseña', 'frase de prueba válida');
      await page.getByRole('button', { name: 'Entrar', exact: true }).click();
      await expect(page.getByRole('alert')).toHaveText('Demasiados intentos. Inténtalo más tarde.');
      await expect(
        page.getByRole('button', { name: 'Reenviar enlace de verificación', exact: true }),
      ).toHaveCount(0);
      await expect(page.getByRole('link', { name: 'Verificar correo', exact: true })).toHaveCount(
        0,
      );
    });
  }
});

test.beforeEach(async ({ context }) => {
  // Every visual/transport regression uses only local endpoints, not just S7.
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    return ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
      ? route.fallback()
      : route.abort('blockedbyclient');
  });
});

function barrier() {
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { wait, release };
}

async function callEditor(page: Page, method: 'save' | 'load' | 'ionViewWillEnter') {
  await page.locator('app-account-form-page:visible').evaluate(async (host, action) => {
    type Editor = { save(event: Event): void; load(): Promise<void>; ionViewWillEnter(): void };
    const debug = (window as unknown as { ng: { getComponent(el: Element): Editor } }).ng;
    const component = debug.getComponent(host);
    if (action === 'save') component.save(new Event('submit', { cancelable: true }));
    else await component[action]();
  }, method);
}

for (const theme of ['dark', 'light']) {
  test(`S7-B-001: carga retrasada, guardia programática y borrador protegido ${theme}`, async ({
    page,
  }) => {
    await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
    await page.goto('/perfil');
    await expect(page.getByRole('link', { name: 'Editar perfil', exact: true })).toBeVisible();
    const initial = barrier();
    const arrived = barrier();
    const patch = barrier();
    const patchArrived = barrier();
    let reads = 0;
    let writes = 0;
    await page.route('**/api/v1/users/me', async (route) => {
      if (route.request().method() === 'GET') {
        reads++;
        arrived.release();
        await initial.wait;
        return route.fulfill({ json: own });
      }
      if (route.request().method() === 'PATCH') {
        writes++;
        const edit = route.request().postDataJSON();
        patchArrived.release();
        await patch.wait;
        return route.fulfill({ json: { ...own, profile: { ...profile, ...edit } } });
      }
      return route.fallback();
    });
    try {
      await page.getByRole('link', { name: 'Editar perfil', exact: true }).click();
      await arrived.wait;
      await expect(page.getByLabel('Usuario', { exact: true })).toBeDisabled();
      await expect(page.getByLabel('Liga (opcional)', { exact: true })).toBeDisabled();
      await expect(
        page.getByRole('button', { name: 'Guardar cambios', exact: true }),
      ).toBeDisabled();
      await expect(page.getByRole('button', { name: 'Cambiar foto', exact: true })).toBeDisabled();
      await callEditor(page, 'save');
      expect(writes).toBe(0);
      initial.release();
      await expect(page.getByLabel('Usuario', { exact: true })).toHaveValue(profile.username);
      await expect(page.getByLabel('Liga (opcional)', { exact: true })).toBeEnabled();
      await field(page, 'Liga (opcional)', 'Borrador seguro');
      await callEditor(page, 'load');
      await callEditor(page, 'ionViewWillEnter');
      expect(reads).toBe(1);
      expect(writes).toBe(0);
      await expect(page.getByLabel('Liga (opcional)', { exact: true })).toHaveValue(
        'Borrador seguro',
      );
      await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
      await patchArrived.wait;
      await expect(page.getByText('Cambios guardados.', { exact: true })).toHaveCount(0);
      await expect(page.getByLabel('Liga (opcional)', { exact: true })).toBeDisabled();
      patch.release();
      await expect(page.getByText('Cambios guardados.', { exact: true })).toBeVisible();
      await field(page, 'Liga (opcional)', 'Otra edición pendiente');
      await expect(page.getByText('Cambios guardados.', { exact: true })).toHaveCount(0);
      expect(writes).toBe(1);
    } finally {
      initial.release();
      patch.release();
    }
  });

  test(`S7-B-001: carga fallida, reintento y PATCH fallido sin éxito ${theme}`, async ({
    page,
  }) => {
    await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
    await page.goto('/perfil');
    await expect(page.getByRole('link', { name: 'Editar perfil', exact: true })).toBeVisible();
    let reads = 0;
    let writes = 0;
    await page.route('**/api/v1/users/me', async (route) => {
      if (route.request().method() === 'GET') {
        reads++;
        return reads === 1 ? route.abort() : route.fulfill({ json: own });
      }
      if (route.request().method() === 'PATCH') {
        writes++;
        return route.fulfill({
          status: 503,
          json: { error: { code: 'UNAVAILABLE', message: 'No disponible.', details: [] } },
        });
      }
      return route.fallback();
    });
    await page.getByRole('link', { name: 'Editar perfil', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('No se pudo conectar.');
    await expect(page.getByLabel('Usuario', { exact: true })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Guardar cambios', exact: true })).toBeDisabled();
    await callEditor(page, 'save');
    expect(writes).toBe(0);
    await page.getByRole('button', { name: 'Reintentar', exact: true }).click();
    await expect(page.getByLabel('Usuario', { exact: true })).toHaveValue(profile.username);
    await expect(page.getByLabel('Usuario', { exact: true })).toBeEnabled();
    await field(page, 'Liga (opcional)', 'No confirmar');
    await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('El servicio no está disponible.');
    await expect(page.getByText('Cambios guardados.', { exact: true })).toHaveCount(0);
    await expect(page.getByLabel('Liga (opcional)', { exact: true })).toHaveValue('No confirmar');
    expect(writes).toBe(1);
    expect(reads).toBe(2);
  });

  test(`S7-B-001: respuesta de carga abandonada no pisa la visita nueva ${theme}`, async ({
    page,
  }) => {
    await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
    await page.goto('/perfil');
    await expect(page.getByRole('link', { name: 'Editar perfil', exact: true })).toBeVisible();
    const old = barrier();
    const oldArrived = barrier();
    const oldDone = barrier();
    let reads = 0;
    await page.route('**/api/v1/users/me', async (route) => {
      if (route.request().method() !== 'GET') return route.fallback();
      reads++;
      if (reads === 1) {
        oldArrived.release();
        await old.wait;
        await route.fulfill({
          json: { ...own, profile: { ...profile, leagueName: 'Respuesta antigua' } },
        });
        oldDone.release();
        return;
      }
      return route.fulfill({ json: own });
    });
    try {
      await page.getByRole('link', { name: 'Editar perfil', exact: true }).click();
      await oldArrived.wait;
      await page.getByRole('link', { name: 'Cancelar', exact: true }).click();
      await expect(page).toHaveURL(/\/perfil$/);
      await page.getByRole('link', { name: 'Editar perfil', exact: true }).click();
      await expect(page.getByLabel('Liga (opcional)', { exact: true })).toBeEnabled();
      await field(page, 'Liga (opcional)', 'Borrador de nueva visita');
      old.release();
      await oldDone.wait;
      await expect(page.getByLabel('Liga (opcional)', { exact: true })).toHaveValue(
        'Borrador de nueva visita',
      );
      await expect(
        page.getByRole('button', { name: 'Guardar cambios', exact: true }),
      ).toBeEnabled();
      await expect(page.getByRole('alert')).toHaveCount(0);
    } finally {
      old.release();
    }
  });

  test(`S7-B-001: respuesta PATCH divergente no confirma edición ${theme}`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
    let writes = 0;
    await page.route('**/api/v1/users/me', (route) => {
      if (route.request().method() === 'PATCH') {
        writes++;
        return route.fulfill({ json: own });
      }
      return route.fallback();
    });
    await page.goto('/editar-perfil');
    await expect(page.getByLabel('Liga (opcional)', { exact: true })).toBeEnabled();
    await field(page, 'Liga (opcional)', 'Edición no confirmada');
    await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('No se confirmaron los cambios enviados.');
    await expect(page.getByText('Cambios guardados.', { exact: true })).toHaveCount(0);
    await expect(page.getByLabel('Liga (opcional)', { exact: true })).toHaveValue(
      'Edición no confirmada',
    );
    expect(writes).toBe(1);
  });

  test(`S7-B-001: PATCH de una visita abandonada no confirma ni reemplaza borrador ${theme}`, async ({
    page,
  }) => {
    await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
    const patch = barrier();
    const arrived = barrier();
    const done = barrier();
    await page.route('**/api/v1/users/me', async (route) => {
      if (route.request().method() !== 'PATCH') return route.fallback();
      const edit = route.request().postDataJSON();
      arrived.release();
      await patch.wait;
      await route.fulfill({ json: { ...own, profile: { ...profile, ...edit } } });
      done.release();
    });
    try {
      await page.goto('/editar-perfil');
      await expect(page.getByLabel('Liga (opcional)', { exact: true })).toBeEnabled();
      await field(page, 'Liga (opcional)', 'Edición anterior');
      await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
      await arrived.wait;
      const back = page
        .locator('app-account-form-page ion-header')
        .getByRole('link', { name: 'Volver', exact: true });
      await back.click();
      await expect(page).toHaveURL(/\/perfil$/);
      await page.getByRole('link', { name: 'Editar perfil', exact: true }).click();
      await expect(page.getByLabel('Liga (opcional)', { exact: true })).toBeEnabled();
      await field(page, 'Liga (opcional)', 'Edición nueva');
      patch.release();
      await done.wait;
      await expect(page.getByLabel('Liga (opcional)', { exact: true })).toHaveValue(
        'Edición nueva',
      );
      await expect(page.getByText('Cambios guardados.', { exact: true })).toHaveCount(0);
    } finally {
      patch.release();
    }
  });
}
const flows = [
  ['acceso', '/iniciar-sesion', 'Iniciar sesión'],
  ['registro', '/registro', 'Crear cuenta'],
  ['verificacion', `/verificar-correo#token=${syntheticToken}`, 'Verificar correo'],
  ['recuperacion', '/recuperar-contrasena', 'Recuperar contraseña'],
  ['restablecer', `/restablecer-contrasena#token=${syntheticToken}`, 'Restablecer contraseña'],
  ['cambiar-contrasena', '/cambiar-contrasena', 'Cambiar contraseña'],
  ['mi-perfil', '/perfil', 'Mi perfil'],
  ['editar-perfil', '/editar-perfil', 'Editar perfil'],
  ['busqueda', '/buscar', 'Amigos'],
  ['perfil-publico', `/usuarios/${id}`, 'Perfil'],
  ['ajustes', '/ajustes', 'Ajustes'],
  ['cambiar-correo', '/cambiar-correo', 'Cambiar correo'],
  ['confirmar-correo', `/confirmar-cambio-correo#token=${syntheticToken}`, 'Confirmar correo'],
];

for (const theme of ['dark', 'light'])
  for (const [flow, path, title] of flows) {
    test(`${flow}: ${mobile ? 'móvil' : 'web'} ${theme}, contenido mínimo y vista completa`, async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
      await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expect(page.getByRole('status').filter({ hasText: 'Cargando' })).toHaveCount(0);
      if (flow === 'mi-perfil' || flow === 'perfil-publico')
        await expect(
          page.getByRole('heading', { level: 2, name: 'JugadorDemo', exact: true }),
        ).toBeVisible();
      if (flow === 'editar-perfil')
        await expect(page.getByLabel('Usuario', { exact: true })).toHaveValue('JugadorDemo');
      if (flow === 'cambiar-correo' || flow === 'cambiar-contrasena')
        await expect(page.getByLabel('Contraseña actual', { exact: true })).toBeVisible();
      await expect(page.locator('body')).not.toContainText(forbidden);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      const overflow = await page
        .locator('main')
        .evaluate((el) => el.scrollWidth > el.clientWidth + 1);
      expect(overflow).toBe(false);
      expect(await page.locator('meta[name="viewport"]').getAttribute('content')).not.toMatch(
        /user-scalable=no|maximum-scale=1/,
      );
      if (flow === 'perfil-publico') {
        await expect(page.locator('main')).not.toContainText('jugador@example.com');
        await expect(page.locator('main')).not.toContainText('Privado');
      }
      await page.screenshot({ path: `test-results/identity-${flow}-${theme}.png`, fullPage: true });
      expect(errors).toEqual([]);
    });
  }

test('S7-D: todas las rutas privadas rechazan acceso sin sesión; perfil público permanece accesible', async ({
  page,
}) => {
  let privateReads = 0;
  await page.route('**/api/v1/auth/refresh', (route) =>
    route.fulfill({
      status: 401,
      json: { error: { code: 'UNAUTHENTICATED', message: 'No se pudo autenticar.', details: [] } },
    }),
  );
  await page.route('**/api/v1/users/me', (route) => {
    privateReads++;
    return route.fulfill({ json: own });
  });
  for (const path of [
    '/perfil',
    '/buscar',
    '/ajustes',
    '/editar-perfil',
    '/cambiar-correo',
    '/cambiar-contrasena',
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/iniciar-sesion$/);
    await expect(page.locator('main')).not.toContainText(own.email);
  }
  expect(privateReads).toBe(0);
  await page.goto(`/usuarios/${publicNumber}`);
  await expect(page.getByRole('heading', { name: 'Perfil', exact: true })).toBeVisible();
  await expect(page.locator('main')).not.toContainText(own.email);
});

test('S7-D: cerrar sesión limpia perfil, borrador y retorno de búsqueda antes de reingresar', async ({
  page,
}) => {
  await page.goto('/editar-perfil');
  await expect(page.getByLabel('Usuario', { exact: true })).toBeEnabled();
  await field(page, 'Liga (opcional)', 'Borrador privado de prueba');
  await page.getByRole('link', { name: 'Cancelar', exact: true }).click();
  await page.goto('/buscar');
  await field(page, 'Usuario o ID público', 'Ju');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await page.getByRole('link', { name: 'Ver perfil de JugadorDemo' }).click();
  await page.getByRole('button', { name: 'Volver', exact: true }).click();
  await expect(page.locator('app-amigos-page ul.search-results li.social-row')).toHaveCount(1);
  // Client-side navigation retains Ionic's page cache; a full reload would mask stale state.
  await page
    .locator(
      mobile
        ? 'ion-tab-button[tab="perfil"]:visible'
        : 'app-amigos-page:visible ion-header a[href="/perfil"]',
    )
    .click();
  await page.locator('app-profile-page:visible').getByRole('link', { name: 'Ajustes' }).click();
  await expect(page.getByRole('heading', { name: 'Ajustes', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
  await expect(page).toHaveURL(/\/iniciar-sesion$/);
  await expect(page.locator('body')).not.toContainText(own.email);
  await expect(page.locator('body')).not.toContainText('Borrador privado de prueba');
  const storage = await page.evaluate(() => ({
    local: Object.keys(localStorage),
    session: Object.keys(sessionStorage),
  }));
  expect(storage.local.filter((key) => key !== 'fcmatch-theme')).toEqual([]);
  expect(storage.session).toEqual([]);
  await field(page, 'Correo', own.email);
  await field(page, 'Contraseña', 'Contraseña sintética válida');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Editar perfil', exact: true })).toBeVisible();
});

for (const theme of ['dark', 'light']) {
  test(`S7-D-002: Tab muestra contorno nativo sin cambiar el estado normal ${theme}`, async ({
    page,
  }) => {
    await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
    await page.goto('/registro');
    const title = page.getByRole('heading', { name: 'Crear cuenta', exact: true });
    const button = page.getByRole('button', { name: 'Crear cuenta', exact: true });
    await expect(title).toBeFocused();
    await expect(button).toBeEnabled();
    await button.screenshot({ path: test.info().outputPath('normal.png'), animations: 'disabled' });
    const normal = await button.evaluate((el) => {
      const s = getComputedStyle(el);
      return { background: s.backgroundColor, color: s.color, font: s.font, shadow: s.boxShadow };
    });
    for (const label of ['Usuario', 'Correo', 'Contraseña']) {
      await page.keyboard.press('Tab');
      await expect(page.getByLabel(label, { exact: true })).toBeFocused();
    }
    await page.keyboard.press('Tab');
    await expect(
      page.getByRole('button', { name: 'Mostrar contraseña', exact: true }),
    ).toBeFocused();
    // Blur validation renders after focus moves. Compare focus styles only once
    // the existing feedback and its native accessibility state are both ready.
    for (const [label, message] of [
      ['Usuario', 'Usa 3–30 letras, números o _.'],
      ['Correo', 'Escribe tu correo.'],
      ['Contraseña', 'Usa entre 12 y 128 caracteres.'],
    ] as const) {
      const input = page.getByLabel(label, { exact: true });
      const field = page.locator('fc-text-field').filter({ has: input });
      await expect(field.getByRole('alert')).toHaveText(message);
      await expect(field.getByRole('alert')).toBeVisible();
      await expect(input).toHaveAttribute('aria-invalid', 'true');
    }
    const layoutBox = () =>
      button.evaluate(async (el) => {
        const root = el.getRootNode();
        const host = root instanceof ShadowRoot ? root.host : el;
        const content = host.closest('ion-content') as HTMLElement & {
          getScrollElement(): Promise<HTMLElement>;
        };
        const scroll = await content.getScrollElement();
        const rect = el.getBoundingClientRect();
        // Compare layout coordinates, not viewport coordinates: native keyboard
        // focus may legitimately scroll a tall registration form into view.
        return {
          x: rect.x + scroll.scrollLeft,
          y: rect.y + scroll.scrollTop,
          width: rect.width,
          height: rect.height,
        };
      });
    const before = await layoutBox();
    await page.keyboard.press('Tab');
    await expect(button).toBeFocused();
    await expect(button).toBeInViewport();
    const focused = await button.evaluate((el) => {
      const s = getComputedStyle(el);
      const luminance = (color: string) => {
        const channels = color
          .match(/[\d.]+/g)!
          .slice(0, 3)
          .map(Number)
          .map((value) => {
            const c = value / 255;
            return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
          });
        return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
      };
      const surface = getComputedStyle(document.querySelector('.auth-card')!).backgroundColor;
      const a = luminance(s.outlineColor),
        b = luminance(surface);
      return {
        keyboard: el.matches(':focus-visible'),
        outlineStyle: s.outlineStyle,
        outlineWidth: s.outlineWidth,
        outlineOffset: s.outlineOffset,
        outlineColor: s.outlineColor,
        surface,
        contrast: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
        normal: {
          background: s.backgroundColor,
          color: s.color,
          font: s.font,
          shadow: s.boxShadow,
        },
      };
    });
    await test.info().attach('focus-measurement', {
      body: JSON.stringify(focused, null, 2),
      contentType: 'application/json',
    });
    await page.screenshot({ path: test.info().outputPath('keyboard.png'), animations: 'disabled' });
    expect(focused.keyboard).toBe(true);
    expect(focused.outlineStyle).toBe('solid');
    expect(parseFloat(focused.outlineWidth)).toBeGreaterThanOrEqual(2);
    expect(parseFloat(focused.outlineOffset)).toBeGreaterThanOrEqual(3);
    expect(focused.contrast).toBeGreaterThanOrEqual(3);
    expect(focused.normal).toEqual(normal);
    expect(await layoutBox()).toEqual(before);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Iniciar sesión', exact: true })).toBeFocused();
    expect(await button.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('none');
    await button.click();
    expect(await button.evaluate((el) => el.matches(':focus-visible'))).toBe(false);
    expect(await button.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('none');
  });

  test(`S7-D-002: deshabilitado se omite y al rehabilitar recupera foco visible ${theme}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: mobile ? 390 : 1280, height: 900 });
    await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
    const arrived = barrier();
    const response = barrier();
    await page.route('**/api/v1/auth/register', async (route) => {
      arrived.release();
      await response.wait;
      await route.fulfill({ status: 202, json: { message: 'Solicitud recibida.' } });
    });
    try {
      await page.goto('/registro');
      await field(page, 'Usuario', 'JugadorFoco');
      await field(page, 'Correo', 'foco@example.com');
      await field(page, 'Contraseña', 'Contraseña sintética válida');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      const button = page.getByRole('button', { name: 'Crear cuenta', exact: true });
      await expect(button).toBeFocused();
      await page.keyboard.press('Enter');
      await arrived.wait;
      await expect(button).toBeDisabled();
      await page.keyboard.press('Tab');
      const link = page.getByRole('link', { name: 'Iniciar sesión', exact: true });
      await expect(link).toBeFocused();
      await button.evaluate((el) => (el as HTMLButtonElement).focus());
      await expect(link).toBeFocused();
      expect(await button.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('none');
      await page.screenshot({
        path: test.info().outputPath('disabled.png'),
        animations: 'disabled',
      });
      response.release();
      await expect(button).toBeEnabled();
      await page.keyboard.press('Shift+Tab');
      await expect(button).toBeFocused();
      expect(await button.evaluate((el) => el.matches(':focus-visible'))).toBe(true);
      expect(await button.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid');
      await page.screenshot({
        path: test.info().outputPath('reenabled-keyboard.png'),
        animations: 'disabled',
      });
    } finally {
      response.release();
    }
  });

  test(`S7-D final: foco visible de acciones por teclado ${theme}`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
    await page.goto('/registro');
    await expect(page.getByRole('heading', { name: 'Crear cuenta', exact: true })).toBeFocused();
    const beforeFocus = await page
      .getByRole('button', { name: 'Crear cuenta', exact: true })
      .evaluate((el) => {
        const root = el.getRootNode();
        const host = root instanceof ShadowRoot ? root.host : el;
        const native = el.shadowRoot?.querySelector('button') ?? el;
        return {
          nativeShadow: getComputedStyle(native).boxShadow,
          hostShadow: getComputedStyle(host).boxShadow,
        };
      });
    for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
    for (const name of ['Mostrar contraseña', 'Crear cuenta']) {
      const control = page.getByRole('button', { name, exact: true });
      await expect(control).toBeFocused();
      await expect(control).toBeInViewport();
      const inspect = () =>
        control.evaluate((el) => {
          const root = el.getRootNode();
          const host = root instanceof ShadowRoot ? root.host : el;
          const native = el.shadowRoot?.querySelector('button') ?? el;
          const nativeStyle = getComputedStyle(native);
          const hostStyle = getComputedStyle(host);
          const overlay = getComputedStyle(native, '::after');
          const outline = [nativeStyle, hostStyle].some(
            (style) => style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 1,
          );
          return {
            outline,
            element: el.tagName,
            host: host.tagName,
            hostOutline: hostStyle.outline,
            nativeOutline: nativeStyle.outline,
            hostShadow: hostStyle.boxShadow,
            nativeShadow: nativeStyle.boxShadow,
            hostClasses: host.className,
            overlayOpacity: overlay.opacity,
            overlayColor: overlay.backgroundColor,
            nativeColor: nativeStyle.backgroundColor,
            overlay:
              Number(overlay.opacity) > 0 &&
              overlay.backgroundColor !== nativeStyle.backgroundColor,
          };
        });
      await expect
        .poll(async () => {
          const value = await inspect();
          return value.outline || value.overlay;
        })
        .toBe(true)
        .catch(async (error) => {
          console.log(
            'S7-D focus diagnostic',
            JSON.stringify({ name, beforeFocus, focused: await inspect() }),
          );
          await test.info().attach(`focus-style-${name}`, {
            body: JSON.stringify(await inspect(), null, 2),
            contentType: 'application/json',
          });
          await page.screenshot({ path: test.info().outputPath(`focus-failure-${theme}.png`) });
          throw error;
        });
      await page.screenshot({
        path: test
          .info()
          .outputPath(`focus-${name === 'Crear cuenta' ? 'submit' : 'password'}-${theme}.png`),
      });
      await page.keyboard.press('Tab');
    }
  });

  test(`S7-D final: controles alcanzables con teclado al 200 por ciento CSS ${theme}`, async ({
    page,
  }) => {
    await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
    await page.setViewportSize({ width: 1280, height: 900 });
    for (const [path, title, last] of [
      ['/registro', 'Crear cuenta', 'Crear cuenta'],
      ['/editar-perfil', 'Editar perfil', 'Cancelar'],
      ['/buscar', 'Amigos', 'Buscar'],
    ]) {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: title, exact: true })).toBeFocused();
      // Espera las fuentes locales y un frame de layout antes de medir el foco al 200 %.
      await page.evaluate(async () => {
        await document.fonts.ready;
        document.documentElement.style.zoom = '2';
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      });
      const target = page.getByRole(path === '/editar-perfil' ? 'link' : 'button', {
        name: last,
        exact: true,
      });
      let reached = false;
      for (let n = 0; n < 18; n++) {
        await page.keyboard.press('Tab');
        if (
          await target.evaluate(
            (el) =>
              el.matches(':focus-within') ||
              el === document.activeElement ||
              (el.shadowRoot?.activeElement !== null && el.shadowRoot?.activeElement !== undefined),
          )
        ) {
          reached = true;
          break;
        }
      }
      expect(reached).toBe(true);
      await expect(target).toBeFocused();
      // El foco por teclado se valida arriba; se explicita el scroll dentro de
      // ion-content para medir el viewport al 200 % sin variación del navegador.
      await target.scrollIntoViewIfNeeded();
      await expect(target).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).zoom)).toBe('2');
      expect(
        await page.locator('main:visible').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      ).toBe(true);
    }
  });

  test(`S7-D: teclado secuencial, foco y objetivos de campos ${theme}`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
    await page.goto('/registro');
    await expect(page.getByRole('heading', { name: 'Crear cuenta', exact: true })).toBeFocused();
    for (const label of ['Usuario', 'Correo', 'Contraseña']) {
      await page.keyboard.press('Tab');
      const input = page.getByLabel(label, { exact: true });
      await expect(input).toBeFocused();
      await expect(input).toBeInViewport();
      await expect(input.locator('xpath=ancestor::ion-input')).toHaveClass(/has-focus/);
    }
    await page.keyboard.press('Tab');
    const show = page.getByRole('button', { name: 'Mostrar contraseña', exact: true });
    await expect(show).toBeFocused();
    await page.keyboard.press('Enter');
    const hide = page.getByRole('button', { name: 'Ocultar contraseña', exact: true });
    await expect(hide).toBeFocused();
    await expect(hide).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Space');
    await expect(show).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Crear cuenta', exact: true })).toBeFocused();
    for (const button of await page.locator('main button:visible, main a:visible').all()) {
      const box = await button.boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(24);
      expect(box!.height).toBeGreaterThanOrEqual(24);
    }
  });
  for (const width of [320, 390, 768, 1280]) {
    test(`S7-D: matriz de vistas ${theme} ${width}px`, async ({ page }) => {
      test.setTimeout(120000);
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
      for (const [, path, title] of flows) {
        await page.goto(path);
        await expect(
          page.getByRole('heading', { level: 1, name: title, exact: true }),
        ).toBeVisible();
        const main = page.locator('main:visible');
        expect(await main.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        for (const input of await main.locator('input:visible').all()) {
          const box = await input.boundingBox();
          expect(box!.x).toBeGreaterThanOrEqual(0);
          expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1);
        }
      }
    });
  }
}

test('registro: Unicode por caracteres, sin composición, CSRF y una sola mutación', async ({
  page,
}) => {
  await page.goto('/registro');
  await field(page, 'Usuario', 'JugadorDemo');
  await field(page, 'Correo', 'jugador@example.com');
  await field(page, 'Contraseña', 'a'.repeat(11));
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await expect(page.getByText('Usa entre 12 y 128 caracteres.', { exact: true })).toBeVisible();
  await field(page, 'Contraseña', '🏆'.repeat(12));
  const request = page.waitForRequest((req) => req.url().endsWith('/auth/register'));
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  const sent = await request;
  expect(sent.postDataJSON().password).toBe('🏆'.repeat(12));
  expect(sent.headers()['x-csrf-token']).toBe('synthetic-csrf-proof');
  await expect(page.getByRole('status')).toContainText('La recepción no está garantizada.');
  const storage = await page.evaluate(() => ({
    local: Object.keys(localStorage),
    session: Object.keys(sessionStorage),
  }));
  expect(storage.local.filter((key) => key !== 'fcmatch-theme')).toEqual([]);
  expect(storage.session).toEqual([]);
});

test('enlace: retira el secreto antes de la configuración, no confirma por GET y requiere acción', async ({
  page,
}) => {
  let mutations = 0;
  const leaks: string[] = [];
  page.on('request', (req) => {
    if (
      req.url().includes(syntheticToken) ||
      (req.headers()['referer'] ?? '').includes(syntheticToken)
    )
      leaks.push(req.method());
    if (req.url().endsWith('/auth/verify-email')) mutations++;
  });
  await page.goto(`/verificar-correo#token=${syntheticToken}`);
  await expect(page.getByRole('heading', { name: 'Verificar correo', exact: true })).toBeVisible();
  expect(page.url()).not.toContain('#');
  expect(mutations).toBe(0);
  await page.getByRole('button', { name: 'Verificar correo', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Correo verificado.');
  expect(mutations).toBe(1);
  expect(leaks).toEqual([]);
});

test('búsqueda: vacío, error de red, reintento manual y perfil sin correo', async ({ page }) => {
  await page.goto('/buscar');
  await field(page, 'Usuario o ID público', 'zz');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Sin resultados.');
  await page.route('**/api/v1/users?*', (route) => route.abort());
  await field(page, 'Usuario o ID público', 'Ju');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page.locator('fc-feedback [role="alert"]')).toContainText('No se pudo conectar.');
  await page.unroute('**/api/v1/users?*');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await page.getByRole('link', { name: 'Ver perfil de JugadorDemo' }).click();
  await expect(page.getByRole('heading', { name: 'Perfil', exact: true })).toBeVisible();
  await expect(
    page
      .locator('app-profile-page')
      .filter({ has: page.getByRole('heading', { name: 'Perfil', exact: true }) }),
  ).not.toContainText('jugador@example.com');
});

test('sesiones: confirmación cerrada inicialmente, cancelable y cierre explícito', async ({
  page,
}) => {
  await page.goto('/ajustes');
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Cerrar todas las sesiones', exact: true }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Ajustes', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar todas las sesiones', exact: true }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Cerrar todas', exact: true })
    .click();
  await expect(page).toHaveURL(/iniciar-sesion$/);
});

test('editor de foto: recorte 1:1 en imágenes vertical, horizontal y cuadrada', async ({
  page,
}) => {
  await page.goto('/editar-perfil');
  await expect(page.getByRole('button', { name: 'Cambiar foto', exact: true })).toBeEnabled();
  const crops: { left: number; top: number; size: number }[] = [];
  await page.route('**/api/v1/users/me/avatar', async (route) => {
    if (route.request().method() !== 'PUT') return route.fallback();
    const body = route.request().postDataBuffer()?.toString('utf8') ?? '';
    expect((body.match(/name="file"/g) ?? []).length).toBe(1);
    const crop = /name="crop"\r\n\r\n(\{[^}]*\})/.exec(body);
    expect(crop).not.toBeNull();
    crops.push(JSON.parse(crop![1]!));
    return route.fulfill({
      json: {
        key: 'synthetic.webp',
        url: 'data:image/webp;base64,UklGRg==',
        contentType: 'image/webp',
        expiresAt: new Date(Date.now() + 60000).toISOString(),
      },
    });
  });
  const shots: [number, number][] = [
    [300, 600],
    [600, 300],
    [400, 400],
  ];
  for (const [width, height] of shots) {
    await page.locator('input[type="file"]').setInputFiles({
      name: `synthetic-${width}x${height}.png`,
      mimeType: 'image/png',
      buffer: await generatedPng(page, width, height),
    });
    const stage = page.getByRole('application', { name: 'Área de recorte de la foto' });
    await expect(stage).toBeVisible();
    await expect(
      page.getByText('La foto se guarda cuadrada y se muestra en círculo.'),
    ).toBeVisible();
    await stage.press('ArrowRight');
    await stage.press('=');
    await page.getByRole('button', { name: 'Guardar foto', exact: true }).click();
    await expect(page.getByText('Foto actualizada.', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Ajusta tu foto', exact: true })).toHaveCount(0);
  }
  expect(crops).toHaveLength(3);
  for (const [index, [width, height]] of shots.entries()) {
    const crop = crops[index]!;
    expect(crop.size).toBeLessThanOrEqual(Math.min(width, height));
    expect(crop.left).toBeGreaterThanOrEqual(0);
    expect(crop.top).toBeGreaterThanOrEqual(0);
    expect(crop.left + crop.size).toBeLessThanOrEqual(width);
    expect(crop.top + crop.size).toBeLessThanOrEqual(height);
  }
  expect(crops[0]!.size).toBeLessThan(300);
  expect(crops[2]!.size).toBeLessThan(400);
});

test('editor de foto: respeta la orientación EXIF al calcular el recorte', async ({ page }) => {
  const exifJpeg = Buffer.from(
    '/9j/4QC8RXhpZgAASUkqAAgAAAAGABIBAwABAAAABgAAABoBBQABAAAAVgAAABsBBQABAAAAXgAAACgBAwABAAAAAgAAABMCAwABAAAAAQAAAGmHBAABAAAAZgAAAAAAAAA4YwAA6AMAADhjAADoAwAABgAAkAcABAAAADAyMTABkQcABAAAAAECAwAAoAcABAAAADAxMDABoAMAAQAAAP//AAACoAQAAQAAACwBAAADoAQAAQAAAGQAAAAAAAAA/+IB8ElDQ19QUk9GSUxFAAEBAAAB4GxjbXMEIAAAbW50clJHQiBYWVogB+IAAwAUAAkADgAdYWNzcE1TRlQAAAAAc2F3c2N0cmwAAAAAAAAAAAAAAAAAAPbWAAEAAAAA0y1oYW5keem/Vlo+AbaDI4VVRvdPqgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKZGVzYwAAAPwAAAAkY3BydAAAASAAAAAid3RwdAAAAUQAAAAUY2hhZAAAAVgAAAAsclhZWgAAAYQAAAAUZ1hZWgAAAZgAAAAUYlhZWgAAAawAAAAUclRSQwAAAcAAAAAgZ1RSQwAAAcAAAAAgYlRSQwAAAcAAAAAgbWx1YwAAAAAAAAABAAAADGVuVVMAAAAIAAAAHABzAFIARwBCbWx1YwAAAAAAAAABAAAADGVuVVMAAAAGAAAAHABDAEMAMAAAWFlaIAAAAAAAAPbWAAEAAAAA0y1zZjMyAAAAAAABDD8AAAXd///zJgAAB5AAAP2S///7of///aIAAAPcAADAcVhZWiAAAAAAAABvoAAAOPIAAAOPWFlaIAAAAAAAAGKWAAC3iQAAGNpYWVogAAAAAAAAJKAAAA+FAAC2xHBhcmEAAAAAAAMAAAACZmkAAPKnAAANWQAAE9AAAApb/9sAQwAFAwQEBAMFBAQEBQUFBgcMCAcHBwcPCwsJDBEPEhIRDxERExYcFxMUGhURERghGBodHR8fHxMXIiQiHiQcHh8e/9sAQwEFBQUHBgcOCAgOHhQRFB4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4e/8AAEQgAZAEsAwEiAAIRAQMRAf/EABwAAQEBAQACAwAAAAAAAAAAAAAGBwUBAgMECP/EADoQAAEDBAEBBgIHBQkAAAAAAAABAgMEBQYRIRIHExQxUWEiQQgVMjdzgaEjQnF0w1JykZOytMHR8P/EABsBAQACAwEBAAAAAAAAAAAAAAACBAEDBQYH/8QALBEAAgEDBAECBgEFAAAAAAAAAAECAwQRBRIhMUETIgYyUWFxoUJSkbHB0f/aAAwDAQACEQMRAD8A/NgALZpAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABVdmT6Ooyq3Wq4WyiraWqn6H97H8SbTjTk54XRKlJ2YfeDY/5thCr8jObq8c2Fb7Rk/pzhlN2nVVqxnLZ7TQYrYpII42OR00Uiu25u15R6J+hzMfv1iuFRLQXTFrLTNngkbFUU6PYsUnQqtVep6ovOk+XmUHbJjr7jnVTVNvFkpUdFGnd1Vc2ORNNTzapM3nEmWfBH3eW4W6ummuEUMbqOfvWxt7uRXIqpxtV6ePb3K1NwdOOXyzy2mVLGtptvGpUl6s1FZUpZ3Nd9447OJjl2prZUtWss9Dc6dXbfHO1erXz6XIvH6p7GqZpZsdquzduSYfYqByKqOmV0aufFHpUfxvhzV1v22pipoXYnla2a+pZKxFlttzekTmKnUjJF4a7Xovkv5ehO4g/nj2v2dD4k0+soxv7VvfTe5xy8Tiu01nGcdf25JrA6OevySnpoqOlqY1Xqn8S3cccSKive5f3URE8/+z7+eXuwVddNR43YqGkoWL0tqOhVll0v2k2vwp6Jrfr6JSdq1tjwijdZrLTSxU12e6Woq3LtXMR3w07V+TW8KvzXaGXkqeKr9Tx4LOmyp6tOOpJvZjEVl8/WUknjOeEvCWe3ha72KUFjyWlukd5sNvlfRJG5kjY1aqo7q2i6XX7qf4ma1F3SS4eKZa7bExN9MDYNsRFXyXfK/wAd7NN+jd9jJPwoP6hj5Gms1Zr8f4KWlU1LWb+nJtxj6eFl4W6Lbws8ZZseb09gs3Z/Y8hosWs7qm4JEsrJY3uY3riV6605F809SLtOV2ZtdF9aYZY5KVXIkncMkY9E+apt6p+WjQs1tT7v2QYpAyut9GrIqd/XWVLYWL+wVNIrvNefIg5cMZb8NvF6qLpaq98KRRwtoqpJu7c6Vu3OVvCcbRE5819DVRcHHEnznH7ORodeyqWjhdTk5upKK90s8y2rnPgncsjo4soukdu7vwaVcnh+7Xbe76l6de2tHMALqWFg+g0abp04wbzhJZ+oABk2gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAApOzD7wbH/NsJs7+FXu24/dqe61NpqK+qp3q+JErEijRdaTad2qqqc/P0IVE3BpFDVIVKlnVhTjulKLSSx2015aR3u3r7x6r8CL/QhG01XVLQSWmFOuOpnjkViJtyvaj2t1/mL+hYZTmmN5JdFuVyxCo8SrEY5Y7qrUVE8uO7PiseW4xZKrx1uwt3jWIvcTVFyWVIna4cje7RFVP/aNUN0aai48r8f9OLpzvLXTKVvK1k5wjFYzTxldc7+srPWfsSFxpJaCvnop1Z30EixydK7RHIulTfz5KygYmGWRl1maiZBcIl8BGqc0kK8LMqf23co30TanMxa82S11qV92sEt5qkkV7e8rEZFvz2rOhVcu/Vdex65zfqXJL5Ld4aCoo5p9LK19UkzeERE6fgarU0nqv5E5bpPa1wXriNzdVo21Sm/SxmUsxxJ/043btr88c9dNmm4RXU3aPglRid4mT61omI6nnfy5UThr/dU30u9UX1Ux26UFVbLjPb62J0NTTvVkjF+Sp/x7nawHIqTF70y7yW6etqYkckaNq0iZpzVavUnQ5V8/VDp59mVmy1/ipcZko7g1nS2oir0Xq9Otqx/EifxRfc1wjKnUaiva/wBM5ljaXemanUp0KTdtU93cfbJ94Tlna/xw+kVX0bfsZH+FB/UMfNAwHtAtmH0tTFRY5UVElUrVmkmuCc9O9IiJFwnxL6+ZJVFRYX3DvYrVXxUq7VYUr2q5F3xp6xcInPmir7macZKpOTXDwbtNt7qjqt5cVKTUKmza8x52xw/5cc9f6NO7U/uWxH+7Tf7dxk1LWT01NV08ap3dVGkcqL6I9r0/PbU/Uu8l7QrRfcYpcfqMXnhpqPo8O6K5J1M6G9KecS74XRnsisV7lja5rNr0o5dqie68bFvCUY4kvJn4Zsri2tJUbqnte+UuXF9yyum+jwACwenAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/2Q==',
    'base64',
  );
  await page.goto('/editar-perfil');
  await expect(page.getByRole('button', { name: 'Cambiar foto', exact: true })).toBeEnabled();
  let crop: { left: number; top: number; size: number } | undefined;
  await page.route('**/api/v1/users/me/avatar', async (route) => {
    if (route.request().method() !== 'PUT') return route.fallback();
    const body = route.request().postDataBuffer()?.toString('utf8') ?? '';
    const match = /name="crop"\r\n\r\n(\{[^}]*\})/.exec(body);
    expect(match).not.toBeNull();
    crop = JSON.parse(match![1]!);
    return route.fulfill({
      json: {
        key: 'synthetic.webp',
        url: 'data:image/webp;base64,UklGRg==',
        contentType: 'image/webp',
        expiresAt: new Date(Date.now() + 60000).toISOString(),
      },
    });
  });
  await page.locator('input[type="file"]').setInputFiles({
    name: 'orientacion.jpg',
    mimeType: 'image/jpeg',
    buffer: exifJpeg,
  });
  await page.getByRole('application', { name: 'Área de recorte de la foto' }).waitFor();
  await page.getByRole('button', { name: 'Guardar foto', exact: true }).click();
  await expect(page.getByText('Foto actualizada.', { exact: true })).toBeVisible();
  // La imagen física es 300x100 con orientación 6: al orientarla queda 100x300.
  expect(crop!.left).toBeLessThan(5);
  expect(crop!.top).toBeGreaterThan(90);
  expect(crop!.size).toBeLessThanOrEqual(100);
});

test('editor de foto: cancelar conserva el avatar y un error mantiene el editor', async ({
  page,
}) => {
  await page.goto('/editar-perfil');
  await expect(page.getByRole('button', { name: 'Cambiar foto', exact: true })).toBeEnabled();
  let requests = 0;
  await page.route('**/api/v1/users/me/avatar', async (route) => {
    if (route.request().method() !== 'PUT') return route.fallback();
    requests++;
    return route.fulfill({
      status: 500,
      json: { error: { code: 'INTERNAL', message: 'Fallo sintético', details: [] } },
    });
  });
  await page.locator('input[type="file"]').setInputFiles({
    name: 'vertical.png',
    mimeType: 'image/png',
    buffer: await generatedPng(page, 300, 600),
  });
  const editor = page.locator('fc-avatar-editor');
  await expect(editor.getByRole('heading', { name: 'Ajusta tu foto', exact: true })).toBeVisible();
  await editor.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(editor).toHaveCount(0);
  expect(requests).toBe(0);
  await page.locator('input[type="file"]').setInputFiles({
    name: 'horizontal.png',
    mimeType: 'image/png',
    buffer: await generatedPng(page, 600, 300),
  });
  await page.getByRole('button', { name: 'Guardar foto', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('El servicio no está disponible.');
  await expect(editor.getByRole('heading', { name: 'Ajusta tu foto', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Guardar foto', exact: true })).toBeEnabled();
  expect(requests).toBe(1);
});

test('mutación fallida no se reintenta y conserva un mensaje breve de error', async ({ page }) => {
  let requests = 0;
  await page.route('**/api/v1/auth/register', (route) => {
    requests++;
    return route.abort();
  });
  await page.goto('/registro');
  await field(page, 'Usuario', 'JugadorDemo');
  await field(page, 'Correo', 'jugador@example.com');
  await field(page, 'Contraseña', 'a'.repeat(12));
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await expect(page.locator('fc-feedback [role="alert"]')).toContainText('No se pudo conectar.');
  expect(requests).toBe(1);
});

test('contraseña: acepta 128 caracteres Unicode y rechaza 129 sin truncar', async ({ page }) => {
  await page.goto('/registro');
  await field(page, 'Usuario', 'JugadorDemo');
  await field(page, 'Correo', 'jugador@example.com');
  await field(page, 'Contraseña', '🏆'.repeat(129));
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await expect(page.getByText('Usa entre 12 y 128 caracteres.', { exact: true })).toBeVisible();
  await field(page, 'Contraseña', '🏆'.repeat(128));
  const request = page.waitForRequest((req) => req.url().endsWith('/auth/register'));
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  expect((await request).postDataJSON().password).toHaveLength(256);
  await expect(page.getByRole('status')).toContainText('La recepción no está garantizada.');
});

test('accesibilidad: foco en título, errores asociados y mostrar/ocultar en español', async ({
  page,
}) => {
  await page.goto('/registro');
  await expect(page.getByRole('heading', { name: 'Crear cuenta', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await expect(page.getByLabel('Usuario', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  const description = await page
    .getByLabel('Usuario', { exact: true })
    .getAttribute('aria-describedby');
  expect(description).toBeTruthy();
  await expect(page.locator(`#${description}`)).toHaveText('Usa 3–30 letras, números o _.');
  await field(page, 'Contraseña', 'frase de prueba');
  await page.getByRole('button', { name: 'Mostrar contraseña', exact: true }).click();
  await expect(page.getByLabel('Contraseña', { exact: true })).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Ocultar contraseña', exact: true }).click();
  await expect(page.getByLabel('Contraseña', { exact: true })).toHaveAttribute('type', 'password');
});

test('sesión: renovación fallida no se repite automáticamente', async ({ page }) => {
  let refreshes = 0;
  await page.route('**/api/v1/auth/refresh', (route) => {
    refreshes++;
    return route.abort();
  });
  await page.goto('/perfil');
  await expect(page).toHaveURL(/iniciar-sesion$/);
  await page.getByRole('link', { name: 'Inicio de FCMatch', exact: true }).click();
  await expect(page).toHaveURL(/iniciar-sesion$/);
  expect(refreshes).toBe(1);
});

test('S7-C: renovaciones simultáneas de una página comparten una sola solicitud', async ({
  page,
}) => {
  await page.goto('/perfil');
  await expect(page.getByRole('link', { name: 'Editar perfil', exact: true })).toBeVisible();
  let refreshes = 0;
  await page.route('**/api/v1/auth/refresh', (route) => {
    refreshes++;
    return route.fulfill({ json: grant() });
  });
  const result = await page.locator('app-profile-page:visible').evaluate(async (host) => {
    type SessionProbe = { expires: number; token(): Promise<string> };
    const ng = (
      window as unknown as { ng: { getComponent(el: Element): { session: SessionProbe } } }
    ).ng;
    const session = ng.getComponent(host).session;
    session.expires = 0;
    const values = await Promise.all(Array.from({ length: 8 }, () => session.token()));
    return { count: values.length, same: values.every((value) => value === values[0]) };
  });
  expect(result).toEqual({ count: 8, same: true });
  expect(refreshes).toBe(1);
});

test('S7-C: dos pestañas serializan refresh con Web Locks sin compartir tokens', async ({
  context,
  page,
}) => {
  await context.addInitScript(() => {
    const original = navigator.locks.request.bind(navigator.locks);
    const probe = window as unknown as { sessionLockRequests: number };
    probe.sessionLockRequests = 0;
    navigator.locks.request = ((...args: Parameters<typeof original>) => {
      if (args[0] === 'fcmatch-session') probe.sessionLockRequests++;
      return original(...args);
    }) as typeof navigator.locks.request;
  });
  const gate = barrier();
  const arrived = barrier();
  let refreshes = 0;
  let inFlight = 0;
  let maximum = 0;
  await context.route('**/api/v1/auth/refresh', async (route) => {
    refreshes++;
    inFlight++;
    maximum = Math.max(maximum, inFlight);
    if (refreshes === 1) {
      arrived.release();
      await gate.wait;
    }
    await route.fulfill({ json: grant() });
    inFlight--;
  });
  const sibling = await context.newPage();
  try {
    const first = page.goto('/perfil');
    await arrived.wait;
    await sibling.goto('/perfil');
    await expect
      .poll(() =>
        sibling.evaluate(
          () => (window as unknown as { sessionLockRequests: number }).sessionLockRequests,
        ),
      )
      .toBe(1);
    expect(refreshes).toBe(1);
    gate.release();
    await first;
    for (const tab of [page, sibling]) {
      await expect(tab.getByRole('link', { name: 'Editar perfil', exact: true })).toBeVisible();
      const storage = await tab.evaluate(() => ({
        local: Object.keys(localStorage),
        session: Object.keys(sessionStorage),
      }));
      expect(storage.local.filter((key) => key !== 'fcmatch-theme')).toEqual([]);
      expect(storage.session).toEqual([]);
    }
    expect(refreshes).toBe(2);
    expect(maximum).toBe(1);
  } finally {
    gate.release();
    await sibling.close();
  }
});

test('S7-C: sin Web Locks no renueva; permite login explícito y falla cerrado tras recargar', async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'locks', { value: undefined, configurable: true }),
  );
  let refreshes = 0;
  await page.route('**/api/v1/auth/refresh', (route) => {
    refreshes++;
    return route.fulfill({ json: grant() });
  });
  await page.goto('/perfil');
  await expect(page).toHaveURL(/iniciar-sesion$/);
  expect(refreshes).toBe(0);
  await field(page, 'Correo', own.email);
  await field(page, 'Contraseña', 'Contraseña sintética válida');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Editar perfil', exact: true })).toBeVisible();
  await page.reload();
  await expect(page).toHaveURL(/iniciar-sesion$/);
  expect(refreshes).toBe(0);
});

test('S7-C: respuesta refresh tardía tras invalidación no restaura acceso ni perfil', async ({
  page,
}) => {
  await page.goto('/perfil');
  await expect(page.getByRole('link', { name: 'Editar perfil', exact: true })).toBeVisible();
  const gate = barrier();
  const arrived = barrier();
  let refreshes = 0;
  await page.route('**/api/v1/auth/refresh', async (route) => {
    refreshes++;
    arrived.release();
    await gate.wait;
    return route.fulfill({ json: grant() });
  });
  const result = page.locator('app-profile-page:visible').evaluate(async (host) => {
    type SessionProbe = {
      expires: number;
      token(): Promise<string>;
      invalidate(navigate: boolean): void;
      authenticated(): boolean;
      profile(): unknown;
    };
    const ng = (
      window as unknown as { ng: { getComponent(el: Element): { session: SessionProbe } } }
    ).ng;
    const session = ng.getComponent(host).session;
    session.expires = 0;
    const pending = session.token().then(
      () => false,
      () => true,
    );
    (window as unknown as { invalidateProbe: () => void }).invalidateProbe = () =>
      session.invalidate(false);
    const rejected = await pending;
    const nextRejected = await session.token().then(
      () => false,
      () => true,
    );
    return {
      rejected,
      nextRejected,
      authenticated: session.authenticated(),
      empty: session.profile() === undefined,
    };
  });
  try {
    await arrived.wait;
    await page.evaluate(() =>
      (window as unknown as { invalidateProbe: () => void }).invalidateProbe(),
    );
    gate.release();
    expect(await result).toEqual({
      rejected: true,
      nextRejected: true,
      authenticated: false,
      empty: true,
    });
    expect(refreshes).toBe(1);
  } finally {
    gate.release();
  }
});

test('sesión: un 401 retira datos propios y solicita acceso sin reintentar la operación', async ({
  page,
}) => {
  let reads = 0;
  await page.route('**/api/v1/users/me', (route) => {
    reads++;
    return route.fulfill({
      status: 401,
      json: { error: { code: 'UNAUTHENTICATED', message: 'No se pudo autenticar.', details: [] } },
      headers: {
        'Access-Control-Allow-Origin': route.request().headers()['origin'] ?? '',
        'Access-Control-Allow-Credentials': 'true',
      },
    });
  });
  await page.goto('/perfil');
  await expect(page).toHaveURL(/iniciar-sesion$/);
  expect(reads).toBe(1);
  await expect(page.locator('app-profile-page')).not.toContainText('jugador@example.com');
});

test('apariencia: controles sincronizados y páginas cacheadas conservan el tema', async ({
  page,
}) => {
  await page.route(/\/api\/v1\/tournaments(?:\?.*)?$/, (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    return route.fulfill({
      json: { page: 1, limit: 20, total: 0, items: [] },
      headers: {
        'Access-Control-Allow-Origin': route.request().headers()['origin'] ?? '',
        'Access-Control-Allow-Credentials': 'true',
      },
    });
  });
  await page.goto('/ajustes');
  await expect(page.locator('main fc-theme-toggle')).toHaveCount(0);
  await expect(page.locator('fc-theme-toggle:visible')).toHaveCount(1);
  await page.getByRole('button', { name: 'Activar tema claro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  for (const toggle of await page.locator('fc-theme-toggle:visible').all())
    await expect(toggle.getByRole('button')).toHaveAccessibleName('Activar tema oscuro');
  await page.getByRole('link', { name: 'Inicio de FCMatch', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tus torneos', exact: true })).toBeVisible();
  await page
    .locator('app-tournament-list-page:visible')
    .getByRole('button', { name: 'Activar tema oscuro', exact: true })
    .click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('perfil público: escape de texto, ausencia de Bearer anónimo y Bearer opcional autenticado', async ({
  page,
}) => {
  let bearer = '';
  await page.route('**/api/v1/auth/refresh', (route) =>
    route.fulfill({
      status: 401,
      json: { error: { code: 'UNAUTHENTICATED', message: 'Sin sesión.', details: [] } },
    }),
  );
  await page.route(`**/api/v1/users/${id}`, (route) => {
    bearer = route.request().headers()['authorization'] ?? '';
    return route.fulfill({
      json: { ...profile, username: '<img src=x onerror=alert(1)>' },
      headers: {
        'Access-Control-Allow-Origin': route.request().headers()['origin'] ?? '',
        'Access-Control-Allow-Credentials': 'true',
      },
    });
  });
  await page.goto(`/usuarios/${id}`);
  await expect(
    page.getByRole('heading', { name: '<img src=x onerror=alert(1)>', exact: true }),
  ).toBeVisible();
  expect(bearer).toBe('');
  await expect(page.locator('main img')).toHaveCount(0);
});

test('ID numérico: único ID visible, copia, enlace numérico y negociación explícita', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const negotiated = page.waitForRequest((req) => req.url().endsWith('/users/me'));
  await page.goto('/perfil');
  expect((await negotiated).headers()['accept']).toBe('application/vnd.fcmatch.identity.v2+json');
  await expect(page.locator('.public-id')).toHaveText(publicNumber);
  await expect(page.locator('main')).not.toContainText(id);
  await page.getByRole('button', { name: 'Copiar ID' }).click();
  await expect(page.getByRole('status')).toHaveText('ID copiado.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(publicNumber);
  await page.goto('/buscar');
  await expect(page.locator('ion-segment.amigos-segment')).toHaveCount(1);
  await field(page, 'Usuario o ID público', publicNumber);
  const exact = page.waitForRequest((req) => req.url().includes(`query=${publicNumber}`));
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  expect(new URL((await exact).url()).searchParams.has('search')).toBe(false);
  await page.getByRole('link', { name: 'Ver perfil de JugadorDemo' }).click();
  await expect(page).toHaveURL(new RegExp(`/usuarios/${publicNumber}(?:\\?.*)?$`));
  await expect(page.locator('app-profile-page .public-id')).toHaveText(publicNumber);
  await expect(page.locator('app-profile-page main')).not.toContainText(id);
});

test('búsqueda unificada manual: Enter, Tú y paginación de la consulta enviada', async ({
  page,
}) => {
  const requests: URL[] = [];
  await page.route('**/api/v1/users?*', async (route) => {
    const url = new URL(route.request().url());
    requests.push(url);
    await route.fulfill({
      json: {
        items: [profile],
        nextCursor: url.searchParams.has('cursor') ? null : 'synthetic-cursor',
      },
    });
  });
  await page.goto('/buscar');
  await field(page, 'Usuario o ID público', 'Ju');
  await page.getByLabel('Usuario o ID público', { exact: true }).press('Tab');
  expect(requests).toHaveLength(0);
  await expect(page.locator('ion-segment.amigos-segment')).toHaveCount(1);
  await page.getByLabel('Usuario o ID público', { exact: true }).press('Enter');
  await expect(page.locator('app-amigos-page .social-name')).toContainText('JugadorDemo · Tú');
  expect(requests).toHaveLength(1);
  expect(requests[0].searchParams.get('query')).toBe('Ju');
  await field(page, 'Usuario o ID público', 'Otro');
  expect(requests).toHaveLength(1);
  await page.getByRole('button', { name: 'Cargar más', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Cargar más', exact: true })).toHaveCount(0);
  expect(requests[1].searchParams.get('query')).toBe('Ju');
  expect(requests[1].searchParams.get('cursor')).toBe('synthetic-cursor');
  await expect(page.locator('app-amigos-page .social-name')).toHaveCount(1);
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Cargar más', exact: true })).toBeVisible();
  expect(requests[2].searchParams.get('query')).toBe('Otro');
  expect(requests[2].searchParams.has('cursor')).toBe(false);
  await page.goto('/perfil');
  await expect(page.locator('app-profile-page .actions')).toContainText('Editar perfil');
  await expect(page.locator('app-profile-page .actions')).toContainText('Ajustes');
  await expect(page.locator('app-profile-page .profile-empty h2')).toHaveText([
    'Estadísticas',
    'Historial',
  ]);
});

for (const theme of ['dark', 'light']) {
  for (const width of mobile ? [390] : [320, 768, 1280]) {
    test(`volver del perfil conserva búsqueda, páginas y desplazamiento ${theme} ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 700 });
      await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
      const rows = Array.from({ length: 24 }, (_, i) => ({
        ...profile,
        username: `Jugador${i}`,
        publicNumber: String(12345000 + i),
      }));
      const queries: URL[] = [];
      await page.route('**/api/v1/users?*', (route) => {
        const url = new URL(route.request().url());
        queries.push(url);
        return route.fulfill({
          json: {
            items: url.searchParams.has('cursor') ? rows.slice(20) : rows.slice(0, 20),
            nextCursor:
              url.searchParams.get('cursor') === 'page-three'
                ? null
                : url.searchParams.has('cursor')
                  ? 'page-three'
                  : 'page-two',
          },
        });
      });
      await page.route('**/api/v1/users/12345*', (route) =>
        route.fulfill({
          json: rows.find((row) => route.request().url().endsWith(row.publicNumber)),
        }),
      );
      await page.goto('/buscar');
      await field(page, 'Usuario o ID público', 'Ju');
      await page.getByLabel('Usuario o ID público', { exact: true }).press('Enter');
      await page.getByRole('button', { name: 'Cargar más', exact: true }).click();
      await expect(page.locator('app-amigos-page ul.search-results li.social-row')).toHaveCount(24);
      await field(page, 'Usuario o ID público', 'Borrador');
      const link = page.getByRole('link', { name: 'Ver perfil de Jugador12', exact: true });
      await link.scrollIntoViewIfNeeded();
      const content = page.locator('app-amigos-page ion-content');
      const top = await content.evaluate(
        async (el) =>
          (
            await (
              el as HTMLElement & { getScrollElement(): Promise<HTMLElement> }
            ).getScrollElement()
          ).scrollTop,
      );
      expect(top).toBeGreaterThan(100);
      await expect
        .poll(() =>
          content.evaluate((el) => (el as HTMLElement & { scrollEvents: boolean }).scrollEvents),
        )
        .toBe(true);
      await link.click();
      await expect(page.locator('app-profile-page .public-id')).toHaveText(rows[12].publicNumber);
      await expect(page.locator('app-amigos-page')).toBeHidden();
      const back = page
        .locator('app-profile-page ion-header')
        .getByRole('button', { name: 'Volver', exact: true });
      await expect(back).toBeVisible();
      const backBox = await back.boundingBox();
      expect(backBox!.width).toBeGreaterThanOrEqual(44);
      expect(backBox!.height).toBeGreaterThanOrEqual(44);
      expect(backBox!.x).toBeGreaterThanOrEqual(0);
      expect(backBox!.x + backBox!.width).toBeLessThanOrEqual(width);
      await page.screenshot({ path: `test-results/search-profile-back-${theme}-${width}.png` });
      await back.click();
      await expect(page).toHaveURL(/\/amigos\?vista=buscar/);
      await expect(page.locator('app-amigos-page ul.search-results li.social-row')).toHaveCount(24);
      await expect(page.getByLabel('Usuario o ID público', { exact: true })).toHaveValue(
        'Borrador',
      );
      await expect
        .poll(() =>
          content.evaluate(
            async (el) =>
              (
                await (
                  el as HTMLElement & { getScrollElement(): Promise<HTMLElement> }
                ).getScrollElement()
              ).scrollTop,
          ),
        )
        .toBeGreaterThan(top - 5);
      expect(queries).toHaveLength(2);
      expect(queries[1].searchParams.get('query')).toBe('Ju');
      const restoredTop = await content.evaluate(
        async (el) =>
          (
            await (
              el as HTMLElement & { getScrollElement(): Promise<HTMLElement> }
            ).getScrollElement()
          ).scrollTop,
      );
      expect(Math.abs(restoredTop - top)).toBeLessThanOrEqual(5);
      await page.getByRole('button', { name: 'Cargar más', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Cargar más', exact: true })).toHaveCount(0);
      expect(queries[2].searchParams.get('cursor')).toBe('page-three');
      expect(queries[2].searchParams.get('query')).toBe('Ju');
      await page.getByRole('link', { name: 'Ver perfil de Jugador12', exact: true }).click();
      await page.goBack();
      await expect(page.locator('app-amigos-page ul.search-results li.social-row')).toHaveCount(24);
      expect(queries).toHaveLength(3);
      await page.goto('/perfil');
      await expect(
        page
          .locator('app-profile-page ion-header')
          .getByRole('button', { name: 'Volver', exact: true }),
      ).toHaveCount(0);
    });
  }

  test(`editar perfil: ancho útil y ausencia de desbordamiento ${theme}`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
    for (const width of [320, 360, 390, 768]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/editar-perfil');
      await expect(page.getByLabel('Usuario', { exact: true })).toHaveValue('JugadorDemo');
      const shell = page.locator('app-account-form-page main');
      expect(await shell.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      const input = await page.getByLabel('Usuario', { exact: true }).boundingBox();
      expect(input!.x).toBeGreaterThanOrEqual(0);
      expect(input!.x + input!.width).toBeLessThanOrEqual(width);
      if (mobile) {
        const field = await page.locator('app-account-form-page ion-input').first().boundingBox();
        expect(field!.width).toBeGreaterThanOrEqual(width - 50);
      }
      await expect(
        page.getByRole('button', { name: 'Guardar cambios', exact: true }),
      ).toBeEnabled();
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: `test-results/profile-editor-width-${theme}.png`,
      fullPage: true,
    });
  });
}

for (const theme of ['dark', 'light'])
  test(`búsqueda: contraste efectivo de controles ${theme}`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
    await page.route('**/api/v1/users?*', (route) =>
      route.fulfill({ json: { items: [profile], nextCursor: 'synthetic-cursor' } }),
    );
    await page.goto('/buscar');
    await field(page, 'Usuario o ID público', 'Ju');
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await expect(page.locator('app-amigos-page .social-name')).toContainText('Tú');
    const controls = page.locator('app-amigos-page button:visible, app-amigos-page input:visible');
    const count = await controls.count();
    expect(count).toBeGreaterThanOrEqual(3);
    for (const control of await controls.all()) {
      const ratio = await control.evaluate((el) => {
        const lum = (color: string) => {
          // Decode both legacy rgb() and CSS color-mix's color(srgb ...) accurately.
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = 1;
          const context = canvas.getContext('2d')!;
          context.fillStyle = color;
          context.fillRect(0, 0, 1, 1);
          const rgb = [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
          const channels = rgb.map((v) =>
            v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
          );
          return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
        };
        let ancestor: Element | null = el;
        let background = '';
        while (ancestor) {
          const value = getComputedStyle(ancestor).backgroundColor;
          if (value !== 'rgba(0, 0, 0, 0)' && value !== 'transparent') {
            background = value;
            break;
          }
          ancestor = ancestor.parentElement ?? (ancestor.getRootNode() as ShadowRoot).host ?? null;
        }
        if (!background) {
          const sample = document.createElement('span');
          sample.style.color = 'var(--bg-primary)';
          document.body.append(sample);
          background = getComputedStyle(sample).color;
          sample.remove();
        }
        const a = lum(getComputedStyle(el).color),
          b = lum(background);
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      });
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    }
  });

for (const theme of ['dark', 'light'])
  test(`cabecera y navegación accesibles ${theme}: teclado, estado y reflujo`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/ajustes');
      const toggle = page.locator('app-settings-page fc-theme-toggle').getByRole('button');
      await expect(toggle).toHaveAccessibleName(
        theme === 'dark' ? 'Activar tema claro' : 'Activar tema oscuro',
      );
      await expect(toggle).toHaveAttribute(
        'aria-description',
        `Tema actual: ${theme === 'dark' ? 'oscuro' : 'claro'}`,
      );
      await expect(page.locator('app-settings-page fc-theme-toggle ion-icon')).toHaveAttribute(
        'aria-hidden',
        'true',
      );
      await expect(page.locator('main fc-theme-toggle')).toHaveCount(0);
      const box = await toggle.boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1);
      expect(
        await page.locator('ion-header').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      ).toBe(true);
      if (!mobile)
        await expect(
          page.getByRole('navigation', { name: 'Principal' }).locator('[aria-current="page"]'),
        ).toHaveText('Perfil');
      await toggle.focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('html')).toHaveAttribute(
        'data-theme',
        theme === 'dark' ? 'light' : 'dark',
      );
      await page.keyboard.press('Space');
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    }
  });

for (const theme of ['dark', 'light'])
  test(`responsivo y contraste ${theme}: 320 px y ampliación CSS al 200 %`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
    await page.setViewportSize({ width: 320, height: 844 });
    await page.goto('/registro');
    await expect(page.getByRole('heading', { name: 'Crear cuenta', exact: true })).toBeVisible();
    const actualControl = await page
      .locator('ion-input')
      .first()
      .evaluate((el) => {
        const style = getComputedStyle(el);
        const root = getComputedStyle(document.documentElement);
        return {
          border: style.getPropertyValue('--border-color').trim(),
          expected: root.getPropertyValue('--border-color').trim(),
          radius: style.getPropertyValue('--border-radius').trim(),
          font: style.fontFamily,
        };
      });
    expect(actualControl.border).toBe(actualControl.expected);
    expect(actualControl.radius).toBe('1rem');
    expect(actualControl.font).toContain('system-ui');
    expect(await page.locator('main').evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(
      true,
    );
    const ratios = await page.evaluate(() => {
      const css = getComputedStyle(document.documentElement);
      const lum = (name: string) => {
        const el = document.createElement('span');
        el.style.color = css.getPropertyValue(name);
        document.body.append(el);
        const rgb = getComputedStyle(el)
          .color.match(/\d+(?:\.\d+)?/g)!
          .slice(0, 3)
          .map(Number);
        el.remove();
        const v = rgb.map((c) =>
          c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4,
        );
        return v[0] * 0.2126 + v[1] * 0.7152 + v[2] * 0.0722;
      };
      const ratio = (a: string, b: string) => {
        const x = lum(a),
          y = lum(b);
        return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
      };
      return [
        ratio('--text-primary', '--bg-surface'),
        ratio('--text-secondary', '--bg-surface'),
        ratio('--color-on-primary', '--button-background'),
        ratio('--border-color', '--bg-surface'),
      ];
    });
    expect(ratios[0]).toBeGreaterThanOrEqual(4.5);
    expect(ratios[1]).toBeGreaterThanOrEqual(4.5);
    expect(ratios[2]).toBeGreaterThanOrEqual(4.5);
    expect(ratios[3]).toBeGreaterThanOrEqual(3);
    const actionContrast = await page.evaluate(() => {
      const css = getComputedStyle(document.documentElement);
      const luminance = (color: string) => {
        const sample = document.createElement('span');
        sample.style.color = color;
        document.body.append(sample);
        const rgb = getComputedStyle(sample)
          .color.match(/\d+(?:\.\d+)?/g)!
          .slice(0, 3)
          .map(Number);
        sample.remove();
        const v = rgb.map((c) =>
          c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4,
        );
        return v[0] * 0.2126 + v[1] * 0.7152 + v[2] * 0.0722;
      };
      const ratio = (a: string, b: string) => {
        const x = luminance(a),
          y = luminance(b);
        return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
      };
      return [
        ratio(css.getPropertyValue('--nav-active'), css.getPropertyValue('--bg-subtle')),
        ratio(css.getPropertyValue('--action-danger'), css.getPropertyValue('--bg-surface')),
      ];
    });
    expect(actionContrast.every((ratio) => ratio >= 4.5)).toBe(true);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.evaluate(() => {
      document.documentElement.style.zoom = '2';
    });
    expect(await page.locator('main').evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(
      true,
    );
    await page.screenshot({ path: `test-results/identity-zoom-${theme}.png`, fullPage: true });
  });

// Password regression: real Angular/Ionic views; every API response is synthetic.
// The same canonical spec is distributed to both independent clients.
const passwordCases = [
  ['/iniciar-sesion', 'Contraseña', 'password'],
  ['/registro', 'Contraseña', 'password'],
  [`/restablecer-contrasena#token=${syntheticToken}`, 'Nueva contraseña', 'password'],
  [`/restablecer-contrasena#token=${syntheticToken}`, 'Repetir contraseña', 'repeat'],
  ['/cambiar-contrasena', 'Contraseña actual', 'current'],
  ['/cambiar-contrasena', 'Nueva contraseña', 'password'],
  ['/cambiar-contrasena', 'Repetir contraseña', 'repeat'],
  ['/cambiar-correo', 'Contraseña actual', 'current'],
];

async function passwordState(host: Locator, key: string) {
  return host.evaluate((el, fieldKey) => {
    type Field = {
      value(): string;
      dirty(): boolean;
      touched(): boolean;
      invalid(): boolean;
      errors(): { kind: string }[];
    };
    type Component = {
      value(): string;
      fields?: Record<string, () => Field>;
      passwordFields?: Record<string, () => Field>;
    };
    const ng = (window as unknown as { ng: { getComponent(el: Element): Component } }).ng;
    const component = ng.getComponent(el);
    const owner = ng.getComponent(
      el.closest('app-auth-page,app-action-page,app-account-form-page')!,
    );
    const state = (owner.fields ?? owner.passwordFields)![fieldKey]();
    const input = el.querySelector('input')!;
    return {
      value: input.value,
      model: component.value(),
      fieldValue: state.value(),
      dirty: state.dirty(),
      touched: state.touched(),
      invalid: state.invalid(),
      errors: state.errors().map((error) => error.kind),
      selection: [input.selectionStart, input.selectionEnd, input.selectionDirection],
      events: [...(el as HTMLElement & { passwordEvents: string[] }).passwordEvents],
      submits: el.closest('form')!.getAttribute('data-password-submits'),
    };
  }, key);
}

// Arena Elite's approved hero may say «Tu competición»; the remaining rejected
// copy and every functional/password regression retain their original assertions.
test.describe('ARENA-ELITE', () => {
  for (const theme of ['dark', 'light'])
    for (const width of [320, 390, 768, 1440]) {
      test(`${theme} ${width}: composición, identidad real y navegación`, async ({ page }) => {
        await page.setViewportSize({ width, height: 1000 });
        await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
        await page.goto('/iniciar-sesion');
        await expect(
          page.getByRole('heading', { name: 'Iniciar sesión', exact: true }),
        ).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await expect(page.locator('fc-arena-hero')).toBeVisible();
        const toggle = page.getByRole('button', {
          name: theme === 'dark' ? 'Activar tema claro' : 'Activar tema oscuro',
          exact: true,
        });
        await expect(toggle).toBeVisible();
        await toggle.focus();
        await expect(toggle).toBeFocused();
        await expect(page.getByRole('img', { name: 'FCMatch', exact: true })).toHaveCount(1);
        await expect(page.getByRole('img', { name: 'FCMatch', exact: true })).toHaveAttribute(
          'src',
          `assets/branding/${theme === 'light' ? 'Logo.png' : 'Logo-modo-oscuro.png'}`,
        );
        await page.screenshot({
          path: test.info().outputPath(`arena-login-${width}-${theme}.png`),
        });
        await page.goto('/perfil');
        await expect(page.getByRole('heading', { name: 'Mi perfil', exact: true })).toBeVisible();
        await expect(page.getByText(publicNumber, { exact: true })).toBeVisible();
        await expect(page.getByText('Aún no disponibles.', { exact: true })).toBeVisible();
        await expect(page.getByText('Sin torneos finalizados.', { exact: true })).toBeVisible();
        await expect(page.locator('body')).not.toContainText(/Vega|20481736|58\.3%|Copa Órbita/);
        await expect(page.getByRole('link', { name: 'Editar perfil', exact: true })).toBeVisible();
        expect(await page.locator('body').evaluate((body) => body.scrollWidth <= innerWidth)).toBe(
          true,
        );
        await page.screenshot({
          path: test.info().outputPath(`arena-profile-${width}-${theme}.png`),
        });
        await page.goto('/ajustes');
        await expect(page.getByRole('heading', { name: 'Ajustes', exact: true })).toBeVisible();
        await page.reload();
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      });
    }
});

test.describe('PASSWORD-FIX', () => {
  test.beforeEach(async ({ context, baseURL }) => {
    await context.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return route.abort();
      if (url.pathname === '/config.json')
        return route.fulfill({ json: { apiBaseUrl: `${baseURL}/api/v1` } });
      return route.fallback();
    });
  });

  for (const theme of ['dark', 'light']) {
    test(`${theme}: reveal UA sin caja visual, solo control español`, async ({
      page,
      browserName,
    }) => {
      test.skip(browserName !== 'chromium', 'CDP solo disponible en Chromium/Edge');
      await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
      await page.goto('/iniciar-sesion');
      const input = page.getByLabel('Contraseña', { exact: true });
      await input.pressSequentially('Solo muestra sintetica-123');
      const session = await page.context().newCDPSession(page);
      await session.send('DOM.enable');
      await session.send('CSS.enable');
      const { root } = await session.send('DOM.getDocument', { depth: -1, pierce: true });
      type Node = {
        nodeId: number;
        nodeName: string;
        attributes?: string[];
        children?: Node[];
        shadowRoots?: Node[];
      };
      const reveals: Node[] = [];
      const visit = (node: Node) => {
        if (node.attributes?.includes('password-reveal')) reveals.push(node);
        for (const child of [...(node.children ?? []), ...(node.shadowRoots ?? [])]) visit(child);
      };
      visit(root);
      const evidence = [];
      for (const node of reveals) {
        const styles = await session.send('CSS.getComputedStyleForNode', { nodeId: node.nodeId });
        const display = styles.computedStyle.find((s) => s.name === 'display')?.value;
        const box = await session
          .send('DOM.getBoxModel', { nodeId: node.nodeId })
          .catch(() => null);
        evidence.push({ display, hasBox: box !== null });
        expect(display).toBe('none');
        expect(box).toBeNull();
      }
      await test.info().attach('user-agent-reveal', {
        body: JSON.stringify({ reveals: evidence }),
        contentType: 'application/json',
      });
      await expect(
        page.getByRole('button', { name: 'Mostrar contraseña', exact: true }),
      ).toHaveCount(1);
      await page.screenshot({
        path: test.info().outputPath('typed-edge-reveal.png'),
        fullPage: true,
      });
      await session.detach();
    });

    test(`${theme}: readonly/disabled del adaptador, sin alterar modelo`, async ({ page }) => {
      await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
      await page.goto('/iniciar-sesion');
      const input = page.getByLabel('Contraseña', { exact: true });
      const host = page.locator('fc-text-field').filter({ has: input });
      await input.pressSequentially('Muestra readonly-123');
      // These views currently never bind readonly. Exercise that public input
      // through a dev-only harness; do not change production templates for a test.
      const flag = async (name: 'readonly' | 'disabled', value: boolean) => {
        await host.evaluate(
          (el, args) => {
            type Control = {
              readonly(): boolean;
              disabled(): boolean;
              toggleVisibility(): Promise<void>;
            };
            const ng = (
              window as unknown as {
                ng: { getComponent(el: Element): Control; applyChanges(c: Control): void };
              }
            ).ng;
            const c = ng.getComponent(el);
            Object.defineProperty(c, args.name, { value: () => args.value, configurable: true });
            ng.applyChanges(c);
          },
          { name, value },
        );
      };
      await flag('readonly', true);
      await expect(input).toHaveAttribute('readonly', '');
      await host.getByRole('button').click();
      await expect(input).toHaveAttribute('type', 'text');
      await input.focus();
      await input.pressSequentially('ignored');
      await expect(input).toHaveValue('Muestra readonly-123');
      await flag('disabled', true);
      await expect(input).toBeDisabled();
      await expect(host.getByRole('button')).toBeDisabled();
      await host.evaluate(async (el) => {
        const ng = (
          window as unknown as {
            ng: { getComponent(el: Element): { toggleVisibility(): Promise<void> } };
          }
        ).ng;
        await ng.getComponent(el).toggleVisibility();
      });
      await expect(input).toHaveAttribute('type', 'text');
      await flag('disabled', false);
      await flag('readonly', false);
      await expect(input).toBeEditable();
      await host.getByRole('button').click();
      await expect(input).toHaveAttribute('type', 'password');
      await expect(input).toHaveValue('Muestra readonly-123');
    });

    for (const path of ['/cambiar-contrasena', `/restablecer-contrasena#token=${syntheticToken}`]) {
      test(`${theme} ${path.split('#')[0]}: validación cruzada e independencia`, async ({
        page,
      }) => {
        await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
        await page.goto(path);
        const password = page.getByLabel('Nueva contraseña', { exact: true });
        const repeat = page.getByLabel('Repetir contraseña', { exact: true });
        await password.fill('Frase sintetica-123');
        await repeat.fill('No coincide-123');
        await password.focus();
        const repeatHost = page.locator('fc-text-field').filter({ has: repeat });
        const passwordHost = page.locator('fc-text-field').filter({ has: password });
        await expect(repeat).toHaveAttribute('aria-invalid', 'true');
        await passwordHost.getByRole('button').click();
        await expect(password).toHaveAttribute('type', 'text');
        await expect(repeat).toHaveAttribute('type', 'password');
        await repeatHost.getByRole('button').click();
        await expect(repeat).toHaveAttribute('type', 'text');
        await expect(repeat).toHaveAttribute('aria-invalid', 'true');
        await repeat.fill('Frase sintetica-123');
        await expect(repeat).toHaveAttribute('aria-invalid', 'false');
        await password.fill('corta');
        await password.press('Tab');
        await expect(password).toHaveAttribute('aria-invalid', 'true');
        await expect(repeat).toHaveAttribute('aria-invalid', 'true');
        await passwordHost.getByRole('button').click();
        await expect(password).toHaveAttribute('type', 'password');
        await expect(password).toHaveValue('corta');
        await expect(password).toHaveAttribute('aria-invalid', 'true');
        await password.fill('');
        await repeat.fill('');
        await expect(passwordHost.getByRole('button')).toHaveAttribute('aria-pressed', 'false');
        await expect(repeatHost.getByRole('button')).toHaveAttribute('aria-pressed', 'false');
      });
    }
  }

  for (const theme of ['dark', 'light'])
    for (const [path, label, key] of passwordCases) {
      test(`${theme} ${path.split('#')[0]} ${label}: valor, selección, foco y teclado`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: mobile ? 390 : 1440, height: mobile ? 844 : 1000 });
        await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
        await page.goto(path);
        const input = page.getByLabel(label, { exact: true });
        const host = page.locator('fc-text-field').filter({ has: input });
        const toggle = host.getByRole('button');
        await expect(input).toBeEditable();
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        expect(
          await host
            .locator('ion-input')
            .evaluate((el) => (el as HTMLElement & { clearOnEdit: boolean }).clearOnEdit),
        ).toBe(false);
        await host.evaluate((el) => {
          const probe = el as HTMLElement & { passwordEvents: string[] };
          probe.passwordEvents = [];
          for (const event of ['input', 'change', 'ionInput', 'ionChange'])
            el.addEventListener(event, () => probe.passwordEvents.push(event));
          const form = el.closest('form')!;
          form.setAttribute('data-password-submits', '0');
          form.addEventListener('submit', () =>
            form.setAttribute(
              'data-password-submits',
              String(Number(form.getAttribute('data-password-submits')) + 1),
            ),
          );
        });
        const sample = 'Frase sintetica-123';
        await input.focus();
        await input.pressSequentially(sample);
        await input.evaluate((el) => (el as HTMLInputElement).setSelectionRange(5, 9, 'backward'));
        const before = await passwordState(host, key);
        expect(before).toMatchObject({
          value: sample,
          model: sample,
          fieldValue: sample,
          dirty: true,
          touched: false,
        });
        await expect(toggle).toHaveAccessibleName(`Mostrar ${label.toLowerCase()}`);
        await toggle.click();
        await expect(input).toHaveAttribute('type', 'text');
        await expect(input).toBeFocused();
        await expect(toggle).toHaveAccessibleName(`Ocultar ${label.toLowerCase()}`);
        await expect.poll(() => passwordState(host, key)).toEqual(before);
        for (let n = 0; n < 10; n++) {
          await toggle.click();
          await expect(input).toHaveAttribute('type', n % 2 === 0 ? 'password' : 'text');
          await expect(input).toBeFocused();
          await expect.poll(() => passwordState(host, key)).toEqual(before);
        }
        if (mobile && (await page.evaluate(() => navigator.maxTouchPoints)) > 0) {
          await toggle.tap();
          await expect(input).toHaveAttribute('type', 'password');
          await expect(input).toBeFocused();
          await expect.poll(() => passwordState(host, key)).toEqual(before);
          await toggle.tap();
          await expect(input).toHaveAttribute('type', 'text');
          await expect.poll(() => passwordState(host, key)).toEqual(before);
        }
        await input.pressSequentially('X');
        let expected = `${sample.slice(0, 5)}X${sample.slice(9)}`;
        await expect(input).toHaveValue(expected);
        await toggle.click();
        await expect(input).toHaveAttribute('type', 'password');
        // No click/reset at the caret: default typing must continue in the middle.
        await input.pressSequentially('Y');
        expected = `${expected.slice(0, 6)}Y${expected.slice(6)}`;
        await expect(input).toHaveValue(expected);
        await page.locator('h1').click();
        await input.focus();
        await input.press('End');
        await input.press('ArrowLeft');
        await input.press('Home');
        await input.press('ArrowRight');
        await input.press('Backspace');
        expected = expected.slice(1);
        await input.pressSequentially('Z');
        expected = `Z${expected}`;
        await expect(input).toHaveValue(expected);
        expect((await passwordState(host, key)).touched).toBe(true);
        await input.press('Tab');
        await expect(toggle).toBeFocused();
        const keyboardBefore = await passwordState(host, key);
        await page.keyboard.press('Space');
        await expect(input).toHaveAttribute('type', 'text');
        await expect(toggle).toBeFocused();
        await expect.poll(() => passwordState(host, key)).toEqual(keyboardBefore);
        await page.keyboard.press('Enter');
        await expect(input).toHaveAttribute('type', 'password');
        await expect(toggle).toBeFocused();
        await expect.poll(() => passwordState(host, key)).toEqual(keyboardBefore);
        await page.keyboard.press('Shift+Tab');
        await expect(input).toBeFocused();
        // Chromium may select the whole input on backwards keyboard traversal.
        // Honor that native selection instead of silently forcing the caret.
        const resumed = await input.evaluate((el) => {
          const input = el as HTMLInputElement;
          return [input.selectionStart!, input.selectionEnd!];
        });
        await input.pressSequentially('K');
        expected = `${expected.slice(0, resumed[0])}K${expected.slice(resumed[1])}`;
        await expect(input).toHaveValue(expected);
        const final = await passwordState(host, key);
        expect(final).toMatchObject({
          model: expected,
          fieldValue: expected,
          dirty: true,
          touched: true,
          submits: '0',
        });
        await expect(toggle).toHaveCount(1);
        await expect(host.locator('ion-input-password-toggle')).toHaveCount(0);
        await test.info().attach('synthetic-password-state', {
          body: JSON.stringify({ before, final }),
          contentType: 'application/json',
        });
        await page.screenshot({
          path: test.info().outputPath('password-fixed.png'),
          fullPage: true,
        });
        await input.fill('');
        await expect(input).toHaveAttribute('type', 'password');
        await expect(toggle).toHaveAttribute('aria-pressed', 'false');
      });
    }
});
