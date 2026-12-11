import type { Bracket, MatchStatus, MatchView } from '../../core/api/types.gen';

export type BracketRound = Bracket['rounds'][number];
export type BracketTie = BracketRound['ties'][number];
export type TieStatus = BracketTie['status'];

export const matchStatusLabel = (status: MatchStatus) =>
  ({
    blocked: 'Bloqueado',
    pending: 'Pendiente',
    reported: 'Reportado',
    confirmed: 'Confirmado',
    disputed: 'En disputa',
    cancelled: 'Cancelado',
    wo: 'W.O.',
  })[status];

export function matchStatusTone(status: MatchStatus) {
  switch (status) {
    case 'confirmed':
      return 'success';
    case 'pending':
    case 'reported':
      return 'warning';
    case 'disputed':
      return 'danger';
    case 'blocked':
    case 'cancelled':
    case 'wo':
      return 'neutral';
  }
}

export const tieStatusLabel = (status: TieStatus) =>
  ({
    waiting: 'Pendiente',
    playing: 'En juego',
    resolved: 'Resuelto',
    bye: 'Pase directo',
    wo: 'W.O.',
    empty: 'Sin participante',
  })[status];

export function tieStatusTone(status: TieStatus) {
  switch (status) {
    case 'resolved':
      return 'success';
    case 'playing':
      return 'warning';
    case 'bye':
    case 'wo':
      return 'neutral';
    case 'waiting':
    case 'empty':
      return 'muted';
  }
}

export const legLabel = (leg: number) => {
  if (leg === 1) return 'Ida';
  if (leg === 2) return 'Vuelta';
  return `Partido adicional ${leg - 2}`;
};

/** Etiqueta de ronda a partir del total de rondas del cuadro (máximo 6). */
export function roundLabel(totalRounds: number, number: number) {
  const fromFinal = totalRounds - number;
  if (fromFinal === 0) return 'Final';
  if (fromFinal === 1) return 'Semifinal';
  if (fromFinal === 2) return 'Cuartos de final';
  if (fromFinal === 3) return 'Octavos de final';
  if (fromFinal === 4) return 'Ronda de 32';
  return 'Ronda de 64';
}

export const auditActionLabel = (action: string) =>
  ({
    reported: 'Resultado reportado',
    report_edited: 'Reporte editado',
    confirmed: 'Resultado confirmado',
    auto_confirmed: 'Confirmación automática',
    disputed: 'Disputa abierta',
    resolved: 'Disputa resuelta',
    direct_result: 'Resultado registrado por moderación',
    delegated: 'Tercero temporal designado',
    wo: 'Avance por W.O.',
    cancelled: 'Partido cancelado',
  })[action] ?? 'Acción registrada';

export const auditValue = (value: unknown) => {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') return value;
  return 'Dato registrado';
};

export type TieLeg = {
  leg: number;
  label: string;
  homeScore: number | null;
  awayScore: number | null;
  status: MatchStatus;
};

export type TieView = {
  id: string;
  homeName: string;
  awayName: string;
  homeKnown: boolean;
  awayKnown: boolean;
  winner: 'home' | 'away' | null;
  status: TieStatus;
  statusLabel: string;
  tone: string;
  legs: TieLeg[];
  /** Totales por jugador, solo con los partidos confirmados que existen. */
  homeTotal: number | null;
  awayTotal: number | null;
  hasScore: boolean;
  note: string;
};

/**
 * Compone la vista de un cruce con los datos que ya decidió el Backend.
 * No resuelve eliminatorias: el ganador llega en `winnerPublicId`.
 */
export function tieView(
  tie: BracketTie,
  matches: MatchView[],
  names: ReadonlyMap<string, string>,
): TieView {
  const legs = matches
    .filter((match) => match.tieId === tie.id)
    .sort((a, b) => a.leg - b.leg)
    .map((match) => {
      // La vuelta invierte localía. Se normaliza al orden del cruce para que
      // ida, vuelta y partido adicional se lean siempre con la misma fila.
      const homeFirst = match.homePublicId === tie.homePublicId;
      return {
        leg: match.leg,
        label: legLabel(match.leg),
        homeScore: homeFirst ? match.homeScore : match.awayScore,
        awayScore: homeFirst ? match.awayScore : match.homeScore,
        status: match.status,
      };
    });
  const totals = new Map<string, number>();
  for (const match of matches.filter(
    (item) => item.tieId === tie.id && item.status === 'confirmed',
  )) {
    if (match.homeScore === null || match.awayScore === null) continue;
    totals.set(match.homePublicId, (totals.get(match.homePublicId) ?? 0) + match.homeScore);
    totals.set(match.awayPublicId, (totals.get(match.awayPublicId) ?? 0) + match.awayScore);
  }
  const homeName = tie.homePublicId
    ? (names.get(tie.homePublicId) ?? 'Participante')
    : 'Por definir';
  const awayName = tie.awayPublicId
    ? (names.get(tie.awayPublicId) ?? 'Participante')
    : 'Por definir';
  const homeTotal = tie.homePublicId ? (totals.get(tie.homePublicId) ?? null) : null;
  const awayTotal = tie.awayPublicId ? (totals.get(tie.awayPublicId) ?? null) : null;
  let note = '';
  if (tie.status === 'bye') note = 'Pase directo a la siguiente ronda.';
  if (tie.status === 'wo') note = 'Avanza por W.O.; no se inventan marcadores.';
  if (tie.status === 'empty') note = 'Sin participante disponible.';
  return {
    id: tie.id,
    homeName,
    awayName,
    homeKnown: Boolean(tie.homePublicId),
    awayKnown: Boolean(tie.awayPublicId),
    winner:
      tie.winnerPublicId === null
        ? null
        : tie.winnerPublicId === tie.homePublicId
          ? 'home'
          : tie.winnerPublicId === tie.awayPublicId
            ? 'away'
            : null,
    status: tie.status,
    statusLabel: tieStatusLabel(tie.status),
    tone: tieStatusTone(tie.status),
    legs,
    homeTotal,
    awayTotal,
    hasScore: homeTotal !== null || awayTotal !== null,
    note,
  };
}

/** Posición vertical del cruce dentro de su ronda, en porcentaje. */
export const tieTop = (index: number, ties: number) => ((index + 0.5) / Math.max(ties, 1)) * 100;

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]!}${parts[1]![0]!}`.toUpperCase();
}
