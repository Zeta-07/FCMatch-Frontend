import { test, expect, type Page, type BrowserContext } from '@playwright/test';
import { fork, type ChildProcess } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { randomBytes, createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

// Optional cross-repository acceptance: an explicit backend checkout path, never application imports.
// All tokens/mail stay in parent/child process memory; no traces, HAR or storage-state artifacts.
const runner = process.env['FCMATCH_E2E_API_RUNNER'];
const mobile =
  (JSON.parse(readFileSync('package.json', 'utf8')) as { name: string }).name === 'fcmatch-mobile';
const prefix = `e2e_${randomBytes(10).toString('hex')}`;
const address = `${prefix}_account@fcmatch.test`;
const newAddress = `${prefix}_changed@fcmatch.test`;
let username = `u_${prefix.slice(4)}`;
const password = '  frase de prueba 🏆  ';
const changedPassword = 'otra frase de prueba 🌙';
type Mail = { type: 'mail'; email: string; path: string; token: string };
const messages: Mail[] = [];
let child: ChildProcess | undefined;
type ProbeUser = {
  id: string;
  username: string;
  email: string;
  public_number: number;
  public_id: string;
  league_name: string | null;
  avatar_key: string | null;
  email_verified_at: Date | null;
  password_hash: string;
};
type ProbePool = {
  query(sql: string, values?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
  end(): Promise<void>;
};
let pool: ProbePool;
let resizeImage: (bytes: Buffer) => {
  resize(width: number, height: number): { png(): { toBuffer(): Promise<Buffer> } };
};
const seeded: string[] = [];
const extraContexts: BrowserContext[] = [];
const access = new WeakMap<Page, string>();
const watched = new WeakSet<Page>();
type CaptureResult = { ok: true } | { ok: false; error: unknown };
const captures = new Map<Page, Set<Promise<CaptureResult>>>();
const api = 'http://localhost:3006/api/v1';
const accept = 'application/vnd.fcmatch.identity.v2+json';
// Keep only safe transport metadata for the current independent scenario.
// Never retain URLs with query/fragment, bodies, cookies, tokens or arbitrary headers.
const transport: {
  elapsedMs: number;
  endpoint: string;
  expectedApiOrigin: boolean;
  method: string;
  status: number;
  remaining: number | null;
  resetSeconds: number | null;
}[] = [];
const startedAt = Date.now();
const digest = (value: Buffer | string) => createHash('sha256').update(value).digest('hex');
const imageBytes = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAOUlEQVRIie3WywkAMBBCwaj995wqAjkM7F1Y/LyT7ukdAvWicVEEbaoi2rQGJyazqGLAq9BxX9P1BYyfGAH0O1s4AAAAAElFTkSuQmCC',
  'base64',
);
function watch(page: Page) {
  if (watched.has(page)) return;
  watched.add(page);
  const pending = new Set<Promise<CaptureResult>>();
  captures.set(page, pending);
  // Register at request time, including responses whose headers have not arrived.
  // Event listeners are not awaited by navigation; the harness must join them.
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (
      url.origin !== new URL(api).origin ||
      !/^\/api\/v1\/auth\/(login|refresh)$/.test(url.pathname)
    )
      return;
    const capture = (async () => {
      const response = await request.response();
      expect(response, 'La petición de autenticación debe recibir respuesta.').not.toBeNull();
      if (response!.status() !== 200) return;
      const value = (await response!.json()) as { accessToken: string };
      expect(typeof value.accessToken).toBe('string');
      expect(value.accessToken.length).toBeGreaterThan(0);
      access.set(page, value.accessToken);
    })().then<CaptureResult, CaptureResult>(
      () => ({ ok: true }),
      (error: unknown) => ({ ok: false, error }),
    );
    // Retain failures until an awaited barrier/teardown rethrows them. Never retry
    // or leave an unhandled rejection racing the test's next navigation.
    pending.add(capture);
  });
  page.on('response', (response) => {
    const url = new URL(response.url());
    if (url.pathname === '/config.json' || url.pathname.startsWith('/api/v1/')) {
      const rate = response.headers()['ratelimit'] ?? '';
      const numeric = (key: string) => {
        const value = rate.match(new RegExp(`\\b${key}=(\\d+)`));
        return value ? Number(value[1]) : null;
      };
      transport.push({
        elapsedMs: Date.now() - startedAt,
        endpoint:
          /^(\/config\.json|\/api\/v1\/auth\/(csrf|login|refresh)|\/api\/v1\/users\/me)$/.test(
            url.pathname,
          )
            ? url.pathname
            : '/api/v1/[other]',
        expectedApiOrigin: url.origin === new URL(api).origin,
        method: response.request().method(),
        status: response.status(),
        remaining: numeric('r'),
        resetSeconds: numeric('t'),
      });
      if (transport.length > 250) transport.shift();
    }
  });
}
async function captureResponses(page: Page) {
  const pending = captures.get(page);
  // Drain each observed request exactly once, including any added while waiting.
  while (pending?.size) {
    const batch = [...pending];
    const results = await Promise.all(batch);
    for (const capture of batch) pending.delete(capture);
    for (const result of results) if (!result.ok) throw result.error;
  }
}
async function goto(page: Page, url: string) {
  await captureResponses(page);
  return page.goto(url);
}
async function reload(page: Page) {
  await captureResponses(page);
  return page.reload();
}
async function goBack(page: Page) {
  await captureResponses(page);
  return page.goBack();
}
async function user(email: string): Promise<ProbeUser> {
  const result = await pool.query(
    'SELECT id,username,email,public_number,public_id,league_name,avatar_key,email_verified_at,password_hash FROM fcmatch.users WHERE email=$1',
    [email],
  );
  expect(result.rows.length).toBe(1);
  return result.rows[0] as unknown as ProbeUser;
}
async function roots(email: string) {
  return pool
    .query(
      'SELECT s.id,s.revoked_at,s.consumed_at FROM fcmatch.sessions s JOIN fcmatch.users u ON u.id=s.user_id WHERE u.email=$1 AND s.id=s.family_id AND s.revoked_at IS NULL',
      [email],
    )
    .then((value) => value.rows.length);
}
async function own(page: Page, token?: string) {
  await captureResponses(page);
  const capturedToken = token ?? access.get(page);
  expect(Boolean(capturedToken)).toBe(true);
  return page.context().request.get(`${api}/users/me`, {
    headers: {
      Origin: new URL(page.url()).origin,
      Authorization: `Bearer ${capturedToken}`,
      Accept: accept,
    },
  });
}
async function persistedAvatar(page: Page, email: string) {
  const response = await own(page);
  expect(response.status()).toBe(200);
  const value = (await response.json()) as { profile: { avatar: { url: string } | null } };
  const db = await user(email);
  expect(Boolean(value.profile.avatar)).toBe(true);
  expect(Boolean(db.avatar_key)).toBe(true);
  const url = value.profile.avatar!.url;
  expect(new URL(url).pathname.endsWith(`/${db.avatar_key}`)).toBe(true);
  const image = await page.request.get(url);
  expect(image.status()).toBe(200);
  expect((await image.body()).length).toBeGreaterThan(20);
  const journal = await pool.query(
    'SELECT state FROM fcmatch.avatar_objects WHERE user_id=$1 AND object_key=$2',
    [db.id, db.avatar_key],
  );
  expect(journal.rows.map((row) => row.state)).toEqual(['active']);
  await expect(page.locator('app-account-form-page ion-avatar img')).toBeVisible();
  expect(
    await page
      .locator('app-account-form-page ion-avatar img')
      .evaluate((el) => (el as HTMLImageElement).naturalWidth),
  ).toBeGreaterThan(0);
  return { key: db.avatar_key, url, hash: digest(await image.body()) };
}
test.use({ trace: 'off', video: 'off', screenshot: 'off' });

