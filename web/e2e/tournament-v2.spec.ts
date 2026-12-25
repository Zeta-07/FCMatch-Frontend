import { test, expect, type Locator, type Page, type Route } from '@playwright/test';
import { registerR1Checks } from './r1-tournament-checks';
import { registerR1RemovalChecks } from './r1-removal-checks';
import { registerR3MatchFilterChecks } from './r3-match-filter-checks';
import { registerR4LazyUiChecks } from './r4-lazy-ui-checks';
import type {
  Bracket,
  GroupStageView,
  MatchDetail,
  MatchView,
  NumericOwnProfile,
  ScheduleView,
  StandingsView,
  TournamentDetail,
  TournamentMember,
} from '../src/app/core/api/types.gen';

// Synthetic transport fixtures for the integrated mobile tournament design.
// Every competitive decision (bracket, standings, deadlines) is mocked here;
// the app is expected to render what the Backend returns and nothing more.
const stamp = '2026-12-05T12:00:00.000Z';
const code = 'abcdefghijklmnopqrstuvwxyz012345';
const uuid = (n: number) => `f47ac10b-58cc-4372-a567-${String(n).padStart(12, '0')}`;
const name = (n: number) => `Jugador ${n}`;

const member = (n: number, organizer = false): TournamentMember => ({
  id: uuid(n + 100),
  publicId: uuid(n),
  publicNumber: String(12345000 + n),
  username: name(n),
  isParticipant: true,
  isOrganizer: organizer,
  isCollaborator: false,
  status: 'active',
  participationStatus: 'active',
  createdAt: stamp,
  updatedAt: stamp,
});

type Mode = 'league' | 'groups' | 'knockout';

const tournament = (mode: Mode, status: TournamentDetail['status']): TournamentDetail => ({
  id: uuid(900),
  name:
    mode === 'league'
      ? 'Liga sintética'
      : mode === 'groups'
        ? 'Grupos sintéticos'
        : 'Copa sintética',
  description: 'Escenario sintético de aceptación.',
  badge: mode === 'knockout' ? 'trophy' : mode === 'groups' ? 'shield' : 'generic',
  format: mode,
  maxParticipants: 8,
  advanceMode: mode === 'knockout' ? null : 'rounds',
  startDate: null,
  status,
  participantCount: 8,
  createdAt: stamp,
  updatedAt: stamp,
  inviteCode: code,
  joinLink: `/join/${code}`,
});

const groupA = uuid(801);
const groupB = uuid(802);

function match(
  id: number,
  status: MatchView['status'],
  home: number,
  away: number,
  options: {
    mode?: Mode;
    round?: number;
    leg?: number;
    tie?: number;
    group?: string | null;
    homeScore?: number | null;
    awayScore?: number | null;
  } = {},
): MatchView {
  const mode = options.mode ?? 'league';
  return {
    id: uuid(id),
    tournamentId: uuid(900),
    tieId: options.tie ? uuid(options.tie) : null,
    groupId: options.group ?? null,
    stage: mode === 'knockout' ? 'knockout' : 'regular',
    round: options.round ?? 1,
    leg: options.leg ?? 1,
    homePublicId: uuid(home),
    awayPublicId: uuid(away),
    homeUsername: name(home),
    awayUsername: name(away),
    status,
    homeScore: options.homeScore ?? null,
    awayScore: options.awayScore ?? null,
    confirmedAt: status === 'confirmed' ? stamp : null,
  };
}

function matches(mode: Mode): MatchView[] {
  if (mode === 'league') {
    return [
      match(500, 'confirmed', 1, 8, { homeScore: 2, awayScore: 0 }),
      match(501, 'pending', 2, 7),
      match(502, 'disputed', 3, 6, { homeScore: 1, awayScore: 1 }),
      match(503, 'reported', 4, 5, { homeScore: 3, awayScore: 2 }),
    ];
  }
  if (mode === 'groups') {
    return [
      match(510, 'confirmed', 1, 4, { mode, group: groupA, homeScore: 2, awayScore: 1 }),
      match(511, 'confirmed', 2, 3, { mode, group: groupA, homeScore: 1, awayScore: 1 }),
      match(512, 'pending', 5, 8, { mode, group: groupB }),
      match(513, 'confirmed', 6, 7, { mode, group: groupB, homeScore: 0, awayScore: 2 }),
    ];
  }
  return [
    match(520, 'confirmed', 1, 8, { mode, tie: 11, round: 1, leg: 1, homeScore: 2, awayScore: 1 }),
    match(521, 'confirmed', 8, 1, { mode, tie: 11, round: 1, leg: 2, homeScore: 1, awayScore: 1 }),
    match(522, 'pending', 2, 7, { mode, tie: 12, round: 1, leg: 1 }),
    match(523, 'blocked', 7, 2, { mode, tie: 12, round: 1, leg: 2 }),
  ];
}

function standings(): StandingsView {
  return {
    stageId: uuid(910),
    qualificationSlots: 4,
    qualifiedPublicIds: null,
    completionReason: null,
    lottery: null,
    rows: Array.from({ length: 8 }, (_, index) => ({
      publicId: uuid(index + 1),
      username: name(index + 1),
      position: index + 1,
      played: 1,
      won: index === 0 ? 1 : 0,
      drawn: index === 0 ? 0 : 1,
      lost: 0,
      goalsFor: Math.max(0, 4 - index),
      goalsAgainst: index,
      goalDifference: Math.max(0, 4 - index) - index,
      points: index === 0 ? 3 : 1,
    })),
  };
}

function schedule(mode: Mode): ScheduleView {
  const rows = matches(mode).filter((item) => item.stage === 'regular');
  return {
    rounds: [
      { number: 1, restingPublicIds: [], matches: rows },
      ...(mode === 'league'
        ? [{ number: 2, restingPublicIds: [uuid(8)], matches: [match(504, 'pending', 1, 7)] }]
        : []),
    ],
  };
}

