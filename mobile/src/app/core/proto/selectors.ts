import {
  Match,
  MatchStatus,
  ParticipationStatus,
  Player,
  StandingRow,
  Tie,
  Tournament,
  TournamentStatus,
  StandingTone,
} from './models';

const legOrder: Record<string, number> = { Ida: 0, Vuelta: 1, Adicional: 2 };

export interface TieLegView {
  id: string;
  label: string;
  homeId: string;
  awayId: string;
  homeGoals: number | null;
  awayGoals: number | null;
  status: MatchStatus;
}

export interface TieView {
  homeGoals: number | null;
  awayGoals: number | null;
  legs: TieLegView[];
  status: 'waiting' | 'pending' | 'reported' | 'disputed' | 'confirmed';
  winnerId: string | null;
  hasAdditional: boolean;
  provisional: boolean;
}

export function playerById(t: Tournament, id: string | null): Player | null {
  if (!id) return null;
  const active = t.participants.find((p) => p.id === id);
  if (active) return active;
  const identity = t.identities?.[id];
  return identity
    ? {
        id,
        publicId: id,
        username: identity.username,
        tone: identity.tone,
        status: identity.status,
        participationStatus: identity.participationStatus,
        avatarSuppressed: identity.avatarSuppressed,
      }
    : null;
}

export function playerName(t: Tournament, id: string | null): string {
  return playerById(t, id)?.username ?? 'Por definir';
}

/**
 * Estado de participación efectivo para la etiqueta. El contrato A1 manda;
 * `unknown` es legado sin historial y no se presenta como retiro inventado.
 */
function participationFlag(t: Tournament, id: string | null): ParticipationStatus | undefined {
  if (!id) return undefined;
  const identity = t.identities?.[id];
  const participation = identity?.participationStatus;
  const status = identity?.status ?? playerById(t, id)?.status;
  if (participation && participation !== 'active' && participation !== 'none') {
    return participation;
  }
  return status && status !== 'active' ? status : participation;
}

/** Etiqueta compacta para distinguir una baja sin perder su identidad. */
export function playerFlag(t: Tournament, id: string | null): string {
  const status = participationFlag(t, id);
  if (status === 'withdrawn') return 'Retirado';
  if (status === 'expelled') return 'Expulsado';
  if (status === 'disqualified') return 'Descalificado';
  if (status === 'unknown') return 'Sin historial';
  return '';
}

export function playerFlagTone(
  t: Tournament,
  id: string | null,
): 'warning' | 'danger' | 'locked' | '' {
  const status = participationFlag(t, id);
  if (status === 'withdrawn') return 'warning';
  if (status === 'expelled' || status === 'disqualified') return 'danger';
  if (status === 'unknown') return 'locked';
  return '';
}

export function matchesForTie(t: Tournament, tie: Tie): Match[] {
  return t.matches
    .filter((m) => m.tieId === tie.id)
    .sort((a, b) => (legOrder[a.leg ?? ''] ?? 0) - (legOrder[b.leg ?? ''] ?? 0));
}

export function tieView(t: Tournament, tie: Tie): TieView {
  const matches = matchesForTie(t, tie);
  const confirmed = matches.filter(
    (m) => m.status === 'confirmed' && m.homeGoals !== null && m.awayGoals !== null,
  );
  const additional = confirmed.find((m) => m.leg === 'Adicional');
  const base = confirmed.filter((m) => m.leg !== 'Adicional');
  let homeGoals: number | null = null;
  let awayGoals: number | null = null;

  if (additional) {
    homeGoals =
      (additional.homeId === tie.homeId ? additional.homeGoals : additional.awayGoals) ?? 0;
    awayGoals =
      (additional.homeId === tie.homeId ? additional.awayGoals : additional.homeGoals) ?? 0;
  } else if (base.length) {
    homeGoals = 0;
    awayGoals = 0;
    for (const m of base) {
      if (m.homeId === tie.homeId) {
        homeGoals += m.homeGoals ?? 0;
        awayGoals += m.awayGoals ?? 0;
      } else {
        homeGoals += m.awayGoals ?? 0;
        awayGoals += m.homeGoals ?? 0;
      }
    }
  }

  const hasDispute = matches.some((m) => m.status === 'disputed');
  const hasReported = matches.some((m) => m.status === 'reported');
  const provisional = hasDispute || hasReported;
  let winnerId = tie.winnerId;
  const ida = matches.find((m) => m.leg === 'Ida');
  const vuelta = matches.find((m) => m.leg === 'Vuelta');
  const bothLegsConfirmed = ida?.status === 'confirmed' && vuelta?.status === 'confirmed';

  if (additional && additional.status === 'confirmed') {
    winnerId =
      (additional.homeGoals ?? 0) > (additional.awayGoals ?? 0)
        ? additional.homeId
        : additional.awayId;
  } else if (!winnerId && bothLegsConfirmed && homeGoals !== null && awayGoals !== null) {
    if (homeGoals !== awayGoals) {
      winnerId = homeGoals > awayGoals ? tie.homeId : tie.awayId;
    }
  }

  let status: TieView['status'] = 'waiting';
  if (tie.bye) status = 'confirmed';
  else if (hasDispute) status = 'disputed';
  else if (hasReported) status = 'reported';
  else if (winnerId) status = 'confirmed';
  else if (matches.length) status = 'pending';

  return {
    homeGoals,
    awayGoals,
    legs: matches.map((m) => ({
      id: m.id,
      label: m.leg ?? 'Partido',
      homeId: m.homeId,
      awayId: m.awayId,
      homeGoals: m.homeGoals,
      awayGoals: m.awayGoals,
      status: m.status,
    })),
    status,
    winnerId,
    hasAdditional: matches.some((m) => m.leg === 'Adicional'),
    provisional,
  };
}

