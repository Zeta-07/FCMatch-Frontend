import { test, expect, type Page, type Route, type Locator } from '@playwright/test';
import type {
  TournamentDetail,
  TournamentMember,
  NumericOwnProfile,
} from '../src/app/core/api/types.gen';

// Synthetic TRANSPORT cases only, never application fixtures or real-API acceptance.
// Copied unchanged to app/e2e; generated model imports resolve in those copies.
const stamp = '2026-12-01T12:00:00.000Z';
const code = 'abcdefghijklmnopqrstuvwxyz012345';
const uuid = (n: number) => `f47ac10b-58cc-4372-a567-${String(n).padStart(12, '0')}`;
const screen = (page: Page) => page.locator('app-tournaments-page:visible');
const detail = (page: Page) => page.locator('app-tournament-page:visible');
const action = (locator: Locator, name: string) =>
  locator.getByRole('button', { name, exact: true });
const tournament = (n = 1): TournamentDetail => ({
  id: uuid(n),
  name: `Copa de prueba ${n}`,
  description: null,
  badge: 'generic',
  format: 'league',
  maxParticipants: 8,
  advanceMode: 'free',
  startDate: null,
  status: 'open',
  participantCount: 1,
  createdAt: stamp,
  updatedAt: stamp,
  inviteCode: code,
  joinLink: `/join/${code}`,
});
const member = (n: number, owner = false): TournamentMember => ({
  id: uuid(n + 100),
  publicId: uuid(n),
  publicNumber: String(12345000 + n),
  username: `Jugador${n}`,
  isParticipant: !owner,
  isOrganizer: owner,
  isCollaborator: false,
  status: 'active',
  participationStatus: owner ? 'none' : 'active',
  createdAt: stamp,
  updatedAt: stamp,
});
function barrier() {
  let release!: () => void;
  const wait = new Promise<void>((done) => {
    release = done;
  });
  return { wait, release };
}
function answer(route: Route, json: unknown, status = 200) {
  return route.fulfill({
    status,
    json,
    headers: {
      'Access-Control-Allow-Origin': route.request().headers()['origin'] ?? '',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'authorization,content-type,x-csrf-token,accept',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    },
  });
}
const failure = (route: Route, status: number) =>
  answer(
    route,
    {
      error: {
        code: 'TEST_TRANSPORT_ERROR',
        message: 'Fallo controlado de transporte.',
        details: [],
      },
    },
    status,
  );
