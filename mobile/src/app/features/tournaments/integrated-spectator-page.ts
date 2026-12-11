import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonBackButton } from '@ionic/angular/ion-back-button';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { checkmarkCircleOutline, eyeOutline, trophyOutline, warningOutline } from 'ionicons/icons';
import type {
  GroupStageView,
  MatchStatus,
  ScheduleView,
  StandingsView,
  TournamentView,
} from '../../core/api/types.gen';
import type { Player } from '../../core/proto/models';
import { tournamentTone } from '../../core/proto/selectors';
import { TournamentsApi } from '../../core/tournaments/tournaments-api';
import { MatchesApi } from '../../core/matches/matches-api';
import { ThemeToggle } from '../../shared/design/theme-toggle';
import { Avatar } from '../../shared/proto/avatar';
import { Emblem } from '../../shared/proto/emblem';
import { StatusPill } from '../../shared/proto/status-pill';
import { JoinTournamentPage } from './join-tournament-page';
import { formatLabel, statusLabel, validTournamentCode } from './tournament-labels';
import {
  legLabel,
  matchStatusLabel,
  matchStatusTone,
  roundLabel,
  tieView,
  type TieView,
} from './competition-labels';

@Component({
  selector: 'app-integrated-spectator-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonContent,
    IonButton,
    IonIcon,
    ThemeToggle,
    Emblem,
    StatusPill,
    Avatar,
  ],
  host: { class: 'app-page' },
  template: `@if (visible()) {
    <ion-header class="app-header">
      <ion-toolbar class="app-toolbar">
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/torneos" text="" aria-label="Volver" />
        </ion-buttons>
        <ion-title>{{ spectator ? 'Torneo' : 'Unirse al torneo' }}</ion-title>
        <fc-theme-toggle slot="end" />
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <div class="page-body">
        @if (error()) {
          <div class="gate-panel" role="alert">
            <span class="gate-panel__icon" aria-hidden="true">
              <ion-icon [icon]="warning" />
            </span>
            <h2>No pudimos abrir el torneo</h2>
            <p>{{ error() }}</p>
            <ion-button class="outline-action" (click)="load()" [disabled]="busy()">
              Reintentar
            </ion-button>
          </div>
        } @else if (message()) {
          <div class="cancel-banner" role="status">
            <ion-icon [icon]="warning" aria-hidden="true" />
            <p>{{ message() }}</p>
          </div>
        }

        @if (busy() && !tournament()) {
          <div class="gate-panel" aria-busy="true">
            <h2>Cargando torneo…</h2>
          </div>
        }

        @if (tournament(); as item) {
          <section class="identity-band" aria-labelledby="spectator-title">
            <div class="identity-main">
              <fc-emblem [badge]="item.badge" size="md" />
              <div class="identity-copy">
                <fc-status
                  [tone]="tournamentStatusTone(item.status)"
                  [label]="statusText(item.status)"
                />
                <h1 id="spectator-title" class="identity-name">
                  {{ item.name || 'Torneo sin nombre' }}
                </h1>
                <div class="identity-meta">
                  <span>{{ formatText(item.format) }}</span>
                  <span aria-hidden="true">·</span>
                  <span>{{ item.participantCount }} / {{ item.maxParticipants ?? '—' }}</span>
                  @if (spectator) {
                    <span aria-hidden="true">·</span>
                    <span class="spectator-flag">
                      <ion-icon [icon]="eye" aria-hidden="true" /> Solo lectura
                    </span>
                  }
                </div>
              </div>
            </div>
          </section>

          @if (!spectator) {
            <section class="admin-card">
              <header class="admin-card__head">
                <h2 class="admin-card__title">Invitación</h2>
                <span class="meta meta--tight"
                  >{{ item.participantCount }} / {{ item.maxParticipants ?? '—' }}</span
                >
              </header>
              <p class="meta invite-note">{{ item.description || 'Sin descripción.' }}</p>
              @if (item.canJoin) {
                <p class="meta meta--tight">
                  Confirmar te inscribe como participante. Abrir el enlace no inscribe por sí solo.
                </p>
                <div class="invite-actions">
                  @if (session.authenticated()) {
                    <ion-button class="action" (click)="join()" [disabled]="busy()">
                      Confirmar inscripción
                    </ion-button>
                  } @else {
                    <ion-button
                      class="action"
                      routerLink="/iniciar-sesion"
                      [queryParams]="{ volver: returnUrl }"
                      >Iniciar sesión para unirme</ion-button
                    >
                    <ion-button
                      class="outline-action"
                      routerLink="/registro"
                      [queryParams]="{ volver: returnUrl }"
                      >Crear cuenta</ion-button
                    >
                  }
                </div>
              } @else {
                <p class="meta meta--tight">
                  La inscripción no está disponible desde esta vista. Puedes consultar el torneo
                  como espectador.
                </p>
              }
              <ion-button fill="clear" class="quiet-action" [routerLink]="['/espectador', code]">
                Ver como espectador
              </ion-button>
            </section>
          }

          @if (spectator) {
            <div class="stat-strip">
              <div class="stat">
                <span class="stat__value"
                  >{{ item.participantCount }}/{{ item.maxParticipants ?? '—' }}</span
                >
                <span class="stat__label">Jugadores</span>
              </div>
              <div class="stat">
                <span class="stat__value">{{ confirmedCount() }}</span>
                <span class="stat__label">Resultados</span>
              </div>
              <div class="stat">
                <span class="stat__value stat__value--stage">{{ stage() }}</span>
                <span class="stat__label">Fase</span>
              </div>
            </div>

            @if (item.status === 'cancelled') {
              <div class="cancel-banner" role="status">
                <ion-icon [icon]="warning" aria-hidden="true" />
                <p>Torneo cancelado. Se conservan los resultados confirmados.</p>
              </div>
            }

            @if (champion(); as winner) {
              <div class="champion-banner">
                <ion-icon [icon]="trophy" aria-hidden="true" />
                <div class="champion-banner__copy">
                  <strong>Campeón · {{ winner }}</strong>
                  @if (runnerUp(); as second) {
                    <span>Subcampeón · {{ second }}</span>
                  }
                </div>
              </div>
            }

            @if (item.format === 'league') {
              <section class="group-block" aria-labelledby="spectator-table-title">
                <header class="group-title">
                  <h3 id="spectator-table-title">Tabla</h3>
                  @if (standings(); as table) {
                    <span class="meta">{{ table.qualificationSlots ?? 0 }} clasifican</span>
                  }
                </header>
                @if (standings(); as table) {
                  @if (table.rows.length) {
                    <div class="table-wrap">
                      <table class="standings">
                        <thead>
                          <tr>
                            <th scope="col">#</th>
                            <th scope="col">Jugador</th>
                            <th scope="col">PJ</th>
                            <th scope="col">DG</th>
                            <th scope="col">Pts</th>
                          </tr>
                        </thead>
                        <tbody>
                          @for (row of table.rows; track row.publicId) {
                            <tr
                              [class.is-qualified]="row.position <= (table.qualificationSlots ?? 0)"
                            >
                              <td class="standings__pos">{{ row.position }}</td>
                              <td>
                                <span class="standings__player">
                                  <fc-avatar
                                    [player]="avatarOf(row.publicId, row.username)"
                                    size="sm"
                                  />
                                  {{ row.username }}
                                </span>
                              </td>
                              <td>{{ row.played }}</td>
                              <td>
                                {{
                                  row.goalDifference > 0
                                    ? '+' + row.goalDifference
                                    : row.goalDifference
                                }}
                              </td>
                              <td class="standings__pts">{{ row.points }}</td>
                            </tr>
                          }
                        </tbody>
                      </table>
                    </div>
                  } @else {
                    <p class="match-empty">La tabla aparecerá cuando se disputen partidos.</p>
                  }
                } @else {
                  <p class="match-empty">La tabla aparecerá al iniciar la Liga.</p>
                }
                <p class="standings-legend">
                  Clasifican los {{ standings()?.qualificationSlots ?? 0 }} primeros.
                </p>
              </section>
            }

            @if (item.format === 'groups') {
              <section aria-labelledby="spectator-groups-title">
                <div class="section-head">
                  <h2 id="spectator-groups-title" class="section-title">Grupos</h2>
                  @if (groups(); as stage) {
                    <span class="meta meta--tight">{{ stage.groups.length }} grupos</span>
                  }
                </div>
                @if (groups(); as stage) {
                  @if (stage.status === 'awaiting_validation') {
                    <div class="cancel-banner" role="status">
                      <ion-icon [icon]="warning" aria-hidden="true" />
                      <p>La fase regular cerró; el cuadro se está generando automáticamente.</p>
                    </div>
                  }
                  @for (group of stage.groups; track group.id) {
                    <div class="group-block">
                      <header class="group-title">
                        <h3>Grupo {{ letter(group.number) }}</h3>
                        <span class="meta">2 clasifican</span>
                      </header>
                      <div class="table-wrap">
                        <table class="standings">
                          <thead>
                            <tr>
                              <th scope="col">#</th>
                              <th scope="col">Jugador</th>
                              <th scope="col">PJ</th>
                              <th scope="col">DG</th>
                              <th scope="col">Pts</th>
                            </tr>
                          </thead>
                          <tbody>
                            @for (row of group.rows; track row.publicId) {
                              <tr [class.is-qualified]="row.position <= 2">
                                <td class="standings__pos">{{ row.position }}</td>
                                <td>
                                  <span class="standings__player">
                                    <fc-avatar
                                      [player]="avatarOf(row.publicId, row.username)"
                                      size="sm"
                                    />
                                    {{ row.username }}
                                  </span>
                                </td>
                                <td>{{ row.played }}</td>
                                <td>
                                  {{
                                    row.goalDifference > 0
                                      ? '+' + row.goalDifference
                                      : row.goalDifference
                                  }}
                                </td>
                                <td class="standings__pts">{{ row.points }}</td>
                              </tr>
                            }
                          </tbody>
                        </table>
                      </div>
                    </div>
                  }
                  @if (stage.seeding; as seeding) {
                    <section class="admin-card">
                      <header class="admin-card__head">
                        <h2 class="admin-card__title">Cruces</h2>
                      </header>
                      <ul class="seeding-list">
                        @for (pair of seeding.firstRound; track $index) {
                          <li>
                            {{ publicName(pair.homePublicId) || 'Pase directo' }} vs
                            {{ publicName(pair.awayPublicId) || 'Pase directo' }}
                          </li>
                        }
                      </ul>
                    </section>
                  }
                } @else {
                  <p class="match-empty">Los grupos aparecerán al iniciar el torneo.</p>
                }
              </section>
            }

            @if (bracketRounds().length) {
              <section aria-labelledby="spectator-bracket-title">
                <div class="section-head">
                  <h2 id="spectator-bracket-title" class="section-title">Cuadro</h2>
                  <span class="meta meta--tight">{{ bracketRounds().length }} rondas</span>
                </div>
                <div class="round-tabs" role="tablist" aria-label="Rondas del cuadro">
                  @for (round of bracketRounds(); track round.number; let index = $index) {
                    <button
                      type="button"
                      class="round-chip"
                      role="tab"
                      [class.is-active]="activeRound() === round.label"
                      [attr.aria-selected]="activeRound() === round.label"
                      (click)="jumpBracket(index)"
                    >
                      {{ round.label }}
                    </button>
                  }
                </div>
                <div class="bracket-scroll" #bracketScroller (scroll)="syncBracket()">
                  @for (round of bracketRounds(); track round.number; let index = $index) {
                    <section class="bracket-column" [id]="'spectator-round-' + index">
                      <header class="bracket-column__head">
                        <h3 class="bracket-column__title">{{ round.label }}</h3>
                        <span class="bracket-column__count">
                          {{ round.ties.length === 1 ? '1 cruce' : round.ties.length + ' cruces' }}
                        </span>
                      </header>
                      <div class="stack">
                        @for (tie of round.ties; track tie.id) {
                          <article class="tie-card tie-card--static">
                            <div class="tie-card__headline">
                              @if (tie.status === 'bye') {
                                <span></span>
                                <span class="bye-label">
                                  <ion-icon [icon]="check" aria-hidden="true" />Pase directo
                                </span>
                              } @else {
                                <span class="meta meta--tight">Global</span>
                                <span [class]="'status tone-' + statusClass(tie.tone)">
                                  <span class="status-dot" aria-hidden="true"></span>
                                  {{ tie.statusLabel }}
                                </span>
                              }
                            </div>
                            <div class="tie-team" [class.is-winner]="tie.winner === 'home'">
                              <div class="tie-team__identity">
                                <span class="tie-team__name">{{ tie.homeName }}</span>
                              </div>
                              @if (tie.homeTotal !== null) {
                                <span class="tie-score">{{ tie.homeTotal }}</span>
                              }
                            </div>
                            @if (tie.status !== 'bye') {
                              <div class="tie-team" [class.is-winner]="tie.winner === 'away'">
                                <div class="tie-team__identity">
                                  <span class="tie-team__name">{{ tie.awayName }}</span>
                                </div>
                                @if (tie.awayTotal !== null) {
                                  <span class="tie-score">{{ tie.awayTotal }}</span>
                                }
                              </div>
                              <div class="tie-card__foot">
                                <span class="tie-legs">{{ legsLabel(tie) }}</span>
                              </div>
                            }
                          </article>
                        }
                      </div>
                    </section>
                  }
                </div>
                <p class="standings-legend">
                  Los marcadores son el global de la serie. Toca una ronda para recorrer el cuadro.
                </p>
              </section>
            }

            @if (schedule(); as calendar) {
              <section aria-labelledby="spectator-schedule-title">
                <div class="section-head">
                  <h2 id="spectator-schedule-title" class="section-title">Calendario</h2>
                  <span class="meta meta--tight">{{ calendar.rounds.length }} jornadas</span>
                </div>
                @for (round of calendar.rounds; track round.number) {
                  <div class="schedule-round">
                    <div class="group-title">
                      <h3>Jornada {{ round.number }}</h3>
                      @if (round.restingPublicIds.length) {
                        <span class="meta"
                          >Descansan: {{ restingNames(round.restingPublicIds) }}</span
                        >
                      }
                    </div>
                    <ul class="match-list">
                      @for (match of round.matches; track match.id) {
                        <li>
                          <div class="match-row">
                            <span class="match-row__body">
                              <span class="match-teams">
                                <span class="match-team">
                                  <span class="match-team__name">{{ match.homeUsername }}</span>
                                  @if (match.homeScore !== null) {
                                    <span class="match-team__score">{{ match.homeScore }}</span>
                                  }
                                </span>
                                <span class="match-team">
                                  <span class="match-team__name">{{ match.awayUsername }}</span>
                                  @if (match.awayScore !== null) {
                                    <span class="match-team__score">{{ match.awayScore }}</span>
                                  }
                                </span>
                              </span>
                            </span>
                            <span class="match-row__side">
                              <span [class]="'status tone-' + matchToneClass(match.status)">
                                <span class="status-dot" aria-hidden="true"></span>
                                {{ matchStatusText(match.status) }}
                              </span>
                            </span>
                          </div>
                        </li>
                      }
                    </ul>
                  </div>
                }
              </section>
            }

            @if (results().length) {
              <section aria-labelledby="spectator-results-title">
                <div class="section-head">
                  <h2 id="spectator-results-title" class="section-title">Resultados confirmados</h2>
                  <span class="meta meta--tight"
                    >{{ matchRows().length }} de {{ matchesTotal() }}</span
                  >
                </div>
                <ul class="match-list">
                  @for (match of results(); track match.id) {
                    <li>
                      <div class="match-row">
                        <span class="match-row__body">
                          <span class="match-row__top">
                            <span class="match-row__round">{{ stageLabel(match) }}</span>
                          </span>
                          <span class="match-teams">
                            <span class="match-team">
                              <span class="match-team__name">{{ match.homeUsername }}</span>
                              <span class="match-team__score">{{ match.homeScore }}</span>
                            </span>
                            <span class="match-team">
                              <span class="match-team__name">{{ match.awayUsername }}</span>
                              <span class="match-team__score">{{ match.awayScore }}</span>
                            </span>
                          </span>
                        </span>
                      </div>
                    </li>
                  }
                </ul>
                @if (item.format === 'knockout' && matchRows().length < matchesTotal()) {
                  <ion-button
                    expand="block"
                    class="outline-action"
                    (click)="moreResults()"
                    [disabled]="busy()"
                  >
                    Cargar más resultados
                  </ion-button>
                }
              </section>
            } @else if (item.status !== 'draft' && item.status !== 'open') {
              <p class="match-empty">Todavía no hay resultados confirmados.</p>
            }

            <p class="meta spectator-note">
              Vista de espectador, solo lectura. Las evidencias privadas no se muestran.
            </p>
          }
        }
      </div>
    </ion-content>
  }`,
})
export class IntegratedSpectatorPage extends JoinTournamentPage {
  private readonly tournamentsApi = inject(TournamentsApi);
  private readonly spectatorMatchesApi = inject(MatchesApi);
  readonly standings = signal<StandingsView | null>(null);
  readonly schedule = signal<ScheduleView | null>(null);
  readonly groups = signal<GroupStageView | null>(null);
  readonly eye = eyeOutline;
  readonly warning = warningOutline;
  readonly trophy = trophyOutline;
  readonly check = checkmarkCircleOutline;
  readonly activeRound = signal('');
  readonly bracketScroller = viewChild<ElementRef<HTMLElement>>('bracketScroller');
  private bracketRelease = 0;

