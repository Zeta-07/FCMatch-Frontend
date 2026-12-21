import { test, expect, type Page, type Route } from '@playwright/test';
import { readFileSync } from 'node:fs';

// Explicit synthetic transport scenarios only: these are not API acceptance tests.
// Keep identical copies in web/e2e and mobile/e2e. Never seed application data.
const mobile =
  (JSON.parse(readFileSync('package.json', 'utf8')) as { name: string }).name === 'fcmatch-mobile';
const uuid = (n: number) => `f47ac10b-58cc-4372-a567-${String(n).padStart(12, '0')}`;
type Item = {
  id: string;
  type: string;
  target: { kind: string; id: string; section?: string };
  createdAt: string;
  updatedAt: string;
  readAt: string | null;
};
const stamp = '2026-11-28T12:00:00.000Z';
const kinds = [
  'match_created',
  'result_reported',
  'result_confirmed',
  'match_disputed',
  'round_started',
  'phase_started',
  'friend_request',
  'tournament_invitation',
] as const;
function item(n: number, read = false): Item {
  const type = kinds[(n - 1) % kinds.length];
  const kind = n <= 4 ? 'match' : n <= 6 ? 'tournament' : type;
  return {
    id: uuid(n),
    type,
    target: { kind, id: uuid(n + 100), ...(kind === 'tournament' ? { section: 'matches' } : {}) },
    createdAt: new Date(Date.parse(stamp) - n * 60000).toISOString(),
    updatedAt: stamp,
    readAt: read ? stamp : null,
  };
}
function barrier() {
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { wait, release };
}
const screen = (page: Page) => page.locator('app-notifications-page:visible');
const rows = (page: Page) => screen(page).locator('ion-list ion-item');
const action = (page: Page, name: string) =>
  screen(page).getByRole('button', { name, exact: true });
const error = { error: { code: 'UNAVAILABLE', message: 'No disponible.', details: [] } };

