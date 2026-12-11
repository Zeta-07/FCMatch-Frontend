import { test as base, expect, request, type Page, type APIRequestContext } from '@playwright/test';
import { fork, type ChildProcess } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { mkdir, realpath, writeFile } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import type {
  TournamentDetail,
  TournamentMember,
  TournamentMembersPage,
  BrowserSession,
  CsrfContext,
} from '../src/app/core/api/types.gen';

// This canonical file is copied unchanged to each app/e2e; type imports resolve there.
type Account = { email: string; username: string; password: string };
type Snapshot = { id: string; status: string; participants: number }[];
type Actor = { call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> };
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
      target.on('request', (req) => {
        expect(
          /\/api\/v1\/.*\/(start|invitations|matches)(\/|$)/.test(new URL(req.url()).pathname),
        ).toBe(false);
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
const row = (page: Page, username: string) =>
  detail(page)
    .locator('ion-item')
    .filter({ has: page.getByRole('link', { name: username, exact: true }) });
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
async function choose(page: Page, label: string, value: string) {
  await page.locator(`ion-select[label="${label}"]`).click();
  const overlay = page.locator('ion-alert:visible');
  await overlay.getByRole('radio', { name: value, exact: true }).click();
  await overlay.getByRole('button', { name: /^(OK|Aceptar)$/ }).click();
  await expect(overlay).not.toBeVisible();
}
async function confirm(page: Page, title: string) {
  const alert = page.locator('ion-alert:visible');
  await expect(alert.getByText(title, { exact: true })).toBeVisible();
  await alert.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(alert).not.toBeVisible();
  await expect(detail(page).getByText('Cambio guardado.', { exact: true })).toBeVisible();
}
async function openTournament(world: World, name: string) {
  const owner = await world.actor(0);
  const tournament = await owner.call<TournamentDetail>('POST', '/tournaments', {
    name,
    format: 'league',
    maxParticipants: 8,
    advanceMode: 'free',
  });
  return { owner, tournament };
}
async function joinActor(world: World, tournament: TournamentDetail, index: number) {
  const actor = await world.actor(index);
  await actor.call('POST', `/tournaments/${tournament.id}/join`, { code: tournament.inviteCode });
  return actor;
}

test.use({ trace: 'off', screenshot: 'off', video: 'off' });
test.describe('Torneos F4 REAL: navegador → API → PostgreSQL', () => {
  test.describe.configure({ retries: 0 });
  test.skip(!root || !envFile, 'Opt-in: Backend y perfil _test explícitos; nunca desarrollo.');
  test.setTimeout(180000);
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(
      mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
    );
  });
  for (const theme of ['dark', 'light'] as const) {
    test(`${theme}: borrador, edición, inscripción, colaboración, transferencia y cancelación`, async ({
      page,
      world,
    }) => {
      await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
      await login(page, world.accounts[0]!);
      await page.goto('/torneos');
      await ready(page, 'Tu próxima competición.');
      await page.getByRole('link', { name: 'Crear torneo', exact: true }).click();
      await ready(page, 'Tu torneo empieza aquí.');
      await page
        .getByRole('textbox', { name: 'Nombre del torneo', exact: true })
        .fill('Copa de aceptación');
      await page.getByRole('button', { name: 'Guardar torneo', exact: true }).click();
      await expect(page).toHaveURL(/\/torneos\/[a-f0-9-]{36}$/);
      await expect.poll(async () => (await world.snapshot())[0]?.status).toBe('draft');
      const id = new URL(page.url()).pathname.split('/').at(-1)!;
      await detail(page).getByRole('link', { name: 'Editar configuración', exact: true }).click();
      await ready(page, 'Da forma a tu torneo.');
      await choose(page, 'Formato', 'Liga');
      await page
        .getByRole('spinbutton', { name: 'Máximo de participantes', exact: true })
        .fill('8');
      await choose(page, 'Modalidad de avance', 'Ritmo libre');
      await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
      await expect.poll(async () => (await world.snapshot())[0]?.status).toBe('open');
      await detail(page)
        .getByRole('button', { name: 'Inscribirme como participante', exact: true })
        .click();
      await expect.poll(async () => (await world.snapshot())[0]?.participants).toBe(1);
      const code = (await detail(page).locator('code.code').innerText()).trim();
      const invitation = new URL(
        (await detail(page).locator('a.code').getAttribute('href')) ?? '',
        page.url(),
      );
      expect(invitation.pathname).toBe(`/join/${code}`);
      expect(['localhost', '127.0.0.1', '[::1]'].includes(invitation.hostname)).toBe(true);
      const guest = await world.visitor();
      await guest.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
      // Preserve the rendered invitation path, but remain on this isolated test
      // client's origin: never follow a developer's configured Web host/port.
      await guest.goto(invitation.pathname);
      await ready(guest, 'Una nueva competición.');
      await guest.getByRole('link', { name: 'Iniciar sesión para unirme', exact: true }).click();
      await ready(guest, 'Iniciar sesión');
      expect(new URL(guest.url()).searchParams.get('volver')).toBe(`/join/${code}`);
      await credentials(guest, world.accounts[1]!);
      await expect(guest).toHaveURL(new RegExp(`/join/${code}$`));
      await guest.getByRole('button', { name: 'Confirmar inscripción', exact: true }).click();
      await expect(guest).toHaveURL(new RegExp(`/torneos/${id}$`));
      await expect.poll(async () => (await world.snapshot())[0]?.participants).toBe(2);
      await detail(page).getByRole('button', { name: 'Actualizar', exact: true }).click();
      const member = row(page, world.accounts[1]!.username);
      await member.getByRole('button', { name: 'Asignar colaborador', exact: true }).click();
      await confirm(page, '¿Asignar colaborador?');
      await member.getByRole('button', { name: 'Retirar colaboración', exact: true }).click();
      await confirm(page, '¿Retirar colaboración?');
      await member.getByRole('button', { name: 'Asignar colaborador', exact: true }).click();
      await confirm(page, '¿Asignar colaborador?');
      await detail(guest).getByRole('button', { name: 'Actualizar', exact: true }).click();
      await expect(detail(guest).getByText('Roles actualizados.', { exact: false })).toBeVisible();
      await expect(
        detail(guest).getByRole('heading', { name: 'Administración del torneo', exact: true }),
      ).toHaveCount(0);
      await expect(
        detail(guest).getByRole('button', { name: 'Cancelar torneo', exact: true }),
      ).toHaveCount(0);
      await captureTournament(page, theme);
      await member.getByRole('button', { name: 'Transferir organización', exact: true }).click();
      await confirm(page, '¿Transferir la organización?');
      await expect(
        detail(page).getByRole('heading', { name: 'Administración del torneo', exact: true }),
      ).toHaveCount(0);
      await detail(guest).getByRole('button', { name: 'Actualizar', exact: true }).click();
      await detail(guest).getByRole('button', { name: 'Cancelar torneo', exact: true }).click();
      await guest
        .locator('ion-alert:visible')
        .getByRole('button', { name: 'Volver', exact: true })
        .click();
      expect((await world.snapshot())[0]?.status).toBe('open');
      await detail(guest).getByRole('button', { name: 'Cancelar torneo', exact: true }).click();
      await confirm(guest, '¿Cancelar el torneo?');
      await expect.poll(async () => (await world.snapshot())[0]?.status).toBe('cancelled');
    });

    test(`${theme}: cupo completo, espectador, retiro, moderación y retorno público de login`, async ({
      page,
      world,
    }) => {
      await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
      const { owner, tournament } = await openTournament(world, 'Participación real');
      for (let index = 1; index <= 8; index++) await joinActor(world, tournament, index);
      await page.goto(`/join/${tournament.inviteCode}`);
      await ready(page, 'Una nueva competición.');
      await expect(
        page.getByText('Vista de espectador, solo lectura.', { exact: false }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Confirmar inscripción', exact: true }),
      ).toHaveCount(0);
      await page.getByRole('link', { name: 'Ver como espectador', exact: true }).click();
      await ready(page, 'Desde la grada.');
      await expect(
        page.getByRole('heading', { name: 'Administración del torneo', exact: true }),
      ).toHaveCount(0);
      expect((await world.snapshot())[0]?.participants).toBe(8);
      await login(page, world.accounts[0]!);
      await page.goto(`/torneos/${tournament.id}`);
      await ready(page, 'Participación real');
      await row(page, world.accounts[1]!.username)
        .getByRole('button', { name: 'Expulsar', exact: true })
        .click();
      await confirm(page, '¿Expulsar participante?');
      await expect.poll(async () => (await world.snapshot())[0]?.participants).toBe(7);
      await row(page, world.accounts[2]!.username)
        .getByRole('button', { name: 'Descalificar', exact: true })
        .click();
      await confirm(page, '¿Descalificar participante?');
      await expect.poll(async () => (await world.snapshot())[0]?.participants).toBe(6);
      await detail(page)
        .getByRole('button', { name: 'Inscribirme como participante', exact: true })
        .click();
      await expect.poll(async () => (await world.snapshot())[0]?.participants).toBe(7);
      await detail(page).getByRole('button', { name: 'Retirarme del torneo', exact: true }).click();
      await confirm(page, '¿Retirarte del torneo?');
      await expect.poll(async () => (await world.snapshot())[0]?.participants).toBe(6);
      await expect(
        detail(page).getByRole('heading', { name: 'Administración del torneo', exact: true }),
      ).toBeVisible();
      const members = await owner.call<TournamentMembersPage>(
        'GET',
        `/tournaments/${tournament.id}/members`,
      );
      const state = (username: string): TournamentMember | undefined =>
        members.items.find((member) => member.username === username);
      expect(state(world.accounts[0]!.username)?.isOrganizer).toBe(true);
      expect(state(world.accounts[0]!.username)?.isParticipant).toBe(false);
      expect(state(world.accounts[1]!.username)?.status).toBe('expelled');
      expect(state(world.accounts[2]!.username)?.status).toBe('disqualified');
      const guest = await world.visitor();
      await guest.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
      await guest.goto(`/join/${tournament.inviteCode}`);
      await ready(guest, 'Una nueva competición.');
      await guest.getByRole('link', { name: 'Iniciar sesión para unirme', exact: true }).click();
      await ready(guest, 'Iniciar sesión');
      await credentials(guest, world.accounts[9]!);
      await expect(guest).toHaveURL(new RegExp(`/join/${tournament.inviteCode}$`));
      expect((await world.snapshot())[0]?.participants).toBe(6);
      await guest.getByRole('button', { name: 'Confirmar inscripción', exact: true }).click();
      await expect(guest).toHaveURL(new RegExp(`/torneos/${tournament.id}$`));
      await expect.poll(async () => (await world.snapshot())[0]?.participants).toBe(7);
    });
  }
});
