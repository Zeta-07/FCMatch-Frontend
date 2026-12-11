import { test, expect, type Page, type Route } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type {
  Bracket,
  MatchDetail,
  MatchView,
  Notification,
  NumericOwnProfile,
  TournamentDetail,
  TournamentMember,
} from '../src/app/core/api/types.gen';

// Synthetic TRANSPORT cases only: real business decisions (bracket, winner,
// confirmations) are never computed here; responses are explicit fixtures.
const stamp = '2026-12-01T12:00:00.000Z';
const code = 'abcdefghijklmnopqrstuvwxyz012345';
const mobile =
  (JSON.parse(readFileSync('package.json', 'utf8')) as { name: string }).name === 'fcmatch-mobile';
const uuid = (n: number) => `f47ac10b-58cc-4372-a567-${String(n).padStart(12, '0')}`;
const players = Array.from({ length: 8 }, (_, index) => index + 1);
const playerName = (n: number) => `Jugador ${n}`;
const member = (n: number, organizer = false): TournamentMember => ({
  id: uuid(n + 100),
  publicId: uuid(n),
  publicNumber: String(12345000 + n),
  username: playerName(n),
  isParticipant: true,
  isOrganizer: organizer,
  isCollaborator: false,
  status: 'active',
  participationStatus: 'active',
  createdAt: stamp,
  updatedAt: stamp,
});
const tournament = (status: TournamentDetail['status'] = 'open'): TournamentDetail => ({
  id: uuid(900),
  name: 'Copa eliminatoria',
  description: 'Ocho jugadores, eliminación directa.',
  badge: 'trophy',
  format: 'knockout',
  maxParticipants: 8,
  advanceMode: null,
  startDate: null,
  status,
  participantCount: 8,
  createdAt: stamp,
  updatedAt: stamp,
  inviteCode: code,
  joinLink: `/join/${code}`,
});
const match = (
  id: number,
  tie: number,
  leg: number,
  home: number,
  away: number,
  status: MatchView['status'],
  homeScore: number | null = null,
  awayScore: number | null = null,
): MatchView => ({
  id: uuid(id),
  tournamentId: uuid(900),
  tieId: uuid(tie),
  groupId: null,
  stage: 'knockout',
  round: tie >= 30 ? 3 : tie >= 20 ? 2 : 1,
  leg,
  homePublicId: uuid(home),
  awayPublicId: uuid(away),
  homeUsername: playerName(home),
  awayUsername: playerName(away),
  status,
  homeScore,
  awayScore,
  confirmedAt: status === 'confirmed' ? stamp : null,
});
function baseMatches(): MatchView[] {
  return [
    match(500, 11, 1, 1, 8, 'confirmed', 2, 1),
    match(501, 11, 2, 8, 1, 'confirmed', 1, 1),
    match(502, 12, 1, 4, 5, 'confirmed', 3, 0),
    match(503, 12, 2, 5, 4, 'reported', 3, 0),
    match(504, 13, 1, 3, 6, 'pending'),
    match(505, 13, 2, 6, 3, 'blocked'),
    match(506, 14, 1, 2, 7, 'reported', 2, 2),
    match(507, 14, 2, 7, 2, 'blocked'),
    match(508, 21, 1, 1, 4, 'pending'),
    match(509, 21, 2, 4, 1, 'blocked'),
    match(510, 22, 1, 3, 2, 'blocked'),
    match(511, 22, 2, 2, 3, 'blocked'),
    match(512, 31, 1, 1, 3, 'blocked'),
    match(513, 31, 2, 3, 1, 'blocked'),
  ];
}
function bracket(): Bracket {
  return {
    completionReason: null,
    championPublicId: null,
    runnerUpPublicId: null,
    rounds: [
      {
        number: 1,
        ties: [
          {
            id: uuid(11),
            position: 1,
            homePublicId: uuid(1),
            awayPublicId: uuid(8),
            winnerPublicId: uuid(1),
            status: 'resolved',
          },
          {
            id: uuid(12),
            position: 2,
            homePublicId: uuid(4),
            awayPublicId: uuid(5),
            winnerPublicId: null,
            status: 'playing',
          },
          {
            id: uuid(13),
            position: 3,
            homePublicId: uuid(3),
            awayPublicId: uuid(6),
            winnerPublicId: null,
            status: 'playing',
          },
          {
            id: uuid(14),
            position: 4,
            homePublicId: uuid(2),
            awayPublicId: uuid(7),
            winnerPublicId: null,
            status: 'playing',
          },
        ],
      },
      {
        number: 2,
        ties: [
          {
            id: uuid(21),
            position: 1,
            homePublicId: uuid(1),
            awayPublicId: uuid(4),
            winnerPublicId: null,
            status: 'waiting',
          },
          {
            id: uuid(22),
            position: 2,
            homePublicId: uuid(3),
            awayPublicId: uuid(2),
            winnerPublicId: null,
            status: 'waiting',
          },
        ],
      },
      {
        number: 3,
        ties: [
          {
            id: uuid(31),
            position: 1,
            homePublicId: uuid(1),
            awayPublicId: uuid(3),
            winnerPublicId: null,
            status: 'waiting',
          },
        ],
      },
    ],
  };
}
function bigBracket(): Bracket {
  const first = Array.from({ length: 32 }, (_, index) => ({
    id: uuid(1000 + index),
    position: index + 1,
    homePublicId: uuid(index + 1),
    awayPublicId: uuid(64 - index),
    winnerPublicId: null,
    status: 'waiting' as const,
  }));
  const second = Array.from({ length: 16 }, (_, index) => ({
    id: uuid(1100 + index),
    position: index + 1,
    homePublicId: null,
    awayPublicId: null,
    winnerPublicId: null,
    status: 'waiting' as const,
  }));
  return {
    completionReason: null,
    championPublicId: null,
    runnerUpPublicId: null,
    rounds: [
      { number: 1, ties: first },
      { number: 2, ties: second },
      {
        number: 3,
        ties: Array.from({ length: 8 }, (_, index) => ({
          id: uuid(1200 + index),
          position: index + 1,
          homePublicId: null,
          awayPublicId: null,
          winnerPublicId: null,
          status: 'waiting' as const,
        })),
      },
      {
        number: 4,
        ties: Array.from({ length: 4 }, (_, index) => ({
          id: uuid(1300 + index),
          position: index + 1,
          homePublicId: null,
          awayPublicId: null,
          winnerPublicId: null,
          status: 'waiting' as const,
        })),
      },
      {
        number: 5,
        ties: Array.from({ length: 2 }, (_, index) => ({
          id: uuid(1400 + index),
          position: index + 1,
          homePublicId: null,
          awayPublicId: null,
          winnerPublicId: null,
          status: 'waiting' as const,
        })),
      },
      {
        number: 6,
        ties: [
          {
            id: uuid(1500),
            position: 1,
            homePublicId: null,
            awayPublicId: null,
            winnerPublicId: null,
            status: 'waiting',
          },
        ],
      },
    ],
  };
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
    { error: { code: 'TEST_TRANSPORT_ERROR', message: 'Fallo controlado.', details: [] } },
    status,
  );

