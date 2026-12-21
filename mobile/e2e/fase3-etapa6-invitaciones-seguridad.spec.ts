import { test, expect, type Page, type Route } from '@playwright/test';

// Fase 3 — Etapa 6 (móvil, API simulada): Invitaciones recibidas en Torneos,
// Gestión → Invitaciones personales (oculta para colaboradores), selector de amigos,
// avatar suprimido por bloqueo y denuncia de evidencia deportiva.
const uuid = (n: number) => `f47ac10b-58cc-4372-a567-${String(n).padStart(12, '0')}`;
const stamp = '2026-12-20T12:00:00.000Z';

const answer = (route: Route, body: unknown, status = 200) =>
  route.fulfill({
    status,
    contentType: 'application/json',
    body: body === undefined ? '' : JSON.stringify(body),
  });

const makeUser = (n: number, username: string) => ({
  publicId: uuid(n),
  publicNumber: String(30000000 + n),
  username,
  leagueName: 'Liga Movil',
  avatar: null,
  avatarSuppressed: false,
});

async function setupMobileEtapa6(
  page: Page,
  role: 'organizer' | 'collaborator' | 'participant',
  theme: 'dark' | 'light' = 'dark',
) {
  await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
  const proof = { csrfToken: 'etapa6-mobile-csrf', csrfExpiresAt: stamp };
  const tournamentId = uuid(901);
  const matchId = uuid(991);
  const evidenceId = uuid(999);
  const tournamentDetail = {
    id: tournamentId,
    name: 'Copa Movil',
    description: 'Descripción móvil.',
    badge: 'trophy',
    format: 'knockout',
    maxParticipants: 8,
    advanceMode: 'free',
    status: 'open',
    participantCount: 5,
    inviteCode: 'FCM-MOV',
    joinLink: '/join/FCM-MOV',
    role,
    organizerPublicId: role === 'organizer' ? uuid(1) : uuid(2),
    createdAt: stamp,
    updatedAt: stamp,
    startDate: null,
  };
  const myInv = {
    id: uuid(801),
    status: 'pending' as 'pending' | 'accepted' | 'rejected',
    tournamentId,
    tournamentName: 'Copa Movil',
    tournamentFormat: 'knockout' as const,
    tournamentStatus: 'open' as const,
    occupiedSlots: 5,
    maxParticipants: 8,
    alreadyMember: false,
    canAccept: true,
    inviter: makeUser(2, 'OrgUno'),
    currentOrganizer: makeUser(3, 'OrgDos'),
    invitee: makeUser(1, 'JugadorDemo'),
    createdAt: stamp,
    respondedAt: null as string | null,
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
        accessToken: 'etapa6.mobile.access',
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
          leagueName: 'Liga Movil',
          avatar: null,
          statistics: null,
          history: [],
        },
      });
    }
    if (url.pathname.endsWith('/unread-count')) return answer(route, { unreadCount: 1 });
    if (url.pathname === '/api/v1/invitations') {
      const status = url.searchParams.get('status') ?? 'pending';
      const items =
        (status === 'pending' && myInv.status === 'pending') ||
        (status === 'history' && myInv.status !== 'pending')
          ? [myInv]
          : [];
      return answer(route, { page: 1, limit: 4, total: items.length, items });
    }
    if (url.pathname === `/api/v1/invitations/${uuid(801)}` && request.method() === 'GET') {
      return answer(route, myInv);
    }
    if (url.pathname === `/api/v1/invitations/${uuid(801)}/reject` && request.method() === 'POST') {
      myInv.status = 'rejected';
      myInv.respondedAt = stamp;
      return answer(route, myInv);
    }
    if (url.pathname === '/api/v1/tournaments') {
      return answer(route, { page: 1, limit: 20, total: 1, items: [tournamentDetail] });
    }
    if (url.pathname === `/api/v1/tournaments/${tournamentId}`) {
      return answer(route, tournamentDetail);
    }
    if (url.pathname === `/api/v1/tournaments/${tournamentId}/invitations`) {
      return answer(route, { page: 1, limit: 4, total: 0, items: [] });
    }
    if (url.pathname === `/api/v1/tournaments/${tournamentId}/invitations/eligible-friends`) {
      return answer(route, {
        page: 1,
        limit: 4,
        total: 1,
        tournamentFull: false,
        tournamentOpen: true,
        items: [{ user: makeUser(4, 'AmigoMovil'), state: 'eligible', cooldownUntil: null }],
      });
    }
    if (url.pathname === `/api/v1/tournaments/${tournamentId}/members`) {
      return answer(route, {
        items: [
          {
            publicId: uuid(1),
            username: 'JugadorDemo',
            isOrganizer: role === 'organizer',
            isCollaborator: role === 'collaborator',
            isParticipant: true,
            status: 'active',
            participationStatus: 'active',
            avatarSuppressed: false,
          },
          {
            publicId: uuid(2),
            username: 'RivalBloqueado',
            isOrganizer: role !== 'organizer',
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
            homeScore: 0,
            awayScore: 1,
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
        homeScore: 0,
        awayScore: 1,
        status: 'reported',
        report: {
          id: uuid(995),
          homeScore: 0,
          awayScore: 1,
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
    if (url.pathname === '/api/v1/reports' && request.method() === 'POST') {
      return answer(route, { id: uuid(971), status: 'received', createdAt: stamp }, 201);
    }
    return answer(
      route,
      { error: { code: 'NOT_FOUND', message: 'No encontrado', details: [] } },
      404,
    );
  });
}

test('Móvil Etapa 6: Invitaciones recibidas, colaborador sin Invitaciones personales, avatar suprimido y denuncia de evidencia', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setupMobileEtapa6(page, 'collaborator', 'dark');

  // 1. Invitaciones recibidas desde Torneos + rechazo confirmado.
  await page.goto('/torneos');
  await page.getByRole('button', { name: /Invitaciones\s+1/ }).click();
  await expect(page).toHaveURL(/\/torneos\?vista=invitaciones/);
  await page.getByRole('button', { name: 'Ver invitación' }).click();
  const modal = page.locator('ion-modal.invitation-modal');
  await expect(modal.getByText('@OrgUno')).toBeVisible();
  await expect(modal.getByText('@OrgDos')).toBeVisible();
  await modal.getByRole('button', { name: 'Rechazar', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Rechazar' }).click();
  await expect(modal.getByRole('heading', { name: 'Invitación rechazada' })).toBeVisible();
  await modal.getByRole('button', { name: 'Cerrar', exact: true }).click();

  // 2. Colaborador NO ve Invitaciones personales en Gestión.
  await page.goto(`/torneos/${uuid(901)}?ver=admin`);
  await expect(page.getByRole('heading', { name: 'Competición' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Invitaciones personales' })).toHaveCount(0);

  // 3. Jugadores muestra avatar suprimido y Detalle de partido permite denunciar evidencia.
  await page.goto(`/torneos/${uuid(901)}?ver=jugadores`);
  await expect(page.locator('.avatar--suppressed')).toHaveCount(1);

  await page.goto(`/torneos/${uuid(901)}/partidos/${uuid(991)}`);
  await page
    .getByRole('button', { name: /Ver evidencia|Ampliar evidencia|Evidencia/i })
    .first()
    .click();
  await page
    .locator('ion-modal.evidence-modal')
    .getByRole('button', { name: 'Denunciar evidencia' })
    .click();
  const reportModal = page.locator('ion-modal.report-modal');
  await expect(reportModal.getByRole('heading', { name: 'Denunciar evidencia' })).toBeVisible();
});

test('Móvil Etapa 6: 320px sin desbordamiento en Invitaciones recibidas en tema oscuro y claro', async ({
  page,
}) => {
  for (const theme of ['dark', 'light'] as const) {
    await page.setViewportSize({ width: 320, height: 640 });
    await setupMobileEtapa6(page, 'participant', theme);
    await page.goto('/torneos?vista=invitaciones');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  }
});
