import { test, expect, type Page, type Route } from '@playwright/test';

// Fase 3 — Etapa 6 (Web, API simulada): RF-09 (Invitaciones recibidas + modal con todos los
// estados, Gestión → Invitaciones personales + selector de amigos + revocación), supresión
// de avatares por bloqueo y denuncias sobre torneo, jugador y evidencia deportiva.
const uuid = (n: number) => `f47ac10b-58cc-4372-a567-${String(n).padStart(12, '0')}`;
const stamp = '2026-12-20T12:00:00.000Z';

const answer = (route: Route, body: unknown, status = 200) =>
  route.fulfill({
    status,
    contentType: 'application/json',
    body: body === undefined ? '' : JSON.stringify(body),
  });

const makeUser = (n: number, username: string, avatarSuppressed = false) => ({
  publicId: uuid(n),
  publicNumber: String(30000000 + n),
  username,
  leagueName: 'Liga Norte',
  avatar: null,
  avatarSuppressed,
});

interface Etapa6State {
  role: 'organizer' | 'collaborator' | 'participant';
  myInvitations: Array<{
    id: string;
    status: 'pending' | 'accepted' | 'rejected' | 'revoked' | 'invalidated';
    tournamentId: string;
    tournamentName: string;
    tournamentFormat: 'league' | 'knockout' | 'groups';
    tournamentStatus: 'draft' | 'open' | 'in_progress' | 'finished' | 'cancelled';
    occupiedSlots: number;
    maxParticipants: number;
    alreadyMember: boolean;
    canAccept: boolean;
    inviter: ReturnType<typeof makeUser>;
    currentOrganizer: ReturnType<typeof makeUser>;
    invitee: ReturnType<typeof makeUser>;
    createdAt: string;
    respondedAt: string | null;
  }>;
  sentInvitations: Array<{
    id: string;
    status: 'pending' | 'accepted' | 'rejected' | 'revoked' | 'invalidated';
    tournamentId: string;
    tournamentName: string;
    tournamentFormat: 'league' | 'knockout' | 'groups';
    tournamentStatus: 'draft' | 'open' | 'in_progress' | 'finished' | 'cancelled';
    occupiedSlots: number;
    maxParticipants: number;
    alreadyMember: boolean;
    canAccept: boolean;
    inviter: ReturnType<typeof makeUser>;
    currentOrganizer: ReturnType<typeof makeUser>;
    invitee: ReturnType<typeof makeUser>;
    createdAt: string;
    respondedAt: string | null;
  }>;
  eligibleFriends: Array<{
    user: ReturnType<typeof makeUser>;
    state:
      | 'eligible'
      | 'pending_invitation'
      | 'already_member'
      | 'cooldown'
      | 'tournament_full'
      | 'tournament_closed';
    cooldownUntil: string | null;
  }>;
  reports: Array<{ targetType: string; targetId: string; category: string }>;
  blockedUsers: string[];
  refreshFullToAvailable: boolean;
}