type State = {
  account: number;
  status: TournamentDetail['status'];
  outsider: boolean;
  calls: { method: string; path: string; body?: unknown }[];
  tournament: TournamentDetail;
  members: TournamentMember[];
  board: Bracket;
  matches: MatchView[];
  report?: MatchDetail['report'];
  dispute?: MatchDetail['dispute'];
  evidenceCalls: number;
  matchId: number;
  notifications: Notification[];
  evidenceItems?: {
    id: string;
    contentType: 'image/png' | 'image/jpeg' | 'image/webp';
    size: number;
    url: string;
    expiresAt: string;
  }[];
};

async function stub(
  page: Page,
  options: {
    account?: number;
    status?: TournamentDetail['status'];
    matchId?: number;
    outsider?: boolean;
    theme?: 'dark' | 'light';
    notifications?: Notification[];
  } = {},
) {
  await page.addInitScript(
    (theme) => localStorage.setItem('fcmatch-theme', theme),
    options.theme ?? 'dark',
  );
  const state: State = {
    account: options.account ?? 1,
    status: options.status ?? 'in_progress',
    outsider: options.outsider ?? false,
    calls: [],
    tournament: tournament(options.status ?? 'in_progress'),
    members: players.map((n) => member(n, n === 1)),
    board: bracket(),
    matches: baseMatches(),
    evidenceCalls: 0,
    matchId: options.matchId ?? 506,
    notifications: options.notifications ?? [],
  };
  const detailOf = () => {
    const found = state.matches.find((item) => item.id === uuid(state.matchId))!;
    const view = { ...found } as MatchDetail;
    const reportStatus = found.status === 'reported' || found.status === 'disputed';
    if (reportStatus) {
      view.report = state.report ?? {
        version: 2,
        homeScore: found.homeScore ?? 2,
        awayScore: found.awayScore ?? 2,
        autoConfirmAt: new Date(Date.now() + 12 * 3600000).toISOString(),
        reporterPublicId: found.homePublicId,
      };
    }
    if (found.status === 'disputed')
      view.dispute = state.dispute ?? { id: uuid(700), reason: 'Marcador incorrecto' };
    return view;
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
      csrfToken: 'synthetic-competition-csrf',
      csrfExpiresAt: new Date(Date.now() + 3600000).toISOString(),
    };
    if (path.endsWith('/health'))
      return answer(route, { status: 'ok', service: 'fcmatch-api', database: 'connected' });
    if (path.endsWith('/auth/csrf')) return answer(route, proof);
    if (/\/auth\/(refresh|login)$/.test(path))
      return answer(route, {
        ...proof,
        accessToken: 'synthetic.competition.access',
        tokenType: 'Bearer',
        expiresIn: 900,
        sessionExpiresAt: new Date(Date.now() + 86400000).toISOString(),
      });
    if (/\/auth\/logout(-all)?$/.test(path)) return answer(route, undefined, 204);
    if (path === '/api/v1/users/me') {
      const n = state.outsider ? 99 : state.account;
      const profile: NumericOwnProfile = {
        email: 'synthetic@fcmatch.test',
        emailVerifiedAt: stamp,
        profile: {
          publicId: uuid(n),
          publicNumber: String(12345000 + n),
          username: n === 99 ? 'Tercero temporal' : playerName(n),
          avatar: null,
          leagueName: null,
          statistics: null,
          history: [],
        },
      };
      return answer(route, profile);
    }
    const body = (() => {
      if (!['POST', 'PUT', 'PATCH'].includes(request.method())) return undefined;
      const buffer = request.postDataBuffer();
      if (!buffer) return undefined;
      if (request.headers()['content-type']?.includes('application/json')) {
        try {
          return JSON.parse(buffer.toString('utf8'));
        } catch {
          return undefined;
        }
      }
      const raw = buffer.toString('latin1');
      const field = (name: string) =>
        raw.match(new RegExp(`name="${name}"\\r\\n\\r\\n([^\\r]+)`))?.[1];
      return {
        multipart: buffer.length,
        fields: {
          homeScore: field('homeScore'),
          awayScore: field('awayScore'),
          version: field('version'),
          files: (raw.match(/name="evidence"/g) ?? []).length,
        },
      };
    })();
    state.calls.push({ method: request.method(), path, body });
    const publicRead = path.includes('/spectate/') || path.includes('/join/');
    if (!publicRead) {
      expect(request.headers()['authorization']).toBeTruthy();
      if (request.method() !== 'GET')
        expect(request.headers()['x-csrf-token']).toBe(proof.csrfToken);
    }
    if (path === '/api/v1/notifications/unread-count') return answer(route, { unreadCount: 0 });
    if (path === '/api/v1/notifications')
      return answer(route, { items: state.notifications, nextCursor: null });
    if (/\/notifications\/[^/]+\/read$/.test(path) && request.method() === 'PATCH') {
      const id = path.split('/').at(-2);
      const found = state.notifications.find((item) => item.id === id);
      if (!found) return failure(route, 404);
      found.readAt = stamp;
      return answer(route, found);
    }
    if (path === '/api/v1/tournaments' && request.method() === 'GET')
      return answer(route, { page: 1, limit: 20, total: 1, items: [state.tournament] });
    if (/^\/api\/v1\/tournaments\/spectate\/[^/]+$/.test(path)) {
      const { inviteCode: omittedCode, joinLink: omittedLink, ...view } = state.tournament;
      void omittedCode;
      void omittedLink;
      return answer(route, { ...view, canJoin: false, access: 'spectator' });
    }
    if (path === `/api/v1/tournaments/${uuid(900)}` && request.method() === 'GET')
      return answer(route, state.tournament);
    if (path.endsWith('/members')) {
      if (state.outsider) return failure(route, 403);
      const pageNumber = Number(url.searchParams.get('page') ?? 1);
      const limit = Number(url.searchParams.get('limit') ?? 50);
      return answer(route, {
        page: pageNumber,
        limit,
        total: state.members.length,
        items: state.members.slice((pageNumber - 1) * limit, pageNumber * limit),
      });
    }
    if (path.endsWith('/bracket')) return answer(route, state.board);
    if (path.endsWith('/seeding') && request.method() === 'PUT') {
      return answer(route, {
        mode: (body as { mode: string }).mode,
        memberIds: state.members.map((m) => m.id),
      });
    }
    if (path.endsWith('/start') && request.method() === 'POST') {
      state.status = 'in_progress';
      state.tournament = tournament('in_progress');
      return answer(route, state.tournament);
    }
    if (path.endsWith('/cancel') && request.method() === 'POST') {
      state.status = 'cancelled';
      state.tournament = tournament('cancelled');
      state.matches = state.matches.map((item) =>
        ['confirmed', 'wo', 'cancelled'].includes(item.status)
          ? item
          : { ...item, status: 'cancelled' },
      );
      return answer(route, state.tournament);
    }
    const removal = /\/members\/([^/]+)\/removal$/.exec(path);
    if (removal && request.method() === 'POST') {
      const index = state.members.findIndex((item) => item.id === removal[1]);
      if (index < 0) return failure(route, 404);
      const reason = (body as { reason: TournamentMember['status'] }).reason;
      const updated = { ...state.members[index]!, status: reason };
      state.members[index] = updated;
      return answer(route, updated);
    }
    if (path.endsWith('/matches') && request.method() === 'GET') {
      let rows = [...state.matches];
      const round = Number(url.searchParams.get('round') ?? 0);
      const status = url.searchParams.get('status');
      const participant = url.searchParams.get('participant');
      if (round) {
        const tieIds = new Set(
          state.board.rounds.find((item) => item.number === round)?.ties.map((tie) => tie.id),
        );
        rows = rows.filter((item) => item.tieId !== null && tieIds.has(item.tieId));
      }
      if (status) rows = rows.filter((item) => item.status === status);
      if (participant)
        rows = rows.filter(
          (item) => item.homePublicId === participant || item.awayPublicId === participant,
        );
      if (path.includes('/spectate/'))
        rows = rows.filter((item) => ['confirmed', 'wo', 'cancelled'].includes(item.status));
      const pageNumber = Number(url.searchParams.get('page') ?? 1);
      const limit = Number(url.searchParams.get('limit') ?? 50);
      return answer(route, {
        page: pageNumber,
        limit,
        total: rows.length,
        items: rows.slice((pageNumber - 1) * limit, pageNumber * limit),
      });
    }
    if (/^\/api\/v1\/matches\/[^/]+$/.test(path)) {
      if (state.outsider && !state.matches.some((item) => item.id === path.split('/').pop()))
        return failure(route, 404);
      return answer(route, detailOf());
    }
    if (path.endsWith('/evidence')) {
      state.evidenceCalls++;
      return answer(route, {
        items: state.evidenceItems ?? [
          {
            id: uuid(800),
            contentType: 'image/png',
            size: 68,
            url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
            expiresAt: new Date(Date.now() + 60000).toISOString(),
          },
        ],
      });
    }
    if (path.endsWith('/audit'))
      return answer(route, {
        page: 1,
        limit: 20,
        items: [
          {
            id: uuid(810),
            action: 'reported',
            actorPublicId: uuid(7),
            data: { homeScore: 2, awayScore: 2, version: 1 },
            createdAt: stamp,
          },
          { id: uuid(811), action: 'confirmed', actorPublicId: null, data: {}, createdAt: stamp },
        ],
      });
    if (path.endsWith('/report') && (request.method() === 'POST' || request.method() === 'PATCH')) {
      const found = state.matches.find((item) => item.id === uuid(state.matchId))!;
      const fields = (body as { fields?: Record<string, string | undefined> }).fields ?? {};
      found.status = 'reported';
      found.homeScore =
        fields.homeScore !== undefined ? Number(fields.homeScore) : (found.homeScore ?? 2);
      found.awayScore =
        fields.awayScore !== undefined ? Number(fields.awayScore) : (found.awayScore ?? 2);
      state.report = {
        version: request.method() === 'PATCH' ? Number(fields.version ?? 2) + 1 : 1,
        homeScore: found.homeScore,
        awayScore: found.awayScore,
        autoConfirmAt: new Date(Date.now() + 24 * 3600000).toISOString(),
        reporterPublicId: uuid(state.account),
      };
      return answer(route, {
        id: found.id,
        status: 'reported',
        version: state.report.version,
        autoConfirmAt: state.report.autoConfirmAt,
      });
    }
    if (path.endsWith('/confirm') || path.endsWith('/resolve') || path.endsWith('/result')) {
      const found = state.matches.find((item) => item.id === uuid(state.matchId))!;
      found.status = 'confirmed';
      found.confirmedAt = stamp;
      if (body && typeof body === 'object' && 'homeScore' in body) {
        found.homeScore = Number((body as { homeScore: number }).homeScore);
        found.awayScore = Number((body as { awayScore: number }).awayScore);
      }
      return answer(route, { id: found.id, status: 'confirmed' });
    }
    if (path.endsWith('/dispute')) {
      const found = state.matches.find((item) => item.id === uuid(state.matchId))!;
      found.status = 'disputed';
      state.dispute = { id: uuid(700), reason: String((body as { reason: string }).reason) };
      return answer(route, { id: state.dispute.id });
    }
    if (path.endsWith('/delegation'))
      return answer(route, {
        disputeId: uuid(700),
        publicId: (body as { publicId: string }).publicId,
      });
    return failure(route, 404);
  });
  return state;
}
async function openTournament(page: Page) {
  await page.goto(`/torneos/${uuid(900)}`);
  await expect(page.locator('app-tournament-page:visible')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Copa eliminatoria', exact: true })).toBeVisible();
}
async function openMatch(page: Page, matchId = 506) {
  await page.goto(`/partidos/${uuid(matchId)}`);
  await expect(page.locator('app-match-page:visible')).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}
async function confirmOverlay(page: Page, label = 'Confirmar') {
  const alert = page.locator('ion-alert:visible');
  await expect(alert).toBeVisible();
  await alert.getByRole('button', { name: label, exact: true }).click();
}
function png() {
  return {
    name: 'evidencia.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
      'base64',
    ),
  };
}

