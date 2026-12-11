import { test as base, expect, request, type Page, type APIRequestContext } from '@playwright/test';
import { fork, type ChildProcess } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { mkdir, realpath, writeFile } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { TournamentDetail, BrowserSession, CsrfContext } from '../src/app/core/api/types.gen';

// This canonical file is copied unchanged to each app/e2e; type imports resolve there.
type Account = { email: string; username: string; password: string };
type Snapshot = { id: string; status: string; participants: number }[];
type Actor = {
  call<T>(method: 'GET' | 'POST' | 'PATCH', path: string, body?: unknown): Promise<T>;
};
type World = {
  accounts: Account[];
  api: string;
  snapshot(): Promise<Snapshot>;
  actor(index: number): Promise<Actor>;
  visitor(): Promise<Page>;
};
const root = process.env['FCMATCH_TOURNAMENTS_BACKEND_ROOT'];
const envFile = process.env['FCMATCH_TOURNAMENTS_BACKEND_ENV'];
const port = Number(process.env['FCMATCH_TOURNAMENTS_API_PORT'] ?? '3009');
const api = `http://localhost:${port}/api/v1`;
const mobile =
  (JSON.parse(readFileSync('package.json', 'utf8')) as { name: string }).name === 'fcmatch-mobile';

async function captureTournament(page: Page, theme: 'dark' | 'light') {
  const requested = process.env['FCMATCH_TOURNAMENTS_VISUAL_DIR'];
  if (!requested) return;
  const frontend = await realpath(resolve(process.cwd(), '..'));
  const local = join(frontend, '.local');
  const destination = resolve(frontend, requested);
  const contained = (parent: string, child: string) => {
    const path = relative(parent, child);
    return !isAbsolute(path) && path !== '..' && !path.startsWith(`..${sep}`);
  };
  if (!contained(local, destination))
    throw new Error('La evidencia visual debe estar dentro de Frontend/.local.');
  await mkdir(local, { recursive: true });
  if (relative(local, await realpath(local)))
    throw new Error('No se admiten enlaces externos para la evidencia visual.');
  let directory = local;
  for (const part of relative(local, destination).split(sep).filter(Boolean)) {
    directory = join(directory, part);
    await mkdir(directory, { recursive: true });
    if (!contained(local, await realpath(directory)))
      throw new Error('No se admiten enlaces externos para la evidencia visual.');
  }
  if ((await page.locator('app-tournament-page:visible').count()) !== 1)
    throw new Error('La captura solo está autorizada en el detalle del torneo sintético.');
  const image = await page.screenshot({ fullPage: true });
  // Exclusive creation also rejects an existing filename/symlink. No overwrite,
  // credentials form, failure screenshot, cookies or session-state export.
  await writeFile(join(directory, `${mobile ? 'mobile' : 'web'}-${theme}.png`), image, {
    flag: 'wx',
  });
}
const test = base.extend<{ world: World }>({
  world: async ({ context, browser, baseURL }, use) => {
    expect(Boolean(root && envFile), 'Backend y perfil de pruebas explícitos.').toBe(true);
    expect([3009, 3010].includes(port)).toBe(true);
    expect(['http://localhost:4300', 'http://localhost:4301'].includes(baseURL ?? '')).toBe(true);
    const backend = resolve(root!);
    const require = createRequire(resolve(backend, 'package.json'));
    const childEnv: NodeJS.ProcessEnv = { ...process.env, NODE_ENV: 'test' };
    delete childEnv['DATABASE_URL'];
    delete childEnv['TEST_DATABASE_URL'];
    const guard = async (target: typeof context) => {
      await target.route('**/*', (route) => {
        const url = new URL(route.request().url());
        if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
          return route.abort('blockedbyclient');
        if (url.pathname.startsWith('/api/v1/') && url.origin !== new URL(api).origin)
          return route.abort('blockedbyclient');
        return route.continue(); // Real HTTP only: never fulfill/mock acceptance traffic.
      });
    };
    await guard(context);
    const child: ChildProcess = fork(
      resolve(backend, 'scripts/tournaments-browser-fixture.ts'),
      [],
      {
        cwd: backend,
        execPath: process.execPath,
        execArgv: [
          `--env-file=${resolve(envFile!)}`,
          '--import',
          pathToFileURL(require.resolve('tsx')).href,
        ],
        env: childEnv,
        stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
      },
    );
    let sequence = 0;
    const pending = new Map<
      number,
      {
        done(value: unknown): void;
        reject(error: Error): void;
        timer: ReturnType<typeof setTimeout>;
      }
    >();
    const rpc = (command: 'snapshot' | 'stop') =>
      new Promise<unknown>((done, reject) => {
        const id = ++sequence;
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error('La fixture no respondió.'));
        }, 20000);
        pending.set(id, { done, reject, timer });
        child.send({ id, command });
      });
    const contexts: (typeof context)[] = [];
    const clients: APIRequestContext[] = [];
    let requestCount = 0;
    const count = () => {
      expect(++requestCount, 'Mantener el escenario bajo el límite global.').toBeLessThan(120);
    };
    try {
      const accounts = await new Promise<Account[]>((done, reject) => {
        const timer = setTimeout(() => reject(new Error('La API real no arrancó.')), 60000);
        child.on(
          'message',
          (message: {
            type: string;
            api?: string;
            accounts?: Account[];
            id?: number;
            ok?: boolean;
            value?: unknown;
          }) => {
            if (message.type === 'ready') {
              clearTimeout(timer);
              if (message.api !== new URL(api).origin || message.accounts?.length !== 10)
                reject(new Error('Protocolo de fixture inválido.'));
              else done(message.accounts);
            } else if (message.type === 'failed') {
              clearTimeout(timer);
              reject(new Error('La fixture rechazó la configuración.'));
            } else if (message.type === 'reply' && message.id !== undefined) {
              const call = pending.get(message.id);
              if (!call) return;
              pending.delete(message.id);
              clearTimeout(call.timer);
              if (message.ok) call.done(message.value);
              else call.reject(new Error('La fixture rechazó la operación.'));
            }
          },
        );
        child.once('error', () => {
          clearTimeout(timer);
          reject(new Error('No se pudo iniciar la fixture.'));
        });
        child.once('exit', () => {
          clearTimeout(timer);
          reject(new Error('La fixture terminó antes de ready.'));
        });
      });
      context.on('request', (req) => {
        if (new URL(req.url()).pathname.startsWith('/api/v1/') && req.method() !== 'OPTIONS')
          count();
      });
      await use({
        accounts,
        api,
        snapshot: async () => {
          const value = await rpc('snapshot');
          if (
            !Array.isArray(value) ||
            !value.every(
              (row) =>
                typeof row.id === 'string' &&
                typeof row.status === 'string' &&
                Number.isInteger(row.participants),
            )
          )
            throw new Error('Snapshot inválido.');
          return value as Snapshot;
        },
        visitor: async () => {
          const isolated = await browser.newContext({
            baseURL,
            viewport: context.pages()[0]?.viewportSize() ?? { width: 390, height: 844 },
            serviceWorkers: 'block',
          });
          contexts.push(isolated);
          await guard(isolated);
          isolated.on('request', (req) => {
            if (new URL(req.url()).pathname.startsWith('/api/v1/') && req.method() !== 'OPTIONS')
              count();
          });
          return isolated.newPage();
        },
        actor: async (index) => {
          const client = await request.newContext({
            baseURL: api,
            extraHTTPHeaders: { Origin: baseURL! },
            maxRedirects: 0,
          });
          clients.push(client);
          count();
          const proofResponse = await client.get(`${api}/auth/csrf`).catch(() => {
            throw new Error('Falló el contexto de autenticación de pruebas.');
          });
          expect(proofResponse.ok()).toBe(true);
          const proof = (await proofResponse.json()) as CsrfContext;
          count();
          const loginResponse = await client
            .post(`${api}/auth/login`, {
              headers: { 'X-CSRF-Token': proof.csrfToken },
              data: { email: accounts[index]!.email, password: accounts[index]!.password },
            })
            .catch(() => {
              throw new Error('Falló la autenticación de la cuenta de pruebas.');
            });
          expect(loginResponse.ok()).toBe(true);
          const session = (await loginResponse.json()) as BrowserSession;
          return {
            call: async <T>(method: 'GET' | 'POST', path: string, body?: unknown) => {
              expect(
                /^\/tournaments(?:\/|$)/.test(path) &&
                  !/\/(start|invitations|matches)(\/|$)/.test(path),
              ).toBe(true);
              count();
              const response = await client
                .fetch(`${api}${path}`, {
                  method,
                  data: body,
                  headers: {
                    Authorization: `Bearer ${session.accessToken}`,
                    'X-CSRF-Token': session.csrfToken,
                  },
                })
                .catch(() => {
                  throw new Error('Falló la preparación HTTP del escenario.');
                });
              // Never attach response bodies/headers or session material to assertion output.
              expect(response.ok(), 'Preparación HTTP real aceptada.').toBe(true);
              return (await response.json()) as T;
            },
          };
        },
      });
    } finally {
      await Promise.allSettled([
        ...contexts.map((isolated) => isolated.close()),
        ...clients.map((client) => client.dispose()),
      ]);
      try {
        if (child.connected) expect(await rpc('stop')).toBe('cleaned');
      } finally {
        for (const call of pending.values()) clearTimeout(call.timer);
        pending.clear();
        if (child.exitCode === null)
          await new Promise<void>((done) => {
            const timer = setTimeout(() => {
              child.kill();
              done();
            }, 10000);
            child.once('exit', () => {
              clearTimeout(timer);
              done();
            });
          });
      }
    }
  },
});

