import { test, expect, type Page } from '@playwright/test';
import { fork, type ChildProcess } from 'node:child_process';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';

// Opt-in real UI → Express/session/JWT → PostgreSQL acceptance. No synthetic responses.
// The backend test fixture owns only its random users in the explicitly guarded _test DB.
const runner = process.env['FCMATCH_NOTIFICATIONS_E2E_RUNNER'];
const backend = process.env['FCMATCH_NOTIFICATIONS_BACKEND_ROOT'];
const envFile = process.env['FCMATCH_NOTIFICATIONS_BACKEND_ENV'];
const port = Number(process.env['FCMATCH_NOTIFICATIONS_API_PORT'] ?? '3007');
const api = `http://localhost:${port}/api/v1`;
const mobile =
  (JSON.parse(readFileSync('package.json', 'utf8')) as { name: string }).name === 'fcmatch-mobile';
type Account = { email: string; username: string; password: string };
type Counts = { total: number; active: number; read: number; unread: number; deleted: number };
type Reply = {
  type: string;
  id?: number;
  ok?: boolean;
  value?: unknown;
  accounts?: Account[];
  api?: string;
};
const inbox = (page: Page) => page.locator('app-notifications-page:visible');
const rows = (page: Page) => inbox(page).locator('ion-list ion-item');
const action = (page: Page, name: string) => inbox(page).getByRole('button', { name, exact: true });
function barrier() {
  let release!: () => void;
  const wait = new Promise<void>((done) => {
    release = done;
  });
  return { wait, release };
}

test.use({ trace: 'off', video: 'off', screenshot: 'off' });