function groupStage(status: GroupStageView['status']): GroupStageView {
  const rows = standings().rows;
  return {
    version: 2,
    status,
    needsRedistribution: false,
    qualificationSlots: 4,
    bracketSlots: 4,
    groups: [
      {
        id: groupA,
        number: 1,
        participantPublicIds: [uuid(1), uuid(2), uuid(3), uuid(4)],
        rows: rows.slice(0, 4),
      },
      {
        id: groupB,
        number: 2,
        participantPublicIds: [uuid(5), uuid(6), uuid(7), uuid(8)],
        rows: rows.slice(4),
      },
    ],
    lottery: null,
    closedAt: status === 'awaiting_validation' ? stamp : null,
    validatedAt: null,
    seeding:
      status === 'awaiting_validation'
        ? {
            qualifiers: rows.map((row, index) => ({
              publicId: row.publicId,
              groupId: index < 4 ? groupA : groupB,
              position: (index % 4) + 1,
              played: row.played,
              points: row.points,
              goalDifference: row.goalDifference,
              goalsFor: row.goalsFor,
              eligible: true,
            })),
            firstRound: [
              { homePublicId: uuid(1), awayPublicId: uuid(6) },
              { homePublicId: uuid(5), awayPublicId: uuid(2) },
            ],
            sameGroupPairs: 0,
            samePositionPairs: 0,
          }
        : null,
    completionReason: null,
  };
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

type State = {
  mode: Mode;
  account: number;
  status: TournamentDetail['status'];
  tournament: TournamentDetail;
  members: TournamentMember[];
  matches: MatchView[];
  groupStatus: GroupStageView['status'];
  report?: MatchDetail['report'];
  dispute?: MatchDetail['dispute'];
  championPublicId: string | null;
  runnerUpPublicId: string | null;
  calls: { method: string; path: string; body?: unknown }[];
  list: TournamentDetail[];
};

function answer(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

function failure(route: Route, status = 400) {
  return answer(
    route,
    { error: { code: 'TEST_TRANSPORT_ERROR', message: 'Fallo controlado.', details: [] } },
    status,
  );
}

async function stub(
  page: Page,
  options: {
    mode?: Mode;
    account?: number;
    status?: TournamentDetail['status'];
    theme?: 'dark' | 'light';
  } = {},
) {
  const mode = options.mode ?? 'league';
  const state: State = {
    mode,
    account: options.account ?? 1,
    status: options.status ?? 'in_progress',
    tournament: tournament(mode, options.status ?? 'in_progress'),
    members: Array.from({ length: 8 }, (_, index) => member(index + 1, index === 0)),
    matches: matches(mode),
    groupStatus: mode === 'groups' ? 'awaiting_validation' : 'regular',
    championPublicId: null,
    runnerUpPublicId: null,
    calls: [],
    list: [
      { ...tournament('league', 'in_progress'), id: uuid(931), name: 'Liga sintética' },
      { ...tournament('groups', 'open'), id: uuid(932), name: 'Grupos sintéticos' },
      { ...tournament('knockout', 'finished'), id: uuid(933), name: 'Copa sintética' },
      { ...tournament('league', 'draft'), id: uuid(934), name: 'Borrador sintético' },
      { ...tournament('league', 'cancelled'), id: uuid(935), name: 'Cancelado sintético' },
      { ...tournament('groups', 'in_progress'), id: uuid(936), name: 'Grupos activos' },
    ],
  };
  await page.addInitScript(
    (theme) => localStorage.setItem('fcmatch-theme', theme),
    options.theme ?? 'dark',
  );
  const matchIdFrom = (path: string) => path.match(/\/matches\/([^/]+)/)?.[1] ?? '';
  const matchDetail = (path: string) => state.matches.find((item) => item.id === matchIdFrom(path));
  const detailOf = (found: MatchView): MatchDetail => {
    const view = { ...found } as MatchDetail;
    if (found.status === 'reported' || found.status === 'disputed') {
      view.report = state.report ?? {
        version: 1,
        homeScore: found.homeScore ?? 2,
        awayScore: found.awayScore ?? 1,
        autoConfirmAt: new Date(Date.now() + 12 * 3600000).toISOString(),
        reporterPublicId: found.homePublicId,
      };
    }
    if (found.status === 'disputed') {
      view.dispute = state.dispute ?? { id: uuid(700), reason: 'El marcador real fue distinto.' };
    }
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
      csrfToken: 'synthetic-integrated-csrf',
      csrfExpiresAt: new Date(Date.now() + 3600000).toISOString(),
    };
    if (path.endsWith('/health'))
      return answer(route, { status: 'ok', service: 'fcmatch-api', database: 'connected' });
    if (path.endsWith('/auth/csrf')) return answer(route, proof);
    if (/\/auth\/(refresh|login)$/.test(path))
      return answer(route, {
        ...proof,
        accessToken: 'synthetic.integrated.access',
        tokenType: 'Bearer',
        expiresIn: 900,
        sessionExpiresAt: new Date(Date.now() + 86400000).toISOString(),
      });
    if (/\/auth\/logout(-all)?$/.test(path)) return answer(route, undefined, 204);
    if (path === '/api/v1/users/me') {
      const profile: NumericOwnProfile = {
        email: 'synthetic@fcmatch.test',
        emailVerifiedAt: stamp,
        profile: {
          publicId: uuid(state.account),
          publicNumber: String(12345000 + state.account),
          username: name(state.account),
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
      const field = (key: string) =>
        raw.match(new RegExp(`name="${key}"\\r\\n\\r\\n([^\\r]+)`))?.[1];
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
    if (path === '/api/v1/notifications') return answer(route, { items: [], nextCursor: null });
    if (path === '/api/v1/tournaments' && request.method() === 'GET') {
      const pageNumber = Number(url.searchParams.get('page') ?? 1);
      const limit = Number(url.searchParams.get('limit') ?? 20);
      return answer(route, {
        page: pageNumber,
        limit,
        total: state.list.length,
        items: state.list.slice((pageNumber - 1) * limit, pageNumber * limit),
      });
    }
    if (path === '/api/v1/tournaments' && request.method() === 'POST') {
      const input = (body ?? {}) as Record<string, unknown>;
      const format = (input['format'] as Mode | undefined) ?? 'knockout';
      const created: TournamentDetail = {
        ...tournament(format, input['publication'] === 'open' ? 'open' : 'draft'),
        id: uuid(940),
        name: String(input['name'] ?? 'Torneo sintético'),
        description: String(input['description'] ?? ''),
        maxParticipants: Number(input['maxParticipants'] ?? 8),
        advanceMode: (input['advanceMode'] as TournamentDetail['advanceMode']) ?? null,
      };
      state.tournament = created;
      state.status = created.status;
      state.list = [created, ...state.list];
      state.members = Array.from({ length: 8 }, (_, index) => member(index + 1, index === 0));
      return answer(route, created, 201);
    }
    if (/^\/api\/v1\/tournaments\/join\/[^/]+$/.test(path)) {
      const { inviteCode, joinLink, ...view } = state.tournament;
      void inviteCode;
      void joinLink;
      return answer(route, { ...view, canJoin: true, access: 'join' });
    }
    if (/^\/api\/v1\/tournaments\/[^/]+\/join$/.test(path) && request.method() === 'POST') {
      const target = state.members.find((item) => item.publicId === uuid(state.account));
      if (target) {
        state.members[state.members.indexOf(target)] = {
          ...target,
          isParticipant: true,
          status: 'active',
          participationStatus: 'active',
        };
      }
      state.tournament = {
        ...state.tournament,
        participantCount: Math.min(
          state.tournament.participantCount + 1,
          state.tournament.maxParticipants ?? Number.MAX_SAFE_INTEGER,
        ),
      };
      return answer(route, { outcome: 'joined', tournament: state.tournament, member: target });
    }
    if (/^\/api\/v1\/tournaments\/spectate\/[^/]+$/.test(path)) {
      const { inviteCode, joinLink, ...view } = state.tournament;
      void inviteCode;
      void joinLink;
      return answer(route, { ...view, canJoin: false, access: 'spectator' });
    }
    if (/\/spectate\/[^/]+\/standings$/.test(path)) return answer(route, standings());
    if (/\/spectate\/[^/]+\/schedule$/.test(path)) return answer(route, schedule(state.mode));
    if (/\/spectate\/[^/]+\/groups$/.test(path))
      return answer(route, groupStage(state.groupStatus));
    if (/\/spectate\/[^/]+\/bracket$/.test(path))
      return answer(route, {
        ...bracket(),
        championPublicId: state.championPublicId,
        runnerUpPublicId: state.runnerUpPublicId,
      });
    if (/\/spectate\/[^/]+\/matches$/.test(path)) {
      const rows = state.matches.filter((item) =>
        ['confirmed', 'wo', 'cancelled'].includes(item.status),
      );
      return answer(route, { page: 1, limit: 50, total: rows.length, items: rows });
    }
    if (/^\/api\/v1\/tournaments\/[^/]+\/members$/.test(path)) {
      return answer(route, {
        page: 1,
        limit: 50,
        total: state.members.length,
        items: state.members,
      });
    }
    if (/^\/api\/v1\/tournaments\/[^/]+\/standings$/.test(path)) return answer(route, standings());
    if (/^\/api\/v1\/tournaments\/[^/]+\/schedule$/.test(path))
      return answer(route, schedule(state.mode));
    if (/^\/api\/v1\/tournaments\/[^/]+\/groups$/.test(path)) {
      if (request.method() === 'GET') return answer(route, groupStage(state.groupStatus));
      if (request.method() === 'PUT') {
        state.calls.push({ method: 'PUT', path, body });
        return answer(route, groupStage(state.groupStatus));
      }
    }
    if (/^\/api\/v1\/tournaments\/[^/]+\/groups\/draw$/.test(path))
      return answer(route, groupStage('prepared'));
    if (/^\/api\/v1\/tournaments\/[^/]+\/groups\/validate-seeding$/.test(path)) {
      state.groupStatus = 'knockout';
      return answer(route, groupStage('knockout'));
    }
    if (/^\/api\/v1\/tournaments\/[^/]+\/bracket$/.test(path))
      return answer(route, {
        ...bracket(),
        championPublicId: state.championPublicId,
        runnerUpPublicId: state.runnerUpPublicId,
      });
    if (/^\/api\/v1\/tournaments\/[^/]+\/matches$/.test(path)) {
      const phase = url.searchParams.get('phase');
      const group = url.searchParams.get('group');
      let rows = [...state.matches];
      if (phase === 'regular') rows = rows.filter((item) => item.stage === 'regular');
      if (phase === 'knockout') rows = rows.filter((item) => item.stage === 'knockout');
      if (group) rows = rows.filter((item) => item.groupId === group);
      return answer(route, { page: 1, limit: 50, total: rows.length, items: rows });
    }
    if (/^\/api\/v1\/tournaments\/[^/]+\/start$/.test(path)) {
      state.status = 'in_progress';
      state.tournament = { ...state.tournament, status: 'in_progress' };
      return answer(route, state.tournament);
    }
    if (/^\/api\/v1\/tournaments\/[^/]+\/cancel$/.test(path)) {
      state.tournament = { ...state.tournament, status: 'cancelled' };
      return answer(route, state.tournament);
    }
    if (/^\/api\/v1\/tournaments\/[^/]+\/seeding$/.test(path))
      return answer(route, { id: uuid(900), seed: 1, publicIds: [] });
    if (/^\/api\/v1\/tournaments\/[^/]+\/members\/[^/]+\/removal$/.test(path)) {
      const memberId = path.split('/').at(-2);
      const found = state.members.find((item) => item.id === memberId);
      const input = body as
        { reason?: TournamentMember['status']; explanation?: string } | undefined;
      const reason = input?.reason ?? 'expelled';
      if (reason === 'expelled' && !String(input?.explanation ?? '').trim())
        return failure(route, 422);
      if (found) {
        const keepsRole = found.isOrganizer || found.isCollaborator;
        const updated: TournamentMember = {
          ...found,
          participationStatus: reason,
          status: keepsRole ? 'active' : reason,
          isParticipant: !keepsRole,
          updatedAt: stamp,
        };
        state.members[state.members.indexOf(found)] = updated;
        return answer(route, updated);
      }
      return answer(route, state.members[0]);
    }
    if (/^\/api\/v1\/tournaments\/[^/]+$/.test(path) && request.method() === 'PATCH') {
      const input = (body ?? {}) as { publication?: 'draft' | 'open' };
      if (input.publication === 'open') {
        state.status = 'open';
        state.tournament = { ...state.tournament, status: 'open' };
      }
      return answer(route, state.tournament);
    }
    if (/^\/api\/v1\/tournaments\/[^/]+$/.test(path)) return answer(route, state.tournament);
    if (/^\/api\/v1\/matches\/[^/]+\/evidence$/.test(path))
      return answer(route, {
        items: [
          {
            id: uuid(601),
            contentType: 'image/webp',
            size: 2048,
            url: 'data:image/webp;base64,AAAA',
            expiresAt: stamp,
          },
        ],
      });
    if (/^\/api\/v1\/matches\/[^/]+\/audit$/.test(path))
      return answer(route, {
        page: 1,
        limit: 20,
        total: 1,
        items: [
          {
            id: uuid(701),
            action: 'report',
            actorPublicId: uuid(2),
            data: { homeScore: 1, awayScore: 1 },
            createdAt: stamp,
          },
        ],
      });
    if (/^\/api\/v1\/matches\/[^/]+\/report$/.test(path) && request.method() === 'POST') {
      const found = detailOfMatch(path);
      found.status = 'reported';
      found.homeScore = 2;
      found.awayScore = 1;
      state.report = {
        version: 1,
        homeScore: 2,
        awayScore: 1,
        autoConfirmAt: new Date(Date.now() + 24 * 3600000).toISOString(),
        reporterPublicId: found.homePublicId,
      };
      return answer(route, {
        id: found.id,
        status: 'reported',
        version: 1,
        autoConfirmAt: state.report.autoConfirmAt,
      });
    }
    if (/^\/api\/v1\/matches\/[^/]+\/confirm$/.test(path)) {
      const found = detailOfMatch(path);
      found.status = 'confirmed';
      found.confirmedAt = stamp;
      return answer(route, { id: found.id, status: 'confirmed' });
    }
    if (/^\/api\/v1\/matches\/[^/]+\/dispute$/.test(path)) {
      const found = detailOfMatch(path);
      found.status = 'disputed';
      return answer(route, { id: found.id, status: 'disputed' });
    }
    if (/^\/api\/v1\/matches\/[^/]+\/resolve$/.test(path)) {
      const found = detailOfMatch(path);
      found.status = 'confirmed';
      found.confirmedAt = stamp;
      const input = body as { homeScore?: number; awayScore?: number } | undefined;
      if (typeof input?.homeScore === 'number') found.homeScore = input.homeScore;
      if (typeof input?.awayScore === 'number') found.awayScore = input.awayScore;
      return answer(route, { id: found.id, status: 'confirmed' });
    }
    if (/^\/api\/v1\/matches\/[^/]+\/result$/.test(path)) {
      const found = detailOfMatch(path);
      found.status = 'confirmed';
      found.confirmedAt = stamp;
      const input = body as { homeScore?: number; awayScore?: number } | undefined;
      if (typeof input?.homeScore === 'number') found.homeScore = input.homeScore;
      if (typeof input?.awayScore === 'number') found.awayScore = input.awayScore;
      return answer(route, { id: found.id, status: 'confirmed' });
    }
    if (/^\/api\/v1\/matches\/[^/]+$/.test(path) && request.method() === 'GET') {
      const found = matchDetail(path);
      if (!found) return failure(route, 404);
      return answer(route, detailOf(found));
    }
    return failure(route, 404);
  });
  function detailOfMatch(path: string): MatchView {
    return (
      state.matches.find((item) => item.id === matchIdFrom(path)) ??
      state.matches.find((item) => item.status === 'pending') ??
      state.matches[0]!
    );
  }
  return state;
}

async function openTournament(page: Page, id = uuid(900)) {
  await page.goto(`/torneos/${id}`);
  await expect(page.locator('app-tournament-page:visible')).toHaveCount(1);
}

const segment = (target: Page | Locator, label: string) =>
  target.locator('ion-segment-button').filter({ hasText: label });

registerR1Checks({ stub, openTournament, segment, uuid });
registerR1RemovalChecks({ stub, uuid });
registerR3MatchFilterChecks({ stub, openTournament, segment, uuid, match });
registerR4LazyUiChecks({ stub, uuid });

async function openMatch(page: Page, id: string) {
  await page.goto(`/partidos/${id}`);
  await expect(page.locator('app-match-detail-page:visible')).toHaveCount(1);
}

test('listado filtra, pagina de cuatro en cuatro y navega al torneo', async ({ page }) => {
  await stub(page);
  await page.goto('/torneos');
  const screen = page.locator('app-tournament-list-page:visible');
  await expect(screen).toHaveCount(1);
  await expect(screen.getByText('6 torneos')).toBeVisible();
  await expect(screen.locator('.tournament-card')).toHaveCount(4);
  await screen.getByRole('button', { name: 'Página siguiente' }).click();
  await expect(screen.locator('.tournament-card')).toHaveCount(2);
  await segment(screen, 'Abiertos').click();
  await expect(screen.locator('.tournament-card')).toHaveCount(1);
  await expect(screen.getByText('Grupos sintéticos')).toBeVisible();
  await segment(screen, 'Todos').click();
  await screen.getByRole('button', { name: 'Abrir Liga sintética' }).click();
  await expect(page.locator('app-tournament-page:visible')).toHaveCount(1);
});

test('listado: unirse por código valida y abre la invitación', async ({ page }) => {
  await stub(page);
  await page.goto('/torneos');
  const screen = page.locator('app-tournament-list-page:visible');
  await screen.getByRole('button', { name: 'Unirse por código', exact: true }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Unirse por código' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Cancelar', exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
  await screen.getByRole('button', { name: 'Unirse por código', exact: true }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Consultar torneo', exact: true }).click();
  await expect(
    dialog.getByText('Introduce un código válido de 32 caracteres.', { exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/torneos$/);
  await dialog.getByRole('textbox', { name: 'Código del torneo' }).fill(code);
  await dialog.getByRole('button', { name: 'Consultar torneo', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/join/${code}$`));
  await expect(page.getByRole('heading', { name: 'Liga sintética' })).toBeVisible();
});

test('resumen: el organizador participa como jugador sin perder permisos', async ({ page }) => {
  const state = await stub(page, { status: 'open' });
  state.members[0] = { ...state.members[0]!, isParticipant: false, participationStatus: 'none' };
  state.tournament = { ...state.tournament, participantCount: 7 };
  await openTournament(page);
  const summary = page.locator('fc-tournament-summary:visible');
  await expect(summary.getByText(/7 de 8 jugadores/)).toBeVisible();
  const participate = summary.getByRole('button', {
    name: 'Participar como jugador',
    exact: true,
  });
  await expect(participate).toBeVisible();
  await participate.click();
  await expect(participate).toHaveCount(0);
  await expect(summary.getByText(/8 de 8 jugadores/)).toBeVisible();
  await expect(summary.getByRole('button', { name: 'Comenzar torneo', exact: true })).toBeVisible();
  await segment(page, 'Jugadores').click();
  const players = page.locator('fc-players-section:visible');
  await expect(players.getByText(/Jugador 1/).first()).toBeVisible();
});

test('liga: tabla y gestión del organizador', async ({ page }) => {
  await stub(page, { status: 'in_progress' });
  await openTournament(page);
  await expect(page.getByRole('heading', { name: 'Liga sintética' })).toBeVisible();
  await expect(page.locator('.stat').getByText('Jugadores')).toBeVisible();
  await segment(page, 'Tabla').click();
  const table = page.getByRole('table').first();
  await expect(table.getByRole('row')).toHaveCount(9);
  await expect(table.getByText('Jugador 1').first()).toBeVisible();
  await expect(
    page.getByText(/Clasifican los 4 primeros|Clasificaron los 4 primeros/),
  ).toBeVisible();
  await segment(page, 'Gestión').click();
  await expect(page.getByText(code)).toBeVisible();
  await expect(page.getByText('Organizador', { exact: true })).toBeVisible();
});

test('grupos: el cuadro se genera automáticamente sin validación manual', async ({ page }) => {
  const state = await stub(page, { mode: 'groups', status: 'in_progress' });
  state.groupStatus = 'awaiting_validation';
  await openTournament(page);
  await segment(page, 'Grupos').click();
  await expect(page.getByText('Cruces', { exact: true })).toBeVisible();
  await expect(page.getByText(/El Backend está generando el cuadro automáticamente/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Validar cruces' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Actualizar' }).click();
  await expect
    .poll(() => state.calls.some((call) => call.path.endsWith('/groups/validate-seeding')))
    .toBe(false);
});

test('eliminación: vista previa y confirmación antes de iniciar', async ({ page }) => {
  const state = await stub(page, { mode: 'knockout', status: 'open' });
  await page.goto(`/torneos/${uuid(900)}/iniciar`);
  await expect(
    page.locator('app-tournament-page:visible, app-tournament-start-page:visible'),
  ).toHaveCount(1);
  await expect(page.getByText('Vista previa')).toBeVisible();
  await page.getByRole('button', { name: 'Comenzar torneo' }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Comenzar el torneo' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Comenzar torneo' }).click();
  await expect
    .poll(() => state.calls.some((call) => call.path.endsWith('/start') && call.method === 'POST'))
    .toBe(true);
  expect(state.calls.some((call) => call.path.endsWith('/seeding') && call.method === 'PUT')).toBe(
    true,
  );
});

test('partido pendiente: exige evidencia y muestra el plazo de 24 h', async ({ page }) => {
  const state = await stub(page, { account: 2 });
  await openMatch(page, uuid(501));
  await page.getByRole('button', { name: 'Reportar resultado' }).click();
  await page.getByLabel('Goles de Jugador 2').fill('2');
  await page.getByLabel('Goles de Jugador 7').fill('1');
  await page.locator('ion-modal input[type=file]').setInputFiles({
    name: 'evidencia.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    ),
  });
  await expect(page.getByRole('img', { name: 'Vista previa de la evidencia' })).toBeVisible();
  await page.getByRole('button', { name: 'Enviar reporte' }).click();
  await expect
    .poll(() => state.calls.filter((call) => call.path.endsWith('/report')).length)
    .toBe(1);
  const call = state.calls.find((item) => item.path.endsWith('/report'))!;
  expect(call.body).toMatchObject({ fields: { homeScore: '2', awayScore: '1', files: 1 } });
  await expect(page.getByText(/Se confirmará automáticamente el/)).toBeVisible();
});

test('rechazo de estado: el aviso explica que el partido no admite la acción', async ({ page }) => {
  await stub(page, { account: 2 });
  await page.route('**/api/v1/matches/*/report', (route) =>
    route.fulfill({
      status: 409,
      contentType: 'application/json',
      body: JSON.stringify({
        error: {
          code: 'MATCH_STATE_CONFLICT',
          message: 'El estado o la versión del partido ha cambiado.',
          details: [],
        },
      }),
    }),
  );
  await openMatch(page, uuid(501));
  await page.getByRole('button', { name: 'Reportar resultado' }).click();
  await page.getByLabel('Goles de Jugador 2').fill('2');
  await page.getByLabel('Goles de Jugador 7').fill('1');
  await page.locator('ion-modal input[type=file]').setInputFiles({
    name: 'evidencia.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    ),
  });
  await page.getByRole('button', { name: 'Enviar reporte' }).click();
  await expect(page.getByText(/no admite esa acción en su estado actual/)).toBeVisible();
});

test('rival confirma el reporte con diálogo inmutable', async ({ page }) => {
  const state = await stub(page, { account: 7 });
  state.matches[1]!.status = 'reported';
  await openMatch(page, uuid(501));
  await page.getByRole('button', { name: 'Confirmar resultado' }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Confirmar resultado' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('Esta acción no se puede deshacer.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Confirmar resultado' }).click();
  await expect
    .poll(() =>
      state.calls.some((call) => call.path.endsWith('/confirm') && call.method === 'POST'),
    )
    .toBe(true);
  await expect(page.getByText('Resultado confirmado y bloqueado.')).toBeVisible();
});

test('moderador resuelve disputa con marcador final', async ({ page }) => {
  const state = await stub(page, { account: 1 });
  await openMatch(page, uuid(502));
  await expect(page.getByText('Marcador en disputa.')).toBeVisible();
  await page.getByRole('button', { name: 'Resolver disputa' }).click();
  await page.getByLabel('Goles de Jugador 3').fill('2');
  await page.getByLabel('Goles de Jugador 6').fill('1');
  await page.getByRole('button', { name: 'Revisar resolución' }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Resolver disputa' });
  await dialog.getByRole('button', { name: 'Resolver definitivamente' }).click();
  await expect
    .poll(() =>
      state.calls.some((call) => call.path.endsWith('/resolve') && call.method === 'POST'),
    )
    .toBe(true);
});

test('registro directo del moderador sin evidencia obligatoria', async ({ page }) => {
  const state = await stub(page, { account: 1 });
  await openMatch(page, uuid(501));
  await page.getByRole('button', { name: 'Registrar resultado' }).click();
  await expect(page.getByText('Registro directo')).toBeVisible();
  await page.getByLabel('Goles de Jugador 2').fill('3');
  await page.getByLabel('Goles de Jugador 7').fill('0');
  await page.getByRole('button', { name: 'Confirmar resultado' }).click();
  await expect
    .poll(() => state.calls.some((call) => call.path.endsWith('/result') && call.method === 'PUT'))
    .toBe(true);
});

test('espectador: solo lectura, tabla y sin evidencias privadas', async ({ page }) => {
  const state = await stub(page);
  await page.goto(`/espectador/${code}`);
  const screen = page.locator('app-integrated-spectator-page:visible');
  await expect(screen).toHaveCount(1);
  await expect(screen.getByText('Solo lectura', { exact: true })).toBeVisible();
  await expect(screen.locator('table.standings').getByText('Jugador 1').first()).toBeVisible();
  await expect(screen.locator('ion-segment-button').filter({ hasText: 'Gestión' })).toHaveCount(0);
  await expect(screen.getByRole('heading', { name: 'Evidencias privadas' })).toHaveCount(0);
  expect(state.calls.some((call) => call.path.includes('/evidence'))).toBe(false);
});

test('identidad conservada: un expulsado mantiene su nombre en partidos y cuadro', async ({
  page,
}) => {
  const league = await stub(page);
  league.members[5]!.status = 'expelled';
  await openTournament(page);
  await segment(page, 'Partidos').click();
  await expect(
    page.locator('fc-matches-section').getByText('Jugador 6', { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.locator('fc-matches-section .player-flag').filter({ hasText: 'Expulsado' }).first(),
  ).toBeVisible();
  expect(page.locator('fc-matches-section').getByText('Por definir', { exact: true })).toHaveCount(
    0,
  );

  await page.context().unroute('**/*');
  const knockout = await stub(page, { mode: 'knockout' });
  knockout.members[7]!.status = 'expelled';
  await openTournament(page);
  await segment(page, 'Cuadro').click();
  const firstTie = page.locator('fc-bracket-tie').first();
  await expect(firstTie.getByText('Jugador 8', { exact: true })).toBeVisible();
  await expect(firstTie.locator('.player-flag').filter({ hasText: 'Expulsado' })).toBeVisible();
});

test('expulsión: formulario compacto, sin errores previos y explicación obligatoria', async ({
  page,
}) => {
  const state = await stub(page, { status: 'open' });
  await openTournament(page);
  await segment(page, 'Jugadores').click();
  await page.getByRole('button', { name: 'Acciones para Jugador 2' }).click();
  await page.getByRole('button', { name: 'Expulsar del torneo' }).click();
  const modal = page.locator('ion-modal.expulsion-modal');
  await expect(modal).toBeVisible();
  const textarea = modal.getByLabel('Explicación de la expulsión');
  await expect(textarea).toHaveValue('');
  await expect(modal.getByText('Esta acción no se puede deshacer.')).toBeVisible();
  await expect(modal.getByText('0/500', { exact: true })).toBeVisible();
  await expect(modal.getByText('Escribe una explicación para continuar.')).toHaveCount(0);
  await modal.getByRole('button', { name: 'Expulsar del torneo' }).click();
  await expect(modal.getByText('Escribe una explicación para continuar.')).toBeVisible();
  await textarea.pressSequentially('Incumplimiento reiterado de las normas del torneo.');
  await expect(modal.locator('.expulsion-counter')).not.toHaveText('0/500');
  await modal.getByRole('button', { name: 'Expulsar del torneo' }).click();
  await expect.poll(() => state.calls.some((call) => call.path.endsWith('/removal'))).toBe(true);
  const call = state.calls.find((item) => item.path.endsWith('/removal'))!;
  expect(call.body).toMatchObject({
    reason: 'expelled',
    confirm: true,
    explanation: 'Incumplimiento reiterado de las normas del torneo.',
  });
  await expect(page.locator('fc-players-section').getByText('Jugador 2')).toBeVisible();
  await expect(
    page.locator('fc-players-section .player-flag').filter({ hasText: 'Expulsado' }),
  ).toBeVisible();
  await expect(page.locator('.identity-meta').getByText('7 jugadores')).toBeVisible();
});

test('retiro voluntario: organizador y colaborador conservan identidad y permisos sin partidos', async ({
  page,
}) => {
  const state = await stub(page, { status: 'in_progress' });
  // El Backend conserva la membresía activa y el rol, y persiste withdrawn en
  // participationStatus aunque no existan partidos que lo demuestren.
  state.matches = state.matches.filter(
    (item) =>
      ![uuid(1), uuid(2)].includes(item.homePublicId) &&
      ![uuid(1), uuid(2)].includes(item.awayPublicId),
  );
  state.members[0] = {
    ...state.members[0]!,
    isParticipant: false,
    participationStatus: 'withdrawn',
  };
  state.members[1] = {
    ...state.members[1]!,
    isParticipant: false,
    isCollaborator: true,
    participationStatus: 'withdrawn',
  };
  // Un participante normal conserva isParticipant=true y status=withdrawn.
  state.members[2] = {
    ...state.members[2]!,
    status: 'withdrawn',
    participationStatus: 'withdrawn',
  };
  await openTournament(page);
  await segment(page, 'Jugadores').click();
  const players = page.locator('fc-players-section');
  const flags = players.locator('.player-flag').filter({ hasText: 'Retirado' });
  await expect(flags).toHaveCount(3);
  await expect(players.getByText('Organizador', { exact: true })).toBeVisible();
  await expect(players.getByText('Colaborador', { exact: true })).toBeVisible();
  await expect(page.locator('.identity-meta').getByText('5 jugadores')).toBeVisible();
  await expect(segment(page, 'Gestión')).toBeVisible();
  await page.getByRole('button', { name: 'Acciones para Jugador 2' }).click();
  await expect(page.getByRole('button', { name: 'Expulsar del torneo' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Hacer colaborador' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Quitar colaborador' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar' }).click();
});

test('legado unknown: conserva identidad sin inventar un retiro', async ({ page }) => {
  const state = await stub(page, { status: 'in_progress' });
  state.members[0] = {
    ...state.members[0]!,
    isParticipant: false,
    participationStatus: 'unknown',
  };
  await openTournament(page);
  await segment(page, 'Jugadores').click();
  const players = page.locator('fc-players-section');
  await expect(players.getByText('Jugador 1')).toBeVisible();
  await expect(players.locator('.player-flag').filter({ hasText: 'Sin historial' })).toBeVisible();
  await expect(players.locator('.player-flag').filter({ hasText: 'Retirado' })).toHaveCount(0);
  await expect(segment(page, 'Gestión')).toBeVisible();
});

test('grupos: la distribución manual oculta el sorteo y conserva el borrador', async ({ page }) => {
  const state = await stub(page, { mode: 'groups', status: 'open' });
  state.groupStatus = 'prepared';
  await openTournament(page);
  await segment(page, 'Grupos').click();
  await expect(page.getByRole('button', { name: 'Sortear grupos' })).toBeVisible();
  await page.getByRole('button', { name: 'Editar distribución' }).click();
  await expect(page.getByRole('button', { name: 'Sortear grupos' })).toHaveCount(0);
  await expect(page.getByText(/Toca un jugador y luego otro/)).toBeVisible();
  await page.getByRole('button', { name: 'Ver distribución' }).click();
  await expect(page.getByRole('button', { name: 'Continuar distribución' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sortear grupos' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Continuar distribución' }).click();
  await expect(page.getByText(/Toca un jugador y luego otro/)).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByRole('button', { name: 'Sortear grupos' })).toBeVisible();
  await segment(page, 'Gestión').click();
  await expect(page.getByText('Listo para iniciar')).toBeVisible();
});

test('resumen finalizado: campeón real sin estadísticas ni compartir incompletos', async ({
  page,
}) => {
  const state = await stub(page, { mode: 'league', status: 'finished' });
  state.championPublicId = uuid(1);
  state.runnerUpPublicId = uuid(8);
  await openTournament(page);
  await expect(page.getByText('Campeón · Jugador 1')).toBeVisible();
  await expect(page.getByText('Subcampeón · Jugador 8')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Compartir' })).toHaveCount(0);
  await expect(page.getByText(/Goleador/)).toHaveCount(0);
  await expect(page.getByText(/Mejor defensa/)).toHaveCount(0);
});

test('partido bloqueado: no ofrece reporte y explica cuándo se habilita', async ({ page }) => {
  const state = await stub(page, { mode: 'knockout', account: 7 });
  await openMatch(page, uuid(523));
  await expect(page.getByText('Bloqueado', { exact: true })).toBeVisible();
  await expect(page.getByText(/aún no está habilitado/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reportar resultado' })).toHaveCount(0);
  await expect(page.getByText('Bloqueado hasta habilitarse')).toBeVisible();
  expect(state.calls.some((call) => call.path.endsWith('/report'))).toBe(false);
});

test('borrador completo: guardar sin publicar y publicar explícitamente', async ({ page }) => {
  const state = await stub(page, { status: 'open' });
  await page.goto('/torneos/crear');
  await expect(page.locator('app-tournament-form-page:visible')).toHaveCount(1);
  await page.getByRole('textbox', { name: 'Nombre del torneo' }).fill('Copa borrador');
  await page.getByRole('button', { name: 'Guardar borrador' }).click();
  await expect
    .poll(() =>
      state.calls.some((call) => call.path === '/api/v1/tournaments' && call.method === 'POST'),
    )
    .toBe(true);
  const create = state.calls.find(
    (call) => call.path === '/api/v1/tournaments' && call.method === 'POST',
  )!;
  expect(create.body).toMatchObject({ publication: 'draft', name: 'Copa borrador' });
  await expect(page.getByText('Torneo en borrador')).toBeVisible();
  await page
    .locator('fc-tournament-summary')
    .getByRole('button', { name: 'Publicar torneo' })
    .click();
  const dialog = page.getByRole('alertdialog', { name: 'Publicar el torneo' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Publicar torneo' }).click();
  await expect
    .poll(() =>
      state.calls.some(
        (call) =>
          call.method === 'PATCH' &&
          (call.body as { publication?: string } | undefined)?.publication === 'open',
      ),
    )
    .toBe(true);
  await expect(page.getByText('Todo listo para comenzar')).toBeVisible();
});

test('MATCH_BLOCKED: muestra el mensaje del Backend sin tratarlo como versión', async ({
  page,
}) => {
  await stub(page, { account: 2 });
  await page.route('**/api/v1/matches/*/report', (route) =>
    route.fulfill({
      status: 409,
      contentType: 'application/json',
      body: JSON.stringify({
        error: {
          code: 'MATCH_BLOCKED',
          message: 'El partido todavía está bloqueado por los resultados previos.',
          details: [],
        },
      }),
    }),
  );
  await openMatch(page, uuid(501));
  await page.getByRole('button', { name: 'Reportar resultado' }).click();
  await page.getByLabel('Goles de Jugador 2').fill('2');
  await page.getByLabel('Goles de Jugador 7').fill('1');
  await page.locator('ion-modal input[type=file]').setInputFiles({
    name: 'evidencia.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    ),
  });
  await page.getByRole('button', { name: 'Enviar reporte' }).click();
  await expect(
    page.getByText('El partido todavía está bloqueado por los resultados previos.'),
  ).toBeVisible();
});

test('503: distingue STORAGE_UNAVAILABLE, UPLOAD_BUSY y SERVICE_UNAVAILABLE sin mensajes falsos', async ({
  page,
}) => {
  await stub(page, { account: 1 });
  let directAttempt = 0;
  await page.route('**/api/v1/matches/*/result', (route) => {
    directAttempt++;
    if (directAttempt === 1) {
      return route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({
          error: {
            code: 'SERVICE_UNAVAILABLE',
            message: 'El servicio no está disponible. Inténtalo más tarde.',
            details: [],
          },
        }),
      });
    }
    return route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Ocurrió un error interno.',
          details: [],
        },
      }),
    });
  });
  await openMatch(page, uuid(501));
  await page.getByRole('button', { name: 'Registrar resultado' }).click();
  await page.getByLabel('Goles de Jugador 2').fill('2');
  await page.getByLabel('Goles de Jugador 7').fill('1');
  await page.getByRole('button', { name: 'Confirmar resultado' }).click();
  await expect(
    page.getByText('El servicio no está disponible en este momento. Inténtalo más tarde.'),
  ).toBeVisible();
  await expect(page.getByText(/almacenamiento de evidencias/i)).toHaveCount(0);

  await page.getByRole('button', { name: 'Confirmar resultado' }).click();
  await expect(
    page.getByText('El servicio no está disponible. Inténtalo más tarde.'),
  ).toBeVisible();
  await expect(page.getByText(/almacenamiento de evidencias/i)).toHaveCount(0);

  await stub(page, { account: 2 });
  let reportAttempt = 0;
  await page.route('**/api/v1/matches/*/report', (route) => {
    reportAttempt++;
    return route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({
        error: {
          code: reportAttempt === 1 ? 'STORAGE_UNAVAILABLE' : 'UPLOAD_BUSY',
          message: 'No disponible.',
          details: [],
        },
      }),
    });
  });
  await openMatch(page, uuid(501));
  await page.getByRole('button', { name: 'Reportar resultado' }).click();
  await page.getByLabel('Goles de Jugador 2').fill('2');
  await page.getByLabel('Goles de Jugador 7').fill('1');
  await page.locator('ion-modal input[type=file]').setInputFiles({
    name: 'evidencia.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    ),
  });
  await page.getByRole('button', { name: 'Enviar reporte' }).click();
  await expect(
    page.getByText('El almacenamiento de evidencias no está disponible. Inténtalo más tarde.'),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Enviar reporte' }).click();
  await expect(
    page.getByText('Hay demasiadas cargas de evidencias en curso. Inténtalo más tarde.'),
  ).toBeVisible();
});

test('aviso de baja histórico: etiqueta genérica y abre la vista del torneo', async ({ page }) => {
  await stub(page);
  await page.route('**/api/v1/tournaments/*/removal-notices/*', (route) =>
    route.fulfill({
      status: 404,
      contentType: 'application/json',
      body: JSON.stringify({
        error: { code: 'NOT_FOUND', message: 'No encontrado.', details: [] },
      }),
    }),
  );
  await page.route('**/api/v1/notifications**', (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path.endsWith('/unread-count')) return answer(route, { unreadCount: 1 });
    if (path.endsWith('/read-all')) return answer(route, { updatedCount: 1 });
    if (path === '/api/v1/notifications')
      return answer(route, {
        items: [
          {
            id: uuid(800),
            type: 'participation_ended',
            target: { kind: 'tournament', id: uuid(900), section: 'overview' },
            readAt: null,
            createdAt: stamp,
            updatedAt: stamp,
          },
        ],
        nextCursor: null,
      });
    if (path.endsWith('/read')) return answer(route, { id: uuid(800), readAt: stamp });
    return answer(route, {});
  });
  await page.goto('/notificaciones');
  await expect(page.getByText('Cambió la participación en un torneo')).toBeVisible();
  await page.getByRole('button', { name: 'Abrir: Cambió la participación en un torneo' }).click();
  await expect(page).toHaveURL(new RegExp(`/torneos/${uuid(900)}`));
  await expect(page.locator('app-tournament-page:visible')).toHaveCount(1);
});

test('aviso de expulsión: muestra el torneo, el motivo real y abre el torneo', async ({ page }) => {
  await stub(page);
  await page.route('**/api/v1/tournaments/*/removal-notices/*', (route) =>
    answer(route, {
      memberId: uuid(102),
      reason: 'expelled',
      audience: 'self',
      explanation: 'Incumplimiento grave y reiterado de las normas del torneo.',
      createdAt: stamp,
    }),
  );
  await page.route('**/api/v1/notifications**', (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path.endsWith('/unread-count')) return answer(route, { unreadCount: 1 });
    if (path === '/api/v1/notifications')
      return answer(route, {
        items: [
          {
            id: uuid(801),
            type: 'participation_expelled',
            target: { kind: 'tournament', id: uuid(900), section: 'overview' },
            readAt: null,
            createdAt: stamp,
            updatedAt: stamp,
          },
        ],
        nextCursor: null,
      });
    return answer(route, {});
  });
  await page.goto('/notificaciones');
  await expect(page.getByText('Expulsión en un torneo')).toBeVisible();
  await expect(page.getByText('Liga sintética')).toBeVisible();
  await page.getByRole('button', { name: 'Abrir: Expulsión en un torneo' }).click();
  const modal = page.locator('ion-modal.removal-notice-modal');
  await expect(modal).toBeVisible();
  await expect(modal.getByText('Expulsión', { exact: true })).toBeVisible();
  await expect(
    modal.getByText('Incumplimiento grave y reiterado de las normas del torneo.'),
  ).toBeVisible();
  await expect(
    modal.getByText(/Solo el jugador afectado y la organización autorizada/),
  ).toBeVisible();
  await modal.getByRole('button', { name: 'Ver torneo', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/torneos/${uuid(900)}`));
});

test('R2: la acción principal del partido no ocupa todo el escritorio', async ({ page }) => {
  await stub(page, { account: 2 });
  await page.setViewportSize({ width: 1440, height: 900 });
  await openMatch(page, uuid(501));
  const primary = page.locator('.action-footer .action').first();
  await expect(primary).toBeVisible();
  expect((await primary.boundingBox())!.width).toBeLessThanOrEqual(420);
  await expect(page.locator('.action-footer__buttons')).toHaveCSS('max-width', '416px');
});

test('error de consulta: no se presenta como error de guardado', async ({ page }) => {
  await stub(page);
  await page.route('**/api/v1/tournaments/bad-id', (route) =>
    route.fulfill({
      status: 422,
      contentType: 'application/json',
      body: JSON.stringify({
        error: {
          code: 'INVALID_IDENTIFIER',
          message: 'El identificador no es válido.',
          details: [],
        },
      }),
    }),
  );
  await page.goto('/torneos/bad-id');
  await expect(page.getByText(/No se pudo consultar el torneo/)).toBeVisible();
  await expect(
    page.getByText('Revisa la configuración. No se pudo guardar con estos datos.'),
  ).toHaveCount(0);
});

test('navegación: volver de un partido conserva la sección y el filtro', async ({ page }) => {
  await stub(page);
  await openTournament(page);
  await segment(page, 'Partidos').click();
  await segment(page, 'Finalizados').click();
  await page.locator('fc-matches-section button').first().click();
  await expect(page).toHaveURL(/\/partidos\//);
  const back = page.locator('app-match-detail-page:visible').getByRole('link', { name: 'Volver' });
  await expect(back).toHaveAttribute('href', /\/torneos\/[^?]+\?ver=partidos$/);
  await back.click();
  await expect(page).toHaveURL(new RegExp(`/torneos/${uuid(900)}\\?ver=partidos$`));
  await expect(segment(page, 'Partidos')).toHaveClass(/segment-button-checked/);
  await expect(segment(page, 'Finalizados')).toHaveClass(/segment-button-checked/);
  await expect(
    page.getByText('Revisa la configuración. No se pudo guardar con estos datos.'),
  ).toHaveCount(0);

  await page.locator('fc-matches-section button').first().click();
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`/torneos/${uuid(900)}\\?ver=partidos$`));
  await expect(segment(page, 'Finalizados')).toHaveClass(/segment-button-checked/);
});

test('navegación: volver del cuadro conserva la sección', async ({ page }) => {
  await stub(page, { mode: 'knockout' });
  await openTournament(page);
  await segment(page, 'Cuadro').click();
  await page.locator('fc-bracket-tie button').first().click();
  await expect(page).toHaveURL(/\/partidos\//);
  const back = page.locator('app-match-detail-page:visible').getByRole('link', { name: 'Volver' });
  await expect(back).toHaveAttribute('href', /\/torneos\/[^?]+\?ver=competicion$/);
  await back.click();
  await expect(page).toHaveURL(new RegExp(`/torneos/${uuid(900)}\\?ver=competicion$`));
  await expect(segment(page, 'Cuadro')).toHaveClass(/segment-button-checked/);
});

test('listado: crear junto al título y navegación Web sin duplicar acciones', async ({ page }) => {
  await stub(page);
  await page.goto('/torneos');
  await expect(page.getByRole('button', { name: '+ Crear torneo' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Unirse por código' })).toBeVisible();
  await expect(page.locator('.identity-header ion-button[aria-label="Crear torneo"]')).toHaveCount(
    0,
  );
  await expect(page.getByRole('navigation', { name: 'Principal' })).toBeVisible();
  await expect(page.locator('.identity-header .arena-brand fc-brand-logo').first()).toBeVisible();
});

test('Web: escritorio, tablet y móvil en ambos temas sin desbordamiento', async ({ page }) => {
  await stub(page);
  await openTournament(page);
  for (const theme of ['dark', 'light'] as const) {
    await page.evaluate(
      (value) => document.documentElement.setAttribute('data-theme', value),
      theme,
    );
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    for (const [width, height] of [
      [1440, 900],
      [1024, 768],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width, height });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(1);
    }
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/torneos');
  for (const [width, height] of [
    [1440, 900],
    [1024, 768],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  }

  await openMatch(page, uuid(501));
  await page.setViewportSize({ width: 390, height: 844 });
  const matchOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(matchOverflow).toBeLessThanOrEqual(1);
});
