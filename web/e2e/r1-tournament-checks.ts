import { test, expect, type Locator, type Page } from '@playwright/test';
import type { TournamentDetail, TournamentMember } from '../src/app/core/api/types.gen';

type Scenario = {
  account: number;
  members: TournamentMember[];
  tournament: TournamentDetail;
  groupStatus: string;
  calls: { method: string; path: string; body?: unknown }[];
};
type Harness = {
  stub: (
    page: Page,
    options: {
      account?: number;
      mode?: 'league' | 'groups' | 'knockout';
      status?: TournamentDetail['status'];
      theme?: 'dark' | 'light';
    },
  ) => Promise<Scenario>;
  openTournament: (page: Page) => Promise<void>;
  segment: (target: Page | Locator, label: string) => Locator;
  uuid: (n: number) => string;
};

async function touchTarget(button: Locator) {
  const box = await button.evaluate((host) => {
    const native = host.shadowRoot?.querySelector('button, a') ?? host;
    const { width, height } = native.getBoundingClientRect();
    return { width, height };
  });
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
}

async function reachable(button: Locator, page: Page) {
  await button.focus();
  await button.scrollIntoViewIfNeeded();
  await expect(button).toBeInViewport({ ratio: 1 });
  const box = await button.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await touchTarget(button);
}

