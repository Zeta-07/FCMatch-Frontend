import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Fase 3 — Aceptación E2E REAL contra FCMatch-Backend + PostgreSQL (_test) +
// SMTP aislado + SeaweedFS S3 aislado (28333). Opt-in vía variables de entorno.
test.use({ trace: 'off', video: 'off' });

const mobile =
  (JSON.parse(readFileSync('package.json', 'utf8')) as { name: string }).name === 'fcmatch-mobile';
const backendRoot = process.env['FCMATCH_PHASE3_BACKEND_ROOT'] ?? '';
const backendEnv = process.env['FCMATCH_PHASE3_BACKEND_ENV'] ?? '';
const apiPort = process.env['FCMATCH_PHASE3_API_PORT'] ?? '3011';
const runnerPath = backendRoot ? resolve(backendRoot, 'scripts/phase3-browser-fixture.ts') : '';
const enabled = Boolean(backendRoot && backendEnv && existsSync(runnerPath));

interface Account {
  role: 'org' | 'alice' | 'rival';
  publicNumber: string;
  email: string;
  username: string;
  password: string;
}

interface ReadyPayload {
  type: 'ready';
  api: string;
  accounts: Account[];
  openTournamentId: string;
  evidenceTournamentId: string;
  matchId: string;
  evidenceId: string;
}

async function login(page: Page, account: Account, api: string): Promise<void> {
  await page.goto('/iniciar-sesion');
  await page.getByLabel('Correo', { exact: true }).fill(account.email);
  await page.getByLabel('Contraseña', { exact: true }).fill(account.password);
  const res = page.waitForResponse((r) => r.url() === `${api}/api/v1/auth/login`);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  expect((await res).status()).toBe(200);
  await expect(page.getByRole('heading', { name: 'Mi perfil', exact: true })).toBeVisible();
}

