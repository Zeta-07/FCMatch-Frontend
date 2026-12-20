export type TournamentStatus = 'draft' | 'open' | 'in_progress' | 'finished' | 'cancelled';
export type TournamentFormat = 'league' | 'knockout' | 'groups';
export type TournamentBadge = 'generic' | 'shield' | 'trophy';
export type AdvanceMode = 'free' | 'rounds';
export type MatchStatus =
  'pending' | 'blocked' | 'reported' | 'confirmed' | 'disputed' | 'cancelled' | 'wo';
export type MatchLeg = 'Ida' | 'Vuelta' | 'Adicional';
export type PrototypeRole = 'organizer' | 'collaborator' | 'participant' | 'spectator';
export type StandingTone = 'success' | 'warning' | 'danger' | 'locked' | 'live' | 'info';
export type MemberStatus = 'active' | 'withdrawn' | 'expelled' | 'disqualified';
/** Estado de participación independiente del rol administrativo (contrato A1). */
export type ParticipationStatus =
  'none' | 'unknown' | 'active' | 'withdrawn' | 'expelled' | 'disqualified';

export interface Player {
  id: string;
  username: string;
  publicId: string;
  tone: number;
  /** Estado conservado por el Backend para identificar retiros y expulsiones. */
  status?: MemberStatus;
  /** Participación persistida; no se infiere de los partidos ni del rol. */
  participationStatus?: ParticipationStatus;
  /** Supresión de avatar proyectada por el Backend ante bloqueo bilateral. */
  avatarSuppressed?: boolean;
}

export interface PlayerIdentity {
  username: string;
  status: MemberStatus;
  participationStatus: ParticipationStatus;
  tone: number;
  avatarSuppressed?: boolean;
}

export interface Match {
  id: string;
  tournamentId: string;
  tieId: string | null;
  round: string;
  group?: string;
  leg: MatchLeg | null;
  homeId: string;
  awayId: string;
  homeGoals: number | null;
  awayGoals: number | null;
  status: MatchStatus;
  reportedBy?: string;
  disputeReason?: string;
  hasEvidence?: boolean;
  reportedAt?: string;
}

export interface Tie {
  id: string;
  round: string;
  order: number;
  homeId: string | null;
  awayId: string | null;
  bye: boolean;
  winnerId: string | null;
}

export interface Group {
  id: string;
  name: string;
  playerIds: string[];
}

export interface Tournament {
  id: string;
  name: string;
  description: string;
  badge: TournamentBadge;
  format: TournamentFormat;
  maxParticipants: number;
  advanceMode: AdvanceMode;
  status: TournamentStatus;
  createdAt: string;
  updatedAt: string;
  startDate: string | null;
  inviteCode: string;
  organizerId: string;
  collaboratorIds: string[];
  participants: Player[];
  /** Jugadores activos e inactivos, para conservar su identidad en Jugadores. */
  roster: Player[];
  /** Identidades de todos los miembros, incluidas bajas y expulsiones. */
  identities: Record<string, PlayerIdentity>;
  rounds: string[];
  matches: Match[];
  ties: Tie[];
  groups: Group[];
  championId: string | null;
  runnerUpId: string | null;
  cancelReason?: string;
}

export interface StandingRow {
  playerId: string;
  pj: number;
  g: number;
  e: number;
  p: number;
  gf: number;
  gc: number;
  dg: number;
  pts: number;
}

export interface RoleLabels {
  organizer: string;
  collaborator: string;
  participant: string;
  spectator: string;
}

export const ROLE_LABELS: RoleLabels = {
  organizer: 'Organizador',
  collaborator: 'Colaborador',
  participant: 'Participante',
  spectator: 'Espectador',
};

export const FORMAT_LABELS: Record<TournamentFormat, string> = {
  league: 'Liga',
  knockout: 'Eliminación directa',
  groups: 'Grupos + eliminación',
};

export const BADGE_LABELS: Record<TournamentBadge, string> = {
  generic: 'Genérica',
  shield: 'Escudo',
  trophy: 'Trofeo',
};

export const STATUS_LABELS: Record<TournamentStatus, string> = {
  draft: 'Borrador',
  open: 'Abierto',
  in_progress: 'En curso',
  finished: 'Finalizado',
  cancelled: 'Cancelado',
};

export const MATCH_STATUS_LABELS: Record<MatchStatus, string> = {
  pending: 'Pendiente',
  blocked: 'Bloqueado',
  reported: 'Reportado',
  confirmed: 'Confirmado',
  disputed: 'En disputa',
  cancelled: 'Cancelado',
  wo: 'W.O.',
};

export const FORMAT_LIMITS: Record<TournamentFormat, { min: number; max: number }> = {
  league: { min: 8, max: 20 },
  knockout: { min: 8, max: 64 },
  groups: { min: 8, max: 32 },
};