  readonly confirmedCount = computed(() => {
    const calendar = this.schedule();
    if (calendar) {
      let total = 0;
      for (const round of calendar.rounds) {
        for (const match of round.matches) if (match.status === 'confirmed') total++;
      }
      if (total) return total;
    }
    return this.results().length;
  });

  readonly results = computed(() =>
    this.matchRows().filter(
      (match) =>
        match.status === 'confirmed' && match.homeScore !== null && match.awayScore !== null,
    ),
  );

  readonly champion = computed(() => {
    const id = this.bracket()?.championPublicId;
    return id ? (this.spectatorNames().get(id) ?? 'Participante') : '';
  });

  readonly runnerUp = computed(() => {
    const id = this.bracket()?.runnerUpPublicId;
    return id ? (this.spectatorNames().get(id) ?? 'Participante') : '';
  });

  readonly stage = computed(() => {
    const item = this.tournament();
    if (!item) return '—';
    if (item.status === 'draft') return 'Borrador';
    if (item.status === 'open') return 'Inscripción';
    if (item.status === 'finished') return 'Final';
    if (item.status === 'cancelled') return '—';
    if (item.format === 'groups') {
      const status = this.groups()?.status;
      if (status === 'awaiting_validation') return 'Generando cruces';
      if (status === 'knockout') return 'Eliminatorias';
      return 'Grupos';
    }
    if (this.bracket()?.rounds?.length) {
      const board = this.bracket()!;
      for (const round of board.rounds) {
        if (round.ties.some((tie) => ['waiting', 'playing'].includes(tie.status))) {
          return roundLabel(board.rounds.length, round.number);
        }
      }
      return 'Final';
    }
    if (this.schedule()?.rounds?.length) return 'Fase regular';
    return 'Competición';
  });