test.describe('Fase 3 real (PG + SMTP + SeaweedFS aislados)', () => {
  test.describe.configure({ mode: 'serial' });
  test.skip(!enabled, 'Requiere FCMATCH_PHASE3_BACKEND_ROOT y FCMATCH_PHASE3_BACKEND_ENV.');

  let child: ChildProcess | undefined;
  let fixture: ReadyPayload | undefined;
  let seq = 0;

  function callFixture(command: 'stop'): Promise<unknown> {
    return new Promise((resolvePromise, reject) => {
      const id = ++seq;
      const onMsg = (msg: unknown) => {
        if (!msg || typeof msg !== 'object') return;
        const m = msg as { type?: string; id?: number; ok?: boolean; value?: unknown };
        if (m.type === 'reply' && m.id === id) {
          child?.off('message', onMsg);
          if (m.ok) resolvePromise(m.value);
          else reject(new Error('Error en fixture Fase 3'));
        }
      };
      child?.on('message', onMsg);
      child?.send({ id, command });
    });
  }

  test.beforeEach(async () => {
    const env = { ...process.env };
    delete env['DATABASE_URL'];
    delete env['TEST_DATABASE_URL'];
    env['NODE_ENV'] = 'test';
    env['FCMATCH_PHASE3_API_PORT'] = apiPort;
    child = spawn(process.execPath, [`--env-file=${backendEnv}`, '--import', 'tsx', runnerPath], {
      cwd: backendRoot,
      env,
      stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
    });
    fixture = await new Promise<ReadyPayload>((resolveReady, reject) => {
      const stderr: string[] = [];
      child!.stderr?.on('data', (chunk) => stderr.push(String(chunk)));
      child!.once('exit', (code) => {
        reject(new Error(`Fixture salió con código ${code}: ${stderr.join('')}`));
      });
      child!.on('message', (msg: unknown) => {
        if (msg && typeof msg === 'object' && (msg as { type?: string }).type === 'ready') {
          resolveReady(msg as ReadyPayload);
        } else if (msg && typeof msg === 'object' && (msg as { type?: string }).type === 'failed') {
          reject(new Error(`Fixture falló al iniciar: ${stderr.join('')}`));
        }
      });
    });
  });

  test.afterEach(async () => {
    if (fixture && child && child.connected) {
      await callFixture('stop').catch(() => {});
    }
    child?.kill();
    child = undefined;
    fixture = undefined;
  });

  test(`${mobile ? 'móvil' : 'web'}: flujo real RF-08 (amistades y avisos) y RF-09 (invitaciones personales a torneo)`, async ({
    browser,
  }) => {
    test.setTimeout(180_000);
    const active = fixture!;
    const org = active.accounts.find((a) => a.role === 'org')!;
    const alice = active.accounts.find((a) => a.role === 'alice')!;

    const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 };
    const aliceCtx = await browser.newContext({ viewport });
    const orgCtx = await browser.newContext({ viewport });
    const alicePage = await aliceCtx.newPage();
    const orgPage = await orgCtx.newPage();

    try {
      await alicePage.addInitScript(() => localStorage.setItem('fcmatch-theme', 'dark'));
      await orgPage.addInitScript(() => localStorage.setItem('fcmatch-theme', 'light'));

      await login(alicePage, alice, active.api);
      await login(orgPage, org, active.api);

      // 1. RF-08 real: alice busca a org y envía solicitud de amistad.
      await alicePage.goto('/amigos?vista=buscar');
      await alicePage.getByRole('searchbox').fill(org.username);
      await alicePage.getByRole('button', { name: 'Buscar', exact: true }).click();
      await expect(alicePage.getByText(`@${org.username}`)).toBeVisible();
      await alicePage.getByRole('button', { name: 'Añadir amigo' }).click();
      await expect(alicePage.getByText('Enviada', { exact: true })).toBeVisible();

      // 2. Avisos real: org recibe notificación friend_request, la abre y acepta en fc-request-modal.
      await orgPage.goto('/avisos');
      await expect(orgPage.getByText('Tienes una solicitud de amistad')).toBeVisible();
      await orgPage
        .getByRole('button', { name: 'Abrir: Tienes una solicitud de amistad' })
        .first()
        .click();
      await expect(orgPage).toHaveURL(/\/amigos\?vista=solicitudes&tipo=recibidas&detalle=/);
      const reqModal = orgPage.locator('ion-modal.request-modal');
      await expect(reqModal.getByText(`@${alice.username}`)).toBeVisible();
      await reqModal.getByRole('button', { name: 'Aceptar', exact: true }).click();
      await expect(reqModal.getByText('Ahora son amigos')).toBeVisible();
      await reqModal.getByRole('button', { name: 'Cerrar', exact: true }).click();
      await expect(reqModal).toBeHidden();

      // alice verifica aviso friend_request_accepted y presencia en Mis amigos.
      await alicePage.goto('/avisos');
      await expect(alicePage.getByText('Aceptaron tu solicitud de amistad')).toBeVisible();
      await alicePage.goto('/amigos');
      await expect(alicePage.getByText(`@${org.username}`)).toBeVisible();

      // 3. RF-09 real: org invita a alice desde Torneo -> Gestión -> Invitaciones personales.
      await orgPage.goto(`/torneos/${active.openTournamentId}?ver=admin`);
      await expect(orgPage.getByRole('heading', { name: 'Invitaciones personales' })).toBeVisible();
      await orgPage.getByRole('button', { name: 'Invitar amigos' }).click();
      const picker = orgPage.locator('ion-modal.friend-picker-modal');
      await expect(picker.getByText(`@${alice.username}`)).toBeVisible();
      await picker.getByRole('button', { name: 'Invitar', exact: true }).click();
      await expect(picker.getByText('Invitado', { exact: true })).toBeVisible();
      await picker.getByLabel('Cerrar selector de amigos').click();
      await expect(picker).toBeHidden();

      // alice recibe aviso tournament_invitation, abre modal y acepta para unirse.
      await alicePage.goto('/avisos');
      await expect(alicePage.getByText('Tienes una invitación a un torneo')).toBeVisible();
      await alicePage
        .getByRole('button', { name: 'Abrir: Tienes una invitación a un torneo' })
        .first()
        .click();
      await expect(alicePage).toHaveURL(/\/torneos\?vista=invitaciones&detalle=/);
      const invModal = alicePage.locator('ion-modal.invitation-modal');
      await expect(invModal.getByRole('heading', { name: 'Copa Real Fase 3' })).toBeVisible();
      await invModal.getByRole('button', { name: 'Aceptar', exact: true }).click();
      await expect(invModal.getByRole('heading', { name: 'Invitación aceptada' })).toBeVisible();
      await invModal.getByRole('button', { name: 'Cerrar', exact: true }).click();
      await expect(invModal).toBeHidden();

      // org recibe aviso tournament_invitation_accepted.
      await orgPage.goto('/avisos');
      await expect(orgPage.getByText('Aceptaron tu invitación a un torneo')).toBeVisible();
    } finally {
      await aliceCtx.close();
      await orgCtx.close();
    }
  });

  test(`${mobile ? 'móvil' : 'web'}: flujo real de denuncias (torneo 201/409 y evidencia S3) y bloqueo bilateral`, async ({
    browser,
  }) => {
    test.setTimeout(180_000);
    const active = fixture!;
    const alice = active.accounts.find((a) => a.role === 'alice')!;
    const rival = active.accounts.find((a) => a.role === 'rival')!;

    const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 };
    const aliceCtx = await browser.newContext({ viewport });
    const alicePage = await aliceCtx.newPage();

    try {
      await alicePage.addInitScript(() => localStorage.setItem('fcmatch-theme', 'dark'));
      await login(alicePage, alice, active.api);

      // 4. Denuncia real de torneo (201) + duplicado (409 REPORT_ALREADY_SUBMITTED).
      await alicePage.goto(`/torneos/${active.evidenceTournamentId}?ver=jugadores`);
      await alicePage.getByRole('button', { name: 'Denunciar torneo' }).click();
      const reportModal = alicePage.locator('ion-modal.report-modal');
      await reportModal.locator('ion-select[label="Motivo *"]').click();
      await alicePage.getByRole('radio', { name: 'Contenido violento u ofensivo' }).click();
      await reportModal.getByRole('button', { name: 'Enviar denuncia' }).click();
      await expect(reportModal.getByRole('heading', { name: 'Denuncia recibida' })).toBeVisible();
      await reportModal.getByRole('button', { name: 'Cerrar', exact: true }).click();
      await expect(reportModal).toBeHidden();

      // Repetir la misma denuncia sobre misma versión -> 409 REPORT_ALREADY_SUBMITTED.
      await alicePage.getByRole('button', { name: 'Denunciar torneo' }).click();
      await reportModal.locator('ion-select[label="Motivo *"]').click();
      await alicePage.getByRole('radio', { name: 'Spam u otros motivos' }).click();
      await reportModal.getByRole('button', { name: 'Enviar denuncia' }).click();
      await expect(
        reportModal.getByText('Ya denunciaste este contenido. Tu denuncia ya fue registrada.'),
      ).toBeVisible();
      await reportModal.getByRole('button', { name: 'Cerrar denuncia' }).click();
      await reportModal.getByRole('button', { name: 'Descartar' }).click();
      await expect(reportModal).toBeHidden();

      // 5. Denuncia real de evidencia servida desde SeaweedFS S3 aislado (28333).
      await alicePage.goto(`/torneos/${active.evidenceTournamentId}/partidos/${active.matchId}`);
      await alicePage
        .getByRole('button', { name: /Ver evidencia|Ampliar evidencia|Evidencia/i })
        .first()
        .click();
      const evidenceModal = alicePage.locator('ion-modal.evidence-modal');
      await expect(evidenceModal.locator('img')).toBeVisible();
      await evidenceModal.getByRole('button', { name: 'Denunciar evidencia' }).click();
      await expect(reportModal.getByRole('heading', { name: 'Denunciar evidencia' })).toBeVisible();
      await reportModal.locator('ion-select[label="Motivo *"]').click();
      await alicePage.getByRole('radio', { name: 'Acoso, discriminación o amenazas' }).click();
      await reportModal.getByRole('button', { name: 'Enviar denuncia' }).click();
      await expect(reportModal.getByRole('heading', { name: 'Denuncia recibida' })).toBeVisible();
      await reportModal.getByRole('button', { name: 'Cerrar', exact: true }).click();
      await expect(reportModal).toBeHidden();

      // 6. Bloqueo bilateral real: suprime avatar en Jugadores, restringe perfil (403), aparece en Bloqueados y permite desbloquear.
      await alicePage.goto(`/torneos/${active.evidenceTournamentId}?ver=jugadores`);
      await alicePage.getByRole('button', { name: `Acciones para ${rival.username}` }).click();
      await alicePage.getByRole('button', { name: 'Bloquear usuario' }).click();
      await alicePage.getByRole('alertdialog').getByRole('button', { name: 'Bloquear' }).click();
      await expect(alicePage.locator('.avatar--suppressed')).toHaveCount(1);

      await alicePage.goto(`/usuarios/${rival.publicNumber}?origen=amigos`);
      await expect(
        alicePage.getByRole('heading', { name: 'Este perfil no está disponible' }),
      ).toBeVisible();

      await alicePage.goto('/ajustes/bloqueados');
      await expect(alicePage.getByText(`@${rival.username}`)).toBeVisible();
      await expect(alicePage.locator('app-bloqueados-page fc-social-avatar img')).toHaveCount(0);
      await alicePage.getByRole('button', { name: 'Desbloquear' }).click();
      await alicePage.getByRole('alertdialog').getByRole('button', { name: 'Desbloquear' }).click();
      await expect(
        alicePage.getByRole('heading', { name: 'No has bloqueado usuarios' }),
      ).toBeVisible();
    } finally {
      await aliceCtx.close();
    }
  });
});