const detail = (page: Page) => page.locator('app-tournament-page:visible');
const segment = (page: Page, label: string) =>
  page.locator('ion-segment-button').filter({ hasText: label });
async function ready(page: Page, title: string) {
  const heading = page.getByRole('heading', { name: title, exact: true });
  await expect(heading).toBeVisible();
  await expect(heading).toBeFocused(); // AccessiblePage.ionViewDidEnter completed.
}
async function login(page: Page, account: Account, destination: RegExp = /\/perfil$/) {
  await page.goto('/iniciar-sesion');
  await ready(page, 'Iniciar sesión');
  await credentials(page, account);
  await expect(page).toHaveURL(destination);
}
async function credentials(page: Page, account: Account) {
  await page
    .getByRole('textbox', { name: 'Correo', exact: true })
    .fill(account.email)
    .catch(() => {
      throw new Error('Campo de correo de pruebas no disponible.');
    });
  await page
    .getByLabel('Contraseña', { exact: true })
    .fill(account.password)
    .catch(() => {
      throw new Error('Campo de contraseña de pruebas no disponible.');
    });
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}
async function joinActor(world: World, tournament: TournamentDetail, index: number) {
  const actor = await world.actor(index);
  await actor.call('POST', `/tournaments/${tournament.id}/join`, { code: tournament.inviteCode });
  return actor;
}