test.describe('Aceptación con API/PostgreSQL/SMTP/S3 reales', () => {
  test.beforeEach(async ({ page }) => {
    watch(page);
    await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  });
  test.afterEach(async () => {
    try {
      await Promise.all([...captures.keys()].map(captureResponses));
    } finally {
      captures.clear();
    }
  });
  // Playwright requires a destructured fixture parameter, even when none is needed.
  // eslint-disable-next-line no-empty-pattern
  test.afterEach(async ({}, info) => {
    if (info.status !== info.expectedStatus)
      await info.attach('identity-transport-metadata', {
        body: Buffer.from(JSON.stringify(transport)),
        contentType: 'application/json',
      });
  });
  test.skip(
    !runner,
    'Requiere FCMATCH_E2E_API_RUNNER y servicios locales; no se sustituye por mocks.',
  );
  test.beforeEach(async () => {
    // Independent scenarios must not inherit another scenario's real HTTP quota.
    // All pages/users/concurrent requests within a scenario share one actual API.
    // No production limit, retry, timer, IP or request assertion is changed.
    transport.length = 0;
    messages.length = 0;
    seeded.length = 0;
    extraContexts.length = 0;
    const file = resolve(runner!);
    const require = createRequire(file);
    const { Pool } = require('pg') as {
      Pool: new (config: { connectionString: string; options: string }) => ProbePool;
    };
    expect(new URL(process.env['TEST_DATABASE_URL']!).pathname.endsWith('_test')).toBe(true);
    pool = new Pool({
      connectionString: process.env['TEST_DATABASE_URL']!,
      options: '-c timezone=UTC',
    });
    resizeImage = require('sharp') as typeof resizeImage;
    child = fork(file, [], {
      cwd: dirname(dirname(file)),
      execArgv: ['--env-file=.env', '--import', 'tsx'],
      env: { ...process.env, NODE_ENV: 'test', FCMATCH_E2E_RUN_ID: prefix },
      stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
    });
    await new Promise<void>((resolveReady, reject) => {
      const timer = setTimeout(
        () => reject(new Error('No se inició la API de aceptación.')),
        25000,
      );
      child!.on('message', (value: unknown) => {
        if (!value || typeof value !== 'object' || !('type' in value)) return;
        if (value.type === 'ready') {
          clearTimeout(timer);
          resolveReady();
        }
        if (value.type === 'mail') messages.push(value as Mail);
      });
      child!.once('exit', () => {
        clearTimeout(timer);
        reject(new Error('La API de aceptación finalizó antes de estar disponible.'));
      });
    });
  });
  test.afterEach(async () => {
    for (const context of extraContexts) await context.close();
    if (seeded.length) {
      await pool.query('DELETE FROM fcmatch.sessions WHERE user_id=ANY($1::uuid[])', [seeded]);
      await pool.query('DELETE FROM fcmatch.action_tokens WHERE user_id=ANY($1::uuid[])', [seeded]);
      await pool.query('DELETE FROM fcmatch.users WHERE id=ANY($1::uuid[])', [seeded]);
    }
    if (!child?.connected) return;
    await new Promise<void>((resolveClosed, reject) => {
      const timer = setTimeout(
        () => reject(new Error('No se confirmó la limpieza de fixtures.')),
        20000,
      );
      child!.on('message', (value: unknown) => {
        if (value && typeof value === 'object' && 'type' in value && value.type === 'cleaned') {
          clearTimeout(timer);
          resolveClosed();
        }
      });
      child!.send('stop');
    });
    const leftovers = await pool.query(
      'SELECT count(*)::int AS n FROM fcmatch.users WHERE email LIKE $1',
      [`${prefix}%`],
    );
    expect(leftovers.rows[0]?.['n']).toBe(0);
    await pool.end();
  });

  async function fill(page: Page, label: string, value: string) {
    await page.getByLabel(label, { exact: true }).fill(value);
  }
  async function login(page: Page, email = address, secret = password) {
    watch(page);
    await goto(page, '/iniciar-sesion');
    await fill(page, 'Correo', email);
    await fill(page, 'Contraseña', secret);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Mi perfil', exact: true })).toBeVisible();
    await captureResponses(page);
  }
  async function openMail(page: Page, email: string, path: string) {
    await expect
      .poll(() => messages.filter((m) => m.email === email && m.path === path).length, {
        timeout: 10000,
        message: 'Debe llegar un correo local del flujo.',
      })
      .toBeGreaterThan(0);
    const mail = messages.filter((m) => m.email === email && m.path === path).at(-1)!;
    // Direct navigation is deliberate; the browser strips the fragment before fetching configuration.
    await goto(page, `/${mail.path}#token=${mail.token}`);
    await expect(page).not.toHaveURL(/#token=/);
  }

  test('registro → verificación → acceso → perfil/foto/búsqueda → correo', async ({
    page,
    context,
    browser,
  }) => {
    test.setTimeout(180000);
    await goto(page, '/registro');
    await fill(page, 'Usuario', username);
    await fill(page, 'Correo', address);
    await fill(page, 'Contraseña', password);
    await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('La recepción no está garantizada.', {
      timeout: 10000,
    });
    expect((await user(address)).email_verified_at).toBeNull();
    await goto(page, '/iniciar-sesion');
    for (const email of [address, `${prefix}_missing@fcmatch.test`]) {
      await fill(page, 'Correo', email);
      await fill(page, 'Contraseña', 'Contraseña incorrecta');
      const rejected = page.waitForResponse((response) => response.url() === `${api}/auth/login`);
      await page.getByRole('button', { name: 'Entrar', exact: true }).click();
      const response = await rejected;
      expect(response.status()).toBe(401);
      expect(((await response.json()) as { error: { code: string } }).error.code).toBe(
        'UNAUTHENTICATED',
      );
      await expect(page.getByRole('alert')).toHaveText('Correo o contraseña incorrectos.');
      await expect(
        page.getByRole('button', { name: 'Reenviar enlace de verificación', exact: true }),
      ).toHaveCount(0);
      await expect(
        page.getByText('Tu correo está pendiente de verificación. Puedes solicitar otro enlace.', {
          exact: true,
        }),
      ).toHaveCount(0);
    }
    await fill(page, 'Correo', address);
    await fill(page, 'Contraseña', password);
    const denied = page.waitForResponse((response) => response.url().endsWith('/auth/login'));
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    const pending = await denied;
    expect(pending.status()).toBe(401);
    expect(((await pending.json()) as { error: { code: string } }).error.code).toBe(
      'EMAIL_VERIFICATION_REQUIRED',
    );
    await expect(page).toHaveURL(/iniciar-sesion$/);
    expect(await roots(address)).toBe(0);
    await expect(page.getByRole('link', { name: 'Verificar correo', exact: true })).toHaveCount(0);
    const resend = page.waitForResponse(
      (response) => response.url() === `${api}/auth/resend-verification`,
    );
    await page
      .getByRole('button', { name: 'Reenviar enlace de verificación', exact: true })
      .click();
    expect((await resend).status()).toBe(202);
    await expect(page.getByRole('status')).toHaveText(
      'Si corresponde, recibirás un correo. La recepción no está garantizada.',
    );
    expect(await roots(address)).toBe(0);
    await openMail(page, address, 'verificar-correo');
    await page.getByRole('button', { name: 'Verificar correo', exact: true }).click();
    await expect(page.getByRole('status')).toHaveText('Correo verificado.');
    expect((await user(address)).email_verified_at instanceof Date).toBe(true);
    await login(page);
    const firstRefresh = (await context.cookies(`${api}/auth/refresh`)).find((cookie) =>
      cookie.name.startsWith('fcmatch_refresh_'),
    );
    expect(Boolean(firstRefresh)).toBe(true);
    const firstRefreshDigest = digest(firstRefresh!.value);
    const renewal = page.waitForResponse((response) => response.url() === `${api}/auth/refresh`);
    await reload(page);
    await expect(page.getByRole('heading', { name: 'Mi perfil', exact: true })).toBeVisible();
    const renewed = await renewal;
    expect(renewed.status()).toBe(200);
    const renewedAccess = ((await renewed.json()) as { accessToken: string }).accessToken;
    expect(Boolean(renewedAccess)).toBe(true);
    await expect.poll(() => access.get(page) === renewedAccess).toBe(true);
    const rotatedRefresh = (await context.cookies(`${api}/auth/refresh`)).find((cookie) =>
      cookie.name.startsWith('fcmatch_refresh_'),
    );
    expect(Boolean(rotatedRefresh)).toBe(true);
    // Access JWTs issued in the same second may be identical. Rotation concerns
    // the refresh secret and its persisted consumed generation, not JWT bytes.
    expect(digest(rotatedRefresh!.value) === firstRefreshDigest).toBe(false);
    expect(await roots(address)).toBe(1);
    const generations = await pool.query(
      'SELECT count(*)::int n FROM fcmatch.sessions s JOIN fcmatch.users u ON u.id=s.user_id WHERE u.email=$1 AND s.consumed_at IS NOT NULL',
      [address],
    );
    expect(Number(generations.rows[0]?.['n'])).toBeGreaterThan(0);
    await expect(page.locator('.public-id')).toHaveText(/^[1-9][0-9]{7}$/);
    const publicNumber = (await page.locator('.public-id').textContent())!.trim();
    const publicResponse = await page.request.get(
      `http://localhost:3006/api/v1/users/${publicNumber}`,
      {
        headers: { Accept: 'application/vnd.fcmatch.identity.v2+json' },
      },
    );
    expect(publicResponse.ok()).toBe(true);
    const legacyId = (await publicResponse.json()).publicId as string;
    await expect(page.locator('app-profile-page main')).not.toContainText(legacyId);
    await expect(
      page.getByRole('heading', { name: 'Mi perfil', exact: true }).locator('..'),
    ).toContainText(address);
    const cookie = (await context.cookies('http://localhost:3006/api/v1/auth/refresh')).find((c) =>
      c.name.startsWith('fcmatch_refresh_'),
    );
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe('Strict');
    expect(cookie?.path).toBe('/api/v1/auth');
    await page.getByRole('link', { name: 'Editar perfil', exact: true }).click();
    await fill(page, 'Liga (opcional)', 'Liga de prueba');
    await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
    await expect(page.getByRole('status')).toHaveText('Cambios guardados.');
    expect((await user(address)).league_name).toBe('Liga de prueba');
    await expect(page.locator('app-account-form-page .public-id')).toHaveText(publicNumber);
    const group = `g_${prefix.slice(4, 14)}`;
    const source = await user(address);
    for (let i = 1; i <= 25; i++) {
      const result = await pool.query(
        'INSERT INTO fcmatch.users(username,email,password_hash,email_verified_at) VALUES($1,$2,$3,now()) RETURNING id',
        [
          `${group}_${String(i).padStart(2, '0')}`,
          `${prefix}_row${i}@fcmatch.test`,
          source.password_hash,
        ],
      );
      seeded.push(result.rows[0]!['id'] as string);
    }
    await fill(page, 'Usuario', `${group}_01`.toUpperCase());
    const conflict = page.waitForResponse(
      (response) => response.url().endsWith('/users/me') && response.request().method() === 'PATCH',
    );
    await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
    expect((await conflict).status()).toBe(409);
    expect((await user(address)).username).toBe(username);
    username = `${group}_00`;
    await fill(page, 'Usuario', username);
    await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
    await expect(page.getByRole('status')).toHaveText('Cambios guardados.');
    await reload(page);
    await expect(page.getByLabel('Usuario', { exact: true })).toHaveValue(username);
    expect((await user(address)).username).toBe(username);
    expect((await user(address)).public_number.toString()).toBe(publicNumber);
    await page.locator('input[type="file"]').setInputFiles({
      name: 'synthetic.png',
      mimeType: 'image/png',
      buffer: imageBytes,
    });
    const editor = page.locator('fc-avatar-editor');
    await expect(
      editor.getByRole('heading', { name: 'Ajusta tu foto', exact: true }),
    ).toBeVisible();
    await expect(editor.locator('canvas')).toBeVisible();
    await page.getByRole('button', { name: 'Guardar foto', exact: true }).click();
    await expect(page.getByRole('status')).toHaveText('Foto actualizada.');
    const firstAvatar = await persistedAvatar(page, address);
    await reload(page);
    await expect(page.getByRole('button', { name: 'Quitar foto', exact: true })).toBeVisible();
    const reloadedAvatar = await persistedAvatar(page, address);
    expect(reloadedAvatar.key === firstAvatar.key && reloadedAvatar.hash === firstAvatar.hash).toBe(
      true,
    );
    await page.locator('input[type="file"]').setInputFiles({
      name: 'replacement.png',
      mimeType: 'image/png',
      buffer: await resizeImage(imageBytes).resize(48, 48).png().toBuffer(),
    });
    await expect(
      editor.getByRole('heading', { name: 'Ajusta tu foto', exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Guardar foto', exact: true }).click();
    await expect(page.getByRole('status')).toHaveText('Foto actualizada.');
    const secondAvatar = await persistedAvatar(page, address);
    expect(secondAvatar.key !== firstAvatar.key && secondAvatar.hash !== firstAvatar.hash).toBe(
      true,
    );
    expect((await page.request.get(firstAvatar.url)).status()).toBe(404);
    await page.locator('input[type="file"]').setInputFiles({
      name: 'cancelada.png',
      mimeType: 'image/png',
      buffer: await resizeImage(imageBytes).resize(64, 64).png().toBuffer(),
    });
    await expect(
      editor.getByRole('heading', { name: 'Ajusta tu foto', exact: true }),
    ).toBeVisible();
    await editor.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(page.getByRole('status')).toHaveText('Cambio de foto cancelado.');
    const cancelledAvatar = await persistedAvatar(page, address);
    expect(
      cancelledAvatar.key === secondAvatar.key && cancelledAvatar.hash === secondAvatar.hash,
    ).toBe(true);
    await page.getByRole('button', { name: 'Quitar foto', exact: true }).click();
    await expect(page.getByRole('status')).toHaveText('Foto eliminada.');
    expect((await user(address)).avatar_key).toBeNull();
    expect((await page.request.get(secondAvatar.url)).status()).toBe(404);
    await reload(page);
    await expect(page.getByRole('button', { name: 'Quitar foto', exact: true })).toHaveCount(0);
    const cleared = await own(page);
    expect((await cleared.json()).profile.avatar).toBeNull();
    await goto(page, '/buscar');
    const searchQueries: URL[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.pathname === '/api/v1/users') searchQueries.push(url);
    });
    await fill(page, 'Usuario o ID público', group);
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await expect(page.locator('app-search-page ion-item')).toHaveCount(20);
    await page.getByRole('button', { name: 'Cargar más', exact: true }).click();
    await expect(page.locator('app-search-page ion-item')).toHaveCount(26);
    await fill(page, 'Usuario o ID público', 'Borrador');
    const resultLink = page.getByRole('link', { name: `Ver perfil de ${group}_12`, exact: true });
    await resultLink.scrollIntoViewIfNeeded();
    const scroll = () =>
      page
        .locator('app-search-page ion-content')
        .evaluate(
          async (el) =>
            (
              await (
                el as HTMLElement & { getScrollElement(): Promise<HTMLElement> }
              ).getScrollElement()
            ).scrollTop,
        );
    const position = await scroll();
    expect(position).toBeGreaterThan(100);
    const queryCount = searchQueries.length;
    await resultLink.click();
    await expect(page.locator('app-search-page')).toBeHidden();
    await page
      .locator('app-profile-page ion-header')
      .getByRole('button', { name: 'Volver', exact: true })
      .click();
    await expect(page.locator('app-search-page ion-item')).toHaveCount(26);
    await expect(page.getByLabel('Usuario o ID público', { exact: true })).toHaveValue('Borrador');
    await expect.poll(async () => Math.abs((await scroll()) - position)).toBeLessThanOrEqual(5);
    expect(searchQueries.length).toBe(queryCount);
    expect(searchQueries[1]?.searchParams.has('cursor')).toBe(true);
    expect(searchQueries[1]?.searchParams.get('query')).toBe(group);
    await page.getByRole('link', { name: `Ver perfil de ${group}_12`, exact: true }).click();
    await goBack(page);
    await expect(page.locator('app-search-page ion-item')).toHaveCount(26);
    expect(searchQueries.length).toBe(queryCount);
    await goto(page, '/buscar');
    await fill(page, 'Usuario o ID público', username);
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await expect(page.locator('app-search-page h2')).toContainText('· Tú');
    await page.getByRole('link', { name: `Ver perfil de ${username}` }).click();
    await expect(page).toHaveURL(new RegExp(`/usuarios/${publicNumber}$`));
    await expect(
      page.locator('fc-profile-details').getByRole('heading', { name: username, exact: true }),
    ).toBeVisible();
    const publicUrl = page.url();
    const guest = await browser.newContext();
    const guestPage = await guest.newPage();
    await goto(guestPage, publicUrl);
    await expect(
      guestPage.locator('fc-profile-details').getByRole('heading', { name: username, exact: true }),
    ).toBeVisible();
    await expect(
      guestPage.getByRole('heading', { name: 'Perfil', exact: true }).locator('..'),
    ).not.toContainText(address);
    await goto(guestPage, new URL(`/usuarios/${legacyId}`, publicUrl).href);
    await expect(guestPage.locator('.public-id')).toHaveText(publicNumber);
    await expect(guestPage.locator('main')).not.toContainText(legacyId);
    await guestPage.setViewportSize({ width: 320, height: 844 });
    await expect(guestPage.getByRole('link', { name: 'Inicio de FCMatch' })).toBeVisible();
    for (const action of ['Iniciar sesión', 'Crear cuenta', 'Activar tema claro']) {
      const box = await guestPage
        .getByRole(action === 'Activar tema claro' ? 'button' : 'link', {
          name: action,
          exact: true,
        })
        .boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(321);
    }
    await guest.close();
    await goto(page, '/buscar');
    await fill(page, 'Usuario o ID público', publicNumber);
    await page.getByLabel('Usuario o ID público', { exact: true }).press('Enter');
    await expect(page.locator('app-search-page h2')).toContainText('· Tú');
    await page.getByRole('link', { name: `Ver perfil de ${username}` }).click();
    await expect(page.locator('.public-id')).toHaveText(publicNumber);
    await goto(page, '/cambiar-correo');
    await fill(page, 'Nuevo correo', newAddress);
    await fill(page, 'Contraseña actual', password);
    await page.getByRole('button', { name: 'Enviar enlace', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('La recepción no está garantizada.', {
      timeout: 10000,
    });
    await expect(
      page.getByRole('heading', { name: 'Cambiar correo', exact: true }).locator('..'),
    ).toContainText(address);
    expect((await user(address)).email).toBe(address);
    expect(
      (await pool.query('SELECT count(*)::int n FROM fcmatch.users WHERE email=$1', [newAddress]))
        .rows[0]?.['n'],
    ).toBe(0);
    await openMail(page, newAddress, 'confirmar-cambio-correo');
    await expect(page.getByRole('button', { name: 'Confirmar cambio', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Confirmar cambio', exact: true }).click();
    await expect(page.getByRole('status')).toHaveText('Correo actualizado.');
    expect((await user(newAddress)).id).toBe(source.id);
    expect(
      (await pool.query('SELECT count(*)::int n FROM fcmatch.users WHERE email=$1', [address]))
        .rows[0]?.['n'],
    ).toBe(0);
    await goto(page, '/perfil');
    await expect(
      page.getByRole('heading', { name: 'Mi perfil', exact: true }).locator('..'),
    ).toContainText(newAddress);
  });

  test('sesiones y contraseña tras cambio de correo', async ({ page, context, browser }) => {
    test.setTimeout(180000);
    const passwordHash = await createRequire(resolve(runner!))('argon2').hash(password);
    const inserted = await pool.query(
      'INSERT INTO fcmatch.users(username,email,password_hash,email_verified_at) VALUES($1,$2,$3,now()) RETURNING id',
      [username, newAddress, passwordHash],
    );
    seeded.push(inserted.rows[0]!.id as string);
    await login(page, newAddress);
    const sibling = await context.newPage();
    await Promise.all([reload(page), goto(sibling, new URL('/perfil', page.url()).href)]);
    await expect(page.getByRole('heading', { name: 'Mi perfil', exact: true })).toBeVisible();
    await expect(sibling.getByRole('heading', { name: 'Mi perfil', exact: true })).toBeVisible();
    const currentContext = await browser.newContext();
    const independentContext = await browser.newContext();
    extraContexts.push(currentContext, independentContext);
    const currentPage = await currentContext.newPage();
    const independentPage = await independentContext.newPage();
    await login(currentPage, newAddress);
    await login(independentPage, newAddress);
    expect(await roots(newAddress)).toBe(3);
    const currentToken = access.get(currentPage);
    const independentToken = access.get(independentPage);
    await goto(currentPage, '/ajustes');
    await currentPage.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
    await expect(currentPage).toHaveURL(/iniciar-sesion$/);
    expect((await own(currentPage, currentToken)).status()).toBe(401);
    expect((await own(page)).status()).toBe(200);
    expect((await own(independentPage, independentToken)).status()).toBe(200);
    expect(await roots(newAddress)).toBe(2);
    const beforeGlobal = access.get(page);
    await goto(page, '/ajustes');
    await page.getByRole('button', { name: 'Cerrar todas las sesiones', exact: true }).click();
    await page.getByRole('button', { name: 'Cerrar todas', exact: true }).click();
    await expect(page).toHaveURL(/iniciar-sesion$/);
    await expect(sibling).toHaveURL(/iniciar-sesion$/);
    expect((await own(page, beforeGlobal)).status()).toBe(401);
    expect((await own(independentPage, independentToken)).status()).toBe(401);
    expect(await roots(newAddress)).toBe(0);
    await reload(independentPage);
    await expect(independentPage).toHaveURL(/iniciar-sesion$/);
    await sibling.close();
    await login(page, newAddress);
    const oldPasswordHash = (await user(newAddress)).password_hash;
    const passwordContext = await browser.newContext();
    extraContexts.push(passwordContext);
    const passwordPage = await passwordContext.newPage();
    await login(passwordPage, newAddress);
    const oldPasswordToken = access.get(passwordPage);
    await goto(page, '/cambiar-contrasena');
    await fill(page, 'Contraseña actual', password);
    await fill(page, 'Nueva contraseña', changedPassword);
    await fill(page, 'Repetir contraseña', changedPassword);
    await page.getByRole('button', { name: 'Guardar contraseña', exact: true }).click();
    await expect(page).toHaveURL(/iniciar-sesion$/);
    expect((await user(newAddress)).password_hash !== oldPasswordHash).toBe(true);
    expect(await roots(newAddress)).toBe(0);
    expect((await own(passwordPage, oldPasswordToken)).status()).toBe(401);
    await login(page, newAddress, changedPassword);
    const storage = await page.evaluate(() => ({
      local: Object.keys(localStorage),
      session: Object.keys(sessionStorage),
    }));
    expect(storage.local.filter((k) => k !== 'fcmatch-theme')).toEqual([]);
    expect(storage.session).toEqual([]);
    await goto(page, '/ajustes');
    await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
    await expect(page).toHaveURL(/iniciar-sesion$/);
  });

  test('S7-B-001: regresión real de carga inicial y guardado de perfil', async ({ page }) => {
    test.setTimeout(60000);
    const email = `${prefix}_diagnostic@fcmatch.test`;
    await goto(page, '/registro');
    await fill(page, 'Usuario', `d_${prefix.slice(4)}`);
    await fill(page, 'Correo', email);
    await fill(page, 'Contraseña', password);
    await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('La recepción no está garantizada.');
    await openMail(page, email, 'verificar-correo');
    await page.getByRole('button', { name: 'Verificar correo', exact: true }).click();
    await expect(page.getByRole('status')).toHaveText('Correo verificado.');
    await login(page, email);
    const loaded = page.waitForResponse((response) => response.url().endsWith('/users/me'));
    await page.getByRole('link', { name: 'Editar perfil', exact: true }).click();
    await loaded;
    await expect(page.locator('app-account-form-page ion-spinner')).toHaveCount(0);
    await fill(page, 'Liga (opcional)', 'Liga persistida');
    const saved = page.waitForResponse(
      (response) => response.url().endsWith('/users/me') && response.request().method() === 'PATCH',
    );
    await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
    const savedResponse = await saved;
    expect(savedResponse.request().postDataJSON().leagueName).toBe('Liga persistida');
    expect((await savedResponse.json()).profile.leagueName).toBe('Liga persistida');
    await expect(page.getByRole('status')).toHaveText('Cambios guardados.');
    expect((await user(email)).league_name).toBe('Liga persistida');
    await goto(page, '/perfil');
    await expect(page.getByRole('heading', { name: 'Mi perfil', exact: true })).toBeVisible();
    let release!: () => void;
    const gate = new Promise<void>((resolveGate) => {
      release = resolveGate;
    });
    let arrived!: () => void;
    const requested = new Promise<void>((resolveRequest) => {
      arrived = resolveRequest;
    });
    let writesDuringLoad = 0;
    await page.route('**/api/v1/users/me', async (route) => {
      if (route.request().method() !== 'GET') {
        if (route.request().method() === 'PATCH') writesDuringLoad++;
        return route.continue();
      }
      const realResponse = await route.fetch();
      arrived();
      await gate;
      await route.fulfill({ response: realResponse });
    });
    try {
      await page.getByRole('link', { name: 'Editar perfil', exact: true }).click();
      await requested;
      const input = page.getByLabel('Liga (opcional)', { exact: true });
      await expect(input).toBeDisabled();
      await expect(
        page.getByRole('button', { name: 'Guardar cambios', exact: true }),
      ).toBeDisabled();
      await page
        .locator('app-account-form-page:visible form')
        .evaluate((form) =>
          form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })),
        );
      expect(writesDuringLoad).toBe(0);
      expect((await user(email)).league_name).toBe('Liga persistida');
      release();
      await expect(input).toHaveValue('Liga persistida');
      await expect(input).toBeEnabled();
      await page.unroute('**/api/v1/users/me');
      expect(writesDuringLoad).toBe(0);
      await fill(page, 'Liga (opcional)', 'Edicion despues de carga');
      await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
      await expect(page.getByRole('status')).toHaveText('Cambios guardados.');
      expect((await user(email)).league_name).toBe('Edicion despues de carga');
      await reload(page);
      await expect(page.getByLabel('Liga (opcional)', { exact: true })).toHaveValue(
        'Edicion despues de carga',
      );
      expect((await user(email)).league_name).toBe('Edicion despues de carga');
    } finally {
      release();
    }
  });

  test('recuperación y restablecimiento reales sin iniciar sesión automáticamente', async ({
    page,
    browser,
  }) => {
    test.setTimeout(120000);
    const email = `${prefix}_reset@fcmatch.test`;
    await goto(page, '/registro');
    await fill(page, 'Usuario', `${username}_r`);
    await fill(page, 'Correo', email);
    await fill(page, 'Contraseña', password);
    await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('La recepción no está garantizada.', {
      timeout: 10000,
    });
    await openMail(page, email, 'verificar-correo');
    await page.getByRole('button', { name: 'Verificar correo', exact: true }).click();
    await expect(page.getByRole('status')).toHaveText('Correo verificado.');
    const resetHash = (await user(email)).password_hash;
    const resetContext = await browser.newContext();
    extraContexts.push(resetContext);
    const loggedIn = await resetContext.newPage();
    await login(loggedIn, email);
    const preResetAccess = access.get(loggedIn);
    // Another request to the same identity must respect the real 60-second mail cooldown.
    // Use a fresh UI registration whose first verification is aged by real elapsed test execution.
    // No clocks/limits are modified and the production API has no test bypass.
    await page.waitForTimeout(61000);
    await goto(page, '/recuperar-contrasena');
    await fill(page, 'Correo', email);
    await page.getByRole('button', { name: 'Enviar enlace', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('La recepción no está garantizada.', {
      timeout: 10000,
    });
    await openMail(page, email, 'restablecer-contrasena');
    await fill(page, 'Nueva contraseña', changedPassword);
    await fill(page, 'Repetir contraseña', changedPassword);
    await page.getByRole('button', { name: 'Guardar contraseña', exact: true }).click();
    await expect(page.getByRole('status')).toHaveText('Contraseña actualizada.');
    expect((await user(email)).password_hash !== resetHash).toBe(true);
    expect(await roots(email)).toBe(0);
    expect((await own(loggedIn, preResetAccess)).status()).toBe(401);
    await expect(page).toHaveURL(/restablecer-contrasena$/);
    await login(page, email, changedPassword);
  });
});