// Se distribuye a ambos clientes: mismos criterios con los fixtures existentes,
// sin acceder ni escribir en la base demo.
export function registerR1Checks({ stub, openTournament, segment, uuid }: Harness) {
  const captureRoot = `../.local/r1-review/${process.cwd().split(/[\\/]/).at(-1)}`;
  for (const theme of ['dark', 'light'] as const) {
    for (const width of [320, 390, 768, 1440]) {
      test(`R1 ${theme} ${width}: organizador visible sin modificar cupos ni acciones`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 900 });
        const state = await stub(page, { status: 'open', theme });
        for (const [status, label, count] of [
          ['none', 'No participa como jugador', 7],
          ['active', 'Jugador activo', 8],
          ['withdrawn', 'Retirado', 7],
          ['unknown', 'Sin historial', 7],
        ] as const) {
          state.members[0] = {
            ...state.members[0]!,
            isParticipant: status === 'active',
            participationStatus: status,
          };
          state.tournament = { ...state.tournament, participantCount: count };
          await openTournament(page);
          await expect(
            page.locator('.identity-meta').getByText(`${count} jugadores`),
          ).toBeVisible();
          await segment(page, 'Jugadores').click();
          const players = page.locator('fc-players-section:visible');
          const organizer = players.locator('.player-row').filter({ hasText: 'Organizador' });
          await expect(organizer).toHaveCount(1);
          await expect(organizer.getByText(label, { exact: true })).toBeVisible();
          await expect(organizer.locator('.player-flag')).toBeInViewport({ ratio: 1 });
          if (status === 'none')
            await page.screenshot({ path: `${captureRoot}/${theme}-${width}-players.png` });
          await organizer
            .getByRole('button', { name: 'Acciones para Jugador 1', exact: true })
            .click();
          await expect(page.getByRole('button', { name: 'Ver perfil', exact: true })).toBeVisible();
          await expect(
            page.getByRole('button', { name: 'Retirarme del torneo', exact: true }),
          ).toHaveCount(status === 'active' ? 1 : 0);
          await expect(
            page.getByRole('button', { name: 'Expulsar del torneo', exact: true }),
          ).toHaveCount(0);
          await expect(
            page.getByRole('button', { name: 'Hacer colaborador', exact: true }),
          ).toHaveCount(0);
          await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
          await expect(segment(page, 'Gestión')).toBeVisible();
        }
        expect(state.calls.filter((call) => call.method !== 'GET')).toEqual([]);
      });

      test(`R1 ${theme} ${width}: Grupo B, edición y objetivos táctiles`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        const state = await stub(page, { mode: 'groups', status: 'open', theme });
        state.groupStatus = 'prepared';
        await openTournament(page);
        await segment(page, 'Partidos').click();
        await expect(
          page.locator('.match-row').filter({ hasText: 'Grupo B · Jornada 1' }).first(),
        ).toBeVisible();
        await expect(page.getByText(/Grupo Grupo/)).toHaveCount(0);
        await segment(page, 'Grupos').click();
        await page.getByRole('button', { name: 'Editar distribución' }).click();
        for (const button of await page.locator('.group-edit__player').all())
          await touchTarget(button);
        expect(state.calls.filter((call) => call.method !== 'GET')).toEqual([]);
      });

      test(`R1 ${theme} ${width}: diálogos con texto 200% y altura 320`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        const state = await stub(page, { status: 'open', theme });
        await page.goto('/torneos');
        await page.getByRole('button', { name: 'Unirse por código', exact: true }).click();
        await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
        await page.setViewportSize({ width, height: 320 });
        const dialog = page.getByRole('alertdialog', { name: 'Unirse por código' });
        const consult = dialog.getByRole('button', { name: 'Consultar torneo', exact: true });
        await reachable(consult, page);
        await page.screenshot({ path: `${captureRoot}/${theme}-${width}-dialog-200.png` });
        await consult.press('Enter');
        await expect(dialog.getByRole('alert')).toContainText('Introduce un código válido');
        const cancel = dialog.getByRole('button', { name: 'Cancelar', exact: true });
        await reachable(cancel, page);
        await cancel.press('Enter');
        await expect(dialog).not.toBeVisible();
        await page.evaluate(() => (document.documentElement.style.fontSize = ''));
        await page.setViewportSize({ width, height: 900 });
        await openTournament(page);
        await segment(page, 'Gestión').click();
        await page.getByRole('button', { name: 'Cancelar torneo', exact: true }).click();
        const confirm = page.getByRole('alertdialog');
        await expect(confirm).toBeVisible();
        await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
        await page.setViewportSize({ width, height: 320 });
        await reachable(
          confirm.getByRole('button', { name: 'Cancelar torneo', exact: true }),
          page,
        );
        const back = confirm.getByRole('button', { name: 'Volver', exact: true });
        await reachable(back, page);
        await back.press('Enter');
        await expect(confirm).not.toBeVisible();
        await page.evaluate(() => (document.documentElement.style.fontSize = ''));
        await page.setViewportSize({ width, height: 900 });
        await segment(page, 'Jugadores').click();
        await page.getByRole('button', { name: 'Acciones para Jugador 2', exact: true }).click();
        await page.getByRole('button', { name: 'Expulsar del torneo', exact: true }).click();
        const expulsion = page.locator('ion-modal.expulsion-modal');
        await expect(expulsion).toBeVisible();
        await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
        await page.setViewportSize({ width, height: 320 });
        const expel = expulsion.getByRole('button', { name: 'Expulsar del torneo', exact: true });
        await reachable(expel, page);
        await expel.press('Enter');
        await expect(expulsion.getByRole('alert')).toContainText('Escribe una explicación');
        const close = expulsion.getByRole('button', { name: 'Volver', exact: true });
        await reachable(close, page);
        await close.press('Enter');
        await expect(expulsion).not.toBeVisible();
        expect(state.calls.filter((call) => call.method !== 'GET')).toEqual([]);
      });

      test(`R1 ${theme} ${width}: acceso público y ojo de contraseña de 44 px`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 900 });
        await stub(page, { theme });
        await page.route('**/api/v1/auth/refresh', (route) =>
          route.fulfill({
            status: 401,
            contentType: 'application/json',
            body: JSON.stringify({
              error: { code: 'UNAUTHENTICATED', message: 'Sin sesión', details: [] },
            }),
          }),
        );
        await page.goto('/iniciar-sesion');
        const eye = page.getByRole('button', { name: 'Mostrar contraseña', exact: true });
        await expect(eye).toBeVisible();
        await touchTarget(eye);
        const icon = await page.locator('.password-toggle ion-icon').boundingBox();
        expect(icon!.width).toBeLessThanOrEqual(28);
        const password = page.getByLabel('Contraseña', { exact: true });
        await password.fill('Ejemplo-no-real');
        await eye.click();
        await expect(password).toHaveValue('Ejemplo-no-real');
        await page.getByRole('button', { name: 'Ocultar contraseña', exact: true }).click();
        await expect(password).toHaveAttribute('type', 'password');
        for (const action of await page
          .locator('fc-page-frame .arena-header-actions ion-button')
          .all())
          await touchTarget(action);
      });

      test(`R1 ${theme} ${width}: pies de reporte y disputa con texto 200%`, async ({ page }) => {
        const state = await stub(page, { theme });
        for (const [account, matchId, action, modalClass, submit] of [
          [2, 501, 'Reportar resultado', 'score-modal', 'Enviar reporte'],
          [5, 503, 'Disputar resultado', 'dispute-modal', 'Enviar disputa'],
        ] as const) {
          state.account = account;
          await page.setViewportSize({ width, height: 900 });
          await page.goto(`/partidos/${uuid(matchId)}`);
          await page.getByRole('button', { name: action, exact: true }).click();
          const modal = page.locator(`ion-modal.${modalClass}`);
          await expect(modal).toBeVisible();
          await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
          await page.setViewportSize({ width, height: 320 });
          await reachable(modal.getByRole('button', { name: submit, exact: true }), page);
          const back = modal.getByRole('button', { name: 'Volver', exact: true });
          await reachable(back, page);
          await back.press('Enter');
          await expect(modal).not.toBeVisible();
        }
        expect(state.calls.filter((call) => call.method !== 'GET')).toEqual([]);
      });
    }
  }
}
