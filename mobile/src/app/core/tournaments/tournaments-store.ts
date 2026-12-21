import { Injectable, computed, inject, signal } from '@angular/core';
import type {
  Bracket,
  GroupStageView,
  MatchDetail,
  MatchEvidence,
  MatchView,
  ScheduleView,
  StandingsView,
  TournamentDetail,
  TournamentMember,
  TournamentRemovalDetail,
  TournamentRemovalNotice,
} from '../api/types.gen';
import { IdentityApi } from '../api/identity-api';
import { MatchesApi } from '../matches/matches-api';
import { Session } from '../session/session';
import type {
  Match,
  MatchStatus,
  ParticipationStatus,
  Player,
  PlayerIdentity,
  PrototypeRole,
  StandingRow,
  Tie,
  Tournament,
  TournamentBadge,
  TournamentFormat,
  TournamentStatus,
} from '../proto/models';
import type { TieView } from '../proto/selectors';
import { UiService } from '../proto/ui';
import { TournamentsApi, tournamentQueryError } from './tournaments-api';

export interface TournamentConfiguration {
  name: string;
  description: string;
  badge: TournamentBadge;
  format: TournamentFormat;
  maxParticipants: number;
  advanceMode: 'free' | 'rounds';
}

export interface GroupTable {
  id: string;
  name: string;
  rows: StandingRow[];
  qualifiedIds: string[];
}

export interface TournamentBackend {
  detail: TournamentDetail;
  members: TournamentMember[];
  matches: MatchView[];
  bracket: Bracket | null;
  standings: StandingsView | null;
  groups: GroupStageView | null;
  schedule: ScheduleView | null;
}

export type TournamentVM = Tournament & {
  backend: TournamentBackend;
  rounds: string[];
  tieViews: Record<string, TieView>;
  groupTables: GroupTable[];
  standingsRows: StandingRow[];
  qualificationSlots: number;
  qualifiedIds: string[];
  progress: { confirmed: number; total: number };
  participantCount: number;
  summaryLoaded: boolean;
  records: Record<string, { pj: number; g: number }>;
  needsRedistribution: boolean;
  groupStatus: GroupStageView['status'] | null;
};

const MATCH_STATUS: Record<MatchView['status'], MatchStatus> = {
  blocked: 'blocked',
  pending: 'pending',
  reported: 'reported',
  confirmed: 'confirmed',
  disputed: 'disputed',
  cancelled: 'cancelled',
  wo: 'wo',
};

const ROUND_LABELS = (total: number): string[] => {
  switch (total) {
    case 1:
      return ['Final'];
    case 2:
      return ['Semifinal', 'Final'];
    case 3:
      return ['Cuartos', 'Semifinal', 'Final'];
    case 4:
      return ['Octavos', 'Cuartos', 'Semifinal', 'Final'];
    case 5:
      return ['Ronda de 32', 'Octavos', 'Cuartos', 'Semifinal', 'Final'];
    case 6:
      return ['Ronda de 64', 'Ronda de 32', 'Octavos', 'Cuartos', 'Semifinal', 'Final'];
    default:
      return Array.from({ length: total }, (_, index) =>
        index === total - 1 ? 'Final' : `Ronda ${index + 1}`,
      );
  }
};

const toneFor = (publicId: string): number => {
  let hash = 0;
  for (let index = 0; index < publicId.length; index++)
    hash = (hash * 31 + publicId.charCodeAt(index)) >>> 0;
  return (hash % 6) + 1;
};

const groupLetter = (number: number) => String.fromCharCode(64 + number);

const rowOf = (row: StandingsView['rows'][number]): StandingRow => ({
  playerId: row.publicId,
  pj: row.played,
  g: row.won,
  e: row.drawn,
  p: row.lost,
  gf: row.goalsFor,
  gc: row.goalsAgainst,
  dg: row.goalDifference,
  pts: row.points,
});

@Injectable({ providedIn: 'root' })
export class PrototypeStore {
  private readonly api = inject(TournamentsApi);
  private readonly matchesApi = inject(MatchesApi);
  private readonly identity = inject(IdentityApi);
  private readonly session = inject(Session);
  private readonly ui = inject(UiService);
  private readonly loaded = new Map<string, TournamentBackend>();
  private readonly summaryRequests = new Set<string>();
  private listFlight: Promise<void> | undefined;
  private readonly tournamentFlights = new Map<string, Promise<TournamentVM | null>>();

