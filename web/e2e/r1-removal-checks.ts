import { test, expect, type Page, type Route } from '@playwright/test';
import type { TournamentMember, TournamentRemovalNotice } from '../src/app/core/api/types.gen';

type Harness = {
  stub(
    page: Page,
    options?: { theme?: 'dark' | 'light'; account?: number },
  ): Promise<{ members: TournamentMember[]; account: number }>;
  uuid(n: number): string;
};
const stamp = '2026-12-12T04:00:00.000Z';
const send = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

export function registerR1RemovalChecks({ stub, uuid }: Harness) {
  async function notices(page: Page, reason: TournamentRemovalNotice['reason']) {
    const item = {
      id: uuid(801),
      type: `participation_${reason}`,
      target: { kind: 'tournament', id: uuid(900), section: 'overview' },
      readAt: null,
      createdAt: stamp,
      updatedAt: stamp,
    };
    await page.route('**/api/v1/notifications**', (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith('/unread-count')) return send(route, { unreadCount: 1 });
      if (path.endsWith('/read')) return send(route, { ...item, readAt: stamp });
      return send(route, { items: [item], nextCursor: null });
    });
    await page.goto('/notificaciones');
    await page.getByRole('button', { name: /^Abrir:/ }).click();
  }
  for (const theme of ['dark', 'light'] as const) {
    for (const width of [320, 390, 768, 1440]) {
      test(`R1-BAJAS ${theme} ${width}: organizador, retirado, expulsado, descalificado y rival`, async ({
        page,
      }) => {
        const state = await stub(page, { theme });
        const queries: string[] = [];
        let response: TournamentRemovalNotice;
        await page.route('**/api/v1/tournaments/*/removal-notices/*', (route) => {
          queries.push(new URL(route.request().url()).pathname);
          return send(route, response);
        });
        for (const scenario of [
          'organizer',
          'withdrawn',
          'expelled',
          'disqualified',
          'opponent',
        ] as const) {
          state.account = scenario === 'organizer' ? 1 : 2;
          const reason =
            scenario === 'expelled' || scenario === 'disqualified' ? scenario : 'withdrawn';
          const target = state.members[state.account - 1]!;
          state.members[state.account - 1] = {
            ...target,
            status: scenario === 'organizer' || scenario === 'opponent' ? 'active' : reason,
            isParticipant: scenario === 'opponent',
            participationStatus: scenario === 'opponent' ? 'active' : reason,
          };
          response = {
            reason,
            audience: scenario === 'opponent' ? 'opponent' : 'self',
            explanation:
              reason === 'expelled' ? 'Explicación privada autorizada. '.repeat(12).trim() : null,
            createdAt: stamp,
          };
          await page.setViewportSize({ width, height: 900 });
          await notices(page, reason);
          const modal = page.locator('ion-modal.removal-notice-modal');
          await expect(modal).toBeVisible();
          await expect(modal.getByText('Tipo de baja', { exact: true })).toBeVisible();
          await expect(modal.getByRole('heading')).toHaveText(
            reason === 'withdrawn'
              ? 'Retirada del torneo'
              : reason === 'expelled'
                ? 'Expulsión del torneo'
                : 'Descalificación del torneo',
          );
          await expect(modal.locator('.removal-notice-explanation')).toHaveCount(
            response.explanation ? 1 : 0,
          );
          await expect(modal.getByText(/Solo el jugador afectado/)).toHaveCount(
            response.explanation ? 1 : 0,
          );
          await expect(modal.getByText(/No se registró una explicación/)).toHaveCount(0);
          if (scenario === 'opponent')
            await expect(
              modal.getByText('Un participante se retiró voluntariamente del torneo.'),
            ).toBeVisible();
          if (scenario === 'organizer') {
            await expect(
              modal.getByText('Te retiraste voluntariamente como jugador.'),
            ).toBeVisible();
            const box = await modal.locator('.removal-notice-panel').boundingBox();
            expect(box!.height).toBeLessThan(500);
          }
          if (scenario === 'organizer' || scenario === 'expelled') {
            await modal.evaluate(async (element) => {
              const roots = [
                element,
                ...Array.from(element.shadowRoot?.querySelectorAll('*') ?? []),
              ];
              await Promise.all(
                roots
                  .flatMap((root) => root.getAnimations({ subtree: true }))
                  .map((animation) => animation.finished.catch(() => {})),
              );
            });
            await page.screenshot({
              path: `../.local/r1-bajas-review/${process.cwd().split(/[\\/]/).at(-1)}/${theme}-${width}-${scenario}.png`,
            });
          }
          await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
          await page.setViewportSize({ width, height: 320 });
          const view = modal.getByRole('button', { name: 'Ver torneo', exact: true });
          await view.focus();
          await view.scrollIntoViewIfNeeded();
          await expect(view).toBeInViewport({ ratio: 1 });
          const close = modal.getByRole('button', { name: 'Cerrar', exact: true }).last();
          await close.focus();
          await close.scrollIntoViewIfNeeded();
          await expect(close).toBeInViewport({ ratio: 1 });
          await close.press('Enter');
          await expect(modal).not.toBeVisible();
        }
        expect(queries).toHaveLength(5);
        expect(
          queries.every(
            (path) => path === `/api/v1/tournaments/${uuid(900)}/removal-notices/${uuid(801)}`,
          ),
        ).toBe(true);
      });
    }
    test(`R1-BAJAS ${theme}: cerrar descarta una explicación privada tardía`, async ({ page }) => {
      await stub(page, { theme });
      let release!: () => void;
      const gate = new Promise<void>((resolve) => (release = resolve));
      await page.route('**/api/v1/tournaments/*/removal-notices/*', async (route) => {
        await gate;
        await send(route, {
          reason: 'expelled',
          audience: 'self',
          explanation: 'Texto privado tardío de prueba',
          createdAt: stamp,
        });
      });
      await notices(page, 'expelled');
      const modal = page.locator('ion-modal.removal-notice-modal');
      await expect(modal.getByRole('status')).toContainText('Consultando');
      await modal.getByRole('button', { name: 'Cerrar', exact: true }).last().click();
      await expect(modal).not.toBeVisible();
      const response = page.waitForResponse('**/removal-notices/*');
      release();
      await response;
      await expect(page.getByText('Texto privado tardío de prueba')).toHaveCount(0);
    });
    for (const [status, text] of [
      [0, 'No se pudo conectar'],
      [403, 'No tienes permiso'],
      [404, 'Este aviso ya no está disponible'],
      [503, 'El servidor no pudo consultar'],
    ] as const) {
      test(`R1-BAJAS ${theme}: error ${status} no inventa motivo privado`, async ({ page }) => {
        await stub(page, { theme });
        await page.route('**/api/v1/tournaments/*/removal-notices/*', (route) =>
          status === 0
            ? route.abort('failed')
            : send(
                route,
                {
                  error: {
                    code: status === 403 ? 'FORBIDDEN' : 'NOT_FOUND',
                    message: 'Prueba',
                    details: [],
                  },
                },
                status,
              ),
        );
        await notices(page, 'withdrawn');
        const modal = page.locator('ion-modal.removal-notice-modal');
        await expect(modal.getByRole('alert')).toContainText(text);
        await expect(modal.getByRole('heading')).toHaveText('Retirada del torneo');
        await expect(modal.getByText(/El motivo solo|Solo el jugador afectado/)).toHaveCount(0);
        await expect(modal.locator('.removal-notice-explanation')).toHaveCount(0);
      });
    }
  }
}
