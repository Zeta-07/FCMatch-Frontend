import { test, expect, type Locator, type Page } from '@playwright/test';
import type { MatchView, TournamentDetail } from '../src/app/core/api/types.gen';

type Scenario = { matches: MatchView[] };
type Harness = {
  stub: (
    page: Page,
    options: { theme?: 'dark' | 'light'; status?: TournamentDetail['status'] },
  ) => Promise<Scenario>;
  openTournament: (page: Page) => Promise<void>;
  segment: (target: Page | Locator, label: string) => Locator;
  uuid: (n: number) => string;
  match: (
    id: number,
    status: MatchView['status'],
    home: number,
    away: number,
    options?: { round?: number; mode?: 'league' | 'groups' | 'knockout' },
  ) => MatchView;
};

type IonicContent = HTMLElement & {
  getScrollElement(): Promise<HTMLElement>;
  scrollToPoint(x: number, y: number, duration: number): Promise<void>;
};

const screen = (page: Page) => page.locator('app-tournament-page:visible');
const section = (page: Page) => screen(page).locator('fc-matches-section');
const modal = (page: Page) => page.locator('ion-modal.match-filters-modal:visible');
const content = (page: Page) => screen(page).locator('ion-content');

async function scrollTop(target: Locator): Promise<number> {
  return target.evaluate(
    async (host) => (await (host as IonicContent).getScrollElement()).scrollTop,
  );
}

async function scrollDown(target: Locator): Promise<number> {
  await target.evaluate(async (host) => {
    const ionic = host as IonicContent;
    const scroll = await ionic.getScrollElement();
    await ionic.scrollToPoint(0, scroll.scrollHeight - scroll.clientHeight, 0);
  });
  await expect.poll(() => scrollTop(target)).toBeGreaterThan(0);
  return scrollTop(target);
}

async function restoredScroll(target: Locator, top: number) {
  await expect.poll(async () => Math.abs((await scrollTop(target)) - top)).toBeLessThanOrEqual(2);
}

async function choose(page: Page, label: string, option: string) {
  const select = modal(page).locator(`ion-select[label="${label}"]`);
  await expect(select).toHaveAttribute('interface', 'popover');
  await select.click();
  const popover = page.locator('ion-popover:visible');
  await expect(popover).toHaveCount(1);
  await popover.getByRole('radio', { name: option, exact: true }).click();
  await expect(popover).toHaveCount(0);
}

async function openFilters(page: Page) {
  await section(page)
    .getByRole('button', { name: /^Filtros(?:, \d+ criterios activos)?$/ })
    .click();
  await expect(
    modal(page).getByRole('dialog', { name: 'Filtros de partidos', exact: true }),
  ).toBeVisible();
  await expect(modal(page).getByRole('heading', { name: 'Filtros de partidos' })).toBeVisible();
  expect(
    await modal(page)
      .locator('.match-filters-panel')
      .evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);
  for (const action of ['Limpiar', 'Cancelar', 'Aplicar']) {
    const button = modal(page).getByRole('button', { name: action, exact: true });
    await expect(button).toBeInViewport();
    await expect
      .poll(async () => (await button.boundingBox())?.height ?? 0)
      .toBeGreaterThanOrEqual(44);
  }
}

async function closeFilters(page: Page, action: 'Aplicar' | 'Cancelar') {
  await modal(page).getByRole('button', { name: action, exact: true }).click();
  await expect(modal(page)).toHaveCount(0);
}

async function criteria(page: Page, count: number) {
  await expect(
    section(page).getByRole('button', {
      name: count ? `Filtros, ${count} criterios activos` : 'Filtros',
      exact: true,
    }),
  ).toBeVisible();
}

async function selected(page: Page, player: string, round: string) {
  await expect(modal(page).locator('ion-select[label="Jugador"]')).toHaveJSProperty(
    'value',
    player,
  );
  await expect(modal(page).locator('ion-select[label="Jornada o ronda"]')).toHaveJSProperty(
    'value',
    round,
  );
}