function createState(role: Etapa6State['role'] = 'organizer'): Etapa6State {
  const me = makeUser(1, 'JugadorDemo');
  const orgOriginal = makeUser(2, 'OrgOriginal');
  const orgActual = makeUser(3, 'OrgNuevo');
  const amigoElegible = makeUser(4, 'AmigoElegible');
  const amigoPendiente = makeUser(5, 'AmigoPendiente');
  const amigoEnEspera = makeUser(6, 'AmigoEspera');

  return {
    role,
    myInvitations: [
      {
        id: uuid(801),
        status: 'pending',
        tournamentId: uuid(901),
        tournamentName: 'Copa Abierta',
        tournamentFormat: 'knockout',
        tournamentStatus: 'open',
        occupiedSlots: 5,
        maxParticipants: 8,
        alreadyMember: false,
        canAccept: true,
        inviter: orgOriginal,
        currentOrganizer: orgActual, // Transferido
        invitee: me,
        createdAt: stamp,
        respondedAt: null,
      },
      {
        id: uuid(802),
        status: 'pending',
        tournamentId: uuid(902),
        tournamentName: 'Copa Sin Cupos',
        tournamentFormat: 'league',
        tournamentStatus: 'open',
        occupiedSlots: 8,
        maxParticipants: 8,
        alreadyMember: false,
        canAccept: false,
        inviter: orgActual,
        currentOrganizer: orgActual,
        invitee: me,
        createdAt: stamp,
        respondedAt: null,
      },
      {
        id: uuid(803),
        status: 'pending',
        tournamentId: uuid(903),
        tournamentName: 'Copa Ya Inscrito',
        tournamentFormat: 'groups',
        tournamentStatus: 'open',
        occupiedSlots: 6,
        maxParticipants: 8,
        alreadyMember: true,
        canAccept: true,
        inviter: orgActual,
        currentOrganizer: orgActual,
        invitee: me,
        createdAt: stamp,
        respondedAt: null,
      },
      {
        id: uuid(804),
        status: 'revoked',
        tournamentId: uuid(904),
        tournamentName: 'Copa Revocada',
        tournamentFormat: 'knockout',
        tournamentStatus: 'open',
        occupiedSlots: 4,
        maxParticipants: 8,
        alreadyMember: false,
        canAccept: false,
        inviter: orgActual,
        currentOrganizer: orgActual,
        invitee: me,
        createdAt: stamp,
        respondedAt: stamp,
      },
    ],
    sentInvitations: [
      {
        id: uuid(851),
        status: 'pending',
        tournamentId: uuid(901),
        tournamentName: 'Copa Abierta',
        tournamentFormat: 'knockout',
        tournamentStatus: 'open',
        occupiedSlots: 5,
        maxParticipants: 8,
        alreadyMember: false,
        canAccept: true,
        inviter: me,
        currentOrganizer: me,
        invitee: amigoPendiente,
        createdAt: stamp,
        respondedAt: null,
      },
    ],
    eligibleFriends: [
      { user: amigoElegible, state: 'eligible', cooldownUntil: null },
      { user: amigoPendiente, state: 'pending_invitation', cooldownUntil: null },
      { user: amigoEnEspera, state: 'cooldown', cooldownUntil: '2026-12-21T18:00:00.000Z' },
    ],
    reports: [],
    blockedUsers: [],
    refreshFullToAvailable: false,
  };
}