  readonly bracketRounds = computed(() => {
    const board = this.bracket();
    if (!board) return [];
    const total = board.rounds.length;
    const matches = this.allMatches();
    return board.rounds.map((round) => ({
      number: round.number,
      label: roundLabel(total, round.number),
      ties: round.ties
        .slice()
        .sort((a, b) => a.position - b.position)
        .map((tie) => tieView(tie, matches, this.spectatorNames())),
    }));
  });

  /** Une los nombres de partidos y grupos sin exponer datos privados. */
  readonly spectatorNames = computed(() => {
    const map = new Map(this.names());
    for (const row of this.standings()?.rows ?? []) map.set(row.publicId, row.username);
    for (const group of this.groups()?.groups ?? []) {
      for (const row of group.rows) map.set(row.publicId, row.username);
    }
    return map;
  });

  override async load(): Promise<void> {
    await super.load();
    if (!this.spectator || !validTournamentCode(this.code)) return;
    const item = this.tournament();
    if (!item || item.status === 'draft') return;
    if (item.format === 'league') {
      await this.run(async (valid) => {
        const [table, calendar] = await Promise.all([
          this.tournamentsApi.spectatorStandings(this.code).catch(() => null),
          this.tournamentsApi.spectatorSchedule(this.code).catch(() => null),
        ]);
        if (!valid()) return;
        this.standings.set(table);
        this.schedule.set(calendar);
      });
    }
    if (item.format === 'groups') {
      await this.run(async (valid) => {
        const [stage, calendar] = await Promise.all([
          this.tournamentsApi.spectatorGroups(this.code).catch(() => null),
          this.tournamentsApi.spectatorSchedule(this.code).catch(() => null),
        ]);
        if (!valid()) return;
        this.groups.set(stage);
        this.schedule.set(calendar);
      });
    }
    if (item.format !== 'knockout' && item.status !== 'open') {
      await this.run(async (valid) => {
        const [board, page] = await Promise.all([
          this.spectatorMatchesApi.spectatorBracket(this.code).catch(() => null),
          this.spectatorMatchesApi
            .spectatorMatches(this.code, { page: 1, limit: 50 })
            .catch(() => null),
        ]);
        if (!valid()) return;
        if (board?.rounds?.length) this.bracket.set(board);
        if (page) {
          this.matchRows.set(page.items);
          this.matchesTotal.set(page.total);
        }
      });
    }
  }