export function standings(t: Tournament, groupId?: string, includeKnockout = false): StandingRow[] {
  const rows = new Map<string, StandingRow>();
  const group = groupId ? t.groups.find((g) => g.id === groupId) : null;
  const members = group
    ? t.participants.filter((p) => group.playerIds.includes(p.id))
    : t.participants;
  for (const p of members) {
    rows.set(p.id, { playerId: p.id, pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, dg: 0, pts: 0 });
  }
  const confirmed = t.matches.filter(
    (m) =>
      m.status === 'confirmed' &&
      m.homeGoals !== null &&
      m.awayGoals !== null &&
      (includeKnockout || m.tieId === null) &&
      (!groupId || m.group === groupId),
  );
  for (const m of confirmed) {
    const home = rows.get(m.homeId);
    const away = rows.get(m.awayId);
    if (!home || !away) continue;
    const hg = m.homeGoals ?? 0;
    const ag = m.awayGoals ?? 0;
    home.pj++;
    away.pj++;
    home.gf += hg;
    home.gc += ag;
    away.gf += ag;
    away.gc += hg;
    if (hg > ag) {
      home.g++;
      away.p++;
      home.pts += 3;
    } else if (hg < ag) {
      away.g++;
      home.p++;
      away.pts += 3;
    } else {
      home.e++;
      away.e++;
      home.pts++;
      away.pts++;
    }
  }
  return [...rows.values()]
    .map((r) => ({ ...r, dg: r.gf - r.gc }))
    .sort(
      (a, b) =>
        b.pts - a.pts ||
        b.dg - a.dg ||
        b.gf - a.gf ||
        playerName(t, a.playerId).localeCompare(playerName(t, b.playerId), 'es'),
    );
}

export function playerRecord(t: Tournament, playerId: string): StandingRow {
  const all = standings(t, undefined, true);
  return (
    all.find((r) => r.playerId === playerId) ?? {
      playerId,
      pj: 0,
      g: 0,
      e: 0,
      p: 0,
      gf: 0,
      gc: 0,
      dg: 0,
      pts: 0,
    }
  );
}

export function championOf(t: Tournament): Player | null {
  return t.championId ? playerById(t, t.championId) : null;
}

export function runnerUpOf(t: Tournament): Player | null {
  return t.runnerUpId ? playerById(t, t.runnerUpId) : null;
}

/** La fase existe mientras haya cruces generados; no depende del estado del torneo. */
export function hasKnockoutPhase(t: Tournament): boolean {
  return t.rounds.length > 0 && t.ties.length > 0;
}

export function matchProgress(t: Tournament): { confirmed: number; total: number } {
  const total = t.matches.filter((m) => m.status !== 'cancelled' && m.status !== 'wo').length;
  const confirmed = t.matches.filter((m) => m.status === 'confirmed').length;
  return { confirmed, total };
}

export function openDisputes(t: Tournament): Match[] {
  return t.matches.filter((m) => m.status === 'disputed');
}

export function nextMatch(t: Tournament, playerId?: string | null): Match | null {
  const candidates = playerId
    ? t.matches.filter((m) => m.homeId === playerId || m.awayId === playerId)
    : t.matches;
  const priority: Record<MatchStatus, number> = {
    disputed: 0,
    reported: 1,
    pending: 2,
    blocked: 3,
    confirmed: 4,
    cancelled: 5,
    wo: 5,
  };
  const unresolved = candidates.filter(
    (m) => m.status === 'disputed' || m.status === 'reported' || m.status === 'pending',
  );
  if (unresolved.length) {
    return [...unresolved].sort((a, b) => priority[a.status] - priority[b.status])[0];
  }
  if (playerId) return nextMatch(t, null);
  return null;
}

export function matchTone(status: MatchStatus): StandingTone {
  if (status === 'disputed') return 'danger';
  if (status === 'reported' || status === 'pending') return 'warning';
  if (status === 'confirmed') return 'success';
  return 'locked';
}

export function tournamentTone(status: TournamentStatus): StandingTone {
  if (status === 'in_progress') return 'live';
  if (status === 'open') return 'info';
  if (status === 'finished') return 'success';
  if (status === 'cancelled') return 'danger';
  return 'locked';
}

export function playersLabel(count: number): string {
  return `${count} ${count === 1 ? 'jugador' : 'jugadores'}`;
}

export function missingPlayersLabel(count: number): string {
  return count === 1 ? 'Falta 1 jugador' : `Faltan ${count} jugadores`;
}

export function dateLabel(iso: string | null): string {
  if (!iso) return 'Sin fecha';
  return new Intl.DateTimeFormat('es', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso));
}

export function dateTimeLabel(iso: string | null): string {
  if (!iso) return '';
  return new Intl.DateTimeFormat('es', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}