async function stubEtapa6(page: Page, state: Etapa6State, theme: 'dark' | 'light' = 'dark') {
  await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
  const proof = { csrfToken: 'etapa6-csrf', csrfExpiresAt: stamp };

  const tournamentId = uuid(901);
  const matchId = uuid(991);
  const evidenceId = uuid(999);

  const tournamentDetail = {
    id: tournamentId,
    name: 'Copa Abierta',
    description: 'Descripción del torneo de prueba.',
    badge: 'trophy',
    format: 'knockout',
    maxParticipants: 8,
    advanceMode: 'free',
    status: 'open',
    participantCount: 5,
    inviteCode: 'FCM-2026',
    joinLink: '/join/FCM-2026',
    role: state.role,
    organizerPublicId: state.role === 'organizer' ? uuid(1) : uuid(2),
    createdAt: stamp,
    updatedAt: stamp,
    startDate: null,
  };

  await page.context().route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return route.abort();
    if (!url.pathname.startsWith('/api/v1/')) return route.fallback();
    if (request.method() === 'OPTIONS') return answer(route, undefined, 204);
    if (url.pathname.endsWith('/auth/csrf')) return answer(route, proof);
    if (/\/auth\/(refresh|login)$/.test(url.pathname)) {
      return answer(route, {
        ...proof,
        accessToken: 'etapa6.access',
        tokenType: 'Bearer',
        expiresIn: 900,
        sessionExpiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      });
    }
    if (url.pathname === '/api/v1/users/me') {
      return answer(route, {
        email: 'etapa6@fcmatch.test',
        emailVerifiedAt: stamp,
        profile: {
          publicId: uuid(1),
          publicNumber: '30000001',
          username: 'JugadorDemo',
          leagueName: 'Liga Norte',
          avatar: null,
          statistics: null,
          history: [],
        },
      });
    }
    if (url.pathname.endsWith('/unread-count')) return answer(route, { unreadCount: 2 });

    // RF-09 Received invitations
    if (url.pathname === '/api/v1/invitations' && request.method() === 'GET') {
      const status = url.searchParams.get('status') ?? 'pending';
      const pageNum = Number(url.searchParams.get('page') ?? '1');
      const limit = Number(url.searchParams.get('limit') ?? '4');
      const list = state.myInvitations.filter((inv) =>
        status === 'history' ? inv.status !== 'pending' : inv.status === 'pending',
      );
      const start = (pageNum - 1) * limit;
      return answer(route, {
        page: pageNum,
        limit,
        total: list.length,
        items: list.slice(start, start + limit),
      });
    }
    const myInvDetail = /^\/api\/v1\/invitations\/([^/]+)$/.exec(url.pathname);
    if (myInvDetail && request.method() === 'GET') {
      const found = state.myInvitations.find((inv) => inv.id === myInvDetail[1]);
      if (!found) {
        return answer(
          route,
          { error: { code: 'NOT_FOUND', message: 'Invitación no encontrada', details: [] } },
          404,
        );
      }
      if (found.id === uuid(802) && state.refreshFullToAvailable) {
        found.occupiedSlots = 7;
        found.canAccept = true;
      }
      return answer(route, found);
    }
    const myInvAction = /^\/api\/v1\/invitations\/([^/]+)\/(accept|reject)$/.exec(url.pathname);
    if (myInvAction && request.method() === 'POST') {
      const [, id, action] = myInvAction;
      const found = state.myInvitations.find((inv) => inv.id === id);
      if (!found) {
        return answer(
          route,
          { error: { code: 'NOT_FOUND', message: 'No encontrada', details: [] } },
          404,
        );
      }
      if (action === 'accept') {
        const outcome = found.alreadyMember ? 'already_member' : 'joined';
        found.status = 'accepted';
        found.respondedAt = stamp;
        return answer(route, { outcome, invitation: found, tournament: tournamentDetail });
      }
      found.status = 'rejected';
      found.respondedAt = stamp;
      return answer(route, found);
    }

    // RF-09 Organizer invitations & eligible friends
    if (url.pathname === `/api/v1/tournaments/${tournamentId}/invitations/eligible-friends`) {
      const query = (url.searchParams.get('query') ?? '').toLowerCase();
      const filtered = state.eligibleFriends.filter(
        (f) =>
          !query ||
          f.user.username.toLowerCase().includes(query) ||
          f.user.publicNumber.includes(query),
      );
      return answer(route, {
        page: 1,
        limit: 4,
        total: filtered.length,
        tournamentFull: false,
        tournamentOpen: true,
        items: filtered.slice(0, 4),
      });
    }
    if (
      url.pathname === `/api/v1/tournaments/${tournamentId}/invitations` &&
      request.method() === 'GET'
    ) {
      const status = url.searchParams.get('status') ?? 'pending';
      const list = state.sentInvitations.filter((inv) =>
        status === 'history' ? inv.status !== 'pending' : inv.status === 'pending',
      );
      return answer(route, { page: 1, limit: 4, total: list.length, items: list });
    }
    if (
      url.pathname === `/api/v1/tournaments/${tournamentId}/invitations` &&
      request.method() === 'POST'
    ) {
      const body = request.postDataJSON() as { targetPublicId: string };
      const friend = state.eligibleFriends.find(
        (f) =>
          f.user.publicNumber === body.targetPublicId || f.user.publicId === body.targetPublicId,
      );
      if (friend) friend.state = 'pending_invitation';
      const created = {
        id: uuid(890),
        status: 'pending' as const,
        tournamentId,
        tournamentName: tournamentDetail.name,
        tournamentFormat: 'knockout' as const,
        tournamentStatus: 'open' as const,
        occupiedSlots: 5,
        maxParticipants: 8,
        alreadyMember: false,
        canAccept: true,
        inviter: makeUser(1, 'JugadorDemo'),
        currentOrganizer: makeUser(1, 'JugadorDemo'),
        invitee: friend?.user ?? makeUser(4, 'AmigoElegible'),
        createdAt: stamp,
        respondedAt: null,
      };
      state.sentInvitations = [created, ...state.sentInvitations];
      return answer(route, created, 201);
    }
    const revokeMatch = new RegExp(
      `^/api/v1/tournaments/${tournamentId}/invitations/([^/]+)/revoke$`,
    ).exec(url.pathname);
    if (revokeMatch && request.method() === 'POST') {
      const found = state.sentInvitations.find((inv) => inv.id === revokeMatch[1]);
      if (found) {
        found.status = 'revoked';
        found.respondedAt = stamp;
      }
      return answer(route, found);
    }

    // Tournaments & Matches
    if (url.pathname === '/api/v1/tournaments') {
      return answer(route, { page: 1, limit: 20, total: 1, items: [tournamentDetail] });
    }
    if (url.pathname === `/api/v1/tournaments/${tournamentId}`) {
      return answer(route, tournamentDetail);
    }
    if (url.pathname === `/api/v1/tournaments/${tournamentId}/members`) {
      return answer(route, {
        items: [
          {
            publicId: uuid(1),
            username: 'JugadorDemo',
            isOrganizer: state.role === 'organizer',
            isCollaborator: state.role === 'collaborator',
            isParticipant: true,
            status: 'active',
            participationStatus: 'active',
            avatarSuppressed: false,
          },
          {
            publicId: uuid(2),
            username: 'RivalBloqueado',
            isOrganizer: state.role !== 'organizer',
            isCollaborator: false,
            isParticipant: true,
            status: 'active',
            participationStatus: 'active',
            avatarSuppressed: true,
          },
        ],
      });
    }
    if (url.pathname === `/api/v1/tournaments/${tournamentId}/matches`) {
      return answer(route, {
        items: [
          {
            id: matchId,
            tournamentId,
            stage: 'knockout',
            round: 1,
            leg: 1,
            tieId: uuid(980),
            groupId: null,
            homePublicId: uuid(1),
            homeUsername: 'JugadorDemo',
            awayPublicId: uuid(2),
            awayUsername: 'RivalBloqueado',
            homeScore: 1,
            awayScore: 2,
            status: 'reported',
            reportedBy: uuid(2),
            hasEvidence: true,
            reportedAt: stamp,
            updatedAt: stamp,
          },
        ],
      });
    }
    if (url.pathname === `/api/v1/tournaments/${tournamentId}/bracket`) {
      return answer(route, { rounds: [] });
    }
    if (url.pathname === `/api/v1/tournaments/${tournamentId}/standings`) {
      return answer(route, { rows: [] });
    }
    if (url.pathname === `/api/v1/tournaments/${tournamentId}/groups`) {
      return answer(route, { groups: [] });
    }
    if (url.pathname === `/api/v1/matches/${matchId}`) {
      return answer(route, {
        id: matchId,
        tournamentId,
        stage: 'knockout',
        round: 1,
        leg: 1,
        tieId: uuid(980),
        groupId: null,
        homePublicId: uuid(1),
        homeUsername: 'JugadorDemo',
        awayPublicId: uuid(2),
        awayUsername: 'RivalBloqueado',
        homeScore: 1,
        awayScore: 2,
        status: 'reported',
        report: {
          id: uuid(995),
          homeScore: 1,
          awayScore: 2,
          reporterPublicId: uuid(2),
          createdAt: stamp,
          autoConfirmAt: '2026-12-21T12:00:00.000Z',
        },
        dispute: null,
        hasEvidence: true,
        updatedAt: stamp,
      });
    }
    if (url.pathname === `/api/v1/matches/${matchId}/evidence`) {
      return answer(route, {
        items: [
          {
            id: evidenceId,
            contentType: 'image/webp',
            size: 1024,
            url: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2240%22 height=%2240%22/%3E',
            expiresAt: '2026-12-20T13:00:00.000Z',
          },
        ],
      });
    }
    if (url.pathname === `/api/v1/matches/${matchId}/audit`) {
      return answer(route, { items: [], nextCursor: null });
    }

    // Blocks & Reports
    if (url.pathname === '/api/v1/blocks' && request.method() === 'POST') {
      const body = request.postDataJSON() as { targetPublicId: string };
      state.blockedUsers.push(body.targetPublicId);
      return answer(
        route,
        {
          blocked: {
            publicId: body.targetPublicId,
            publicNumber: '30000002',
            username: 'RivalBloqueado',
            blockedAt: stamp,
          },
        },
        201,
      );
    }
    if (url.pathname === '/api/v1/reports' && request.method() === 'POST') {
      const body = request.postDataJSON() as {
        targetType: string;
        targetId: string;
        category: string;
      };
      state.reports.push(body);
      return answer(route, { id: uuid(970), status: 'received', createdAt: stamp }, 201);
    }

    return answer(
      route,
      { error: { code: 'NOT_FOUND', message: 'No encontrado', details: [] } },
      404,
    );
  });
}