  protected override reset(): void {
    super.reset();
    this.standings.set(null);
    this.schedule.set(null);
    this.groups.set(null);
    this.activeRound.set('');
  }

  letter(number: number): string {
    return String.fromCharCode(64 + number);
  }

  formatText(value?: TournamentView['format']): string {
    return value ? formatLabel(value) : '';
  }

  statusText(value?: TournamentView['status']): string {
    return value ? statusLabel(value) : '';
  }

  tournamentStatusTone(value: TournamentView['status']) {
    return tournamentTone(value);
  }

  matchStatusText(value: MatchStatus): string {
    return matchStatusLabel(value);
  }

  matchToneClass(value: MatchStatus): string {
    return this.statusClass(matchStatusTone(value) ?? 'locked');
  }

  statusClass(value: string): string {
    return value === 'success' || value === 'warning' || value === 'danger' ? value : 'locked';
  }

  publicName(publicId: string | null): string {
    if (!publicId) return '';
    return this.spectatorNames().get(publicId) ?? '';
  }

  restingNames(ids: string[]): string {
    return ids
      .map((id) => this.publicName(id))
      .filter(Boolean)
      .join(', ');
  }

  stageLabel(match: { stage: string; leg: number }): string {
    return match.stage === 'knockout' ? legLabel(match.leg) : 'Fase regular';
  }