async function stub(page: Page, initial = [item(1), item(2, true)]) {
  const state = {
    items: initial,
    unreadCount: 37,
    expired: false,
    refreshDenied: false,
    account: 90,
    csrfToken: 'synthetic-csrf-proof',
    csrfReads: 0,
    readChecks: 0,
    readCheckFailed: false,
    calls: [] as { method: string; path: string; filter: string | null; cursor: string | null }[],
    list: undefined as undefined | ((route: Route) => Promise<void>),
    mutation: undefined as undefined | ((route: Route) => Promise<void>),
  };
  await page.context().route('**/*', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
      return route.abort('blockedbyclient');
    if (!url.pathname.startsWith('/api/v1/')) return route.fallback();
    const headers = {
      'Access-Control-Allow-Origin': req.headers()['origin'] ?? '',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'authorization,content-type,x-csrf-token',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE',
    };
    const send = (json: unknown, status = 200) => route.fulfill({ json, status, headers });
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const proof = {
      csrfToken: state.csrfToken,
      csrfExpiresAt: new Date(Date.now() + 3600000).toISOString(),
    };
    if (url.pathname.endsWith('/health'))
      return send({ status: 'ok', service: 'fcmatch-api', database: 'connected' });
    if (url.pathname.endsWith('/csrf')) {
      state.csrfReads++;
      return send(proof);
    }
    if (/\/auth\/(login|refresh)$/.test(url.pathname)) {
      if (url.pathname.endsWith('/login')) state.account = 91;
      if (state.refreshDenied && url.pathname.endsWith('/refresh'))
        return send(
          { error: { code: 'UNAUTHENTICATED', message: 'No autenticado.', details: [] } },
          401,
        );
      return send({
        ...proof,
        accessToken: 'synthetic.access.token',
        tokenType: 'Bearer',
        expiresIn: 900,
        sessionExpiresAt: new Date(Date.now() + 86400000).toISOString(),
      });
    }
    if (/\/auth\/logout(-all)?$/.test(url.pathname)) return route.fulfill({ status: 204, headers });
    if (url.pathname === '/api/v1/users/me')
      return send({
        email: 'synthetic@example.com',
        emailVerifiedAt: stamp,
        profile: {
          publicId: uuid(state.account),
          publicNumber: state.account === 90 ? '12345678' : '12345679',
          username: state.account === 90 ? 'JugadorDemo' : 'SegundoJugador',
          leagueName: null,
          avatar: null,
          statistics: null,
          history: [],
        },
      });
    if (!url.pathname.startsWith('/api/v1/notifications'))
      return send(
        { error: { code: 'NOT_FOUND', message: 'Ruta no prevista por el test.', details: [] } },
        404,
      );
    // Existence probe is independent of the visible paginated inbox requests.
    if (
      url.pathname === '/api/v1/notifications' &&
      req.method() === 'GET' &&
      url.searchParams.get('filter') === 'read' &&
      url.searchParams.get('limit') === '1'
    ) {
      state.readChecks++;
      expect(Boolean(req.headers()['authorization'])).toBe(true);
      if (state.readCheckFailed) return send(error, 503);
      if (state.expired) return send(error, 401);
      return send({ items: state.items.filter((row) => row.readAt).slice(0, 1), nextCursor: null });
    }
    state.calls.push({
      method: req.method(),
      path: url.pathname,
      filter: url.searchParams.get('filter'),
      cursor: url.searchParams.get('cursor'),
    });
    // Validate only booleans: assertion failures must not serialize bearer values.
    expect(Boolean(req.headers()['authorization'])).toBe(true);
    if (req.method() !== 'GET')
      expect(req.headers()['x-csrf-token'] === state.csrfToken).toBe(true);
    if (state.expired)
      return send(
        { error: { code: 'UNAUTHENTICATED', message: 'No autenticado.', details: [] } },
        401,
      );
    if (url.pathname.endsWith('/unread-count')) return send({ unreadCount: state.unreadCount });
    if (url.pathname === '/api/v1/notifications' && req.method() === 'GET') {
      if (state.list) return state.list(route);
      const filter = url.searchParams.get('filter') ?? 'all';
      const filtered = state.items.filter(
        (row) => filter === 'all' || (filter === 'read') === Boolean(row.readAt),
      );
      const cursor = url.searchParams.get('cursor');
      const offset =
        cursor === 'synthetic-next' ? 2 : Number(cursor?.replace('synthetic-next-', '')) || 0;
      return send({
        items: filtered.slice(offset, offset + 2),
        nextCursor:
          offset + 2 < filtered.length
            ? offset === 0
              ? 'synthetic-next'
              : `synthetic-next-${offset + 2}`
            : null,
      });
    }
    if (state.mutation) return state.mutation(route);
    if (url.pathname.endsWith('/read-all') && req.method() === 'POST') {
      const updatedCount = state.unreadCount;
      state.items = state.items.map((row) => ({ ...row, readAt: row.readAt ?? stamp }));
      state.unreadCount = 0;
      return send({ updatedCount });
    }
    if (url.pathname.endsWith('/read') && req.method() === 'DELETE') {
      const deletedCount = state.items.filter((row) => row.readAt).length;
      state.items = state.items.filter((row) => !row.readAt);
      return send({ deletedCount });
    }
    const found = state.items.find(
      (row) => url.pathname === `/api/v1/notifications/${row.id}/read`,
    );
    if (found && req.method() === 'PATCH') {
      if (!found.readAt) state.unreadCount--;
      found.readAt ??= stamp;
      return send(found);
    }
    return send(error, 500);
  });
  return state;
}

test.use({ trace: 'off', video: 'off' });