test.use({ trace: 'off', screenshot: 'off', video: 'off' });
test.describe('Torneos v2 REAL: navegador → API → PostgreSQL', () => {
  test.describe.configure({ retries: 0 });
  test.skip(!root || !envFile, 'Opt-in: Backend y perfil _test explícitos; nunca desarrollo.');
  test.setTimeout(180000);
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(
      mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
    );
    await page.addInitScript(() => localStorage.setItem('fcmatch-theme', 'dark'));
  });
  test('liga v2: lista, torneo, inicio, tabla y espectador', async ({ page, world }) => {
    const owner = await world.actor(0);
    const tournament = await owner.call<TournamentDetail>('POST', '/tournaments', {
      name: 'Liga v2 real',
      format: 'league',
      maxParticipants: 8,
      advanceMode: 'free',
    });
    await owner.call('PATCH', `/tournaments/${tournament.id}`, { publication: 'open' });
    for (let index = 0; index <= 7; index++) await joinActor(world, tournament, index);
    expect((await world.snapshot())[0]).toMatchObject({ status: 'open', participants: 8 });
    await login(page, world.accounts[0]!);
    if (mobile) await page.getByText('Torneos', { exact: true }).click();
    else await page.goto('/torneos');
    await expect(page.getByRole('heading', { name: 'Tus torneos', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Abrir Liga v2 real', exact: true }).click();
    await expect(detail(page)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Liga v2 real', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Comenzar torneo', exact: true }).click();
    const dialog = page.getByRole('alertdialog', { name: 'Comenzar Liga' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Comenzar torneo', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/torneos/${tournament.id}\\?ver=competicion$`));
    await segment(page, 'Tabla').click();
    const table = page.getByRole('table').first();
    await expect(table).toBeVisible();
    await expect(table).toContainText(world.accounts[1]!.username);
    await captureTournament(page, 'dark');
    await page.getByRole('button', { name: 'Activar tema claro', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    const guest = await world.visitor();
    await guest.goto(`/join/${tournament.inviteCode}`);
    await expect(
      guest.getByText('La inscripción no está disponible desde esta vista.', { exact: false }),
    ).toBeVisible();
    await guest.getByRole('link', { name: 'Ver como espectador', exact: true }).click();
    await expect(guest.getByRole('heading', { name: 'Liga v2 real', exact: true })).toBeVisible();
    await expect(guest.getByText('Ver como espectador', { exact: true })).toHaveCount(0);
    await expect(guest.getByText('Gestión', { exact: true })).toHaveCount(0);
  });
});