test('Web Etapa 6: Torneos -> Invitaciones recibidas cubre transferida, Sin cupos + Actualizar, Ya participas e Historial', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const state = createState('participant');
  await stubEtapa6(page, state, 'dark');

  await page.goto('/torneos');
  await expect(page.getByRole('button', { name: /Invitaciones\s+3/ })).toBeVisible();
  await page.getByRole('button', { name: /Invitaciones\s+3/ }).click();
  await expect(page).toHaveURL(/\/torneos\?vista=invitaciones/);

  // Transferida muestra Invitó + Organiza; aceptar une al torneo.
  await expect(page.locator('.invitation-card__body').first()).toContainText(
    /Invitó @OrgOriginal\s*·\s*Organiza @OrgNuevo/,
  );
  await page.getByRole('button', { name: 'Ver invitación' }).first().click();
  const modal = page.locator('ion-modal.invitation-modal');
  await expect(modal.getByText('@OrgOriginal')).toBeVisible();
  await expect(modal.getByText('@OrgNuevo')).toBeVisible();
  await modal.getByRole('button', { name: 'Aceptar', exact: true }).click();
  await expect(modal.getByRole('heading', { name: 'Invitación aceptada' })).toBeVisible();
  await modal.getByRole('button', { name: 'Cerrar', exact: true }).click();

  // Sin cupos muestra Actualizar y sigue pendiente hasta que haya plaza.
  await page.goto(`/torneos?vista=invitaciones&detalle=${uuid(802)}`);
  await expect(
    modal.getByText(
      'Sin cupos por ahora. La invitación sigue pendiente mientras el torneo siga abierto.',
    ),
  ).toBeVisible();
  state.refreshFullToAvailable = true;
  await modal.getByRole('button', { name: 'Actualizar' }).click();
  await expect(modal.getByRole('button', { name: 'Aceptar', exact: true })).toBeVisible();
  await modal.getByLabel('Cerrar invitación').click();

  // Ya participas muestra aceptación explícita sin duplicar plaza.
  await page.goto(`/torneos?vista=invitaciones&detalle=${uuid(803)}`);
  await expect(
    modal.getByText('Ya participas en este torneo. Aceptar no duplica tu plaza.'),
  ).toBeVisible();
  await modal.getByRole('button', { name: 'Aceptar invitación' }).click();
  await expect(
    modal.getByText('Ya participabas en este torneo; tu plaza no cambió.'),
  ).toBeVisible();
  await modal.getByRole('button', { name: 'Cerrar', exact: true }).click();

  // Historial muestra invitaciones revocadas.
  await page.locator('ion-segment.invite-filter ion-segment-button[value="historial"]').click();
  await expect(page.getByText('Copa Revocada')).toBeVisible();
});

