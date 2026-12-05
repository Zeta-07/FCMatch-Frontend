import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { eyeOutline, trophyOutline, warningOutline } from 'ionicons/icons';
import type {
  GroupStageView,
  ScheduleView,
  StandingsView,
  TournamentView,
} from '../../core/api/types.gen';
import { TournamentsApi } from '../../core/tournaments/tournaments-api';
import { MatchesApi } from '../../core/matches/matches-api';
import { Feedback } from '../../shared/identity/feedback';
import { PageFrame } from '../../shared/identity/page-frame';
import { BracketBoard } from './bracket-board';
import { legLabel, roundLabel } from './competition-labels';
import { JoinTournamentPage } from './join-tournament-page';
import { formatLabel, statusLabel, validTournamentCode } from './tournament-labels';

@Component({
  selector: 'app-integrated-spectator-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PageFrame, Feedback, BracketBoard, IonButton, IonIcon],
  template: `@if (visible()) {
    <fc-page-frame [publicView]="true" back="/torneos">
      <div class="sp-page">
        @if (spectator) {
          <header class="sp-head">
            <span class="sp-chip"><ion-icon [icon]="eye" aria-hidden="true" /> Solo lectura</span>
            <h1 class="sp-title">{{ tournament()?.name || 'Torneo' }}</h1>
            <p class="sp-meta">
              {{ formatOf(tournament()?.format) }} · {{ tournament()?.participantCount }} de
              {{ tournament()?.maxParticipants ?? '—' }} · {{ statusOf(tournament()?.status) }}
            </p>
          </header>
        }
        <fc-feedback [busy]="busy()" [error]="error()" [message]="message()" />
        @if (error()) {
          <ion-button fill="outline" (click)="load()" [disabled]="busy()">Reintentar</ion-button>
        }
        @if (tournament(); as item) {
          @if (!spectator) {
            <header class="sp-head">
              <h1 class="sp-title">Una nueva competición.</h1>
              <p class="sp-meta">
                {{ format(item.format) }} · {{ item.participantCount }} de
                {{ item.maxParticipants ?? '—' }} · {{ status(item.status) }}
              </p>
            </header>
            <section class="sp-card">
              <h2 class="sp-card__title">{{ item.name || 'Torneo sin nombre' }}</h2>
              <p class="sp-copy">{{ item.description || 'Sin descripción.' }}</p>
              @if (item.canJoin) {
                <p class="sp-help">
                  Confirmar te inscribe como participante. Abrir el enlace no inscribe por sí solo.
                </p>
                <div class="sp-actions">
                  @if (session.authenticated()) {
                    <ion-button
                      expand="block"
                      class="sp-primary"
                      (click)="join()"
                      [disabled]="busy()"
                    >
                      Confirmar inscripción
                    </ion-button>
                  } @else {
                    <ion-button
                      expand="block"
                      class="sp-primary"
                      routerLink="/iniciar-sesion"
                      [queryParams]="{ volver: returnUrl }"
                      >Iniciar sesión para unirme</ion-button
                    >
                    <ion-button
                      expand="block"
                      fill="outline"
                      routerLink="/registro"
                      [queryParams]="{ volver: returnUrl }"
                      >Crear cuenta</ion-button
                    >
                  }
                </div>
              }
              <ion-button fill="clear" [routerLink]="['/espectador', code]"
                >Ver como espectador</ion-button
              >
            </section>
          } @else {
            <section class="sp-stats" aria-label="Resumen del torneo">
              <div class="sp-stat">
                <strong>{{ item.participantCount }}/{{ item.maxParticipants ?? '—' }}</strong>
                <span>Jugadores</span>
              </div>
              <div class="sp-stat">
                <strong>{{ confirmedCount() }}</strong>
                <span>Resultados</span>
              </div>
              <div class="sp-stat">
                <strong class="sp-stat__stage">{{ stage() }}</strong>
                <span>Fase</span>
              </div>
            </section>

            @if (item.status === 'cancelled') {
              <div class="sp-banner sp-banner--danger">
                <ion-icon [icon]="warning" aria-hidden="true" />
                <p>Torneo cancelado. Se conservan los resultados confirmados.</p>
              </div>
            }

            @if (champion(); as winner) {
              <div class="sp-champion">
                <ion-icon [icon]="trophy" aria-hidden="true" />
                <div>
                  <strong>Campeón · {{ winner }}</strong>
                  @if (runnerUp(); as second) {
                    <span>Subcampeón · {{ second }}</span>
                  }
                </div>
              </div>
            }

            @if (item.format === 'league') {
              <section class="sp-card" aria-labelledby="sp-table-title">
                <div class="sp-card__head">
                  <h2 id="sp-table-title" class="sp-card__title">Tabla</h2>
                  @if (standings(); as table) {
                    <span class="sp-meta">{{ table.qualificationSlots ?? 0 }} clasifican</span>
                  }
                </div>
                @if (standings(); as table) {
                  @if (table.rows.length) {
                    <div class="sp-table-wrap">
                      <table class="sp-table">
                        <thead>
                          <tr>
                            <th>#</th>
                            <th>Jugador</th>
                            <th>PJ</th>
                            <th>DG</th>
                            <th>Pts</th>
                          </tr>
                        </thead>
                        <tbody>
                          @for (row of table.rows; track row.publicId) {
                            <tr
                              [class.is-qualified]="row.position <= (table.qualificationSlots ?? 0)"
                            >
                              <td>{{ row.position }}</td>
                              <td>{{ row.username }}</td>
                              <td>{{ row.played }}</td>
                              <td>
                                {{
                                  row.goalDifference > 0
                                    ? '+' + row.goalDifference
                                    : row.goalDifference
                                }}
                              </td>
                              <td class="sp-points">{{ row.points }}</td>
                            </tr>
                          }
                        </tbody>
                      </table>
                    </div>
                  } @else {
                    <p class="sp-empty">La tabla aparecerá cuando se disputen partidos.</p>
                  }
                } @else {
                  <p class="sp-empty">La tabla aparecerá al iniciar la Liga.</p>
                }
              </section>
            }

            @if (item.format === 'groups') {
              <section class="sp-card" aria-labelledby="sp-groups-title">
                <div class="sp-card__head">
                  <h2 id="sp-groups-title" class="sp-card__title">Grupos</h2>
                  @if (groups(); as stage) {
                    <span class="sp-meta">{{ stage.groups.length }} grupos</span>
                  }
                </div>
                @if (groups(); as stage) {
                  @if (stage.status === 'awaiting_validation') {
                    <p class="sp-banner sp-banner--warning">
                      <ion-icon [icon]="warning" aria-hidden="true" />
                      La fase regular cerró; la organización debe validar los cruces.
                    </p>
                  }
                  <div class="sp-groups">
                    @for (group of stage.groups; track group.id) {
                      <div class="sp-group">
                        <div class="sp-card__head">
                          <h3 class="sp-subtitle">Grupo {{ letter(group.number) }}</h3>
                          <span class="sp-meta">2 clasifican</span>
                        </div>
                        <div class="sp-table-wrap">
                          <table class="sp-table">
                            <thead>
                              <tr>
                                <th>#</th>
                                <th>Jugador</th>
                                <th>PJ</th>
                                <th>DG</th>
                                <th>Pts</th>
                              </tr>
                            </thead>
                            <tbody>
                              @for (row of group.rows; track row.publicId) {
                                <tr [class.is-qualified]="row.position <= 2">
                                  <td>{{ row.position }}</td>
                                  <td>{{ row.username }}</td>
                                  <td>{{ row.played }}</td>
                                  <td>
                                    {{
                                      row.goalDifference > 0
                                        ? '+' + row.goalDifference
                                        : row.goalDifference
                                    }}
                                  </td>
                                  <td class="sp-points">{{ row.points }}</td>
                                </tr>
                              }
                            </tbody>
                          </table>
                        </div>
                      </div>
                    }
                  </div>
                  @if (stage.seeding; as seeding) {
                    <div class="sp-seeding">
                      <h3 class="sp-subtitle">Cruces</h3>
                      <ul>
                        @for (pair of seeding.firstRound; track $index) {
                          <li>
                            {{ publicName(pair.homePublicId) || 'Pase directo' }} vs
                            {{ publicName(pair.awayPublicId) || 'Pase directo' }}
                          </li>
                        }
                      </ul>
                    </div>
                  }
                } @else {
                  <p class="sp-empty">Los grupos aparecerán al iniciar el torneo.</p>
                }
              </section>
            }

            @if (bracket()?.rounds?.length) {
              <section class="sp-card" aria-labelledby="sp-bracket-title">
                <div class="sp-card__head">
                  <h2 id="sp-bracket-title" class="sp-card__title">Cuadro</h2>
                  <span class="sp-meta">{{ bracket()!.rounds.length }} rondas</span>
                </div>
                <fc-bracket
                  [rounds]="bracket()!.rounds"
                  [matches]="allMatches()"
                  [names]="names()"
                />
              </section>
            }

            @if (schedule(); as calendar) {
              <section class="sp-card" aria-labelledby="sp-schedule-title">
                <div class="sp-card__head">
                  <h2 id="sp-schedule-title" class="sp-card__title">Calendario</h2>
                  <span class="sp-meta">{{ calendar.rounds.length }} jornadas</span>
                </div>
                @for (round of calendar.rounds; track round.number) {
                  <div class="sp-round">
                    <div class="sp-round__head">
                      <strong>Jornada {{ round.number }}</strong>
                      @if (round.restingPublicIds.length) {
                        <span class="sp-meta"
                          >Descansan: {{ restingNames(round.restingPublicIds) }}</span
                        >
                      }
                    </div>
                    @for (match of round.matches; track match.id) {
                      <div class="sp-result">
                        <span
                          >{{ match.homeUsername }} {{ match.homeScore ?? '–' }} ·
                          {{ match.awayScore ?? '–' }} {{ match.awayUsername }}</span
                        >
                        <span class="sp-chip sp-chip--small">{{ matchStatus(match.status) }}</span>
                      </div>
                    }
                  </div>
                }
              </section>
            }

            @if (results().length) {
              <section class="sp-card" aria-labelledby="sp-results-title">
                <div class="sp-card__head">
                  <h2 id="sp-results-title" class="sp-card__title">Resultados confirmados</h2>
                  <span class="sp-meta">{{ matchRows().length }} de {{ matchesTotal() }}</span>
                </div>
                <div class="sp-results">
                  @for (match of results(); track match.id) {
                    <div class="sp-result">
                      <span
                        >{{ match.homeUsername }} {{ match.homeScore }}–{{ match.awayScore }}
                        {{ match.awayUsername }}</span
                      >
                      <span class="sp-meta">{{ stageLabel(match) }}</span>
                    </div>
                  }
                </div>
                @if (item.format === 'knockout' && matchRows().length < matchesTotal()) {
                  <ion-button
                    expand="block"
                    fill="outline"
                    (click)="moreResults()"
                    [disabled]="busy()"
                  >
                    Cargar más resultados
                  </ion-button>
                }
              </section>
            } @else if (item.status !== 'draft' && item.status !== 'open') {
              <p class="sp-empty">Todavía no hay resultados confirmados.</p>
            }

            <p class="sp-help sp-foot">
              Vista de espectador, solo lectura. Las evidencias privadas no se muestran.
            </p>
          }
        }
      </div>
    </fc-page-frame>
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
    return id ? (this.names().get(id) ?? 'Participante') : '';
  });

  readonly runnerUp = computed(() => {
    const id = this.bracket()?.runnerUpPublicId;
    return id ? (this.names().get(id) ?? 'Participante') : '';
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
      if (status === 'awaiting_validation') return 'Validar cruces';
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
  }

  letter(number: number): string {
    return String.fromCharCode(64 + number);
  }

  formatOf(value?: TournamentView['format']): string {
    return value ? formatLabel(value) : '';
  }

  statusOf(value?: TournamentView['status']): string {
    return value ? statusLabel(value) : '';
  }

  publicName(publicId: string | null): string {
    if (!publicId) return '';
    return (
      this.names().get(publicId) ??
      this.groups()
        ?.groups.flatMap((group) => group.rows)
        .find((row) => row.publicId === publicId)?.username ??
      ''
    );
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
}