  legsLabel(tie: TieView): string {
    return tie.legs
      .map((leg) => `${leg.label} ${leg.homeScore ?? '–'}–${leg.awayScore ?? '–'}`)
      .join(' · ');
  }

  avatarOf(publicId: string, username: string): Player {
    let hash = 0;
    for (let index = 0; index < publicId.length; index++)
      hash = (hash * 31 + publicId.charCodeAt(index)) >>> 0;
    return { id: publicId, publicId, username, tone: (hash % 6) + 1 };
  }

  jumpBracket(index: number): void {
    const scroller = this.bracketScroller()?.nativeElement;
    const column = scroller?.querySelectorAll<HTMLElement>('.bracket-column')[index];
    if (!scroller || !column) return;
    const label = this.bracketRounds()[index]?.label ?? '';
    this.activeRound.set(label);
    this.bracketRelease = Date.now() + 650;
    const left =
      column.getBoundingClientRect().left -
      scroller.getBoundingClientRect().left +
      scroller.scrollLeft;
    scroller.scrollTo({ left: Math.max(0, left - 4), behavior: 'smooth' });
  }

  syncBracket(): void {
    if (Date.now() < this.bracketRelease) return;
    const scroller = this.bracketScroller()?.nativeElement;
    if (!scroller) return;
    const columns = Array.from(scroller.querySelectorAll<HTMLElement>('.bracket-column'));
    if (!columns.length) return;
    const box = scroller.getBoundingClientRect();
    const threshold = box.left + Math.min(box.width * 0.4, 140);
    let index = 0;
    columns.forEach((column, position) => {
      if (column.getBoundingClientRect().left <= threshold) index = position;
    });
    const round = this.bracketRounds()[index];
    if (round && round.label !== this.activeRound()) this.activeRound.set(round.label);
  }
}