  readonly role = signal<PrototypeRole>('participant');
  readonly tournaments = signal<TournamentVM[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');

  readonly isModerator = computed(
    () => this.role() === 'organizer' || this.role() === 'collaborator',
  );

  byId(id: string | null): TournamentVM | null {
    if (!id) return null;
    return this.tournaments().find((t) => t.id === id) ?? null;
  }

  backendOf(id: string | null): TournamentBackend | null {
    if (!id) return null;
    return this.loaded.get(id) ?? null;
  }

  async loadList(options: { silent?: boolean; throwOnError?: boolean } = {}): Promise<void> {
    if (this.listFlight) return this.listFlight;
    const silent = options.silent === true;
    if (!silent) {
      this.loading.set(true);
      this.error.set('');
    }
    const request = (async () => {
      try {
        const items: TournamentDetail[] = [];
        let page = 1;
        let total = 0;
        do {
          const result = await this.api.list(page, 50);
          items.push(...result.items);
          total = result.total;
          page++;
        } while (items.length < total && page <= 10);
        const mapped = items.map((detail) => {
          const cached = this.loaded.get(detail.id);
          const backend: TournamentBackend = cached
            ? { ...cached, detail }
            : {
                detail,
                members: [],
                matches: [],
                bracket: null,
                standings: null,
                groups: null,
                schedule: null,
              };
          this.loaded.set(detail.id, backend);
          return this.toVM(backend);
        });
        this.tournaments.set(mapped);
        this.error.set('');
      } catch (error) {
        if (!silent) this.error.set(tournamentQueryError(error));
        if (options.throwOnError) throw error;
      } finally {
        if (!silent) this.loading.set(false);
      }
    })();
    this.listFlight = request;
    try {
      await request;
    } finally {
      this.listFlight = undefined;
    }
  }

  /** Carga (o recarga) un torneo con todos los datos que usan sus pantallas. */
  async loadTournament(
    id: string,
    options: { silent?: boolean; throwOnError?: boolean } = {},
  ): Promise<TournamentVM | null> {
    const existing = this.tournamentFlights.get(id);
    if (existing) return existing;
    const silent = options.silent === true;
    if (!silent) {
      this.loading.set(true);
      this.error.set('');
    }
    const request = (async (): Promise<TournamentVM | null> => {
      try {
        const detail = await this.api.get(id);
        const [members, matches, bracket] = await Promise.all([
          this.membersOf(id),
          this.matchesOf(id),
          this.matchesApi.bracket(id).catch(() => null),
        ]);
        const [standings, groups] = await Promise.all([
          detail.format === 'league'
            ? this.api.standings(id).catch(() => null)
            : Promise.resolve(null),
          detail.format === 'groups'
            ? this.api.groups(id).catch(() => null)
            : Promise.resolve(null),
        ]);
        const backend: TournamentBackend = {
          detail,
          members,
          matches,
          bracket,
          standings,
          groups,
          schedule: null,
        };
        this.loaded.set(id, backend);
        const vm = this.toVM(backend);
        this.upsert(vm);
        this.setRoleFromMembers(members);
        this.error.set('');
        return vm;
      } catch (error) {
        if (!silent) this.error.set(tournamentQueryError(error));
        if (options.throwOnError) throw error;
        return null;
      } finally {
        if (!silent) this.loading.set(false);
      }
    })();
    this.tournamentFlights.set(id, request);
    try {
      return await request;
    } finally {
      this.tournamentFlights.delete(id);
    }
  }

  async refresh(id: string, options: { silent?: boolean } = {}): Promise<void> {
    const vm = await this.loadTournament(id, options);
    if (vm) this.upsert(vm);
  }

  async refreshSilent(id: string): Promise<void> {
    await this.refresh(id, { silent: true });
  }

  async pollTournament(id: string): Promise<void> {
    await this.loadTournament(id, { silent: true, throwOnError: true });
  }

  async pollList(): Promise<void> {
    await this.loadList({ silent: true, throwOnError: true });
  }

  /** Aplica un detalle de partido fresco sin descargar el torneo completo. */
  applyMatchDetail(detail: MatchDetail): TournamentVM | null {
    const backend = this.loaded.get(detail.tournamentId);
    if (!backend) return null;
    const index = backend.matches.findIndex((match) => match.id === detail.id);
    if (index < 0) return null;
    const matches = [...backend.matches];
    matches[index] = { ...matches[index], ...detail };
    const next: TournamentBackend = { ...backend, matches };
    this.loaded.set(detail.tournamentId, next);
    const vm = this.toVM(next);
    this.upsert(vm);
    return vm;
  }

  private upsert(vm: TournamentVM): void {
    this.tournaments.update((list) => {
      const index = list.findIndex((item) => item.id === vm.id);
      if (index < 0) return [vm, ...list];
      const next = [...list];
      next[index] = vm;
      return next;
    });
  }

  private async membersOf(id: string): Promise<TournamentMember[]> {
    const rows: TournamentMember[] = [];
    let page = 1;
    let total: number;
    do {
      const result = await this.api.members(id, page, 50);
      rows.push(...result.items);
      total = result.total;
      page++;
    } while (rows.length < total && page <= 4);
    return rows;
  }

  private async matchesOf(id: string): Promise<MatchView[]> {
    const rows: MatchView[] = [];
    let page = 1;
    let total: number;
    do {
      const result = await this.matchesApi.matches(id, { page, limit: 50 });
      rows.push(...result.items);
      total = result.total;
      page++;
    } while (rows.length < total && page <= 10);
    return rows;
  }

  private setRoleFromMembers(members: TournamentMember[]): void {
    const publicId = this.session.profile()?.profile.publicId;
    const self = members.find(
      (member) => member.publicId === publicId && member.status === 'active',
    );
    this.role.set(
      self?.isOrganizer
        ? 'organizer'
        : self?.isCollaborator
          ? 'collaborator'
          : self?.isParticipant
            ? 'participant'
            : 'spectator',
    );
  }

  private toVM(backend: TournamentBackend): TournamentVM {
    const { detail, members, matches, bracket, standings, groups } = backend;
    const activeMembers = members.filter((member) => member.status === 'active');
    // El contrato A1 persiste la participación con independencia del rol. No se
    // infiere desde los partidos: un administrador puede retirarse sin jugar.
    const participationOf = (member: TournamentMember): ParticipationStatus =>
      member.participationStatus ??
      (member.isParticipant
        ? member.status
        : member.isOrganizer || member.isCollaborator
          ? 'unknown'
          : 'none');
    const rosterPlayers: Player[] = members
      .filter((member) => participationOf(member) !== 'none')
      .map((member) => ({
        id: member.publicId,
        publicId: member.publicId,
        username: member.username,
        tone: toneFor(member.publicId),
        status: member.status,
        participationStatus: participationOf(member),
        avatarSuppressed: Boolean(member.avatarSuppressed),
      }));
    const uniqueRoster = [...new Map(rosterPlayers.map((player) => [player.id, player])).values()];
    const uniquePlayers = uniqueRoster.filter(
      (player) => player.participationStatus === 'active' && player.status === 'active',
    );
    const identities: Record<string, PlayerIdentity> = {};
    for (const member of members) {
      identities[member.publicId] = {
        username: member.username,
        status: member.status,
        participationStatus: participationOf(member),
        tone: toneFor(member.publicId),
        avatarSuppressed: Boolean(member.avatarSuppressed),
      };
    }
    for (const match of matches) {
      if (!identities[match.homePublicId]) {
        identities[match.homePublicId] = {
          username: match.homeUsername,
          status: 'active',
          participationStatus: 'active',
          tone: toneFor(match.homePublicId),
        };
      }
      if (!identities[match.awayPublicId]) {
        identities[match.awayPublicId] = {
          username: match.awayUsername,
          status: 'active',
          participationStatus: 'active',
          tone: toneFor(match.awayPublicId),
        };
      }
    }
    const organizer = activeMembers.find((member) => member.isOrganizer);
    const collaborators = activeMembers.filter((member) => member.isCollaborator);
    const rounds = bracket?.rounds.length ? ROUND_LABELS(bracket.rounds.length) : [];
    const roundByNumber = new Map<number, string>();
    bracket?.rounds.forEach((round, index) =>
      roundByNumber.set(round.number, rounds[index] ?? 'Ronda'),
    );
    const groupById = new Map<string, string>();
    groups?.groups.forEach((group) =>
      groupById.set(group.id, `Grupo ${groupLetter(group.number)}`),
    );
    const mappedMatches: Match[] = matches.map((match) => {
      const round =
        match.stage === 'regular'
          ? `Jornada ${match.round}`
          : (roundByNumber.get(match.round) ?? `Ronda ${match.round}`);
      return {
        id: match.id,
        tournamentId: match.tournamentId,
        tieId: match.tieId,
        round,
        group: match.groupId ? groupById.get(match.groupId) : undefined,
        leg:
          match.stage === 'knockout'
            ? match.leg === 1
              ? 'Ida'
              : match.leg === 2
                ? 'Vuelta'
                : 'Adicional'
            : null,
        homeId: match.homePublicId,
        awayId: match.awayPublicId,
        homeGoals: match.homeScore,
        awayGoals: match.awayScore,
        status: MATCH_STATUS[match.status],
      };
    });
    const ties: Tie[] = [];
    const tieViews: Record<string, TieView> = {};
    for (const round of bracket?.rounds ?? []) {
      for (const tie of round.ties) {
        ties.push({
          id: tie.id,
          round: roundByNumber.get(round.number) ?? 'Ronda',
          order: tie.position,
          homeId: tie.homePublicId,
          awayId: tie.awayPublicId,
          bye: tie.status === 'bye',
          winnerId: tie.winnerPublicId,
        });
        const legs = mappedMatches
          .filter((match) => match.tieId === tie.id && match.leg)
          .sort(
            (a, b) =>
              (a.leg === 'Ida' ? 0 : a.leg === 'Vuelta' ? 1 : 2) -
              (b.leg === 'Ida' ? 0 : b.leg === 'Vuelta' ? 1 : 2),
          );
        const confirmed = legs.filter(
          (match) =>
            match.status === 'confirmed' && match.homeGoals !== null && match.awayGoals !== null,
        );
        const additional = confirmed.find((match) => match.leg === 'Adicional');
        const base = confirmed.filter((match) => match.leg !== 'Adicional');
        let homeGoals: number | null = null;
        let awayGoals: number | null = null;
        if (additional) {
          homeGoals =
            additional.homeId === tie.homePublicId ? additional.homeGoals : additional.awayGoals;
          awayGoals =
            additional.homeId === tie.homePublicId ? additional.awayGoals : additional.homeGoals;
        } else if (base.length && tie.homePublicId && tie.awayPublicId) {
          homeGoals = 0;
          awayGoals = 0;
          for (const match of base) {
            if (match.homeId === tie.homePublicId) {
              homeGoals += match.homeGoals ?? 0;
              awayGoals += match.awayGoals ?? 0;
            } else {
              homeGoals += match.awayGoals ?? 0;
              awayGoals += match.homeGoals ?? 0;
            }
          }
        }
        const disputed = legs.some((match) => match.status === 'disputed');
        const reported = legs.some((match) => match.status === 'reported');
        const tieStatus: TieView['status'] =
          tie.winnerPublicId || tie.status === 'bye'
            ? 'confirmed'
            : disputed
              ? 'disputed'
              : reported
                ? 'reported'
                : legs.length
                  ? 'pending'
                  : 'waiting';
        tieViews[tie.id] = {
          homeGoals,
          awayGoals,
          legs: legs.map((match) => ({
            id: match.id,
            label: match.leg ?? 'Partido',
            homeId: match.homeId,
            awayId: match.awayId,
            homeGoals: match.homeGoals,
            awayGoals: match.awayGoals,
            status: match.status,
          })),
          status: tieStatus,
          winnerId: tie.winnerPublicId,
          hasAdditional: legs.some((match) => match.leg === 'Adicional'),
          provisional: disputed || reported,
        };
      }
    }
    const rows = standings?.rows.map(rowOf) ?? [];
    const qualifiedIds = standings?.qualifiedPublicIds ?? [];
    const groupTables: GroupTable[] =
      groups?.groups.map((group) => ({
        id: group.id,
        name: `Grupo ${groupLetter(group.number)}`,
        rows: group.rows.length
          ? group.rows.map(rowOf)
          : group.participantPublicIds.map((publicId) => ({
              playerId: publicId,
              pj: 0,
              g: 0,
              e: 0,
              p: 0,
              gf: 0,
              gc: 0,
              dg: 0,
              pts: 0,
            })),
        qualifiedIds: group.rows.filter((row) => row.position <= 2).map((row) => row.publicId),
      })) ?? [];
    const totalMatches = matches.filter(
      (match) => match.status !== 'cancelled' && match.status !== 'wo',
    ).length;
    const confirmedMatches = matches.filter((match) => match.status === 'confirmed').length;
    const records: Record<string, { pj: number; g: number }> = {};
    for (const match of mappedMatches) {
      if (match.status !== 'confirmed' || match.homeGoals === null || match.awayGoals === null)
        continue;
      const home = (records[match.homeId] ??= { pj: 0, g: 0 });
      const away = (records[match.awayId] ??= { pj: 0, g: 0 });
      home.pj += 1;
      away.pj += 1;
      if (match.homeGoals > match.awayGoals) home.g += 1;
      else if (match.awayGoals > match.homeGoals) away.g += 1;
    }
    const championId = bracket?.championPublicId ?? null;
    const runnerUpId = bracket?.runnerUpPublicId ?? null;
    return {
      id: detail.id,
      name: detail.name?.trim() || 'Torneo sin nombre',
      description: detail.description ?? '',
      badge: detail.badge,
      format: detail.format ?? 'league',
      maxParticipants: detail.maxParticipants ?? 8,
      advanceMode: detail.advanceMode ?? 'free',
      status: detail.status,
      createdAt: detail.createdAt,
      updatedAt: detail.updatedAt,
      startDate: detail.startDate,
      inviteCode: detail.inviteCode,
      organizerId: organizer?.publicId ?? '',
      collaboratorIds: collaborators.map((member) => member.publicId),
      participants: uniquePlayers,
      roster: uniqueRoster,
      identities,
      rounds,
      matches: mappedMatches,
      ties,
      groups:
        groups?.groups.map((group) => ({
          id: group.id,
          name: `Grupo ${groupLetter(group.number)}`,
          playerIds: group.participantPublicIds,
        })) ?? [],
      championId,
      runnerUpId,
      backend,
      tieViews,
      groupTables,
      standingsRows: rows,
      qualificationSlots: standings?.qualificationSlots ?? (groups ? 2 : 0),
      qualifiedIds,
      progress: { confirmed: confirmedMatches, total: totalMatches },
      participantCount: detail.participantCount,
      summaryLoaded:
        matches.length > 0 ||
        detail.status === 'draft' ||
        detail.status === 'open' ||
        detail.status === 'cancelled',
      records,
      needsRedistribution: groups?.needsRedistribution ?? false,
      groupStatus: groups?.status ?? null,
    };
  }

  /** Carga progreso y campeón solo de las tarjetas visibles, sin saturar la API. */
  async ensureSummaries(ids: string[]): Promise<void> {
    for (const id of ids) {
      const vm = this.byId(id);
      if (!vm || vm.summaryLoaded || this.summaryRequests.has(id)) continue;
      this.summaryRequests.add(id);
      try {
        const backend = this.loaded.get(id);
        if (!backend) continue;
        const matches = await this.matchesOf(id);
        const bracket =
          backend.detail.status === 'finished'
            ? await this.matchesApi.bracket(id).catch(() => null)
            : null;
        const next: TournamentBackend = {
          ...backend,
          matches,
          bracket: bracket ?? backend.bracket,
        };
        this.loaded.set(id, next);
        const updated = this.toVM(next);
        updated.summaryLoaded = true;
        this.upsert(updated);
      } catch {
        /* La tarjeta conserva los datos básicos. */
      } finally {
        this.summaryRequests.delete(id);
      }
    }
  }

  matchById(matchId: string | null): { tournament: TournamentVM; match: Match } | null {
    if (!matchId) return null;
    for (const tournament of this.tournaments()) {
      const match = tournament.matches.find((item) => item.id === matchId);
      if (match) return { tournament, match };
    }
    return null;
  }

  sessionPlayerId(t: Tournament | null): string | null {
    if (!t) return null;
    const self = this.session.profile()?.profile.publicId;
    if (!self) return null;
    if (this.role() === 'spectator') return null;
    return t.participants.some((player) => player.id === self) ? self : null;
  }

  sessionPlayer(t: Tournament | null): Player | null {
    const id = this.sessionPlayerId(t);
    return id ? (t?.participants.find((player) => player.id === id) ?? null) : null;
  }

  canEdit(t: Tournament): boolean {
    return this.role() === 'organizer' && (t.status === 'draft' || t.status === 'open');
  }

  canCancel(t: Tournament): boolean {
    return this.role() === 'organizer' && ['draft', 'open', 'in_progress'].includes(t.status);
  }

  canStart(t: Tournament): boolean {
    return (
      this.role() === 'organizer' &&
      t.status === 'open' &&
      t.participants.length >= 8 &&
      t.participants.length <= t.maxParticipants
    );
  }

  statusLabel(status: TournamentStatus): string {
    return (
      {
        draft: 'Borrador',
        open: 'Abierto',
        in_progress: 'En curso',
        finished: 'Finalizado',
        cancelled: 'Cancelado',
      } as Record<TournamentStatus, string>
    )[status];
  }

  private configurationBody(
    configuration: TournamentConfiguration,
    publication?: 'draft' | 'open',
  ) {
    return {
      ...(publication ? { publication } : {}),
      name: configuration.name.trim() || null,
      description: configuration.description.trim() || null,
      badge: configuration.badge,
      format: configuration.format,
      maxParticipants: configuration.maxParticipants || null,
      advanceMode: configuration.format === 'knockout' ? null : configuration.advanceMode,
      startDate: null,
    };
  }

  async create(
    configuration: TournamentConfiguration,
    publication: 'draft' | 'open' = 'open',
  ): Promise<string> {
    const created = await this.api.create(this.configurationBody(configuration, publication));
    await this.refresh(created.id);
    return created.id;
  }

  async updateConfiguration(
    id: string,
    configuration: TournamentConfiguration,
    publication?: 'draft' | 'open',
  ): Promise<void> {
    await this.api.update(id, this.configurationBody(configuration, publication));
    await this.refresh(id);
  }

  /** Publica un borrador ya configurado; no inicia la competición. */
  async publish(id: string): Promise<void> {
    await this.api.update(id, { publication: 'open' });
    await this.refresh(id);
  }

  async startTournament(id: string, order: string[]): Promise<void> {
    const backend = this.loaded.get(id);
    if (order.length && backend) {
      const memberIds = order
        .map((publicId) => backend.members.find((member) => member.publicId === publicId)?.id)
        .filter((value): value is string => Boolean(value));
      if (memberIds.length === order.length) {
        await this.api.setSeeding(id, { mode: 'manual', memberIds });
      }
    }
    await this.api.start(id);
    await this.refresh(id);
  }

  async cancel(id: string): Promise<void> {
    await this.api.cancel(id);
    await this.refresh(id);
  }

  async addCollaborator(tournamentId: string, publicId: string): Promise<void> {
    const member = this.loaded
      .get(tournamentId)
      ?.members.find((item) => item.publicId === publicId);
    if (!member) return;
    await this.api.collaborator(tournamentId, member.id, true);
    await this.refresh(tournamentId);
  }

  async removeCollaborator(tournamentId: string, publicId: string): Promise<void> {
    const member = this.loaded
      .get(tournamentId)
      ?.members.find((item) => item.publicId === publicId);
    if (!member) return;
    await this.api.collaborator(tournamentId, member.id, false);
    await this.refresh(tournamentId);
  }

  async expelPlayer(
    tournamentId: string,
    publicId: string,
    reason: 'expelled' | 'withdrawn' | 'disqualified' = 'expelled',
    explanation?: string,
  ) {
    const member = this.loaded
      .get(tournamentId)
      ?.members.find((item) => item.publicId === publicId);
    if (!member) return;
    await this.api.remove(tournamentId, member.id, reason, explanation);
    await this.refresh(tournamentId);
  }

  async transferOrganizer(tournamentId: string, publicId: string): Promise<void> {
    const member = this.loaded
      .get(tournamentId)
      ?.members.find((item) => item.publicId === publicId);
    if (!member) return;
    await this.api.transfer(tournamentId, member.id);
    await this.refresh(tournamentId);
  }

  async withdraw(tournamentId: string): Promise<void> {
    const publicId = this.session.profile()?.profile.publicId;
    if (!publicId) return;
    await this.expelPlayer(tournamentId, publicId, 'withdrawn');
  }

  /** Inscribe al usuario actual como jugador; el Backend valida estado, cupo y código. */
  async joinAsPlayer(tournamentId: string): Promise<'joined' | 'spectator'> {
    const code =
      this.loaded.get(tournamentId)?.detail.inviteCode ?? this.byId(tournamentId)?.inviteCode;
    if (!code) throw new Error('El código de invitación no está disponible.');
    const result = await this.api.join(tournamentId, code);
    await this.refresh(tournamentId);
    return result.outcome;
  }

  private readonly tournamentNames = new Map<string, string>();

  removalDetail(tournamentId: string): Promise<TournamentRemovalDetail> {
    return this.api.removal(tournamentId);
  }
  removalNotice(tournamentId: string, notificationId: string): Promise<TournamentRemovalNotice> {
    return this.api.removalNotice(tournamentId, notificationId);
  }

  memberRemoval(tournamentId: string, memberId: string): Promise<TournamentRemovalDetail> {
    return this.api.memberRemoval(tournamentId, memberId);
  }

  /** Nombre del torneo para la bandeja, sin cargar el torneo completo. */
  async tournamentName(tournamentId: string): Promise<string | null> {
    const cached = this.tournamentNames.get(tournamentId);
    if (cached !== undefined) return cached;
    const detail = await this.api.get(tournamentId).catch(() => null);
    const name = detail?.name?.trim();
    if (!name) return null;
    this.tournamentNames.set(tournamentId, name);
    return name;
  }

  async drawGroups(id: string): Promise<void> {
    const stage = this.loaded.get(id)?.groups;
    if (!stage) return;
    await this.api.drawGroups(id, { version: stage.version });
    await this.refresh(id);
  }

  async setGroups(id: string, groups: string[][]): Promise<void> {
    const stage = this.loaded.get(id)?.groups;
    if (!stage) return;
    const memberIds = groups.map((group) =>
      group
        .map(
          (publicId) =>
            this.loaded.get(id)?.members.find((member) => member.publicId === publicId)?.id,
        )
        .filter((value): value is string => Boolean(value)),
    );
    await this.api.setGroups(id, {
      version: stage.version,
      groups: memberIds.map((ids) => ({ memberIds: ids })),
    });
    await this.refresh(id);
  }

  async report(matchId: string, homeScore: number, awayScore: number, file: File) {
    const result = await this.matchesApi.report(matchId, { homeScore, awayScore }, file);
    await this.refreshMatch(matchId);
    return result;
  }

  async updateReport(
    matchId: string,
    version: number,
    homeScore: number,
    awayScore: number,
    file: File,
  ) {
    const result = await this.matchesApi.updateReport(
      matchId,
      { version, homeScore, awayScore },
      file,
    );
    await this.refreshMatch(matchId);
    return result;
  }

  async confirm(matchId: string, version: number) {
    const result = await this.matchesApi.confirm(matchId, version);
    await this.refreshMatch(matchId);
    return result;
  }

  async dispute(matchId: string, version: number, reason: string) {
    const result = await this.matchesApi.dispute(matchId, version, reason);
    await this.refreshMatch(matchId);
    return result;
  }

  async resolve(matchId: string, homeScore: number, awayScore: number) {
    const result = await this.matchesApi.resolve(matchId, homeScore, awayScore);
    await this.refreshMatch(matchId);
    return result;
  }

  async directResult(matchId: string, homeScore: number, awayScore: number) {
    const result = await this.matchesApi.result(matchId, homeScore, awayScore);
    await this.refreshMatch(matchId);
    return result;
  }

  async delegate(matchId: string, publicId: string) {
    const result = await this.matchesApi.delegate(matchId, publicId);
    await this.refreshMatch(matchId);
    return result;
  }

  evidence(matchId: string): Promise<MatchEvidence> {
    return this.matchesApi.evidence(matchId);
  }

  audit(matchId: string, page = 1) {
    return this.matchesApi.audit(matchId, page);
  }

  detail(matchId: string): Promise<MatchDetail> {
    return this.matchesApi.detail(matchId);
  }

  async refreshMatch(matchId: string): Promise<void> {
    const found = this.matchById(matchId);
    if (found) await this.refresh(found.tournament.id);
  }

  async ensureProfile(): Promise<void> {
    if (!this.session.profile()) this.session.profile.set(await this.identity.own());
  }

  notifyError(error: unknown, fallback = 'No se pudo completar la acción.'): void {
    const message = error instanceof Error ? error.message : '';
    void this.ui.notify(message || fallback, 'danger');
  }
}
