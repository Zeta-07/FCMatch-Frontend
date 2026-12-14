import { test, expect, type Page } from '@playwright/test';

type Harness = {
  stub: (
    page: Page,
    options: { mode?: 'knockout'; status?: 'open'; theme?: 'dark' | 'light' },
  ) => Promise<{ calls: { path: string; method: string }[] }>;
  uuid: (n: number) => string;
};

// Synthetic regression for deferred dialogue + dynamically imported toast.
// Covers first load, cancel/reopen and confirm on both clients; no demo writes.
export function registerR4LazyUiChecks({ stub, uuid }: Harness) {
  for (const theme of ['dark', 'light'] as const) {
    test(`R4 ${theme}: diálogo diferido cancela, reabre y confirma; toast se presenta`, async ({
      page,
    }) => {
      const state = await stub(page, { mode: 'knockout', status: 'open', theme });
      await page.goto(`/torneos/${uuid(900)}/iniciar`);
      await expect(page.locator('app-tournament-start-page:visible')).toHaveCount(1);
      const start = page.getByRole('button', { name: 'Comenzar torneo', exact: true });
      const dialog = page.getByRole('alertdialog', { name: 'Comenzar el torneo' });
      const started = () =>
        state.calls.some((call) => call.path.endsWith('/start') && call.method === 'POST');

      // First opening must render the previously lazy component.
      await start.click();
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole('button', { name: 'Volver', exact: true })).toBeVisible();
      await dialog.getByRole('button', { name: 'Volver', exact: true }).click();
      await expect(dialog).toHaveCount(0);
      expect(started()).toBe(false);

      // Reopen after cancellation and confirm the action.
      await start.click();
      await expect(dialog).toBeVisible();
      await dialog.getByRole('button', { name: 'Comenzar torneo', exact: true }).click();
      await expect.poll(started).toBe(true);
      const toast = page.locator('ion-toast').getByText('Torneo iniciado', { exact: true });
      await expect(toast).toBeVisible();
    });
  }
}