test.describe('Fase 2: notificaciones, contrato interceptado explícitamente', () => {
  test.describe.configure({ retries: 0 });
  test.beforeEach(async ({ page }, info) => {
    const theme = info.title.startsWith('light:') ? 'light' : 'dark';
    await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
  });

  for (const theme of ['dark', 'light']) {
    test(`${theme}: Eliminar leídas depende de existencia global, no del filtro ni página`, async ({
      page,
    }) => {
      const state = await stub(page, []);
      await page.goto('/notificaciones');
      const remove = action(page, 'Eliminar leídas');
      for (const filter of ['all', 'unread', 'read']) {
        await screen(page).locator(`ion-segment-button[value="${filter}"]`).click();
        await expect(action(page, 'Actualizar')).toBeEnabled();
        await expect(remove).toBeDisabled();
      }
      state.items = [item(1), item(2)];
      for (const filter of ['all', 'unread', 'read']) {
        await screen(page).locator(`ion-segment-button[value="${filter}"]`).click();
        await expect(action(page, 'Actualizar')).toBeEnabled();
        await expect(remove).toBeDisabled();
      }
      // Read row beyond the first page; unread filter must still allow deletion.
      state.items.push(item(3, true));
      for (const filter of ['all', 'unread', 'read']) {
        await screen(page).locator(`ion-segment-button[value="${filter}"]`).click();
        await expect(remove).toBeEnabled();
      }
      await screen(page).locator('ion-segment-button[value="unread"]').click();
      await remove.click();
      await page
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Eliminar leídas', exact: true })
        .click();
      await expect
        .poll(() => state.calls.filter((call) => call.method === 'DELETE').length)
        .toBe(1);
      await expect(action(page, 'Actualizar')).toBeEnabled();
      await expect(remove).toBeDisabled();
      await expect(rows(page)).toHaveCount(2);
      expect(state.calls.filter((call) => call.method === 'DELETE')).toHaveLength(1);
      expect(state.readChecks).toBeGreaterThan(0);
      await rows(page)
        .first()
        .getByRole('button', { name: /Marcar.*leída/i })
        .click();
      await expect(remove).toBeEnabled();
      state.readCheckFailed = true;
      await action(page, 'Actualizar').click();
      await expect(action(page, 'Actualizar')).toBeEnabled();
      await expect(remove).toBeDisabled();
    });

    test(`${theme}: carga visible, error recuperable, reintento manual y vacío`, async ({
      page,
    }) => {
      const state = await stub(page, []);
      const arrived = barrier(),
        release = barrier();
      state.list = async (route) => {
        arrived.release();
        await release.wait;
        await route.fulfill({ status: 503, json: error });
      };
      try {
        await page.goto('/notificaciones');
        await arrived.wait;
        await expect(
          screen(page)
            .getByRole('status')
            .filter({ hasText: /Cargando/i }),
        ).toBeVisible();
        await expect(action(page, 'Actualizar')).toBeDisabled();
        release.release();
        await expect(screen(page).getByRole('alert')).toBeVisible();
        expect(state.calls.filter((call) => call.path === '/api/v1/notifications')).toHaveLength(1);
        state.list = undefined;
        await action(page, 'Reintentar').click();
        await expect(rows(page)).toHaveCount(0);
        await expect(
          screen(page)
            .getByRole('status')
            .filter({ hasText: /No tienes|Sin notificaciones|bandeja está vacía/i }),
        ).toBeVisible();
        expect(state.calls.filter((call) => call.path === '/api/v1/notifications')).toHaveLength(2);
      } finally {
        release.release();
      }
    });

    test(`${theme}: filtros del servidor, cursor opaco y contador global independiente`, async ({
      page,
    }) => {
      const state = await stub(page, [item(1), item(2, true), item(3), item(4, true)]);
      await page.goto('/notificaciones');
      await expect(rows(page)).toHaveCount(2);
      await expect(screen(page)).toContainText('37');
      await action(page, 'Cargar más').click();
      await expect(rows(page)).toHaveCount(4);
      expect(state.calls.some((call) => call.cursor === 'synthetic-next')).toBe(true);
      for (const [label, filter] of [
        ['No leídas', 'unread'],
        ['Leídas', 'read'],
        ['Todas', 'all'],
      ]) {
        await screen(page)
          .locator(`ion-segment-button[value="${filter}"]`)
          .filter({ hasText: label })
          .click();
        await expect(rows(page)).toHaveCount(2);
        await expect(screen(page)).toContainText('37');
        const last = state.calls.filter((call) => call.path === '/api/v1/notifications').at(-1)!;
        expect(last.filter ?? 'all').toBe(filter);
        expect(last.cursor).toBeNull();
      }
      expect(state.calls.length).toBeLessThanOrEqual(14);
    });

    test(`${theme}: lectura individual y masiva solo confirmadas por API`, async ({ page }) => {
      const state = await stub(page);
      await page.goto('/notificaciones');
      await expect(rows(page)).toHaveCount(2);
      await rows(page)
        .first()
        .getByRole('button', { name: /Marcar.*leída/i })
        .click();
      await expect.poll(() => state.calls.filter((call) => call.method === 'PATCH').length).toBe(1);
      await expect(screen(page)).toContainText('36');
      await action(page, 'Marcar todas como leídas').click();
      await expect.poll(() => state.unreadCount).toBe(0);
      await expect(action(page, 'Marcar todas como leídas')).toBeDisabled();
      expect(state.calls.filter((call) => call.method === 'POST')).toHaveLength(1);
    });

    test(`${theme}: cancelar eliminación no muta; confirmar elimina solo leídas`, async ({
      page,
    }) => {
      const state = await stub(page);
      await page.goto('/notificaciones');
      await expect(rows(page)).toHaveCount(2);
      await expect(page.getByRole('alertdialog')).toHaveCount(0);
      await action(page, 'Eliminar leídas').click();
      const dialog = page.getByRole('alertdialog');
      await expect(dialog).toBeVisible();
      await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click();
      await expect(dialog).toHaveCount(0);
      expect(state.calls.filter((call) => call.method === 'DELETE')).toHaveLength(0);
      await expect(rows(page)).toHaveCount(2);
      await action(page, 'Eliminar leídas').click();
      await dialog.getByRole('button', { name: /Eliminar/, exact: false }).click();
      await expect(rows(page)).toHaveCount(1);
      expect(state.items[0].readAt).toBeNull();
      expect(state.calls.filter((call) => call.method === 'DELETE')).toHaveLength(1);
    });

    test(`${theme}: mutación fallida no fabrica lectura ni reintenta automáticamente`, async ({
      page,
    }) => {
      const state = await stub(page);
      state.mutation = (route) => route.fulfill({ status: 503, json: error });
      await page.goto('/notificaciones');
      await expect(rows(page)).toHaveCount(2);
      await action(page, 'Marcar todas como leídas').click();
      await expect(screen(page).getByRole('alert')).toBeVisible();
      await expect(screen(page)).toContainText('37');
      expect(state.items[0].readAt).toBeNull();
      expect(state.calls.filter((call) => call.method === 'POST')).toHaveLength(1);
    });

    for (const width of [320, 390, 768, 1440]) {
      test(`${theme}: reflow, teclado y objetivos 44px a ${width}px`, async ({ page }) => {
        const state = await stub(page);
        const errors: string[] = [];
        page.on('pageerror', (value) => errors.push(value.name));
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/avisos');
        const heading = screen(page).getByRole('heading', {
          level: 1,
          name: 'Tu actividad, al día.',
          exact: true,
        });
        await expect(heading).toBeFocused();
        await expect(rows(page)).toHaveCount(2);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const bell = page.locator(
          mobile
            ? 'ion-tab-button[tab="avisos"]:visible'
            : 'app-notifications-page:visible ion-header a[href="/avisos"]',
        );
        await expect(bell).toHaveAttribute('aria-label', 'Avisos, 37 no leídos');
        const bellBox = await bell.boundingBox();
        expect(bellBox!.width).toBeGreaterThanOrEqual(44);
        expect(bellBox!.height).toBeGreaterThanOrEqual(44);
        if (mobile) {
          await expect(page.locator('ion-tab-bar ion-tab-button:visible')).toHaveCount(4);
          for (const tab of ['torneos', 'amigos', 'avisos', 'perfil']) {
            const control = page.locator(`ion-tab-button[tab="${tab}"]:visible`);
            await expect(control).toBeVisible();
            await expect(control).toHaveAttribute('href', `/${tab}`);
            const bounds = await control.boundingBox();
            expect(bounds!.width).toBeGreaterThanOrEqual(44);
            expect(bounds!.height).toBeGreaterThanOrEqual(44);
          }
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        expect(
          await screen(page)
            .locator('main')
            .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        ).toBe(true);
        expect(await page.locator('meta[name="viewport"]').getAttribute('content')).not.toMatch(
          /user-scalable=no|maximum-scale=1/,
        );
        for (const control of await screen(page).getByRole('button').all()) {
          if (!(await control.isVisible())) continue;
          const box = await control.boundingBox();
          expect(box!.width).toBeGreaterThanOrEqual(44);
          expect(box!.height).toBeGreaterThanOrEqual(44);
        }
        const refresh = action(page, 'Actualizar');
        let reached = false;
        for (let n = 0; n < 16; n++) {
          await page.keyboard.press('Tab');
          if (
            await refresh.evaluate(
              (el) => el.matches(':focus-within') || el === document.activeElement,
            )
          ) {
            reached = true;
            break;
          }
        }
        expect(reached).toBe(true);
        await expect(refresh).toBeFocused();
        await expect(refresh).toBeInViewport();
        expect(
          await refresh.evaluate((el) => {
            const native = el.shadowRoot?.querySelector('button') ?? el;
            return [el, native].some((node) => {
              const style = getComputedStyle(node);
              return style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2;
            });
          }),
        ).toBe(true);
        const before = state.calls.filter((call) => call.path === '/api/v1/notifications').length;
        await page.keyboard.press('Enter');
        await expect
          .poll(() => state.calls.filter((call) => call.path === '/api/v1/notifications').length)
          .toBe(before + 1);
        await expect(rows(page)).toHaveCount(2);
        if (mobile) {
          // Buscar redirige a Amigos -> Buscar sin añadir una quinta pestaña.
          await page.goto('/buscar');
          await expect(page).toHaveURL(/\/amigos\?vista=buscar/);
          await expect(page.locator('app-amigos-page:visible')).toBeVisible();
          await expect(
            page.getByRole('searchbox', { name: 'Usuario o ID público', exact: true }),
          ).toBeVisible();
          await page.goBack();
          await expect(page).toHaveURL(/\/avisos$/);
          await expect(rows(page)).toHaveCount(2);
          await expect(bell).toHaveAttribute('aria-label', 'Avisos, 37 no leídos');
        }
        expect(errors).toEqual([]);
      });
    }
  }

  test('destinos sociales e invitaciones navegan a sus rutas protegidas de Fase 3 sin exponer datos privados', async ({
    page,
  }) => {
    const state = await stub(
      page,
      kinds.map((_, i) => item(i + 1, true)),
    );
    await page.goto('/avisos');
    await expect(rows(page)).toHaveCount(2);
    for (const count of [4, 6, 8]) {
      await action(page, 'Cargar más').click();
      await expect(rows(page)).toHaveCount(count);
    }
    await expect(rows(page)).toHaveCount(8);
    await expect(screen(page)).not.toContainText(
      /synthetic@example.com|synthetic\.access\.token|evidencia|motivo privado/i,
    );
    await rows(page)
      .nth(6)
      .getByRole('button', { name: /Abrir|Ver destino/i })
      .click();
    await expect(page).toHaveURL(/\/amigos\?vista=solicitudes&tipo=recibidas&detalle=/);
    await page.goto('/avisos');
    for (const count of [4, 6, 8]) {
      await action(page, 'Cargar más').click();
      await expect(rows(page)).toHaveCount(count);
    }
    await rows(page)
      .nth(7)
      .getByRole('button', { name: /Abrir|Ver destino/i })
      .click();
    await expect(page).toHaveURL(/\/torneos\?vista=invitaciones&detalle=/);
    expect(state.calls.every((call) => call.path.startsWith('/api/v1/'))).toBe(true);
  });

  test('401 terminal purga bandeja y no insiste en renovar la sesión', async ({ page }) => {
    const state = await stub(page);
    await page.goto('/notificaciones');
    await expect(rows(page)).toHaveCount(2);
    state.expired = true;
    state.refreshDenied = true;
    await action(page, 'Actualizar').click();
    await expect(page).toHaveURL(/\/iniciar-sesion$/);
    await expect(page.locator('app-notifications-page ion-item')).toHaveCount(0);
    const storage = await page.evaluate(() => ({
      local: Object.keys(localStorage),
      session: Object.keys(sessionStorage),
    }));
    expect(storage.local.filter((key) => key !== 'fcmatch-theme')).toEqual([]);
    expect(storage.session).toEqual([]);
    expect(state.calls.length).toBeLessThanOrEqual(6);
  });

  test('sin polling agresivo: dos minutos inactivos no generan nuevas solicitudes', async ({
    page,
  }) => {
    const state = await stub(page);
    await page.goto('/notificaciones');
    await expect(rows(page)).toHaveCount(2);
    await expect(screen(page)).toContainText('37 sin leer en total');
    await page.clock.install();
    const before = state.calls.length;
    await page.clock.fastForward(120000);
    expect(state.calls.length).toBe(before);
    expect(before).toBeLessThanOrEqual(3);
  });

  test('mutación pendiente conserva datos, deshabilita acciones y evita doble envío', async ({
    page,
  }) => {
    const state = await stub(page);
    const arrived = barrier(),
      release = barrier();
    state.mutation = async (route) => {
      arrived.release();
      await release.wait;
      state.items = state.items.map((row) => ({ ...row, readAt: stamp }));
      state.unreadCount = 0;
      await route.fulfill({ json: { updatedCount: 37 } });
    };
    try {
      await page.goto('/notificaciones');
      await expect(rows(page)).toHaveCount(2);
      const mark = action(page, 'Marcar todas como leídas');
      await mark.click();
      await arrived.wait;
      await expect(mark).toBeDisabled();
      await expect(action(page, 'Actualizar')).toBeDisabled();
      await expect(screen(page)).toContainText('37 sin leer en total');
      await expect(rows(page).first()).toContainText('No leída');
      await mark.evaluate((el) => (el as HTMLElement).click());
      expect(state.calls.filter((call) => call.method === 'POST')).toHaveLength(1);
      release.release();
      await expect(screen(page)).toContainText('0 sin leer en total');
      await expect(rows(page).first()).not.toContainText('No leída');
    } finally {
      release.release();
    }
  });

  for (const status of [401, 403]) {
    test(`seguridad: ${status} tardío de A no invalida la sesión ni la prueba CSRF de B`, async ({
      page,
    }) => {
      const state = await stub(page);
      await page.goto('/notificaciones');
      await expect(rows(page)).toHaveCount(2);
      const arrived = barrier(),
        release = barrier(),
        completed = barrier();
      state.list = async (route) => {
        arrived.release();
        await release.wait;
        try {
          await route.fulfill({
            status,
            json: {
              error: {
                code: status === 401 ? 'UNAUTHENTICATED' : 'CSRF_INVALID',
                message: 'Solicitud anterior rechazada.',
                details: [],
              },
            },
          });
        } finally {
          completed.release();
        }
      };
      try {
        await action(page, 'Actualizar').click();
        await arrived.wait;
        state.items = [item(7)];
        state.unreadCount = 1;
        state.csrfToken = 'synthetic-csrf-proof-b';
        state.list = undefined;
        // Test-only Angular probe: replace the account while retaining the live page
        // and the old request. Never expose access/cookie values in the result.
        await screen(page).evaluate(async (host) => {
          type Probe = {
            session: { login(input: { email: string; password: string }): Promise<void> };
            notifications: { refresh(): Promise<void> };
          };
          const debug = (window as unknown as { ng: { getComponent(el: Element): Probe } }).ng;
          const component = debug.getComponent(host);
          await component.session.login({
            email: 'segunda@example.com',
            password: 'Contraseña sintética válida',
          });
          await component.notifications.refresh();
        });
        await expect(rows(page)).toHaveCount(1);
        await expect(rows(page).first()).toContainText('Tienes una solicitud de amistad');
        const csrfBefore = state.csrfReads;
        const received = page.waitForResponse(
          (response) =>
            response.status() === status &&
            new URL(response.url()).pathname === '/api/v1/notifications',
        );
        release.release();
        await completed.wait;
        await (await received).finished();
        await page.evaluate(
          () =>
            new Promise<void>((done) =>
              requestAnimationFrame(() => requestAnimationFrame(() => done())),
            ),
        );
        const sessionIntact = await screen(page).evaluate(async (host) => {
          type Probe = { session: { authenticated(): boolean; proof(): Promise<string> } };
          const debug = (window as unknown as { ng: { getComponent(el: Element): Probe } }).ng;
          const session = debug.getComponent(host).session;
          return {
            authenticated: session.authenticated(),
            proofIntact: (await session.proof()) === 'synthetic-csrf-proof-b',
          };
        });
        expect(sessionIntact).toEqual({ authenticated: true, proofIntact: true });
        expect(state.csrfReads).toBe(csrfBefore);
        await expect(page).toHaveURL(/\/avisos$/);
        await expect(screen(page).getByRole('alert')).toHaveCount(0);
        await rows(page)
          .first()
          .getByRole('button', { name: /Marcar como leída:/ })
          .click();
        await expect(screen(page)).toContainText('0 sin leer en total');
        expect(state.csrfReads).toBe(csrfBefore);
      } finally {
        release.release();
      }
    });
  }

  test('seguridad: confirmar una intención de A después de login B nunca elimina datos de B', async ({
    page,
  }) => {
    const state = await stub(page);
    await page.goto('/notificaciones');
    await expect(rows(page)).toHaveCount(2);
    await action(page, 'Eliminar leídas').click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    state.items = [item(7, true)];
    state.unreadCount = 0;
    state.csrfToken = 'synthetic-csrf-proof-b';
    // Keep the page active and the original dialog open. This specifically proves
    // the captured-revision guard, not merely dismissal on route departure.
    await screen(page).evaluate(async (host) => {
      type Probe = {
        session: { login(input: { email: string; password: string }): Promise<void> };
      };
      const debug = (window as unknown as { ng: { getComponent(el: Element): Probe } }).ng;
      await debug
        .getComponent(host)
        .session.login({ email: 'segunda@example.com', password: 'Contraseña sintética válida' });
    });
    await dialog.getByRole('button', { name: 'Eliminar leídas', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(action(page, 'Actualizar')).toBeEnabled();
    expect(state.calls.filter((call) => call.method === 'DELETE')).toHaveLength(0);
    await action(page, 'Actualizar').click();
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText('Tienes una solicitud de amistad');
    expect(state.items[0].readAt).toBe(stamp);
    expect(state.calls.filter((call) => call.method === 'DELETE')).toHaveLength(0);
  });

  test('logout y nueva cuenta no reciben una respuesta privada tardía de la sesión anterior', async ({
    page,
  }) => {
    const state = await stub(page);
    await page.goto('/notificaciones');
    await expect(rows(page)).toHaveCount(2);
    const arrived = barrier(),
      release = barrier(),
      completed = barrier();
    state.list = async (route) => {
      arrived.release();
      await release.wait;
      try {
        await route.fulfill({ json: { items: [item(4)], nextCursor: null } });
      } finally {
        completed.release();
      }
    };
    try {
      await action(page, 'Actualizar').click();
      await arrived.wait;
      // Client-side navigation deliberately preserves Ionic's cached pages.
      await page
        .locator(
          mobile
            ? 'ion-tab-button[tab="perfil"]:visible'
            : 'app-notifications-page:visible ion-header a[href="/perfil"]',
        )
        .click();
      await page.locator('app-profile-page:visible').getByRole('link', { name: 'Ajustes' }).click();
      await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
      await expect(page).toHaveURL(/\/iniciar-sesion$/);
      state.items = [];
      state.unreadCount = 0;
      state.list = undefined;
      await page.getByLabel('Correo', { exact: true }).fill('segunda@example.com');
      await page.getByLabel('Contraseña', { exact: true }).fill('Contraseña sintética válida');
      await page.getByRole('button', { name: 'Entrar', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Mi perfil', exact: true })).toBeVisible();
      release.release();
      await completed.wait;
      await page
        .locator(
          mobile
            ? 'ion-tab-button[tab="avisos"]:visible'
            : 'app-profile-page:visible ion-header a[href="/avisos"]',
        )
        .click();
      await expect(rows(page)).toHaveCount(0);
      await expect(page.locator('app-notifications-page')).not.toContainText(/disputa/i);
    } finally {
      release.release();
    }
  });
});