async function stub(page: Page, theme: 'dark' | 'light' = 'dark') {
  await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
  const state = {
    items: [tournament()],
    members: [member(1, true), member(2)],
    account: 1,
    authenticated: true,
    calls: [] as { method: string; path: string; page: string | null }[],
    list: undefined as undefined | ((route: Route) => Promise<void>),
    membersHook: undefined as undefined | ((route: Route) => Promise<void>),
    mutation: undefined as undefined | ((route: Route) => Promise<void>),
  };
  await page.context().route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
      return route.abort('blockedbyclient');
    if (!path.startsWith('/api/v1/')) return route.fallback();
    if (request.method() === 'OPTIONS') return answer(route, undefined, 204);
    const proof = {
      csrfToken: 'synthetic-tournaments-csrf',
      csrfExpiresAt: new Date(Date.now() + 3600000).toISOString(),
    };
    if (path.endsWith('/health'))
      return answer(route, { status: 'ok', service: 'fcmatch-api', database: 'connected' });
    if (path.endsWith('/auth/csrf')) return answer(route, proof);
    if (/\/auth\/(refresh|login)$/.test(path)) {
      if (!state.authenticated && path.endsWith('/refresh')) return failure(route, 401);
      state.authenticated = true;
      return answer(route, {
        ...proof,
        accessToken: 'synthetic.tournaments.access',
        tokenType: 'Bearer',
        expiresIn: 900,
        sessionExpiresAt: new Date(Date.now() + 86400000).toISOString(),
      });
    }
    if (/\/auth\/logout(-all)?$/.test(path)) {
      state.authenticated = false;
      return answer(route, undefined, 204);
    }
    if (path === '/api/v1/users/me') {
      const profile: NumericOwnProfile = {
        email: 'synthetic@fcmatch.test',
        emailVerifiedAt: stamp,
        profile: {
          publicId: uuid(state.account),
          publicNumber: String(12345000 + state.account),
          username: `Jugador${state.account}`,
          avatar: null,
          leagueName: null,
          statistics: null,
          history: [],
        },
      };
      return answer(route, profile);
    }
    if (path === '/api/v1/notifications/unread-count') return answer(route, { unreadCount: 0 });
    if (path === '/api/v1/notifications') return answer(route, { items: [], nextCursor: null });
    state.calls.push({ method: request.method(), path, page: url.searchParams.get('page') });
    if (!path.startsWith('/api/v1/tournaments')) return failure(route, 404);
    expect(/\/(start|invitations|matches)(\/|$)/.test(path)).toBe(false);
    const publicRead = /\/tournaments\/(join|spectate)\//.test(path);
    if (!publicRead) expect(Boolean(request.headers()['authorization'])).toBe(true);
    if (request.method() !== 'GET')
      expect(request.headers()['x-csrf-token'] === proof.csrfToken).toBe(true);
    if (publicRead) {
      const item = state.items[0]!;
      const { inviteCode: omittedCode, joinLink: omittedLink, ...view } = item;
      void omittedCode;
      void omittedLink;
      return answer(route, {
        ...view,
        canJoin: item.participantCount < (item.maxParticipants ?? 0),
        access: item.participantCount < (item.maxParticipants ?? 0) ? 'join' : 'spectator',
      });
    }
    if (path === '/api/v1/tournaments' && request.method() === 'GET') {
      if (state.list) return state.list(route);
      const pageNumber = Number(url.searchParams.get('page') ?? 1);
      const limit = Number(url.searchParams.get('limit') ?? 20);
      return answer(route, {
        page: pageNumber,
        limit,
        total: state.items.length,
        items: state.items.slice((pageNumber - 1) * limit, pageNumber * limit),
      });
    }
    if (path.endsWith('/members')) {
      if (state.membersHook) return state.membersHook(route);
      const pageNumber = Number(url.searchParams.get('page') ?? 1);
      const limit = Number(url.searchParams.get('limit') ?? 50);
      return answer(route, {
        page: pageNumber,
        limit,
        total: state.members.length,
        items: state.members.slice((pageNumber - 1) * limit, pageNumber * limit),
      });
    }
    if (request.method() !== 'GET') {
      if (state.mutation) return state.mutation(route);
      return failure(route, 422); // Tests opt into each response; no mock business engine.
    }
    const found = state.items.find((item) => path === `/api/v1/tournaments/${item.id}`);
    return found ? answer(route, found) : failure(route, 404);
  });
  return state;
}
async function ready(page: Page, title: string) {
  const heading = page.getByRole('heading', { name: title, exact: true });
  await expect(heading).toBeVisible();
  await expect(heading).toBeFocused();
}
async function geometry(page: Page, root: Locator) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
  for (const button of await root.locator('ion-button:visible').all()) {
    const box = await button.boundingBox();
    const label = await button.evaluate((element) => {
      const native = element.shadowRoot?.querySelector('button, a');
      return (
        native?.getAttribute('aria-label') ||
        element.getAttribute('aria-label') ||
        element.textContent?.trim() ||
        element.className
      );
    });
    expect(box?.height ?? 0, label).toBeGreaterThanOrEqual(44);
    expect(box?.width ?? 0, label).toBeGreaterThanOrEqual(44);
  }
}
async function overlayTextContrast(alert: Locator) {
  const background = await alert
    .locator('.alert-wrapper')
    .evaluate((element) => getComputedStyle(element).backgroundColor);
  const colorOf = (locator: Locator) =>
    locator.evaluate((element) => getComputedStyle(element).color);
  const [title, selected, unselected, cancel, accept] = await Promise.all([
    colorOf(alert.locator('.alert-title')),
    colorOf(alert.locator('.alert-radio-label').nth(0)),
    colorOf(alert.locator('.alert-radio-label').nth(1)),
    colorOf(alert.locator('.alert-button-inner').nth(0)),
    colorOf(alert.locator('.alert-button-inner').last()),
  ]);
  const parse = (value: string) => {
    const rgb = (value.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
    return value.startsWith('color(') ? rgb.map((channel) => channel * 255) : rgb;
  };
  const luminance = (value: string) =>
    parse(value)
      .map((channel) => {
        const n = channel / 255;
        return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
      })
      .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index]!, 0);
  const ratio = (foreground: string) => {
    const a = luminance(foreground);
    const b = luminance(background);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  };
  return {
    title: ratio(title),
    selected: ratio(selected),
    unselected: ratio(unselected),
    cancel: ratio(cancel),
    accept: ratio(accept),
  };
}
async function tokenContrast(root: Locator) {
  return root.evaluate((element) => {
    const probe = document.createElement('span');
    element.appendChild(probe);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('No canvas color parser');
    const sample = (token: string) => {
      probe.style.color = `var(${token})`;
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = getComputedStyle(probe).color;
      ctx.fillRect(0, 0, 1, 1);
      const data = [...ctx.getImageData(0, 0, 1, 1).data];
      if (data[3] !== 255) throw new Error('Opaque theme token required');
      return data
        .slice(0, 3)
        .map((value) => {
          const n = value / 255;
          return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
        })
        .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index]!, 0);
    };
    const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const result = {
      text: ratio(sample('--text-primary'), sample('--arena-input-surface')),
      secondary: ratio(sample('--text-secondary'), sample('--bg-surface')),
      action: ratio(sample('--color-on-primary'), sample('--arena-action')),
    };
    probe.remove();
    return result;
  });
}