test.describe('Fase 2 REAL: UI API PostgreSQL', () => {
  test.describe.configure({ retries: 0, mode: 'serial' });
  test.skip(!runner, 'Opt-in: requiere fixture de pruebas, backend y PostgreSQL local aislado.');
  let child: ChildProcess | undefined;
  let accounts: Account[] = [];
  let serial = 0;
  const pending = new Map<
    number,
    {
      resolve(value: unknown): void;
      reject(error: Error): void;
      timer: ReturnType<typeof setTimeout>;
    }
  >();
  function rpc(command: 'snapshot' | 'seed-race' | 'stop'): Promise<unknown> {
    return new Promise((done, reject) => {
      const id = ++serial;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`El fixture no confirmó ${command}.`));
      }, 20000);
      pending.set(id, { resolve: done, reject, timer });
      if (!child?.connected) {
        clearTimeout(timer);
        pending.delete(id);
        reject(new Error('El fixture no está conectado.'));
        return;
      }
      child.send({ id, command });
    });
  }
  const snapshot = async () => (await rpc('snapshot')) as [Counts, Counts];

  test.beforeEach(async ({ context }) => {
    test.setTimeout(180000);
    expect(Number(process.versions.node.split('.')[0]), 'Ejecutar con Node 26 absoluto.').toBe(26);
    expect(Boolean(backend && envFile)).toBe(true);
    expect([3007, 3008].includes(port)).toBe(true);
    const root = resolve(backend!);
    const require = createRequire(resolve(root, 'package.json'));
    // Resolve the existing backend loader, not a global tsx or an installation.
    const loader = pathToFileURL(require.resolve('tsx')).href;
    await context.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
        return route.abort('blockedbyclient');
      // Reject a misconfigured API origin before sending account credentials.
      if (url.pathname.startsWith('/api/v1/') && url.origin !== new URL(api).origin)
        return route.abort('blockedbyclient');
      return route.continue();
    });
    const childEnv: NodeJS.ProcessEnv = { ...process.env, NODE_ENV: 'test' };
    // The explicitly selected backend .env is authoritative for DB credentials.
    delete childEnv['DATABASE_URL'];
    delete childEnv['TEST_DATABASE_URL'];
    child = fork(resolve(runner!), [], {
      cwd: root,
      execPath: process.execPath,
      execArgv: [`--env-file=${resolve(envFile!)}`, '--import', loader],
      env: childEnv,
      stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
    });
    accounts = await new Promise<Account[]>((done, reject) => {
      const timer = setTimeout(
        () => reject(new Error('No arrancó la API real de notificaciones.')),
        60000,
      );
      child!.on('message', (message: Reply) => {
        if (message.type === 'reply' && message.id !== undefined) {
          const request = pending.get(message.id);
          if (!request) return;
          pending.delete(message.id);
          clearTimeout(request.timer);
          if (message.ok) request.resolve(message.value);
          else
            request.reject(
              new Error('El fixture rechazó la operación; no se registran datos sensibles.'),
            );
        }
        if (message.type === 'ready') {
          clearTimeout(timer);
          const readyAccounts = message.accounts;
          if (message.api !== new URL(api).origin || !readyAccounts || readyAccounts.length !== 2)
            reject(new Error('Protocolo ready inválido.'));
          else done(readyAccounts);
        }
        if (message.type === 'failed') {
          clearTimeout(timer);
          reject(new Error('Falló el arranque seguro del fixture.'));
        }
      });
      child!.once('error', () => {
        clearTimeout(timer);
        reject(new Error('No se pudo crear el fixture.'));
      });
      child!.once('exit', () => {
        clearTimeout(timer);
        for (const request of pending.values()) {
          clearTimeout(request.timer);
          request.reject(new Error('El fixture terminó antes de confirmar la operación.'));
        }
        pending.clear();
        reject(new Error('La API real terminó antes de ready.'));
      });
    });
  });
  test.afterEach(async () => {
    try {
      if (child?.connected) expect(await rpc('stop')).toBe('cleaned');
    } finally {
      accounts = [];
      for (const request of pending.values()) clearTimeout(request.timer);
      pending.clear();
      if (child && child.exitCode === null && !child.killed) {
        const processToClose = child;
        await new Promise<void>((done) => {
          const timer = setTimeout(() => {
            processToClose.kill();
            done();
          }, 5000);
          processToClose.once('exit', () => {
            clearTimeout(timer);
            done();
          });
        });
      }
      child = undefined;
    }
  });

  async function login(page: Page, account: Account) {
    await page.goto('/iniciar-sesion');
    await page.getByLabel('Correo', { exact: true }).fill(account.email);
    await page.getByLabel('Contraseña', { exact: true }).fill(account.password);
    const authenticated = page.waitForResponse(
      (response) => response.url() === `${api}/auth/login`,
    );
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    expect((await authenticated).status()).toBe(200);
    await expect(page.getByRole('heading', { name: 'Mi perfil', exact: true })).toBeVisible();
    await expect(page.locator('fc-profile-details')).toContainText(account.username);
  }
  async function openInbox(page: Page) {
    await page
      .locator(
        mobile
          ? 'ion-tab-button[tab="avisos"]:visible'
          : 'app-profile-page:visible ion-header a[href="/avisos"]',
      )
      .click();
    await expect(
      inbox(page).getByRole('heading', { level: 1, name: 'Tu actividad, al día.' }),
    ).toBeVisible();
  }
  async function logout(page: Page) {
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
  }

  for (const theme of ['dark', 'light']) {
    test(`${mobile ? 'mobile' : 'web'} ${theme}: persistencia, paginación y aislamiento entre cuentas`, async ({
      page,
    }) => {
      test.setTimeout(180000);
      await page.setViewportSize({ width: mobile ? 390 : 1440, height: 900 });
      await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
      await login(page, accounts[0]);
      await openInbox(page);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expect(rows(page)).toHaveCount(20);
      await expect(inbox(page)).toContainText('25 sin leer en total');
      const nextPage = page.waitForResponse((response) => {
        const url = new URL(response.url());
        return url.pathname === '/api/v1/notifications' && url.searchParams.has('cursor');
      });
      await action(page, 'Cargar más').click();
      expect((await nextPage).status()).toBe(200);
      await expect(rows(page)).toHaveCount(25);
      const initial = await snapshot();
      expect(initial.map((value) => value.unread)).toEqual([25, 3]);

      const marked = page.waitForResponse(
        (response) =>
          response.request().method() === 'PATCH' &&
          /\/notifications\/[^/]+\/read$/.test(new URL(response.url()).pathname),
      );
      await rows(page)
        .first()
        .getByRole('button', { name: /Marcar como leída:/ })
        .click();
      const markedResponse = await marked;
      expect(markedResponse.status()).toBe(200);
      const markedBody = (await markedResponse.json()) as { readAt: string | null };
      expect(Boolean(markedBody.readAt)).toBe(true);
      await expect(inbox(page)).toContainText('24 sin leer en total');
      expect((await snapshot())[0]).toEqual({
        total: 25,
        active: 25,
        read: 1,
        unread: 24,
        deleted: 0,
      });
      await page.reload();
      await expect(rows(page)).toHaveCount(20);
      await expect(inbox(page)).toContainText('24 sin leer en total');
      await inbox(page).locator('ion-segment-button[value="read"]').click();
      await expect(rows(page)).toHaveCount(1);
      await inbox(page).locator('ion-segment-button[value="all"]').click();
      await expect(rows(page)).toHaveCount(20);

      await action(page, 'Marcar todas como leídas').click();
      await expect(inbox(page)).toContainText('0 sin leer en total');
      expect((await snapshot())[0]).toEqual({
        total: 25,
        active: 25,
        read: 25,
        unread: 0,
        deleted: 0,
      });
      await action(page, 'Eliminar leídas').click();
      await page
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Cancelar', exact: true })
        .click();
      expect((await snapshot())[0].active).toBe(25);
      await action(page, 'Eliminar leídas').click();
      await page
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Eliminar leídas', exact: true })
        .click();
      await expect(rows(page)).toHaveCount(0);
      await page.reload();
      await expect(inbox(page).getByText('Tu bandeja está vacía.', { exact: true })).toBeVisible();
      const deleted = await snapshot();
      expect(deleted[0]).toEqual({ total: 25, active: 0, read: 0, unread: 0, deleted: 25 });
      expect(deleted[1]).toEqual({ total: 3, active: 3, read: 0, unread: 3, deleted: 0 });

      // Delay only delivery of an actual API response from A. No fabricated body.
      expect(await rpc('seed-race')).toBe(true);
      const arrived = barrier(),
        release = barrier(),
        completed = barrier();
      await page.route('**/api/v1/notifications?*', async (route) => {
        const response = await route.fetch();
        expect(response.status()).toBe(200);
        arrived.release();
        await release.wait;
        try {
          await route.fulfill({ response });
        } finally {
          completed.release();
        }
      });
      try {
        await action(page, 'Actualizar').click();
        await arrived.wait;
        await logout(page);
        // Avoid a full document navigation: cached Ionic pages must be purged too.
        await page.getByLabel('Correo', { exact: true }).fill(accounts[1].email);
        await page.getByLabel('Contraseña', { exact: true }).fill(accounts[1].password);
        await page.getByRole('button', { name: 'Entrar', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Mi perfil', exact: true })).toBeVisible();
        await expect(page.locator('fc-profile-details')).toContainText(accounts[1].username);
        release.release();
        await completed.wait;
        await page.unroute('**/api/v1/notifications?*');
        await openInbox(page);
        await expect(rows(page)).toHaveCount(3);
        await expect(inbox(page)).toContainText('3 sin leer en total');
        await expect(inbox(page)).not.toContainText('Un partido requiere revisión');
        await expect(inbox(page)).not.toContainText(accounts[0].email);
        // Abrir un aviso real de partido lleva al recurso protegido; el
        // identificador sintético de la fixture no existe y se informa sin inventar datos.
        await rows(page)
          .first()
          .getByRole('button', { name: /Abrir:/ })
          .click();
        await expect(page).toHaveURL(/\/partidos\//);
        await expect(page.locator('app-match-page:visible')).toHaveCount(1);
        await expect(page.locator('app-match-page').getByRole('alert')).toContainText(
          /No se encontró el partido/i,
        );
        await page.goBack();
        await expect(rows(page)).toHaveCount(3);
        const isolated = await snapshot();
        expect(isolated[0]).toEqual({ total: 26, active: 1, read: 0, unread: 1, deleted: 25 });
        expect(isolated[1]).toEqual({ total: 3, active: 3, read: 1, unread: 2, deleted: 0 });
        const storage = await page.evaluate(() => ({
          local: Object.keys(localStorage),
          session: Object.keys(sessionStorage),
        }));
        expect(storage.local.filter((key) => key !== 'fcmatch-theme')).toEqual([]);
        expect(storage.session).toEqual([]);
        await logout(page);
        await expect(page.locator('app-notifications-page ion-item')).toHaveCount(0);
      } finally {
        release.release();
      }
    });
  }
});