test('Web Etapa 6: Gestión -> Invitaciones personales (solo organizador), selector con searchbar y revocación', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const state = createState('organizer');
  await stubEtapa6(page, state, 'light');

  await page.goto(`/torneos/${uuid(901)}?ver=admin`);
  await expect(page.getByRole('heading', { name: 'Enlace y código' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Invitaciones personales' })).toBeVisible();

  // Selector de amigos con ion-searchbar y acción individual Invitar.
  await page.getByRole('button', { name: 'Invitar amigos' }).click();
  const picker = page.locator('ion-modal.friend-picker-modal');
  await expect(picker.getByText('@AmigoElegible')).toBeVisible();
  await expect(picker.getByText('Invitado', { exact: true })).toBeVisible();
  await picker.getByRole('button', { name: 'Invitar', exact: true }).click();
  await expect(picker.getByRole('button', { name: 'Invitar', exact: true })).toHaveCount(0);
  await picker.getByLabel('Cerrar selector de amigos').click();

  // Revocar invitación pendiente con confirmación.
  await page.getByRole('button', { name: 'Revocar invitación' }).first().click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Revocar invitación' }).click();
  await expect(page.getByText('1 pendiente')).toBeVisible();
});

test('Web Etapa 6: avatar suprimido por bloqueo, denuncia de torneo, denuncia/bloqueo en Jugadores y denuncia de evidencia', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const state = createState('participant');
  await stubEtapa6(page, state, 'dark');

  // 1. Denunciar torneo (nombre / descripción) como participante.
  await page.goto(`/torneos/${uuid(901)}?ver=jugadores`);
  await expect(page.locator('.avatar--suppressed')).toHaveCount(1);
  await page.getByLabel('Denunciar torneo').click();
  const reportModal = page.locator('ion-modal.report-modal');
  await expect(reportModal.getByRole('heading', { name: 'Denunciar torneo' })).toBeVisible();
  await reportModal.locator('ion-select[label="Motivo *"]').click();
  await page.getByRole('radio', { name: 'Contenido violento u ofensivo' }).click();
  await reportModal.getByRole('button', { name: 'Enviar denuncia' }).click();
  await expect(reportModal.getByRole('heading', { name: 'Denuncia recibida' })).toBeVisible();
  await reportModal.getByRole('button', { name: 'Cerrar', exact: true }).click();

  // 2. Jugadores: acción Bloquear usuario desde ActionSheet.
  await page.getByLabel('Acciones para RivalBloqueado').click();
  await page.getByRole('button', { name: 'Bloquear usuario' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Bloquear' }).click();
  await expect.poll(() => state.blockedUsers).toContain(uuid(2));

  // 3. Detalle de partido -> abrir Evidencia -> Denunciar evidencia (separado de Reportar/Disputar).
  await page.goto(`/torneos/${uuid(901)}/partidos/${uuid(991)}`);
  await page
    .getByRole('button', { name: /Ver evidencia|Ampliar evidencia|Evidencia/i })
    .first()
    .click();
  const evidenceModal = page.locator('ion-modal.evidence-modal');
  await expect(evidenceModal.getByRole('button', { name: 'Denunciar evidencia' })).toBeVisible();
  await evidenceModal.getByRole('button', { name: 'Denunciar evidencia' }).click();
  await expect(reportModal.getByRole('heading', { name: 'Denunciar evidencia' })).toBeVisible();
  await reportModal.locator('ion-select[label="Motivo *"]').click();
  await page.getByRole('radio', { name: 'Spam u otros motivos' }).click();
  await reportModal.getByRole('button', { name: 'Enviar denuncia' }).click();
  await expect(reportModal.getByRole('heading', { name: 'Denuncia recibida' })).toBeVisible();
  expect(state.reports.map((r) => r.targetType)).toEqual(['tournament_name', 'match_evidence']);
});

test('Web Etapa 6: 320px sin desbordamiento en Invitaciones recibidas en tema oscuro y claro', async ({
  page,
}) => {
  for (const theme of ['dark', 'light'] as const) {
    await page.setViewportSize({ width: 320, height: 640 });
    const state = createState('participant');
    await stubEtapa6(page, state, theme);
    await page.goto('/torneos?vista=invitaciones');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  }
});