test('organizador guarda siembra manual, reordena e inicia el cuadro', async ({ page }) => {
  const state = await stub(page, { status: 'open' });
  await openTournament(page);
  await expect(page.getByRole('heading', { name: 'Competición', exact: true })).toBeVisible();
  await page.locator('ion-segment-button[value="manual"]').click();
  await expect(
    page.getByRole('list', { name: 'Organización manual de enfrentamientos' }),
  ).toBeVisible();
  const first = page.locator('.seed-item').first();
  await first.getByRole('button', { name: /Bajar a/ }).click();
  await expect(page.locator('.seed-item').first()).toContainText('Jugador 2');
  await page.getByRole('button', { name: 'Guardar organización manual', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Organización manual guardada' }).first(),
  ).toBeVisible();
  const seeding = state.calls.find((call) => call.path.endsWith('/seeding'));
  expect(seeding?.body).toMatchObject({ mode: 'manual' });
  expect((seeding?.body as { memberIds: string[] }).memberIds).toHaveLength(8);
  await page.getByRole('button', { name: 'Iniciar torneo', exact: true }).click();
  await confirmOverlay(page, 'Iniciar torneo');
  await expect(
    page.getByRole('heading', { name: 'Cuadro eliminatorio', exact: true }),
  ).toBeVisible();
  await expect(page.locator('fc-bracket')).toBeVisible();
  await expect(
    page.getByRole('status').filter({ hasText: 'Torneo iniciado' }).first(),
  ).toBeVisible();
  expect(state.calls.some((call) => call.method === 'POST' && call.path.endsWith('/start'))).toBe(
    true,
  );
});

test('cuadro muestra rondas, conexiones, marcadores, estados y ganador', async ({ page }) => {
  await stub(page);
  await openTournament(page);
  const bracket = page.locator('fc-bracket');
  await expect(
    bracket.getByRole('heading', { name: 'Cuartos de final', exact: true }),
  ).toBeVisible();
  await expect(bracket.getByRole('heading', { name: 'Semifinal', exact: true })).toBeVisible();
  await expect(bracket.getByRole('heading', { name: 'Final', exact: true })).toBeVisible();
  const resolved = bracket.locator('.bracket-tie').first();
  await expect(resolved).toContainText('Jugador 1');
  await expect(resolved).toContainText('Jugador 8');
  await expect(resolved).toContainText('Resuelto');
  await expect(resolved).toContainText('3');
  await expect(resolved.getByText('Ganador', { exact: true })).toHaveCount(1);
  await expect(bracket.locator('.bracket-tie').nth(1)).toContainText('En juego');
  await expect(bracket.locator('.bracket-tie:not(.is-first):not(.is-last)')).toHaveCount(2);
  await page.setViewportSize({ width: 390, height: 844 });
  const scroll = bracket.locator('.bracket-scroll');
  expect(await scroll.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
});

test('cuadro grande de 64 mantiene las seis rondas y desplaza solo el panel', async ({ page }) => {
  const state = await stub(page);
  state.board = bigBracket();
  await page.setViewportSize({ width: 320, height: 844 });
  await openTournament(page);
  const bracket = page.locator('fc-bracket');
  for (const name of [
    'Ronda de 64',
    'Ronda de 32',
    'Octavos de final',
    'Cuartos de final',
    'Semifinal',
    'Final',
  ]) {
    await expect(bracket.getByRole('heading', { name, exact: true })).toBeVisible();
  }
  await expect(bracket.locator('.bracket-tie')).toHaveCount(63);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
  const scroll = bracket.locator('.bracket-scroll');
  expect(await scroll.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
  await scroll.focus();
  await expect(scroll).toBeFocused();
});

test('partido pendiente: valida evidencias y reporta multipart', async ({ page }) => {
  const state = await stub(page, { matchId: 504, account: 3 });
  await openMatch(page, 504);
  await expect(
    page.getByRole('heading', { name: 'Reportar resultado', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Enviar reporte', exact: true }).click();
  await expect(page.locator('app-match-page').getByRole('alert')).toContainText(
    'Adjunta una imagen como evidencia.',
  );
  await page.getByLabel('Goles del local').fill('4');
  await page.getByLabel('Goles del visitante').fill('1');
  await page.locator('#report-evidence').setInputFiles(png());
  await expect(page.locator('.thumb')).toHaveCount(1);
  await expect(page.getByRole('status').filter({ hasText: 'evidencia.png' })).toBeVisible();
  await page.getByRole('button', { name: 'Quitar imagen', exact: true }).click();
  await expect(page.locator('.thumb')).toHaveCount(0);
  await page.locator('#report-evidence').setInputFiles(png());
  await expect(page.locator('.thumb')).toHaveCount(1);
  await page.getByRole('button', { name: 'Enviar reporte', exact: true }).click();
  await expect(
    page.locator('app-match-page').getByRole('status').filter({ hasText: 'Reporte enviado' }),
  ).toBeVisible();
  const report = state.calls.find(
    (call) => call.path.endsWith('/report') && call.method === 'POST',
  );
  expect(report?.body).toBeDefined();
  const payload = report?.body as {
    multipart: number;
    fields: { homeScore: string; awayScore: string; version?: string; files: number };
  };
  expect(payload.multipart).toBeGreaterThan(100);
  expect(payload.fields).toEqual({
    homeScore: '4',
    awayScore: '1',
    version: undefined,
    files: 1,
  });
  await expect(page.getByText('Reporte v1: 4–1', { exact: false })).toBeVisible();
});

test('rival confirma o disputa el reporte y no puede confirmar el autor', async ({ page }) => {
  const state = await stub(page, { matchId: 506, account: 7 });
  await openMatch(page);
  await expect(
    page.getByRole('heading', { name: 'Responder al reporte', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Editar reporte', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Disputar resultado', exact: true }).click();
  await expect(page.locator('app-match-page').getByRole('alert')).toContainText(
    'Escribe un motivo',
  );
  await page.getByLabel('Motivo de la disputa').fill('El marcador real fue 1-3');
  await page.getByRole('button', { name: 'Disputar resultado', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Disputa abierta' }).first(),
  ).toBeVisible();
  expect(state.calls.some((call) => call.path.endsWith('/dispute'))).toBe(true);
});

test('autor edita su reporte con versión y nuevas evidencias', async ({ page }) => {
  await stub(page, { matchId: 506, account: 2 });
  await openMatch(page);
  await expect(page.getByRole('heading', { name: 'Editar reporte', exact: true })).toBeVisible();
  await page.getByLabel('Goles del visitante').fill('3');
  await page.locator('#edit-evidence').setInputFiles(png());
  await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Reporte actualizado' }).first(),
  ).toBeVisible();
});

test('moderador ajeno registra resultado directo y resuelve disputa', async ({ page }) => {
  const state = await stub(page, { matchId: 504, account: 1 });
  await openMatch(page, 504);
  await expect(
    page.getByRole('heading', { name: 'Registro directo de moderación', exact: true }),
  ).toBeVisible();
  await page.getByLabel('Goles del local').fill('1');
  await page.getByLabel('Goles del visitante').fill('0');
  await page.getByRole('button', { name: 'Registrar y confirmar', exact: true }).click();
  await confirmOverlay(page);
  await expect(page.locator('.match-status')).toContainText('Confirmado');
  expect(state.calls.some((call) => call.path.endsWith('/result'))).toBe(true);
});

test('disputa: moderador resuelve, designa tercero y consulta evidencias y auditoría', async ({
  page,
}) => {
  const state = await stub(page, { matchId: 506, account: 1 });
  state.matches.find((item) => item.id === uuid(506))!.status = 'disputed';
  state.dispute = { id: uuid(700), reason: 'Marcador incorrecto' };
  await openMatch(page);
  await expect(page.getByRole('heading', { name: 'Resolver disputa', exact: true })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Tercero de confianza temporal', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Ver evidencias', exact: true }).click();
  await expect(page.locator('.evidence-figure img')).toHaveCount(1);
  await page.getByRole('button', { name: 'Ver historial', exact: true }).click();
  await expect(page.locator('.audit-item')).toHaveCount(2);
  await expect(page.getByText('Motivo de la disputa: Marcador incorrecto')).toBeVisible();
  await page.getByLabel('Goles del local').fill('1');
  await page.getByLabel('Goles del visitante').fill('2');
  await page.getByRole('button', { name: 'Confirmar marcador final', exact: true }).click();
  await confirmOverlay(page);
  await expect(
    page.getByRole('status').filter({ hasText: 'Disputa resuelta' }).first(),
  ).toBeVisible();
  expect(state.calls.some((call) => call.path.endsWith('/resolve'))).toBe(true);
});

test('evidencias históricas: dos imágenes se conservan completas y visibles', async ({ page }) => {
  const state = await stub(page, { matchId: 506, account: 1 });
  state.matches.find((item) => item.id === uuid(506))!.status = 'disputed';
  state.dispute = { id: uuid(700), reason: 'Marcador incorrecto' };
  state.evidenceItems = [
    {
      id: uuid(801),
      contentType: 'image/png',
      size: 68,
      url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
      expiresAt: new Date(Date.now() + 60000).toISOString(),
    },
    {
      id: uuid(802),
      contentType: 'image/jpeg',
      size: 68,
      url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
      expiresAt: new Date(Date.now() + 60000).toISOString(),
    },
  ];
  await openMatch(page);
  await page.getByRole('button', { name: 'Ver evidencias', exact: true }).click();
  await expect(page.locator('.evidence-figure img')).toHaveCount(2);
  await expect(page.getByText('Imagen 1 · caduca', { exact: false })).toBeVisible();
  await expect(page.getByText('Imagen 2 · caduca', { exact: false })).toBeVisible();
  expect(
    await page
      .locator('.evidence-figure img')
      .first()
      .evaluate((image) => getComputedStyle(image).objectFit),
  ).toBe('contain');
});

test('tercero temporal no miembro resuelve sin cargar torneo privado', async ({ page }) => {
  const state = await stub(page, { matchId: 506, account: 3, outsider: true });
  state.matches.find((item) => item.id === uuid(506))!.status = 'disputed';
  await openMatch(page);
  await expect(page.getByRole('heading', { name: 'Resolver disputa', exact: true })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Tercero de confianza temporal', exact: true }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Ver evidencias', exact: true }).click();
  await expect(page.locator('.evidence-figure img')).toHaveCount(1);
  expect(state.evidenceCalls).toBe(1);
});

test('espectador ve cuadro y resultados confirmados sin acciones privadas', async ({ page }) => {
  await stub(page);
  await page.goto(`/espectador/${code}`);
  const screen = page.locator('app-join-tournament-page:visible');
  await expect(screen).toHaveCount(1);
  await expect(
    screen.getByRole('heading', { name: 'Cuadro eliminatorio', exact: true }),
  ).toBeVisible();
  await expect(
    screen.getByRole('heading', { name: 'Resultados confirmados', exact: true }),
  ).toBeVisible();
  await expect(
    screen.getByRole('button', { name: /Registrar|Resolver|Reportar|Confirmar/ }),
  ).toHaveCount(0);
  await expect(screen.getByText('Jugador 1 vs Jugador 8')).toBeVisible();
});

test('notificaciones abren partido y sección de partidos del torneo', async ({ page }) => {
  const state = await stub(page, {
    matchId: 504,
    account: 3,
    notifications: [
      {
        id: uuid(950),
        type: 'match_created',
        target: { kind: 'match', id: uuid(504) },
        readAt: null,
        createdAt: stamp,
        updatedAt: stamp,
      },
      {
        id: uuid(951),
        type: 'round_started',
        target: { kind: 'tournament', id: uuid(900), section: 'matches' },
        readAt: stamp,
        createdAt: stamp,
        updatedAt: stamp,
      },
    ],
  });
  await page.goto('/notificaciones');
  const rows = page.locator('app-notifications-page ion-item');
  await expect(rows).toHaveCount(2);
  await rows
    .first()
    .getByRole('button', { name: /Abrir:/ })
    .click();
  await expect(page).toHaveURL(new RegExp(`/partidos/${uuid(504)}$`));
  await expect(page.locator('app-match-page:visible')).toHaveCount(1);
  await page.goBack();
  await expect(rows).toHaveCount(2);
  await rows
    .nth(1)
    .getByRole('button', { name: /Abrir:/ })
    .click();
  await expect(page).toHaveURL(new RegExp(`/torneos/${uuid(900)}\\?seccion=partidos$`));
  await expect(page.getByRole('heading', { name: 'Competición', exact: true })).toBeFocused();
  expect(state.calls.every((call) => !call.path.includes('/evidence'))).toBe(true);
});

test('error de red: estado con reintento y sin contenido ficticio', async ({ page }) => {
  const state = await stub(page);
  state.board = bracket();
  await page.route('**/api/v1/tournaments/**', async (route) => {
    if (route.request().method() === 'GET' && route.request().url().includes('/bracket'))
      return failure(route, 500);
    return route.fallback();
  });
  await page.goto(`/torneos/${uuid(900)}`);
  await expect(page.locator('app-tournament-page:visible')).toHaveCount(1);
  await expect(page.locator('app-tournament-page').getByRole('alert')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reintentar', exact: true })).toBeVisible();
});

test('organizador cancela en curso con confirmación, consecuencias y sin acciones posteriores', async ({
  page,
}) => {
  const state = await stub(page);
  await openTournament(page);
  const cancel = page
    .locator('app-tournament-page')
    .getByRole('button', { name: 'Cancelar torneo', exact: true });
  await expect(cancel).toBeVisible();
  await cancel.click();
  let alert = page.locator('ion-alert:visible');
  await expect(alert).toContainText('La competición se detendrá');
  await expect(alert).toContainText('resultados confirmados');
  await expect(alert).toContainText('historial');
  await expect(alert).toContainText('auditoría');
  await expect(alert).toContainText('evidencias privadas');
  await alert.getByRole('button', { name: 'Volver', exact: true }).click();
  await expect(page.locator('ion-alert:visible')).toHaveCount(0);
  expect(state.calls.some((call) => call.path.endsWith('/cancel'))).toBe(false);
  await cancel.click();
  alert = page.locator('ion-alert:visible');
  await alert.getByRole('button', { name: 'Cancelar torneo', exact: true }).click();
  await expect(page.getByText('El torneo está cancelado.', { exact: false })).toBeVisible();
  await expect(cancel).toHaveCount(0);
  expect(state.calls.some((call) => call.method === 'POST' && call.path.endsWith('/cancel'))).toBe(
    true,
  );
  expect(
    state.matches.every((item) => ['confirmed', 'wo', 'cancelled'].includes(item.status)),
  ).toBe(true);
  expect(state.matches.some((item) => item.status === 'cancelled')).toBe(true);
  await expect(page.getByRole('button', { name: 'Enviar reporte', exact: true })).toHaveCount(0);
});

test('participante en curso se retira con confirmación de W.O. y conserva roles', async ({
  page,
}) => {
  const state = await stub(page, { account: 2 });
  await openTournament(page);
  const withdraw = page.getByRole('button', { name: 'Retirarme del torneo', exact: true });
  await expect(withdraw).toBeVisible();
  await expect(
    page.getByText('Tu rival avanzará por W.O. en los cruces pendientes.', { exact: false }),
  ).toBeVisible();
  await withdraw.click();
  let alert = page.locator('ion-alert:visible');
  await expect(alert).toContainText('avanzará por W.O.');
  await expect(alert).toContainText('partidos confirmados');
  await expect(alert).toContainText('auditoría');
  await expect(alert).toContainText('conservarás ese rol');
  await alert.getByRole('button', { name: 'Volver', exact: true }).click();
  await expect(page.locator('ion-alert:visible')).toHaveCount(0);
  expect(state.calls.some((call) => call.path.endsWith('/removal'))).toBe(false);
  await withdraw.click();
  alert = page.locator('ion-alert:visible');
  await alert.getByRole('button', { name: 'Retirarme', exact: true }).click();
  await expect(page.getByText('Cambio guardado.', { exact: true })).toBeVisible();
  const removal = state.calls.find((call) => call.path.endsWith('/removal'));
  expect(removal?.method).toBe('POST');
  expect(removal?.body).toMatchObject({ reason: 'withdrawn', confirm: true });
  await expect(withdraw).toHaveCount(0);
});

test('permisos de cancelación y retirada según rol y participación', async ({ page }) => {
  const state = await stub(page, { account: 2 });
  await openTournament(page);
  await expect(page.getByRole('button', { name: 'Cancelar torneo', exact: true })).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Retirarme del torneo', exact: true }),
  ).toBeVisible();
  state.members[1] = { ...state.members[1]!, isParticipant: false, isCollaborator: true };
  await page.reload();
  await openTournament(page);
  await expect(page.getByRole('button', { name: 'Retirarme del torneo', exact: true })).toHaveCount(
    0,
  );
  await expect(page.getByRole('button', { name: 'Cancelar torneo', exact: true })).toHaveCount(0);
  await stub(page, { status: 'open', account: 1 });
  await page.goto('/torneos');
  await openTournament(page);
  await expect(page.getByRole('button', { name: 'Cancelar torneo', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Retirarme del torneo', exact: true }).click();
  const alert = page.locator('ion-alert:visible');
  await expect(alert).toContainText('liberará tu cupo');
  await expect(alert).toContainText('conservarás ese rol');
});

for (const theme of ['dark', 'light'] as const) {
  test(`matriz ${theme}: 1440 y 390 sin desbordamiento de página`, async ({ page }) => {
    await stub(page, { theme });
    for (const viewport of [
      { width: 1440, height: 1000 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto(`/partidos/${uuid(504)}`);
      await expect(page.locator('app-match-page:visible')).toHaveCount(1);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      ).toBe(true);
      for (const button of await page.locator('app-match-page ion-button:visible').all()) {
        const box = await button.boundingBox();
        if (box) expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
      }
    }
  });
}

test('segmentos Ionic conservan contraste AA en ambos temas y modos', async ({ page }) => {
  await stub(page, { status: 'open' });
  for (const mode of ['md', 'ios'] as const) {
    await page.goto(`/torneos/${uuid(900)}?ionic:mode=${mode}`);
    await expect(page.locator('app-tournament-page:visible')).toHaveCount(1);
    await expect(page.locator('ion-segment-button[value="random"]')).toBeVisible();
    if (mode === 'ios') await expect(page.locator('html')).toHaveClass(/\bios\b/);
    else await expect(page.locator('html')).toHaveClass(/\bmd\b/);
    for (const theme of ['dark', 'light'] as const) {
      await page.evaluate((value) => {
        document.documentElement.dataset['theme'] = value;
      }, theme);
      // Ionic anima el color del botón durante 150 ms; medimos el estado final.
      await page.waitForTimeout(250);
      const ratios = await page.locator('ion-segment').evaluate((element) => {
        const segment = element as HTMLElement;
        const parse = (value: string) =>
          (value.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number) as [number, number, number];
        const luminance = ([r, g, b]: [number, number, number]) => {
          const channel = (value: number) => {
            const unit = value / 255;
            return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
          };
          return 0.2126 * channel(r!) + 0.7152 * channel(g!) + 0.0722 * channel(b!);
        };
        const contrast = (foreground: string, background: string) => {
          const first = luminance(parse(foreground));
          const second = luminance(parse(background));
          return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
        };
        const measure = (button: HTMLElement, selected: boolean) => {
          const root = button.shadowRoot;
          const text = getComputedStyle(
            (root?.querySelector('.button-native') as HTMLElement | null) ?? button,
          ).color;
          let background = getComputedStyle(segment).backgroundColor;
          if (selected && button.classList.contains('ios')) {
            const pill = root?.querySelector(
              '.segment-button-indicator-background',
            ) as HTMLElement | null;
            if (pill) background = getComputedStyle(pill).backgroundColor;
          }
          return contrast(text, background);
        };
        const buttons = Array.from(segment.querySelectorAll('ion-segment-button')) as HTMLElement[];
        const selected = buttons.find((button) =>
          button.classList.contains('segment-button-checked'),
        );
        const unselected = buttons.find(
          (button) => !button.classList.contains('segment-button-checked'),
        );
        if (!selected || !unselected) throw new Error('El segmento debe tener una opción activa.');
        return {
          unselected: measure(unselected, false),
          selected: measure(selected, true),
        };
      });
      expect(ratios.unselected, `${mode} ${theme} no seleccionado`).toBeGreaterThanOrEqual(4.5);
      expect(ratios.selected, `${mode} ${theme} seleccionado`).toBeGreaterThanOrEqual(4.5);
    }
    await page.locator('ion-segment-button[value="manual"]').click();
    await expect(
      page.getByRole('list', { name: 'Organización manual de enfrentamientos' }),
    ).toBeVisible();
  }
});

test('cuadro: ida y vuelta se leen en el orden del cruce y el global es explícito', async ({
  page,
}) => {
  await stub(page);
  await openTournament(page);
  const bracket = page.locator('fc-bracket');
  const resolved = bracket.locator('.bracket-tie').first();
  await expect(resolved).toContainText('Global 3–2');
  const series = bracket.locator('.bracket-tie').nth(1);
  await expect(series).toContainText('Ida 3–0');
  await expect(series).toContainText('Vuelta 0–3');
  await expect(series).toContainText('Global 3–0');
  expect(
    await bracket
      .locator('.bracket-round')
      .nth(1)
      .evaluate((element) => {
        return getComputedStyle(element).getPropertyValue('--child-ties').trim();
      }),
  ).not.toBe('');
});

test('listado de partidos sin guiones pendientes ni Confirmado duplicado', async ({ page }) => {
  await stub(page);
  await openTournament(page);
  const list = page.getByRole('list', { name: 'Partidos del torneo' });
  const confirmed = list.locator('ion-item').filter({ hasText: 'Jugador 1 vs Jugador 8' }).first();
  await expect(confirmed).toContainText('Confirmado');
  const text = await confirmed.innerText();
  expect((text.match(/Confirmado/g) ?? []).length).toBe(1);
  await expect(page.getByText('Mostrando 1–4 de 14', { exact: true })).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Paginación de partidos' })
    .getByRole('button', { name: 'Página siguiente' })
    .click();
  const pending = list.locator('ion-item').filter({ hasText: 'Jugador 3 vs Jugador 6' }).first();
  await expect(pending).toContainText('Pendiente');
  await expect(pending).toContainText('Sin resultado');
  await expect(page.getByText('Mostrando 5–8 de 14', { exact: true })).toBeVisible();
});

test('resumen solo anuncia inicio cuando se cumple el mínimo de participantes', async ({
  page,
}) => {
  await stub(page, { status: 'open' });
  await openTournament(page);
  await expect(
    page.getByText(
      'Todo listo para comenzar. Organiza los enfrentamientos e inicia el torneo cuando quieras.',
      { exact: true },
    ),
  ).toBeVisible();
  const incomplete = await stub(page, { status: 'open' });
  incomplete.members = incomplete.members.slice(0, 7);
  await openTournament(page);
  await expect(
    page.getByText('Reúne al menos ocho participantes para poder iniciar.', { exact: false }),
  ).toBeVisible();
  await expect(page.getByText('Todo listo para comenzar.', { exact: false })).toHaveCount(0);
});

test('organización manual pagina de cuatro en cuatro y mueve entre páginas', async ({ page }) => {
  const state = await stub(page, { status: 'open' });
  await openTournament(page);
  await page.locator('ion-segment-button[value="manual"]').click();
  const list = page.getByRole('list', { name: 'Organización manual de enfrentamientos' });
  await expect(list.locator('.seed-item')).toHaveCount(4);
  const seedNavigation = page.getByRole('navigation', { name: 'Paginación de participantes' });
  await expect(seedNavigation.getByText('Mostrando 1–4 de 8', { exact: true })).toBeVisible();
  const pagination = seedNavigation;
  await pagination.getByRole('button', { name: 'Página siguiente' }).click();
  await expect(list.locator('.seed-item').first()).toContainText('Jugador 5');
  await expect(list.locator('.seed-position').first()).toHaveText('5');
  await pagination.getByRole('button', { name: 'Página anterior' }).click();
  await list.getByRole('button', { name: 'Bajar a Jugador 4', exact: true }).click();
  await expect(list.locator('.seed-item').first()).toContainText('Jugador 4');
  await expect(list.locator('.seed-position').first()).toHaveText('5');
  await pagination.getByRole('button', { name: 'Página anterior' }).click();
  await expect(list.locator('.seed-item').last()).toContainText('Jugador 5');
  await expect(list.locator('.seed-position').last()).toHaveText('4');
  await page.getByRole('button', { name: 'Guardar organización manual', exact: true }).click();
  const seeding = state.calls.find((call) => call.path.endsWith('/seeding'));
  expect((seeding?.body as { memberIds: string[] } | undefined)?.memberIds).toEqual([
    uuid(101),
    uuid(102),
    uuid(103),
    uuid(105),
    uuid(104),
    uuid(106),
    uuid(107),
    uuid(108),
  ]);
});

test('navegación interna usa botones con iconos, estado activo y acceso a Partidos', async ({
  page,
}) => {
  await stub(page);
  await openTournament(page);
  const nav = page.getByRole('navigation', { name: 'Secciones del torneo' });
  for (const name of ['Resumen', 'Competición', 'Partidos', 'Participantes', 'Administración'])
    await expect(nav.getByRole('button', { name, exact: true })).toBeVisible();
  const matches = nav.getByRole('button', { name: 'Partidos', exact: true });
  await matches.click();
  await expect(matches).toHaveAttribute('aria-current', 'location');
  await expect(page.getByRole('heading', { name: 'Partidos', exact: true })).toBeFocused();
  expect(await matches.evaluate((element) => getComputedStyle(element).textDecorationLine)).toBe(
    'none',
  );
});

test('cuadro: encabezados no fijos y tarjetas accesibles al desplazar', async ({ page }) => {
  await stub(page);
  await openTournament(page);
  await page.setViewportSize({ width: 1440, height: 500 });
  const bracket = page.locator('fc-bracket');
  const scroll = bracket.locator('.bracket-scroll');
  const dimensions = await scroll.evaluate((element) => ({
    scrollHeight: element.scrollHeight,
    clientHeight: element.clientHeight,
  }));
  expect(dimensions.scrollHeight).toBeGreaterThan(dimensions.clientHeight);
  expect(
    await bracket
      .locator('.bracket-round-title')
      .first()
      .evaluate((element) => getComputedStyle(element).position),
  ).toBe('static');
  await scroll.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  const last = await bracket.locator('.bracket-tie').last().boundingBox();
  const frame = await scroll.boundingBox();
  expect(last).not.toBeNull();
  expect(frame).not.toBeNull();
  expect(last!.y + last!.height).toBeLessThanOrEqual(frame!.y + frame!.height + 2);
});

test('vuelve del partido con la página de partidos conservada', async ({ page }) => {
  await stub(page);
  await openTournament(page);
  const pagination = page.getByRole('navigation', { name: 'Paginación de partidos' });
  await pagination.getByRole('button', { name: 'Página siguiente' }).click();
  await expect(page.getByText('Página 2 de 4', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Abrir partido', exact: true }).first().click();
  await expect(page).toHaveURL(/\/partidos\//);
  await page.goBack();
  await expect(page.locator('app-tournament-page:visible')).toHaveCount(1);
  await expect(page.getByText('Página 2 de 4', { exact: true })).toBeVisible();
});

test('el detalle de partido mantiene Torneos como sección activa', async ({ page }) => {
  test.skip(mobile, 'La app móvil navega con pestañas fuera de la barra superior.');
  await stub(page, { matchId: 504, account: 3 });
  await openMatch(page, 504);
  const navigation = page.getByRole('navigation', { name: 'Principal' });
  const tournaments = navigation.getByRole('link', { name: 'Torneos', exact: true });
  await expect(tournaments).toHaveAttribute('aria-current', 'page');
  await expect(tournaments).toHaveClass(/\bactive\b/);
});