test.use({ trace: 'off', screenshot: 'off', video: 'off' });
test.describe('Torneos F4: transporte interceptado explícito, no aceptación backend', () => {
  test.describe.configure({ retries: 0 });
  for (const theme of ['dark', 'light'] as const) {
    test(`${theme}: matriz 320/390/768/1440 ios/md, Arena Elite, foco y controles`, async ({
      page,
    }) => {
      test.setTimeout(120000);
      await stub(page, theme);
      for (const width of [320, 390, 768, 1440])
        for (const mode of ['ios', 'md']) {
          await page.setViewportSize({ width, height: 1000 });
          await page.goto(`/torneos?ionic:mode=${mode}`);
          await ready(page, 'Tu próxima competición.');
          await geometry(page, screen(page));
          const display = screen(page).locator('h1.arena-display');
          expect(
            await display.evaluate((element) => Number(getComputedStyle(element).fontWeight)),
          ).toBeGreaterThanOrEqual(900);
          expect(await display.evaluate((element) => getComputedStyle(element).fontStyle)).toBe(
            'italic',
          );
          await screen(page).getByRole('link', { name: 'Crear torneo', exact: true }).click();
          await ready(page, 'Tu torneo empieza aquí.');
          const form = page.locator('app-tournament-form-page:visible');
          const name = form.getByRole('textbox', { name: 'Nombre del torneo *', exact: true });
          await name.focus();
          await page.keyboard.type('Copa accesible');
          await expect(name).toHaveValue('Copa accesible');
          await geometry(page, form);
          await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
          const contrast = await tokenContrast(form);
          expect(contrast.text).toBeGreaterThanOrEqual(4.5);
          expect(contrast.secondary).toBeGreaterThanOrEqual(4.5);
          expect(contrast.action).toBeGreaterThanOrEqual(4.5);
          const select = form.locator('ion-select[label="Formato *"]');
          await expect(select).toHaveClass(new RegExp(`(^|\\s)${mode}(\\s|$)`));
          expect(
            await select.evaluate(
              (element) =>
                getComputedStyle(element).getPropertyValue('--background').trim().length > 0,
            ),
          ).toBe(true);
          // Ionic falls back to fixed greys for the chevron and helper text when
          // these steps are unmapped; the module maps both to Arena Elite tokens.
          const selectColors = await select.evaluate((element) => {
            const icon = element.shadowRoot?.querySelector('.select-icon');
            const wrapper = element.shadowRoot?.querySelector('.select-wrapper');
            const parse = (value: string) => {
              const rgb = (value.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
              return value.startsWith('color(') ? rgb.map((channel) => channel * 255) : rgb;
            };
            const luminance = (rgb: number[]) =>
              rgb
                .map((value) => {
                  const n = value / 255;
                  return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
                })
                .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index]!, 0);
            const foreground = luminance(parse(getComputedStyle(icon!).color));
            const background = luminance(parse(getComputedStyle(wrapper!).backgroundColor));
            return {
              ratio:
                (Math.max(foreground, background) + 0.05) /
                (Math.min(foreground, background) + 0.05),
              icon: getComputedStyle(icon!).color,
              background: getComputedStyle(wrapper!).backgroundColor,
              step500: getComputedStyle(element).getPropertyValue('--ion-color-step-500').trim(),
              color: getComputedStyle(element).color,
            };
          });
          expect(selectColors.ratio, JSON.stringify(selectColors)).toBeGreaterThanOrEqual(3);
          await select.click();
          const overlay = page.locator('ion-alert:visible');
          await expect(overlay.getByRole('radio', { name: 'Liga', exact: true })).toBeVisible();
          const wcag = await overlayTextContrast(overlay);
          for (const [role, value] of Object.entries(wcag))
            expect(value, `${role}: ${JSON.stringify(wcag)}`).toBeGreaterThanOrEqual(4.5);
          const visualDir = process.env['FCMATCH_TOURNAMENTS_VISUAL_DIR'];
          if (visualDir) {
            // Wait for Ionic's real enter animation instead of a fixed delay.
            await overlay.evaluate((element) =>
              Promise.all(element.getAnimations({ subtree: true }).map((item) => item.finished)),
            );
            await page.screenshot({
              path: `${visualDir}/select-${theme}-${mode}-${width}.png`,
              fullPage: false,
            });
          }
          await expect(
            overlay.getByRole('button', { name: 'Cancelar', exact: true }),
          ).toBeVisible();
          await expect(overlay.getByRole('button', { name: 'OK', exact: true })).toHaveCount(0);
          await overlay.getByRole('radio', { name: 'Liga', exact: true }).click();
          await overlay.getByRole('button', { name: 'Aceptar', exact: true }).click();
          await expect(select).toContainText('Liga');
          await expect(
            form.getByText('Liga: de 8 a 20 participantes.', { exact: false }),
          ).toBeVisible();
          await expect(
            form.getByRole('button', { name: /Iniciar torneo|Invitar amigos/ }),
          ).toHaveCount(0);
        }
    });
    if (theme === 'light') continue;

    test(`${theme}: vacío, error, reintento manual, paginación y código explícito`, async ({
      page,
    }) => {
      const state = await stub(page, theme);
      state.items = [];
      await page.goto('/torneos');
      await ready(page, 'Tu próxima competición.');
      await expect(
        screen(page).getByText('Todavía no tienes torneos.', { exact: false }),
      ).toBeVisible();
      state.list = (route) => failure(route, 503);
      await action(screen(page), 'Actualizar').click();
      await expect(screen(page).getByRole('alert')).toBeVisible();
      const reads = state.calls.length;
      await expect(action(screen(page), 'Reintentar')).toBeEnabled();
      expect(state.calls.length).toBe(reads); // No automatic refresh/retry loop.
      state.list = undefined;
      state.items = Array.from({ length: 21 }, (_, index) => tournament(index + 1));
      await action(screen(page), 'Reintentar').click();
      await expect(screen(page).locator('ion-item')).toHaveCount(4);
      await expect(screen(page).getByText('Mostrando 1–4 de 21', { exact: true })).toBeVisible();
      await action(screen(page), 'Página siguiente').click();
      await expect(screen(page).locator('ion-item')).toHaveCount(4);
      await expect(screen(page).getByText('Mostrando 5–8 de 21', { exact: true })).toBeVisible();
      expect(state.calls.some((call) => call.page === '2')).toBe(true);
      await screen(page)
        .getByRole('textbox', { name: 'Código del torneo', exact: true })
        .fill('bad code');
      await action(screen(page), 'Consultar torneo').click();
      await expect(
        page.getByRole('region', { name: 'Unirse por código' }).getByRole('alert'),
      ).toContainText('32 caracteres');
      await expect(
        page.getByRole('region', { name: 'Mis torneos' }).getByRole('alert'),
      ).toHaveCount(0);
      await expect(screen(page).locator('ion-item')).toHaveCount(4);
      await screen(page)
        .getByRole('textbox', { name: 'Código del torneo', exact: true })
        .fill(code);
      await action(screen(page), 'Consultar torneo').click();
      await expect(page).toHaveURL(new RegExp(`/join/${code}$`));
      expect(
        state.calls.some((call) => call.method === 'POST' && call.path.endsWith('/join')),
      ).toBe(false);
    });

    test(`${theme}: actor fuera de primera página, permisos ocultos hasta identificarlo`, async ({
      page,
    }) => {
      const state = await stub(page, theme);
      const arrived = barrier();
      const release = barrier();
      state.items[0]!.participantCount = 0;
      state.members = [
        ...Array.from({ length: 80 }, (_, index) => ({
          ...member(index + 2),
          isParticipant: false,
          status: 'withdrawn' as const,
        })),
        member(1, true),
      ];
      state.membersHook = async (route) => {
        const url = new URL(route.request().url());
        const pageNumber = Number(url.searchParams.get('page'));
        const limit = Number(url.searchParams.get('limit') ?? 50);
        if (pageNumber === 2) {
          arrived.release();
          await release.wait;
        }
        await answer(route, {
          page: pageNumber,
          limit,
          total: state.members.length,
          items: state.members.slice((pageNumber - 1) * limit, pageNumber * limit),
        });
      };
      await page.goto(`/torneos/${uuid(1)}`);
      await arrived.wait;
      await expect(
        detail(page).getByRole('heading', { name: 'Administración del torneo', exact: true }),
      ).toHaveCount(0);
      release.release();
      await expect(
        detail(page).getByRole('heading', { name: 'Administración del torneo', exact: true }),
      ).toBeVisible();
      await expect(detail(page).locator('ion-item')).toHaveCount(4);
      for (let step = 0; step < 20; step++) await action(detail(page), 'Página siguiente').click();
      await expect(detail(page).getByText('Página 21 de 21', { exact: true })).toBeVisible();
      await expect(detail(page).locator('ion-item')).toHaveCount(1);
      await expect(
        detail(page).getByRole('link', { name: 'Jugador1', exact: true }),
      ).toHaveAttribute('href', '/usuarios/12345001');
    });

    test(`${theme}: lectura pendiente, navegación Ionic y respuesta obsoleta tras logout`, async ({
      page,
    }) => {
      const state = await stub(page, theme);
      const arrived = barrier();
      const release = barrier();
      await page.goto('/torneos');
      await ready(page, 'Tu próxima competición.');
      state.list = async (route) => {
        arrived.release();
        await release.wait;
        await answer(route, {
          page: 1,
          limit: 20,
          total: 1,
          items: [{ ...tournament(), name: 'Contenido antiguo privado' }],
        });
      };
      await action(screen(page), 'Actualizar').click();
      await arrived.wait;
      await expect(action(screen(page), 'Actualizar')).toBeDisabled();
      await page
        .locator(
          'app-tournaments-page:visible a[href="/ajustes"], ion-tab-button[tab="ajustes"]:visible',
        )
        .first()
        .click();
      await ready(page, 'Ajustes');
      await expect(
        page.locator('app-tournaments-page').getByText('Copa de prueba 1', { exact: true }),
      ).toHaveCount(0);
      await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
      await expect(page).toHaveURL(/\/iniciar-sesion$/);
      release.release();
      await expect(page.getByText('Contenido antiguo privado', { exact: true })).toHaveCount(0);
      await expect(page.locator('app-tournaments-page ion-item')).toHaveCount(0);
      state.list = undefined;
      state.items = [{ ...tournament(2), name: 'Cuenta siguiente' }];
      state.account = 2;
      await page
        .getByRole('textbox', { name: 'Correo', exact: true })
        .fill('synthetic@fcmatch.test');
      await page.getByLabel('Contraseña', { exact: true }).fill('Synthetic password 123');
      await page.getByRole('button', { name: 'Entrar', exact: true }).click();
      await expect(page).toHaveURL(/\/perfil$/);
      await page.goto('/torneos');
      await expect(
        screen(page).getByRole('heading', { name: 'Cuenta siguiente', exact: true }),
      ).toBeVisible();
      await expect(page.getByText('Contenido antiguo privado', { exact: true })).toHaveCount(0);
    });

    test(`${theme}: mutación pendiente, confirmación cancelable y errores 400/401/403/404/409/422`, async ({
      page,
    }) => {
      const state = await stub(page, theme);
      const arrived = barrier();
      const release = barrier();
      state.members = [member(1, true)];
      await page.goto(`/torneos/${uuid(1)}`);
      await ready(page, 'Copa de prueba 1');
      await expect(detail(page).getByText('1 persona en total.', { exact: false })).toBeVisible();
      await detail(page).getByRole('button', { name: 'Participantes', exact: true }).click();
      await expect(
        detail(page).getByRole('heading', {
          name: 'Participantes y equipo organizador',
          exact: true,
        }),
      ).toBeFocused();
      await detail(page).getByRole('button', { name: 'Resumen', exact: true }).click();
      await expect(
        detail(page).getByRole('heading', { name: 'Resumen', exact: true }),
      ).toBeFocused();
      await action(detail(page), 'Cancelar torneo').click();
      await page
        .locator('ion-alert:visible')
        .getByRole('button', { name: 'Volver', exact: true })
        .click();
      expect(state.calls.filter((call) => call.method === 'POST')).toHaveLength(0);
      state.mutation = async (route) => {
        arrived.release();
        await release.wait;
        await failure(route, 409);
      };
      await action(detail(page), 'Cancelar torneo').click();
      await page
        .locator('ion-alert:visible')
        .getByRole('button', { name: 'Cancelar torneo', exact: true })
        .click();
      await arrived.wait;
      await expect(action(detail(page), 'Cancelar torneo')).toBeDisabled();
      release.release();
      await expect(detail(page).getByRole('alert')).toContainText('ha cambiado');
      for (const status of [400, 403, 404, 413, 415, 422]) {
        state.mutation = (route) => failure(route, status);
        await action(detail(page), 'Cancelar torneo').click();
        await page
          .locator('ion-alert:visible')
          .getByRole('button', { name: 'Cancelar torneo', exact: true })
          .click();
        await expect(detail(page).getByRole('alert')).toBeVisible();
        await expect(action(detail(page), 'Actualizar')).toBeEnabled();
      }
      state.mutation = (route) => failure(route, 401);
      await action(detail(page), 'Cancelar torneo').click();
      await page
        .locator('ion-alert:visible')
        .getByRole('button', { name: 'Cancelar torneo', exact: true })
        .click();
      await expect(page).toHaveURL(/\/iniciar-sesion$/);
      await expect(page.locator('app-tournament-page ion-item')).toHaveCount(0);
    });

    test(`${theme}: colaborador no propietario y superficie de edición restringida`, async ({
      page,
    }) => {
      const state = await stub(page, theme);
      state.account = 2;
      state.members[1]!.isCollaborator = true;
      await page.goto(`/torneos/${uuid(1)}`);
      await ready(page, 'Copa de prueba 1');
      await expect(detail(page).getByText('2 personas en total.', { exact: false })).toBeVisible();
      await expect(action(detail(page), 'Cancelar torneo')).toHaveCount(0);
      await expect(action(detail(page), 'Editar configuración')).toHaveCount(0);
      await detail(page).getByRole('link', { name: 'Jugador1', exact: true }).click();
      const goBack = page.getByRole('button', { name: 'Volver', exact: true });
      await expect(goBack).toBeVisible();
      await goBack.click();
      await expect(page).toHaveURL(new RegExp(`/torneos/${uuid(1)}$`));
      await page.goto(`/torneos/${uuid(1)}/editar`);
      await expect(page.getByRole('alert')).toContainText('Solo el organizador');
      await expect(
        page.getByRole('textbox', { name: 'Nombre del torneo *', exact: true }),
      ).toHaveCount(0);
      expect(state.calls.some((call) => call.method === 'PATCH')).toBe(false);
    });

    test(`${theme}: retorno público whitelist, sin open redirect ni inscripción implícita`, async ({
      page,
    }) => {
      const state = await stub(page, theme);
      state.authenticated = false;
      await page.goto(`/join/${code}`);
      await ready(page, 'Una nueva competición.');
      const login = page.getByRole('link', { name: 'Iniciar sesión para unirme', exact: true });
      await login.click();
      await ready(page, 'Iniciar sesión');
      expect(new URL(page.url()).searchParams.get('volver')).toBe(`/join/${code}`);
      expect(state.calls.some((call) => call.method === 'POST')).toBe(false);
      for (const bad of [
        'https://example.invalid/',
        '//example.invalid/',
        '/torneos',
        `/join/${code}?x=1`,
      ]) {
        await page.goto(`/iniciar-sesion?volver=${encodeURIComponent(bad)}`);
        await ready(page, 'Iniciar sesión');
        await page
          .getByRole('textbox', { name: 'Correo', exact: true })
          .fill('synthetic@fcmatch.test');
        await page.getByLabel('Contraseña', { exact: true }).fill('Synthetic password 123');
        await page.getByRole('button', { name: 'Entrar', exact: true }).click();
        await expect(page).toHaveURL(/\/perfil$/);
      }
      expect(
        state.calls.some((call) => call.method === 'POST' && call.path.endsWith('/join')),
      ).toBe(false);
    });
  }
});