// Canonical harness, distributed like R1 to each client's e2e directory.
// All transport is synthetic; neither the demo API nor its database is used.
export function registerR3MatchFilterChecks({
  stub,
  openTournament,
  segment,
  uuid,
  match,
}: Harness) {
  const app = process.cwd().split(/[\\/]/).at(-1);
  const captureRoot = `../.local/r3-review/${app}`;

  async function prepare(page: Page, theme: 'dark' | 'light', longLists = false) {
    const state = await stub(page, { theme, status: 'in_progress' });
    // Seven pending matches for player 2: two UI pages, several rounds,
    // both home and away appearances, plus unrelated/status distractors.
    state.matches.push(
      match(1510, 'pending', 1, 3, { round: 1 }),
      ...Array.from({ length: 6 }, (_, index) =>
        match(1500 + index, 'pending', index % 2 ? index + 3 : 2, index % 2 ? 2 : index + 1, {
          round: index === 5 ? 1 : index + 2,
          mode: index === 5 ? 'knockout' : 'league',
        }),
      ),
    );
    if (longLists) {
      state.matches.push(
        ...Array.from({ length: 12 }, (_, index) =>
          match(1600 + index, 'pending', 2, index + 9, { round: index + 7 }),
        ),
      );
    }
    const pages = new Set<number>();
    // Force multiple API pages independently of the four-row presentation pager.
    await page.route('**/api/v1/tournaments/*/matches*', async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname !== `/api/v1/tournaments/${uuid(900)}/matches`) return route.fallback();
      const current = Number(url.searchParams.get('page') ?? 1);
      pages.add(current);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          page: current,
          limit: 3,
          total: state.matches.length,
          items: state.matches.slice((current - 1) * 3, current * 3),
        }),
      });
    });
    let profileReads = 0;
    // IdentityApi.publicProfile uses this UUID compatibility route (not /stats).
    await page.route(`**/api/v1/users/${uuid(4)}`, async (route) => {
      profileReads++;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          publicId: uuid(4),
          publicNumber: '12345004',
          username: 'Jugador 4',
          leagueName: null,
          avatar: null,
          statistics: null,
          history: [],
        }),
      });
    });
    await openTournament(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expect
      .poll(() => [...pages].sort((a, b) => a - b))
      .toEqual(
        Array.from({ length: Math.ceil(state.matches.length / 3) }, (_, index) => index + 1),
      );
    await segment(screen(page), 'Partidos').click();
    await expect(section(page).locator('.match-row')).toHaveCount(4);
    return { profileReads: () => profileReads };
  }

  for (const theme of ['dark', 'light'] as const) {
    for (const width of [320, 390, 768, 1440]) {
      if (width <= 390)
        test(`R3 listas extensas ${theme} ${width}: scroll nativo y selección conservada`, async ({
          page,
        }) => {
          await page.setViewportSize({ width, height: width === 320 ? 568 : 700 });
          await prepare(page, theme, true);
          await openFilters(page);
          for (const [label, option, value] of [
            ['Jugador', 'Jugador 20', uuid(20)],
            ['Jornada o ronda', 'Fase regular · Jornada 18', 'regular:18'],
          ]) {
            const select = modal(page).locator(`ion-select[label="${label}"]`);
            await select.click();
            const popover = page.locator('ion-popover.match-filter-options:visible');
            const list = popover.locator('[part="content"]');
            const scroll = popover.locator('ion-select-popover');
            await expect
              .poll(() =>
                list.evaluate((el) => {
                  const rect = el.getBoundingClientRect();
                  return (
                    rect.top >= -1 &&
                    rect.left >= -1 &&
                    rect.bottom <= window.innerHeight + 1 &&
                    rect.right <= window.innerWidth + 1
                  );
                }),
              )
              .toBe(true);
            await expect(popover.getByRole('radio')).toHaveCount(label === 'Jugador' ? 21 : 20);
            await expect
              .poll(() => list.evaluate((el) => el.clientHeight))
              .toBeLessThanOrEqual(304);
            expect(await scroll.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
            const firstRows = await popover.getByRole('radio').evaluateAll((rows) => {
              const bounds = rows[0]
                .closest('ion-popover')!
                .shadowRoot!.querySelector('[part="content"]')!
                .getBoundingClientRect();
              return rows.filter((row) => {
                const rect = row.getBoundingClientRect();
                return rect.top >= bounds.top && rect.bottom <= bounds.bottom;
              }).length;
            });
            expect(firstRows).toBeGreaterThanOrEqual(5);
            expect(firstRows).toBeLessThanOrEqual(6);
            await page.screenshot({
              path: `${captureRoot}/${theme}/${width}/options-${label === 'Jugador' ? 'players' : 'rounds'}.png`,
              animations: 'disabled',
            });
            const target = popover.getByRole('radio', { name: option, exact: true });
            await expect(target).not.toBeInViewport();
            await target.scrollIntoViewIfNeeded();
            await expect.poll(() => scroll.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
            await target.click();
            await expect(popover).toHaveCount(0);
            await expect(select).toHaveJSProperty('value', value);
            // Escape cancels the native overlay without replacing the chosen value.
            await select.click();
            await expect(popover.getByRole('radio', { name: option, exact: true })).toBeChecked();
            await page.keyboard.press('Escape');
            await expect(popover).toHaveCount(0);
            await expect(select).toHaveJSProperty('value', value);
          }
          await closeFilters(page, 'Aplicar');
          await criteria(page, 2);
          await expect(section(page).locator('.match-row')).toHaveCount(1);
          await expect(section(page).locator('.match-row')).toContainText('Jugador 20');
          await expect(section(page).locator('.match-row')).toContainText('Jornada 18');
          await openFilters(page);
          await selected(page, uuid(20), 'regular:18');
          await closeFilters(page, 'Cancelar');
        });

      test(`R3 ${theme} ${width}: filtros aplicados, borrador cancelable y limpieza explícita`, async ({
        page,
      }) => {
        test.setTimeout(90_000);
        await page.setViewportSize({ width, height: 600 });
        await prepare(page, theme);
        await segment(section(page), 'Por jugar').click();
        const status = section(page).locator('ion-segment[aria-label="Filtrar partidos"]');
        await expect(status).toHaveJSProperty('value', 'pending');

        await openFilters(page);
        await choose(page, 'Jugador', 'Jugador 2');
        await choose(page, 'Jornada o ronda', 'Fase regular · Jornada 1');
        await selected(page, uuid(2), 'regular:1');
        await page.screenshot({ path: `${captureRoot}/${theme}/${width}/filters-draft.png` });
        await closeFilters(page, 'Cancelar');
        await criteria(page, 0);
        await expect(section(page).locator('.match-row')).toHaveCount(4);

        await openFilters(page);
        await selected(page, '', '');
        await choose(page, 'Jugador', 'Jugador 2');
        await choose(page, 'Jornada o ronda', 'Fase regular · Jornada 1');
        await closeFilters(page, 'Aplicar');
        await criteria(page, 2);
        await expect(section(page).locator('.match-row')).toHaveCount(1);
        await expect(section(page).locator('.match-row')).toContainText('Jugador 7');
        await expect(status).toHaveJSProperty('value', 'pending');

        await page.screenshot({ path: `${captureRoot}/${theme}/${width}/filters-applied.png` });
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          ),
        ).toBeLessThanOrEqual(1);

        await openFilters(page);
        await modal(page).getByRole('button', { name: 'Limpiar', exact: true }).click();
        await page.keyboard.press('Escape');
        await expect(modal(page)).toHaveCount(0);
        await criteria(page, 2);

        // Same round number, different phase: never merge regular:1 and knockout:1.
        await openFilters(page);
        await choose(page, 'Jornada o ronda', 'Eliminatorias · Semifinal');
        await selected(page, uuid(2), 'knockout:1');
        await closeFilters(page, 'Aplicar');
        await criteria(page, 2);
        await expect(section(page).locator('.match-row')).toHaveCount(1);
        await expect(section(page).locator('.match-row')).toContainText('Jugador 8');
        await expect(section(page).locator('.match-row')).not.toContainText('Jugador 7');

        await openFilters(page);
        await selected(page, uuid(2), 'knockout:1');
        await modal(page).getByRole('button', { name: 'Limpiar', exact: true }).click();
        await selected(page, '', '');
        await expect(modal(page)).toBeVisible();
        await closeFilters(page, 'Cancelar');
        await criteria(page, 2);
        await expect(section(page).locator('.match-row')).toHaveCount(1);
        await openFilters(page);
        await selected(page, uuid(2), 'knockout:1');
        await modal(page).getByRole('button', { name: 'Limpiar', exact: true }).click();
        await closeFilters(page, 'Aplicar');
        await criteria(page, 0);
        await expect(status).toHaveJSProperty('value', 'pending');
        await expect(section(page).locator('.match-row')).toHaveCount(4);
        await expect(section(page).locator('.pager-page')).toHaveText('1 / 2');
        await page.screenshot({ path: `${captureRoot}/${theme}/${width}/filters-cleared.png` });
      });

      test(`R3 ${theme} ${width}: conserva filtro, página y scroll al volver de partido y perfil`, async ({
        page,
      }) => {
        test.setTimeout(90_000);
        await page.setViewportSize({ width, height: 600 });
        const fixture = await prepare(page, theme);
        await segment(section(page), 'Por jugar').click();
        await openFilters(page);
        await choose(page, 'Jugador', 'Jugador 2');
        await closeFilters(page, 'Aplicar');
        await criteria(page, 1);
        await section(page).getByRole('button', { name: 'Página siguiente', exact: true }).click();
        await expect(section(page).locator('.pager-page')).toHaveText('2 / 2');
        const rows = section(page).locator('.match-row');
        await expect(rows).toHaveCount(3);
        const labels = await rows.evaluateAll((items) =>
          items.map((item) => item.getAttribute('aria-label')),
        );
        for (const label of labels) expect(label).toContain('Jugador 2');
        await rows.last().scrollIntoViewIfNeeded();
        const matchScroll = await scrollDown(content(page));
        await page.screenshot({ path: `${captureRoot}/${theme}/${width}/matches-page-2.png` });
        await rows.last().click();
        await expect(page).toHaveURL(/\/partidos\//);
        const detail = page.locator('app-match-detail-page:visible');
        await expect(detail).toHaveCount(1);
        // Mobile uses an Ionic button; Web exposes the same destination as a link.
        await detail
          .locator('ion-header')
          .getByRole('button', { name: /Volver/ })
          .or(detail.getByRole('link', { name: 'Volver', exact: true }))
          .click();
        await expect(page).toHaveURL(new RegExp(`/torneos/${uuid(900)}\\?ver=partidos$`));
        await restoredScroll(content(page), matchScroll);
        await expect(section(page).locator('.pager-page')).toHaveText('2 / 2');
        await expect(rows).toHaveCount(3);
        expect(
          await rows.evaluateAll((items) => items.map((item) => item.getAttribute('aria-label'))),
        ).toEqual(labels);

        await segment(screen(page), 'Jugadores').click();
        await expect.poll(() => scrollTop(content(page))).toBe(0);
        const actions = screen(page).getByRole('button', {
          name: 'Acciones para Jugador 4',
          exact: true,
        });
        await scrollDown(content(page));
        await actions.scrollIntoViewIfNeeded();
        const playersScroll = await scrollTop(content(page));
        expect(playersScroll).toBeGreaterThan(0);
        await actions.click();
        await page.getByRole('button', { name: 'Ver perfil', exact: true }).click();
        await expect(page).toHaveURL(new RegExp(`/usuarios/${uuid(4)}$`));
        const profile = page.locator('app-profile-page:visible');
        await expect(profile.getByText('Jugador 4', { exact: true })).toBeVisible();
        expect(fixture.profileReads()).toBeGreaterThan(0);
        await profile
          .locator('ion-header')
          .getByRole('button', { name: 'Volver', exact: true })
          .click();
        await expect(page).toHaveURL(new RegExp(`/torneos/${uuid(900)}\\?ver=jugadores$`));
        await restoredScroll(content(page), playersScroll);
        await segment(screen(page), 'Partidos').click();
        await expect(section(page).locator('.pager-page')).toHaveText('2 / 2');
        await expect(rows).toHaveCount(3);
        expect(
          await rows.evaluateAll((items) => items.map((item) => item.getAttribute('aria-label'))),
        ).toEqual(labels);
        await expect(
          section(page).locator('ion-segment[aria-label="Filtrar partidos"]'),
        ).toHaveJSProperty('value', 'pending');
        await openFilters(page);
        await selected(page, uuid(2), '');
        await page.screenshot({ path: `${captureRoot}/${theme}/${width}/filters-restored.png` });
        await closeFilters(page, 'Cancelar');
      });
    }
  }
}