test('paginación oculta con cuatro elementos o menos', async ({ page }) => {
  await stub(page, 'dark');
  await page.goto('/torneos');
  await ready(page, 'Tu próxima competición.');
  await expect(page.getByRole('navigation', { name: 'Paginación de torneos' })).toHaveCount(0);
});

test('formulario: obligatorios, opcionales, rango y borrador', async ({ page }) => {
  await stub(page, 'dark');
  await page.goto('/torneos/crear');
  await ready(page, 'Tu torneo empieza aquí.');
  const form = page.locator('app-tournament-form-page:visible');
  await expect(
    form.getByText('* Campos obligatorios. Los campos sin asterisco son opcionales.'),
  ).toBeVisible();
  await expect(form.locator('ion-textarea[label="Descripción (opcional)"]')).toBeVisible();
  await expect(form.locator('ion-select[label="Insignia (opcional)"]')).toBeVisible();
  await expect(
    form.locator('ion-input[label="Fecha de inicio (opcional, hora local)"]'),
  ).toBeVisible();
  await form.locator('ion-select[label="Formato *"]').click();
  const overlay = page.locator('ion-alert:visible');
  await overlay.getByRole('radio', { name: 'Liga', exact: true }).click();
  await overlay.getByRole('button', { name: 'Aceptar', exact: true }).click();
  const maximum = form.getByLabel('Máximo de participantes *');
  await maximum.fill('25');
  await page.keyboard.press('Tab');
  await expect(
    form.getByText('Liga admite entre 8 y 20 participantes.', { exact: false }),
  ).toBeVisible();
  await maximum.fill('12');
  await page.keyboard.press('Tab');
  await expect(
    form.getByText('Liga admite entre 8 y 20 participantes.', { exact: false }),
  ).toHaveCount(0);
  await expect(form.getByRole('button', { name: 'Guardar borrador', exact: true })).toBeEnabled();
});

test('mis torneos conserva la página al volver del detalle', async ({ page }) => {
  const state = await stub(page, 'dark');
  state.items = Array.from({ length: 21 }, (_, index) => tournament(index + 1));
  await page.goto('/torneos');
  await ready(page, 'Tu próxima competición.');
  await action(screen(page), 'Página siguiente').click();
  await expect(screen(page).getByText('Mostrando 5–8 de 21', { exact: true })).toBeVisible();
  await screen(page).getByRole('link', { name: 'Ver torneo', exact: true }).first().click();
  await expect(page).toHaveURL(/\/torneos\/.+/);
  await page.goBack();
  await expect(
    screen(page).getByRole('heading', { name: 'Tu próxima competición.' }),
  ).toBeVisible();
  await expect(screen(page).getByText('Mostrando 5–8 de 21', { exact: true })).toBeVisible();
});
