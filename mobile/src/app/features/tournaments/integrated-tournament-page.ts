import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { ActionSheetController } from '@ionic/angular/action-sheet-controller';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonSegment } from '@ionic/angular/ion-segment';
import { IonSegmentButton } from '@ionic/angular/ion-segment-button';
import { IonSelect } from '@ionic/angular/ion-select';
import { IonSelectOption } from '@ionic/angular/ion-select-option';
import {
  checkmarkCircleOutline,
  chevronForwardOutline,
  copyOutline,
  exitOutline,
  footballOutline,
  informationCircleOutline,
  peopleOutline,
  personOutline,
  playOutline,
  settingsOutline,
  shieldOutline,
  swapHorizontalOutline,
  trashOutline,
  trophyOutline,
  warningOutline,
} from 'ionicons/icons';
import type {
  Bracket,
  GroupStageView,
  MatchStatus,
  MatchView,
  ScheduleView,
  StandingsView,
  TournamentDetail,
  TournamentMember,
  TournamentRemovalRequest,
  TournamentView,
} from '../../core/api/types.gen';
import { WEB_CLIENT_URL } from '../../core/api/api-base-url';
import { IdentityApi } from '../../core/api/identity-api';
import { MatchesApi } from '../../core/matches/matches-api';
import { ConfirmService } from '../../core/ui/confirm';
import { PageFrame } from '../../shared/identity/page-frame';
import { Feedback } from '../../shared/identity/feedback';
import { Pagination } from '../../shared/design/pagination';
import { TournamentPageBase } from './tournament-page-base';
import { formatLabel, statusLabel } from './tournament-labels';
import { BracketBoard } from './bracket-board';
import { legLabel, matchStatusLabel, matchStatusTone, roundLabel } from './competition-labels';

type Section = 'summary' | 'competition' | 'knockout' | 'matches' | 'players' | 'admin';
type MatchFilter = 'all' | 'pending' | 'reported' | 'disputed' | 'confirmed';
type StartMode = 'random' | 'manual';

interface ManualGroup {
  key: string;
  memberIds: string[];
}

const MATCH_PAGE_SIZE = 4;
const PLAYER_PAGE_SIZE = 4;

@Component({
  selector: 'app-integrated-tournament-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    PageFrame,
    Feedback,
    Pagination,
    BracketBoard,
    NgTemplateOutlet,
    IonButton,
    IonIcon,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    IonSelect,
    IonSelectOption,
  ],
  template: `@if (visible()) {
      <fc-page-frame [back]="'/torneos'">
        <fc-feedback [busy]="busy()" [error]="error()" [message]="message()" />
        @if (detail(); as t) {
          <div class="it-page">
            <section class="it-identity" [class.is-compact]="section() !== 'summary'">
              <div class="it-identity__main">
                <span class="it-emblem" [class]="'badge-' + t.badge">
                  <ion-icon [icon]="badgeIcon(t)" aria-hidden="true" />
                </span>
                <div class="it-identity__copy">
                  <span class="it-status" [class]="'tone-' + tone(t.status)">
                    <span class="it-dot" aria-hidden="true"></span>{{ status(t.status) }}
                  </span>
                  <h1 class="it-name">{{ t.name || 'Torneo sin nombre' }}</h1>
                  <p class="it-meta">
                    {{ format(t.format) }} · {{ t.participantCount }} de
                    {{ t.maxParticipants ?? '—' }} · {{ roleLabel() }}
                  </p>
                </div>
              </div>
              @if (canEdit()) {
                <div class="it-identity__actions">
                  <ion-button fill="outline" size="small" (click)="edit()">Editar</ion-button>
                </div>
              }
            </section>

            @if (section() === 'summary') {
              <div class="it-stats">
                <div class="it-stat">
                  <strong>{{ t.participantCount }}/{{ t.maxParticipants ?? '—' }}</strong>
                  <span>Jugadores</span>
                </div>
                <div class="it-stat">
                  <strong>{{ progress().confirmed }}/{{ progress().total }}</strong>
                  <span>Partidos</span>
                </div>
                <div class="it-stat">
                  <strong class="it-stat__stage">{{ stageLabel() }}</strong>
                  <span>Fase</span>
                </div>
              </div>
            }

            <nav class="it-tabs" aria-label="Secciones del torneo">
              <ion-segment [value]="section()" scrollable (ionChange)="changeSection($event)">
                @for (item of sections(); track item.id) {
                  <ion-segment-button [value]="item.id"
                    ><ion-label>{{ item.label }}</ion-label></ion-segment-button
                  >
                }
              </ion-segment>
            </nav>

            @switch (section()) {
              @case ('summary') {
                <section class="it-card it-summary" aria-labelledby="it-summary-title">
                  <h2 id="it-summary-title" class="it-title">Resumen</h2>
                  <p class="it-copy">{{ t.description || 'Sin descripción.' }}</p>

                  @if (t.status === 'cancelled') {
                    <div class="it-banner it-banner--danger">
                      <ion-icon [icon]="alert" aria-hidden="true" />
                      <p>
                        Torneo cancelado por la organización. Se conservan los resultados
                        confirmados.
                      </p>
                    </div>
                  }

                  @if (t.status === 'finished') {
                    <div class="it-champion">
                      <ion-icon [icon]="trophy" aria-hidden="true" />
                      <div>
                        @if (championName(); as champion) {
                          <strong>Campeón · {{ champion }}</strong>
                          @if (runnerUpName(); as runner) {
                            <span>Subcampeón · {{ runner }}</span>
                          }
                        } @else {
                          <strong>Torneo finalizado</strong>
                          <span>{{ completionLabel() || 'La competición quedó cerrada.' }}</span>
                        }
                      </div>
                    </div>
                  }

                  @if (t.status === 'in_progress' && nextMatch(); as match) {
                    <button type="button" class="it-spotlight" (click)="openMatch(match)">
                      <span class="it-spotlight__top">
                        <span class="it-sub">{{
                          isPersonal(match) ? 'Tu partido' : 'Partido en foco'
                        }}</span>
                        <span class="it-status" [class]="'tone-' + matchTone(match.status)">
                          <span class="it-dot" aria-hidden="true"></span
                          >{{ matchStatus(match.status) }}
                        </span>
                      </span>
                      <span class="it-spotlight__teams">
                        <span class="it-team-name">{{ match.homeUsername }}</span>
                        <span class="it-spotlight__score">{{ scoreLabel(match) }}</span>
                        <span class="it-team-name it-team-name--end">{{ match.awayUsername }}</span>
                      </span>
                      <span class="it-spotlight__foot">
                        <span>{{ matchRound(match) }}</span>
                        <span class="it-link"
                          >Ver partido <ion-icon [icon]="chevron" aria-hidden="true"
                        /></span>
                      </span>
                    </button>
                  }

                  @if (t.status === 'draft') {
                    <div class="it-cta">
                      <div>
                        <strong>Completa la configuración</strong>
                        <p>{{ t.participantCount }} de {{ t.maxParticipants ?? '—' }} jugadores</p>
                      </div>
                      @if (isOwner()) {
                        <ion-button class="it-primary" (click)="edit()">Editar torneo</ion-button>
                      }
                    </div>
                  }

                  @if (t.status === 'open') {
                    <div class="it-cta">
                      <div>
                        <strong>{{
                          activePlayers().length >= 8
                            ? 'Todo listo para comenzar'
                            : 'Faltan jugadores'
                        }}</strong>
                        <p>{{ t.participantCount }} de {{ t.maxParticipants ?? '—' }} jugadores</p>
                      </div>
                      @if (isOwner()) {
                        @if (canStart()) {
                          <ion-button class="it-primary" (click)="beginStart()"
                            >Organizar inicio</ion-button
                          >
                        } @else {
                          <ion-button fill="outline" (click)="section.set('admin')"
                            >Gestionar torneo</ion-button
                          >
                        }
                      }
                    </div>
                  }

                  @if (disputes().length) {
                    <div class="it-banner it-banner--warning">
                      <ion-icon [icon]="alert" aria-hidden="true" />
                      <p>
                        {{ disputes().length }} disputa abierta. Requiere revisión de la
                        organización.
                      </p>
                      @if (isModerator()) {
                        <ion-button fill="clear" size="small" (click)="showDisputes()"
                          >Revisar</ion-button
                        >
                      }
                    </div>
                  }

                  @if (
                    isOwner() &&
                    (t.status === 'draft' || t.status === 'open' || t.status === 'in_progress')
                  ) {
                    <div class="it-invite">
                      <div class="it-section-head">
                        <h3 class="it-subtitle">Invitación</h3>
                        <span class="it-meta"
                          >{{ t.participantCount }}/{{ t.maxParticipants ?? '—' }}</span
                        >
                      </div>
                      <div class="it-code">
                        <span>{{ t.inviteCode }}</span>
                        @if (!readOnly()) {
                          <ion-button
                            fill="clear"
                            class="it-icon-button"
                            (click)="copyCode()"
                            aria-label="Copiar código"
                          >
                            <ion-icon [icon]="copy" aria-hidden="true" />
                          </ion-button>
                        }
                      </div>
                      @if (t.status === 'open') {
                        <div class="it-invite__actions">
                          <ion-button fill="outline" size="small" (click)="copyJoinLink()"
                            >Copiar enlace</ion-button
                          >
                          <ion-button fill="clear" size="small" (click)="shareInvite()"
                            >Compartir</ion-button
                          >
                        </div>
                      } @else {
                        <p class="it-help">
                          Las inscripciones están cerradas; el código se conserva como referencia.
                        </p>
                      }
                    </div>
                  }
                </section>
              }

              @case ('competition') {
                @if (t.format === 'knockout') {
                  <section class="it-card" aria-labelledby="it-competition-title">
                    <h2 id="it-competition-title" class="it-title">Competición</h2>
                    @if (t.status === 'open' && isOwner()) {
                      <div class="it-start">
                        <p class="it-copy">
                          Elige el orden de los cruces. El sorteo aleatorio es la opción
                          recomendada.
                        </p>
                        <ion-segment [value]="startMode()" (ionChange)="changeStartMode($event)">
                          <ion-segment-button value="random"
                            ><ion-label>Sorteo aleatorio</ion-label></ion-segment-button
                          >
                          <ion-segment-button value="manual"
                            ><ion-label>Manual</ion-label></ion-segment-button
                          >
                        </ion-segment>
                        @if (startMode() === 'manual') {
                          <p class="it-help">
                            Ordena a los participantes. Los primeros puestos reciben los pases
                            directos si el número no es potencia de dos.
                          </p>
                          <ol class="it-start-list">
                            @for (member of startOrder(); track member.id; let index = $index) {
                              <li class="it-start-item">
                                <span class="it-position">{{ index + 1 }}</span>
                                <span class="it-start-name">{{ member.username }}</span>
                                <span class="it-start-actions">
                                  <ion-button
                                    fill="clear"
                                    [disabled]="index === 0"
                                    (click)="moveStart(index, -1)"
                                    >Subir</ion-button
                                  >
                                  <ion-button
                                    fill="clear"
                                    [disabled]="index === startOrder().length - 1"
                                    (click)="moveStart(index, 1)"
                                    >Bajar</ion-button
                                  >
                                </span>
                              </li>
                            }
                          </ol>
                        }
                        <div class="it-actions">
                          <ion-button fill="outline" (click)="shuffleStart()"
                            >Sortear orden</ion-button
                          >
                          <ion-button class="it-primary" (click)="confirmStart()"
                            >Comenzar torneo</ion-button
                          >
                        </div>
                      </div>
                    } @else if (bracket(); as board) {
                      @if (board.rounds.length) {
                        <ng-container
                          *ngTemplateOutlet="bracketTpl; context: { $implicit: board }"
                        />
                      } @else {
                        <p class="it-empty">Los cruces aparecerán al iniciar el torneo.</p>
                      }
                    } @else {
                      <p class="it-empty">Los cruces aparecerán al iniciar el torneo.</p>
                    }
                  </section>
                } @else if (t.format === 'league') {
                  <section class="it-card" aria-labelledby="it-competition-title">
                    <div class="it-section-head">
                      <h2 id="it-competition-title" class="it-title">Tabla</h2>
                      @if (standings()) {
                        <span class="it-meta"
                          >{{ standings()!.qualificationSlots ?? 0 }} clasifican</span
                        >
                      }
                    </div>
                    @if (t.status === 'open' && isOwner()) {
                      <div class="it-start">
                        <p class="it-copy">
                          Al iniciar se generará el calendario completo de la fase regular.
                        </p>
                        <ion-button class="it-primary" (click)="confirmStart()"
                          >Comenzar Liga</ion-button
                        >
                      </div>
                    }
                    @if (standings(); as table) {
                      @if (table.rows.length) {
                        <div class="it-table-wrap">
                          <table class="it-table">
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
                                <tr [class.is-qualified]="isQualified(table, row)">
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
                                  <td class="it-points">{{ row.points }}</td>
                                </tr>
                              }
                            </tbody>
                          </table>
                        </div>
                        <p class="it-help">{{ standingsLegend(table) }}</p>
                      } @else {
                        <p class="it-empty">La tabla aparecerá al iniciar la Liga.</p>
                      }
                    } @else {
                      <p class="it-empty">La tabla aparecerá al iniciar la Liga.</p>
                    }
                    @if (schedule(); as calendar) {
                      <div class="it-section-head it-section-head--spaced">
                        <h3 class="it-subtitle">Calendario</h3>
                        <span class="it-meta">{{ calendar.rounds.length }} jornadas</span>
                      </div>
                      <ng-container
                        *ngTemplateOutlet="scheduleTpl; context: { $implicit: calendar }"
                      />
                    }
                  </section>
                } @else if (t.format === 'groups') {
                  <section class="it-card" aria-labelledby="it-competition-title">
                    <div class="it-section-head">
                      <h2 id="it-competition-title" class="it-title">Grupos</h2>
                      @if (groups(); as stage) {
                        <span class="it-meta">{{ stage.groups.length }} grupos</span>
                      }
                    </div>
                    @if (t.status === 'open' && isOwner()) {
                      <div class="it-start">
                        @if (groups()?.needsRedistribution) {
                          <p class="it-banner it-banner--warning">
                            La inscripción cambió después de preparar los grupos. Vuelve a
                            sortearlos.
                          </p>
                        }
                        <p class="it-copy">
                          Puedes iniciar con sorteo automático o preparar la distribución antes de
                          comenzar.
                        </p>
                        <div class="it-actions">
                          <ion-button fill="outline" (click)="drawGroups()"
                            >Sortear grupos</ion-button
                          >
                          @if (groups()?.groups?.length) {
                            @if (!editingGroups()) {
                              <ion-button fill="outline" (click)="beginGroupEditing()"
                                >Editar distribución</ion-button
                              >
                            } @else {
                              <ion-button fill="outline" (click)="cancelGroupEditing()"
                                >Cancelar edición</ion-button
                              >
                              <ion-button class="it-primary" (click)="saveGroups()"
                                >Guardar distribución</ion-button
                              >
                            }
                          }
                        </div>
                        @if (!editingGroups()) {
                          <ion-button
                            class="it-primary it-start-button"
                            [disabled]="groups()?.needsRedistribution"
                            (click)="confirmStart()"
                          >
                            Comenzar torneo
                          </ion-button>
                        }
                      </div>
                    }
                    @if (groups(); as stage) {
                      @if (stage.status === 'awaiting_validation') {
                        <div class="it-banner it-banner--warning">
                          <ion-icon [icon]="warning" aria-hidden="true" />
                          <p>
                            La fase regular cerró. Revisa los cruces antes de generar las
                            eliminatorias.
                          </p>
                        </div>
                        @if (stage.seeding; as seeding) {
                          <div class="it-seeding">
                            <h3 class="it-subtitle">Propuesta de cruces</h3>
                            <ul>
                              @for (pair of seeding.firstRound; track $index) {
                                <li>
                                  {{ nameByPublicId(pair.homePublicId) || 'Pase directo' }} vs
                                  {{ nameByPublicId(pair.awayPublicId) || 'Pase directo' }}
                                </li>
                              }
                            </ul>
                            @if (seeding.sameGroupPairs || seeding.samePositionPairs) {
                              <p class="it-help">
                                Hay {{ seeding.sameGroupPairs }} cruces del mismo grupo y
                                {{ seeding.samePositionPairs }} del mismo puesto; son excepciones
                                inevitables.
                              </p>
                            }
                          </div>
                        }
                        @if (isOwner()) {
                          <ion-button class="it-primary" (click)="validateSeeding()"
                            >Validar cruces</ion-button
                          >
                        } @else {
                          <p class="it-help">La organización debe validar los cruces.</p>
                        }
                      }
                      @if (stage.groups.length) {
                        <div class="it-groups">
                          @for (group of stage.groups; track group.id) {
                            <div class="it-group-card">
                              <div class="it-section-head">
                                <h3 class="it-subtitle">Grupo {{ groupLetter(group.number) }}</h3>
                                <span class="it-meta">2 clasifican</span>
                              </div>
                              <div class="it-table-wrap">
                                <table class="it-table">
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
                                        <td class="it-points">{{ row.points }}</td>
                                      </tr>
                                    }
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          }
                        </div>
                      }
                      @if (editingGroups() && stage.groups.length) {
                        <div class="it-group-editor">
                          <p class="it-help">
                            Toca un jugador y luego otro de un grupo distinto para intercambiarlos.
                            La distribución conserva los tamaños de grupo.
                          </p>
                          <div class="it-groups">
                            @for (group of manualGroups(); track group.key; let index = $index) {
                              <div class="it-group-card">
                                <h3 class="it-subtitle">Grupo {{ groupLetter(index + 1) }}</h3>
                                <div class="it-group-members">
                                  @for (memberId of group.memberIds; track memberId) {
                                    <button
                                      type="button"
                                      class="it-member-chip"
                                      [class.is-selected]="selectedGroupMember() === memberId"
                                      (click)="selectGroupMember(memberId)"
                                    >
                                      {{ memberName(memberId) }}
                                    </button>
                                  }
                                </div>
                              </div>
                            }
                          </div>
                        </div>
                      }
                      @if (schedule(); as calendar) {
                        <div class="it-section-head it-section-head--spaced">
                          <h3 class="it-subtitle">Calendario</h3>
                          <span class="it-meta">{{ calendar.rounds.length }} jornadas</span>
                        </div>
                        <ng-container
                          *ngTemplateOutlet="scheduleTpl; context: { $implicit: calendar }"
                        />
                      }
                    } @else {
                      <p class="it-empty">Los grupos aparecerán al preparar o iniciar el torneo.</p>
                    }
                  </section>
                }
              }

              @case ('knockout') {
                <section class="it-card" aria-labelledby="it-knockout-title">
                  <div class="it-section-head">
                    <h2 id="it-knockout-title" class="it-title">Eliminatorias</h2>
                    <span class="it-meta">{{ bracket()?.rounds?.length ?? 0 }} rondas</span>
                  </div>
                  @if (bracket(); as board) {
                    @if (board.rounds.length) {
                      <ng-container *ngTemplateOutlet="bracketTpl; context: { $implicit: board }" />
                    } @else {
                      <p class="it-empty">Los cruces todavía no están disponibles.</p>
                    }
                  } @else {
                    <p class="it-empty">Los cruces todavía no están disponibles.</p>
                  }
                </section>
              }

              @case ('matches') {
                <section class="it-card" aria-labelledby="it-matches-title">
                  <div class="it-section-head">
                    <h2 id="it-matches-title" class="it-title">Partidos</h2>
                    <span class="it-meta">{{ filteredMatches().length }} partidos</span>
                  </div>
                  <div class="it-filters">
                    <ion-segment
                      [value]="matchFilter()"
                      scrollable
                      (ionChange)="changeMatchFilter($event)"
                    >
                      <ion-segment-button value="all"
                        ><ion-label>Todos</ion-label></ion-segment-button
                      >
                      <ion-segment-button value="pending"
                        ><ion-label>Por jugar</ion-label></ion-segment-button
                      >
                      <ion-segment-button value="reported"
                        ><ion-label>Reportados</ion-label></ion-segment-button
                      >
                      <ion-segment-button value="disputed"
                        ><ion-label>Disputas</ion-label></ion-segment-button
                      >
                      <ion-segment-button value="confirmed"
                        ><ion-label>Finalizados</ion-label></ion-segment-button
                      >
                    </ion-segment>
                    @if (t.format === 'groups' && groups()?.groups?.length) {
                      <ion-select
                        fill="outline"
                        interface="popover"
                        label="Grupo"
                        labelPlacement="stacked"
                        [value]="groupFilter()"
                        (ionChange)="changeGroupFilter($event)"
                      >
                        <ion-select-option value="">Todos</ion-select-option>
                        @for (group of groups()!.groups; track group.id) {
                          <ion-select-option [value]="group.id"
                            >Grupo {{ groupLetter(group.number) }}</ion-select-option
                          >
                        }
                      </ion-select>
                    }
                    <ion-select
                      fill="outline"
                      interface="popover"
                      label="Ronda"
                      labelPlacement="stacked"
                      [value]="roundFilter()"
                      (ionChange)="changeRoundFilter($event)"
                    >
                      <ion-select-option value="">Todas</ion-select-option>
                      @for (round of roundsAvailable(); track round) {
                        <ion-select-option [value]="round">{{
                          roundOptionLabel(round)
                        }}</ion-select-option>
                      }
                    </ion-select>
                  </div>
                  <div class="it-match-list">
                    @for (match of visibleMatches(); track match.id) {
                      <button type="button" class="it-match" (click)="openMatch(match)">
                        <span class="it-match__top">
                          <span>{{ matchRound(match) }}</span>
                          <span class="it-status" [class]="'tone-' + matchTone(match.status)">
                            <span class="it-dot" aria-hidden="true"></span
                            >{{ matchStatus(match.status) }}
                          </span>
                        </span>
                        <span class="it-match__teams">
                          <span class="it-match__team" [class.is-winner]="isWinner(match, 'home')">
                            <span class="it-avatar">{{ initials(match.homeUsername) }}</span>
                            <span class="it-team-name">{{ match.homeUsername }}</span>
                            <strong>{{ match.homeScore ?? '–' }}</strong>
                          </span>
                          <span class="it-match__team" [class.is-winner]="isWinner(match, 'away')">
                            <span class="it-avatar">{{ initials(match.awayUsername) }}</span>
                            <span class="it-team-name">{{ match.awayUsername }}</span>
                            <strong>{{ match.awayScore ?? '–' }}</strong>
                          </span>
                        </span>
                        <ion-icon class="it-chevron" [icon]="chevron" aria-hidden="true" />
                      </button>
                    } @empty {
                      <p class="it-empty">No hay partidos con este filtro.</p>
                    }
                  </div>
                  <fc-pagination
                    [page]="matchPage()"
                    [total]="filteredMatches().length"
                    label="partidos"
                    (pageChange)="matchPage.set($event)"
                  />
                </section>
              }

              @case ('players') {
                <section class="it-card" aria-labelledby="it-players-title">
                  <div class="it-section-head">
                    <h2 id="it-players-title" class="it-title">Jugadores</h2>
                    <span class="it-meta">{{ members().length }} miembros</span>
                  </div>
                  <div class="it-player-list">
                    @for (member of visiblePlayers(); track member.id) {
                      <div class="it-player">
                        <span class="it-avatar it-avatar--large">{{
                          initials(member.username)
                        }}</span>
                        <div class="it-player__body">
                          <strong
                            >{{ member.username }}
                            @if (isSelf(member)) {
                              <span class="it-me">Tú</span>
                            }
                          </strong>
                          <span class="it-role"
                            >{{ memberRole(member) }} · {{ memberStatus(member) }}</span
                          >
                        </div>
                        @if (canManagePlayers() || isSelf(member)) {
                          <ion-button
                            fill="clear"
                            class="it-icon-button"
                            (click)="openPlayerActions(member)"
                            [attr.aria-label]="'Acciones para ' + member.username"
                          >
                            <ion-icon [icon]="more" aria-hidden="true" />
                          </ion-button>
                        }
                      </div>
                    }
                  </div>
                  <fc-pagination
                    [page]="playerPage()"
                    [total]="members().length"
                    label="jugadores"
                    (pageChange)="playerPage.set($event)"
                  />
                </section>
              }

              @case ('admin') {
                <section class="it-card" aria-labelledby="it-admin-title">
                  <div class="it-section-head">
                    <h2 id="it-admin-title" class="it-title">Gestión</h2>
                    <span class="it-meta">{{ roleLabel() }}</span>
                  </div>
                  @if (readOnly()) {
                    <div class="it-admin-card">
                      <div class="it-section-head">
                        <h3 class="it-subtitle">Invitación</h3>
                        <span class="it-meta"
                          >{{ t.participantCount }}/{{ t.maxParticipants ?? '—' }}</span
                        >
                      </div>
                      <div class="it-code">
                        <span>{{ t.inviteCode }}</span>
                      </div>
                      <p class="it-help">
                        Las inscripciones están cerradas; el código se conserva como referencia.
                      </p>
                      <div class="it-admin-row">
                        <div>
                          <strong>Jugadores</strong
                          ><span>{{ t.participantCount }} en el torneo</span>
                        </div>
                      </div>
                    </div>
                    <div class="it-admin-card">
                      <div class="it-section-head">
                        <h3 class="it-subtitle">Competición</h3>
                        <span class="it-meta"
                          >{{ progress().confirmed }}/{{ progress().total }}</span
                        >
                      </div>
                      <p class="it-copy">
                        {{
                          t.status === 'finished'
                            ? 'Competición cerrada.'
                            : 'Torneo cancelado. No admite acciones pendientes.'
                        }}
                      </p>
                    </div>
                    <div class="it-admin-card">
                      <div class="it-section-head">
                        <h3 class="it-subtitle">Organización</h3>
                        <span class="it-meta">{{ collaboratorLabel() }}</span>
                      </div>
                      <div class="it-admin-row">
                        <div>
                          <strong>{{ organizerName() }}</strong><span>Organizador</span>
                        </div>
                      </div>
                      @for (member of collaborators(); track member.id) {
                        <div class="it-admin-row">
                          <div>
                            <strong>{{ member.username }}</strong><span>Colaborador</span>
                          </div>
                        </div>
                      }
                      @if (!collaborators().length) {
                        <p class="it-help">Sin colaboradores.</p>
                      }
                    </div>
                  } @else {
                    @if (isOwner()) {
                      <div class="it-admin-card">
                        <div class="it-section-head">
                          <h3 class="it-subtitle">Invitación</h3>
                          <span class="it-meta"
                            >{{ t.participantCount }}/{{ t.maxParticipants ?? '—' }}</span
                          >
                        </div>
                        <div class="it-code">
                          <span>{{ t.inviteCode }}</span>
                          <ion-button
                            fill="clear"
                            class="it-icon-button"
                            (click)="copyCode()"
                            aria-label="Copiar código"
                          >
                            <ion-icon [icon]="copy" aria-hidden="true" />
                          </ion-button>
                        </div>
                        @if (t.status === 'open') {
                          <div class="it-invite__actions">
                            <ion-button fill="outline" size="small" (click)="copyJoinLink()"
                              >Copiar enlace</ion-button
                            >
                            <ion-button fill="clear" size="small" (click)="shareInvite()"
                              >Compartir</ion-button
                            >
                          </div>
                        } @else {
                          <p class="it-help">
                            Las inscripciones están cerradas; el código se conserva como referencia.
                          </p>
                        }
                        <div class="it-admin-row">
                          <div>
                            <strong>Jugadores</strong
                            ><span>Altas, expulsiones y colaboradores</span>
                          </div>
                          <ion-button fill="clear" size="small" (click)="section.set('players')"
                            >Gestionar</ion-button
                          >
                        </div>
                      </div>
                    }
                    <div class="it-admin-card">
                      <div class="it-section-head">
                        <h3 class="it-subtitle">Competición</h3>
                        <span class="it-meta"
                          >{{ progress().confirmed }}/{{ progress().total }}</span
                        >
                      </div>
                      @if (t.status === 'open' && canStart()) {
                        <div class="it-admin-row">
                          <div>
                            <strong>Listo para iniciar</strong
                            ><span>{{ t.participantCount }} participantes</span>
                          </div>
                          <ion-button class="it-primary" (click)="beginStart()">Iniciar</ion-button>
                        </div>
                      } @else if (t.status === 'open') {
                        <p class="it-help">Reúne al menos 8 participantes para iniciar.</p>
                      }
                      @if (disputes().length) {
                        <div class="it-admin-row">
                          <div>
                            <strong>{{ disputes().length }} disputa abierta</strong
                            ><span>Revisión de evidencias</span>
                          </div>
                          <ion-button fill="clear" size="small" (click)="showDisputes()"
                            >Revisar</ion-button
                          >
                        </div>
                      }
                      @if (!disputes().length && t.status === 'in_progress') {
                        <p class="it-help">Sin disputas pendientes.</p>
                      }
                      @if (
                        t.format === 'groups' &&
                        groups()?.status === 'awaiting_validation' &&
                        isOwner()
                      ) {
                        <ion-button class="it-primary" (click)="validateSeeding()"
                          >Validar cruces</ion-button
                        >
                      }
                    </div>
                    @if (isOwner()) {
                      <div class="it-admin-card">
                        <div class="it-section-head">
                          <h3 class="it-subtitle">Organización</h3>
                          <span class="it-meta">{{ collaboratorLabel() }}</span>
                        </div>
                        @for (member of collaborators(); track member.id) {
                          <div class="it-admin-row">
                            <div>
                              <strong>{{ member.username }}</strong><span>Colaborador</span>
                            </div>
                            <ion-button
                              fill="clear"
                              size="small"
                              (click)="toggleCollaborator(member)"
                              >Quitar</ion-button
                            >
                          </div>
                        }
                        @if (collaboratorCandidates().length) {
                          <ion-select
                            fill="outline"
                            interface="popover"
                            label="Añadir colaborador"
                            labelPlacement="stacked"
                            placeholder="Elegir jugador"
                            [value]="''"
                            (ionChange)="addCollaborator($event)"
                          >
                            @for (member of collaboratorCandidates(); track member.id) {
                              <ion-select-option [value]="member.id">{{
                                member.username
                              }}</ion-select-option>
                            }
                          </ion-select>
                        }
                        @if (transferCandidates().length) {
                          <ion-select
                            fill="outline"
                            interface="popover"
                            label="Transferir organización"
                            labelPlacement="stacked"
                            placeholder="Elegir jugador"
                            [value]="''"
                            (ionChange)="transfer($event)"
                          >
                            @for (member of transferCandidates(); track member.id) {
                              <ion-select-option [value]="member.id">{{
                                member.username
                              }}</ion-select-option>
                            }
                          </ion-select>
                        }
                      </div>
                      @if (canCancel()) {
                        <div class="it-admin-card it-admin-card--danger">
                          <div class="it-section-head">
                            <h3 class="it-subtitle">Cancelar torneo</h3>
                            <ion-icon [icon]="warning" aria-hidden="true" />
                          </div>
                          <p class="it-help">
                            Detiene la competición. Se conservan los resultados confirmados y las
                            evidencias.
                          </p>
                          <ion-button expand="block" class="it-danger" (click)="cancelTournament()"
                            >Cancelar torneo</ion-button
                          >
                        </div>
                      }
                    }
                  }
                </section>
              }
            }
          </div>
        } @else if (!busy() && !error()) {
          <div class="it-empty">No se encontró el torneo.</div>
        }
      </fc-page-frame>
    }

    <ng-template #scheduleTpl let-calendar>
      @for (round of calendar.rounds; track round.number) {
        <div class="it-round">
          <div class="it-round__head">
            <strong>Jornada {{ round.number }}</strong>
            @if (round.restingPublicIds.length) {
              <span class="it-meta">Descansan: {{ restingNames(round.restingPublicIds) }}</span>
            }
          </div>
          @for (match of round.matches; track match.id) {
            <button type="button" class="it-schedule-match" (click)="openMatch(match)">
              <span class="it-schedule-score">{{ scheduleMatchLabel(match) }}</span>
              <span class="it-status" [class]="'tone-' + matchTone(match.status)">{{
                matchStatus(match.status)
              }}</span>
            </button>
          }
        </div>
      }
    </ng-template>

    <ng-template #bracketTpl let-board>
      <div class="it-round-chips" role="tablist" aria-label="Rondas del cuadro">
        @for (round of board.rounds; track round.number; let index = $index) {
          <button
            type="button"
            class="it-round-chip"
            role="tab"
            [class.is-active]="activeBracketRound() === round.number"
            [attr.aria-selected]="activeBracketRound() === round.number"
            (click)="jumpBracket(round.number, index)"
          >
            {{ roundLabel(board.rounds.length, round.number) }}
          </button>
        }
      </div>
      <div class="it-bracket" #bracketHost>
        <fc-bracket [rounds]="board.rounds" [matches]="matches()" [names]="names()" />
      </div>
      <p class="it-help">
        Desliza el cuadro o usa las rondas. Toca un cruce para abrir el partido.
      </p>
    </ng-template>`,
})
export class IntegratedTournamentPage extends TournamentPageBase {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly matchesApi = inject(MatchesApi);
  private readonly identity = inject(IdentityApi);
  private readonly webClientUrl = inject(WEB_CLIENT_URL);
  private readonly confirm = inject(ConfirmService);
  private readonly actions = inject(ActionSheetController);
  private readonly pageFrame = viewChild(PageFrame);
  private readonly bracketHost = viewChild<ElementRef<HTMLElement>>('bracketHost');
  readonly activeBracketRound = signal(0);
  private bracketScrollLock = 0;

  readonly id = this.route.snapshot.paramMap.get('id') ?? '';
  readonly detail = signal<TournamentDetail | null>(null);
  readonly members = signal<TournamentMember[]>([]);
  readonly matches = signal<MatchView[]>([]);
  readonly bracket = signal<Bracket | null>(null);
  readonly standings = signal<StandingsView | null>(null);
  readonly schedule = signal<ScheduleView | null>(null);
  readonly groups = signal<GroupStageView | null>(null);
  readonly section = signal<Section>('summary');
  readonly matchFilter = signal<MatchFilter>('all');
  readonly groupFilter = signal('');
  readonly roundFilter = signal('');
  readonly matchPage = signal(1);
  readonly playerPage = signal(1);
  readonly startMode = signal<StartMode>('random');
  readonly startOrder = signal<TournamentMember[]>([]);
  readonly editingGroups = signal(false);
  readonly manualGroups = signal<ManualGroup[]>([]);
  readonly selectedGroupMember = signal<string | null>(null);

  readonly roundLabel = roundLabel;
  readonly alert = informationCircleOutline;
  readonly trophy = trophyOutline;
  readonly chevron = chevronForwardOutline;
  readonly copy = copyOutline;
  readonly more = settingsOutline;
  readonly warning = warningOutline;

  readonly sessionMember = computed(() =>
    this.members().find(
      (member) =>
        member.publicId === this.session.profile()?.profile.publicId && member.status === 'active',
    ),
  );
  readonly isOwner = computed(() => Boolean(this.sessionMember()?.isOrganizer));
  readonly isCollaborator = computed(() => Boolean(this.sessionMember()?.isCollaborator));
  readonly isModerator = computed(() => this.isOwner() || this.isCollaborator());
  readonly readOnly = computed(() => {
    const status = this.detail()?.status;
    return status === 'finished' || status === 'cancelled';
  });
  readonly activePlayers = computed(() =>
    this.members().filter((member) => member.status === 'active' && member.isParticipant),
  );
  readonly collaborators = computed(() =>
    this.members().filter((member) => member.isCollaborator && member.status === 'active'),
  );
  readonly collaboratorCandidates = computed(() =>
    this.activePlayers().filter((member) => !member.isCollaborator && !member.isOrganizer),
  );
  readonly transferCandidates = computed(() =>
    this.activePlayers().filter((member) => !member.isOrganizer),
  );
  readonly canEdit = computed(() => {
    const status = this.detail()?.status;
    return this.isOwner() && (status === 'draft' || status === 'open');
  });
  readonly canStart = computed(
    () =>
      this.isOwner() &&
      this.detail()?.status === 'open' &&
      this.activePlayers().length >= 8 &&
      !this.groups()?.needsRedistribution,
  );
  readonly canCancel = computed(
    () =>
      this.isOwner() &&
      Boolean(this.detail() && ['draft', 'open', 'in_progress'].includes(this.detail()!.status)),
  );
  readonly canManagePlayers = computed(() => this.isOwner() && !this.readOnly());
  readonly sections = computed<Array<{ id: Section; label: string }>>(() => {
    const t = this.detail();
    if (!t) return [];
    const list: Array<{ id: Section; label: string }> = [{ id: 'summary', label: 'Resumen' }];
    if (t.format && t.status !== 'draft') {
      list.push({
        id: 'competition',
        label: t.format === 'knockout' ? 'Cuadro' : t.format === 'groups' ? 'Grupos' : 'Tabla',
      });
    }
    if (t.format !== 'knockout' && (this.bracket()?.rounds?.length ?? 0) > 0) {
      list.push({ id: 'knockout', label: 'Eliminatorias' });
    }
    list.push({ id: 'matches', label: 'Partidos' });
    list.push({ id: 'players', label: 'Jugadores' });
    if (this.isModerator()) list.push({ id: 'admin', label: 'Gestión' });
    return list;
  });
  readonly disputes = computed(() => this.matches().filter((match) => match.status === 'disputed'));
  readonly progress = computed(() => {
    const total = this.matches().filter(
      (match) => match.status !== 'cancelled' && match.status !== 'wo',
    ).length;
    const confirmed = this.matches().filter((match) => match.status === 'confirmed').length;
    return { confirmed, total };
  });
  readonly nextMatch = computed(() => {
    const pending = this.matches()
      .filter((match) => ['disputed', 'reported', 'pending'].includes(match.status))
      .sort(
        (a, b) => this.matchPriority(a.status) - this.matchPriority(b.status) || a.round - b.round,
      );
    if (!pending.length) return null;
    const self = this.sessionMember();
    return (
      (self &&
        pending.find(
          (match) => match.homePublicId === self.publicId || match.awayPublicId === self.publicId,
        )) ||
      pending[0]
    );
  });
  readonly championName = computed(() => {
    const id = this.bracket()?.championPublicId;
    return id ? this.nameByPublicId(id) : '';
  });
  readonly runnerUpName = computed(() => {
    const id = this.bracket()?.runnerUpPublicId;
    return id ? this.nameByPublicId(id) : '';
  });
  readonly completionLabel = computed(() => {
    const reason =
      this.bracket()?.completionReason ??
      this.standings()?.completionReason ??
      this.groups()?.completionReason ??
      null;
    if (reason === 'sole_eligible_player') return 'Finalizó con un único participante elegible.';
    if (reason === 'no_eligible_players') return 'Finalizó sin participantes elegibles.';
    return '';
  });
  readonly stageLabel = computed(() => {
    const t = this.detail();
    if (!t) return '—';
    if (t.status === 'draft') return 'Borrador';
    if (t.status === 'open') return 'Inicio';
    if (t.status === 'cancelled') return '—';
    if (t.status === 'finished') return 'Final';
    if (t.format === 'groups') {
      const status = this.groups()?.status;
      if (status === 'awaiting_validation') return 'Validar cruces';
      if (status === 'knockout') return 'Eliminatorias';
      if (status === 'regular' || status === 'prepared') return 'Grupos';
    }
    if (this.bracket()?.rounds?.length) {
      const total = this.bracket()!.rounds.length;
      for (const round of this.bracket()!.rounds) {
        if (round.ties.some((tie) => ['waiting', 'playing'].includes(tie.status))) {
          return roundLabel(total, round.number);
        }
      }
      return 'Final';
    }
    if (t.format === 'league' && this.schedule()?.rounds?.length) {
      const round = this.schedule()!.rounds.find((item) =>
        item.matches.some((match) => match.status !== 'confirmed'),
      );
      return round ? `Jornada ${round.number}` : 'Liga';
    }
    return 'Competición';
  });
  readonly filteredMatches = computed(() => {
    const status = this.matchFilter();
    const group = this.groupFilter();
    const round = this.roundFilter();
    return this.matches()
      .filter((match) => (status === 'all' ? true : match.status === status))
      .filter((match) => (group ? match.groupId === group : true))
      .filter((match) => (round ? String(match.round) === round : true))
      .sort(
        (a, b) =>
          this.matchPriority(a.status) - this.matchPriority(b.status) ||
          a.round - b.round ||
          a.id.localeCompare(b.id),
      );
  });
  readonly visibleMatches = computed(() => {
    const start = (this.matchPage() - 1) * MATCH_PAGE_SIZE;
    return this.filteredMatches().slice(start, start + MATCH_PAGE_SIZE);
  });
  readonly visiblePlayers = computed(() => {
    const start = (this.playerPage() - 1) * PLAYER_PAGE_SIZE;
    return this.sortedMembers().slice(start, start + PLAYER_PAGE_SIZE);
  });
  readonly sortedMembers = computed(() =>
    [...this.members()].sort(
      (a, b) => this.memberWeight(a) - this.memberWeight(b) || a.username.localeCompare(b.username),
    ),
  );
  readonly roundsAvailable = computed(() =>
    [...new Set(this.matches().map((match) => match.round))].sort((a, b) => a - b),
  );
  readonly collaboratorLabel = computed(() => {
    const count = this.collaborators().length;
    return count === 1 ? '1 colaborador' : `${count} colaboradores`;
  });
  readonly names = computed(
    () => new Map(this.members().map((member) => [member.publicId, member.username])),
  );
  readonly organizerName = computed(() => {
    const organizer = this.members().find((member) => member.isOrganizer);
    return organizer?.username ?? 'Organizador';
  });
  readonly roleLabel = computed(() => {
    const member = this.sessionMember();
    if (!member) return 'Miembro';
    if (member.isOrganizer) return 'Organizador';
    if (member.isCollaborator) return 'Colaborador';
    if (member.isParticipant) return 'Participante';
    return 'Miembro';
  });

  constructor() {
    super();
    effect((onCleanup) => {
      const host = this.bracketHost()?.nativeElement;
      const scroll = host?.querySelector<HTMLElement>('.bracket-scroll');
      if (!scroll) return;
      const listener = () => this.onBracketScroll(scroll);
      scroll.addEventListener('scroll', listener, { passive: true });
      onCleanup(() => scroll.removeEventListener('scroll', listener));
    });
  }

  protected reset(): void {
    this.detail.set(null);
    this.members.set([]);
    this.matches.set([]);
    this.bracket.set(null);
    this.standings.set(null);
    this.schedule.set(null);
    this.groups.set(null);
    this.section.set('summary');
    this.matchFilter.set('all');
    this.groupFilter.set('');
    this.roundFilter.set('');
    this.matchPage.set(1);
    this.playerPage.set(1);
    this.startOrder.set([]);
    this.editingGroups.set(false);
    this.manualGroups.set([]);
    this.selectedGroupMember.set(null);
    this.activeBracketRound.set(0);
    this.bracketScrollLock = 0;
  }

  async load(): Promise<void> {
    await this.run(async (valid) => {
      const detail = await this.api.get(this.id);
      if (!valid()) return;
      if (!this.session.profile()) this.session.profile.set(await this.identity.own());
      const members = await this.loadMembers();
      if (!valid()) return;
      const matches = await this.loadMatches();
      if (!valid()) return;
      let bracket: Bracket | null;
      try {
        bracket = await this.matchesApi.bracket(this.id);
      } catch {
        bracket = null;
      }
      let standings: StandingsView | null = null;
      let schedule: ScheduleView | null = null;
      let groups: GroupStageView | null = null;
      if (detail.format === 'league') {
        try {
          standings = await this.api.standings(this.id);
        } catch {
          standings = null;
        }
        try {
          schedule = await this.api.schedule(this.id);
        } catch {
          schedule = null;
        }
      }
      if (detail.format === 'groups') {
        try {
          groups = await this.api.groups(this.id);
        } catch {
          groups = null;
        }
        try {
          schedule = await this.api.schedule(this.id);
        } catch {
          schedule = null;
        }
      }
      if (!valid()) return;
      this.detail.set(detail);
      this.members.set(members);
      this.matches.set(matches);
      this.bracket.set(bracket);
      this.standings.set(standings);
      this.schedule.set(schedule);
      this.groups.set(groups);
      if (bracket?.rounds?.length) this.activeBracketRound.set(bracket.rounds[0]!.number);
      this.ensureSection();
      this.applyRequestedSection();
      if (!this.startOrder().length || this.startOrder().length !== this.activePlayers().length) {
        this.startOrder.set(this.activePlayers());
      }
      if (groups?.groups?.length && !this.editingGroups()) this.syncManualGroups(groups);
    });
  }

  private async loadMembers(): Promise<TournamentMember[]> {
    const result: TournamentMember[] = [];
    let page = 1;
    let total: number;
    do {
      const current = await this.api.members(this.id, page, 50);
      result.push(...current.items);
      total = current.total;
      page++;
    } while (result.length < total && page <= 4);
    return result;
  }

  private async loadMatches(): Promise<MatchView[]> {
    const result: MatchView[] = [];
    let page = 1;
    let total: number;
    do {
      const current = await this.matchesApi.matches(this.id, { page, limit: 50 });
      result.push(...current.items);
      total = current.total;
      page++;
    } while (result.length < total && page <= 10);
    return result;
  }

  private ensureSection(): void {
    if (!this.sections().some((item) => item.id === this.section())) this.section.set('summary');
  }

  private applyRequestedSection(): void {
    const requested = this.route.snapshot.queryParamMap.get('seccion');
    if (!requested) return;
    const section =
      requested === 'partidos'
        ? 'matches'
        : requested === 'competicion'
          ? 'competition'
          : requested === 'participantes'
            ? 'players'
            : requested === 'administracion'
              ? 'admin'
              : null;
    if (section && this.sections().some((item) => item.id === section)) this.section.set(section);
  }

  changeSection(event: CustomEvent<{ value?: string | number | null }>): void {
    const value = event.detail?.value;
    if (
      value === 'summary' ||
      value === 'competition' ||
      value === 'knockout' ||
      value === 'matches' ||
      value === 'players' ||
      value === 'admin'
    ) {
      this.section.set(value);
      this.matchPage.set(1);
      this.playerPage.set(1);
      void this.pageFrame()?.scrollTo(0);
    }
  }

  beginStart(): void {
    if (!this.canStart()) return;
    if (this.detail()?.format !== 'knockout') {
      void this.confirmStart();
      return;
    }
    this.section.set('competition');
    this.startOrder.set(this.activePlayers());
    void this.pageFrame()?.scrollTo(0);
  }

  changeStartMode(event: CustomEvent<{ value?: string | number | null }>): void {
    const value = event.detail?.value;
    if (value === 'random' || value === 'manual') {
      this.startMode.set(value);
      if (value === 'manual' && !this.startOrder().length)
        this.startOrder.set(this.activePlayers());
    }
  }

  shuffleStart(): void {
    const list = [...this.startOrder()];
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j]!, list[i]!];
    }
    this.startOrder.set(list);
  }

  moveStart(index: number, delta: number): void {
    const list = [...this.startOrder()];
    const target = index + delta;
    if (target < 0 || target >= list.length) return;
    [list[index], list[target]] = [list[target]!, list[index]!];
    this.startOrder.set(list);
  }

  async confirmStart(): Promise<void> {
    const t = this.detail();
    if (!t || !this.isOwner() || t.status !== 'open') return;
    const byes = this.activePlayers().length
      ? this.nextPowerOfTwo(this.activePlayers().length) - this.activePlayers().length
      : 0;
    const details =
      t.format === 'knockout'
        ? [
            'Se crearán los cruces a ida y vuelta; la final también es a doble partido.',
            byes
              ? `${byes} pase(s) directo(s) para completar el cuadro.`
              : 'Todos los cruces se disputan.',
          ]
        : t.format === 'groups'
          ? [
              'Se cerrarán las inscripciones y se generará el calendario de grupos.',
              'Al terminar la fase regular deberás validar los cruces.',
            ]
          : [
              'Se generará el calendario completo de la fase regular.',
              'Las inscripciones se cerrarán al iniciar.',
            ];
    const ok = await this.confirm.confirm({
      title:
        t.format === 'knockout'
          ? 'Comenzar eliminación directa'
          : t.format === 'groups'
            ? 'Comenzar grupos'
            : 'Comenzar Liga',
      message: `Se iniciará ${t.name || 'el torneo'} con ${this.activePlayers().length} participantes.`,
      details,
      confirmText: 'Comenzar torneo',
      cancelText: 'Volver',
      icon: playOutline,
      tone: 'primary',
    });
    if (!ok) return;
    await this.run(async () => {
      if (t.format === 'knockout' && this.startMode() === 'manual') {
        await this.api.setSeeding(this.id, {
          mode: 'manual',
          memberIds: this.startOrder().map((member) => member.id),
        });
      }
      await this.api.start(this.id);
      this.message.set('Torneo iniciado.');
      await this.load();
      this.section.set('competition');
    });
  }

  async drawGroups(): Promise<void> {
    const stage = this.groups();
    if (!stage || !this.isOwner()) return;
    const ok = await this.confirm.confirm({
      title: 'Sortear grupos',
      message: 'Se reemplazará la distribución actual por un nuevo sorteo.',
      details: [
        'La distribución conserva grupos equilibrados de 3 o 4.',
        'Podrás revisarla antes de iniciar.',
      ],
      confirmText: 'Sortear',
      cancelText: 'Volver',
      icon: swapHorizontalOutline,
      tone: 'warning',
    });
    if (!ok) return;
    await this.run(async () => {
      await this.api.drawGroups(this.id, { version: stage.version });
      this.editingGroups.set(false);
      await this.load();
      this.message.set('Grupos sorteados.');
    });
  }

  syncManualGroups(stage: GroupStageView): void {
    this.manualGroups.set(
      stage.groups.map((group) => ({
        key: group.id,
        memberIds: group.participantPublicIds
          .map((publicId) => this.memberByPublicId(publicId)?.id)
          .filter((id): id is string => Boolean(id)),
      })),
    );
  }

  beginGroupEditing(): void {
    const stage = this.groups();
    if (!stage) return;
    this.syncManualGroups(stage);
    this.editingGroups.set(true);
    this.selectedGroupMember.set(null);
  }

  cancelGroupEditing(): void {
    const stage = this.groups();
    if (stage) this.syncManualGroups(stage);
    this.editingGroups.set(false);
    this.selectedGroupMember.set(null);
  }

  selectGroupMember(memberId: string): void {
    const selected = this.selectedGroupMember();
    if (!selected) {
      this.selectedGroupMember.set(memberId);
      return;
    }
    if (selected === memberId) {
      this.selectedGroupMember.set(null);
      return;
    }
    const groups = this.manualGroups().map((group) => ({
      ...group,
      memberIds: [...group.memberIds],
    }));
    const from = groups.findIndex((group) => group.memberIds.includes(selected));
    const to = groups.findIndex((group) => group.memberIds.includes(memberId));
    if (from < 0 || to < 0) {
      this.selectedGroupMember.set(null);
      return;
    }
    if (from === to) {
      this.selectedGroupMember.set(memberId);
      return;
    }
    groups[from]!.memberIds = groups[from]!.memberIds.map((id) =>
      id === selected ? memberId : id,
    );
    groups[to]!.memberIds = groups[to]!.memberIds.map((id) => (id === memberId ? selected : id));
    this.manualGroups.set(groups);
    this.selectedGroupMember.set(null);
  }

  async saveGroups(): Promise<void> {
    const stage = this.groups();
    if (!stage || !this.isOwner()) return;
    await this.run(async () => {
      await this.api.setGroups(this.id, {
        version: stage.version,
        groups: this.manualGroups().map((group) => ({ memberIds: group.memberIds })),
      });
      this.editingGroups.set(false);
      this.message.set('Distribución de grupos guardada.');
      await this.load();
    });
  }

  async validateSeeding(): Promise<void> {
    const stage = this.groups();
    if (!stage || !this.isOwner() || stage.status !== 'awaiting_validation') return;
    const ok = await this.confirm.confirm({
      title: 'Validar cruces',
      message: 'Se generará el cuadro eliminatorio con la propuesta revisada.',
      details: [
        'La tabla de grupos queda congelada.',
        'Los cruces y pases directos se crearán a ida y vuelta.',
      ],
      confirmText: 'Validar cruces',
      cancelText: 'Volver',
      icon: checkmarkCircleOutline,
      tone: 'primary',
    });
    if (!ok) return;
    await this.run(async () => {
      await this.api.validateGroupSeeding(this.id, { version: stage.version, confirm: true });
      this.message.set('Cruces validados.');
      await this.load();
      this.section.set('knockout');
    });
  }

  changeMatchFilter(event: CustomEvent<{ value?: string | number | null }>): void {
    const value = event.detail?.value;
    if (
      value === 'all' ||
      value === 'pending' ||
      value === 'reported' ||
      value === 'disputed' ||
      value === 'confirmed'
    ) {
      this.matchFilter.set(value);
      this.matchPage.set(1);
    }
  }

  changeGroupFilter(event: CustomEvent<{ value?: string | null }>): void {
    this.groupFilter.set(event.detail?.value ?? '');
    this.matchPage.set(1);
  }

  changeRoundFilter(event: CustomEvent<{ value?: string | null }>): void {
    this.roundFilter.set(event.detail?.value ?? '');
    this.matchPage.set(1);
  }

  showDisputes(): void {
    this.matchFilter.set('disputed');
    this.section.set('matches');
    this.matchPage.set(1);
  }

  edit(): void {
    void this.router.navigate(['/torneos', this.id, 'editar']);
  }

  openMatch(match: MatchView): void {
    void this.router.navigate(['/partidos', match.id]);
  }

  async openPlayerActions(member: TournamentMember): Promise<void> {
    const buttons: Array<{ text: string; role: string; icon?: string }> = [
      { text: 'Ver perfil', role: 'profile', icon: personOutline },
    ];
    if (this.canManagePlayers() && !member.isOrganizer && member.status === 'active') {
      buttons.push({
        text: member.isCollaborator ? 'Quitar colaborador' : 'Hacer colaborador',
        role: 'collaborator',
        icon: peopleOutline,
      });
      if (member.isParticipant) {
        buttons.push({ text: 'Expulsar del torneo', role: 'expel', icon: trashOutline });
      }
    }
    if (this.isSelf(member) && member.isParticipant && !this.readOnly()) {
      buttons.push({ text: 'Retirarme del torneo', role: 'withdraw', icon: exitOutline });
    }
    const sheet = await this.actions.create({
      header: member.username,
      buttons: [...buttons, { text: 'Cancelar', role: 'cancel' }],
    });
    await sheet.present();
    const { role } = await sheet.onDidDismiss();
    if (role === 'profile') this.openProfile(member);
    else if (role === 'collaborator') await this.toggleCollaborator(member);
    else if (role === 'expel') await this.expel(member);
    else if (role === 'withdraw') await this.withdraw(member);
  }

  openProfile(member: TournamentMember): void {
    void this.router.navigate(['/usuarios', member.publicId]);
  }

  async toggleCollaborator(member: TournamentMember): Promise<void> {
    if (member.isCollaborator) {
      const ok = await this.confirm.confirm({
        title: `Quitar a ${member.username} de la organización`,
        message: 'Dejará de ser colaborador del torneo.',
        details: [
          'Perderá el acceso a la gestión de partidos y evidencias.',
          'Seguirá participando como jugador.',
        ],
        confirmText: 'Quitar colaborador',
        cancelText: 'Volver',
        icon: peopleOutline,
        tone: 'warning',
      });
      if (!ok) return;
    }
    await this.run(async () => {
      await this.api.collaborator(this.id, member.id, !member.isCollaborator);
      this.message.set(member.isCollaborator ? 'Apoyo retirado.' : 'Colaborador añadido.');
      await this.load();
    });
  }

  async addCollaborator(event: CustomEvent<{ value?: string | null }>): Promise<void> {
    const memberId = event.detail?.value;
    if (!memberId) return;
    await this.run(async () => {
      await this.api.collaborator(this.id, memberId, true);
      this.message.set('Colaborador añadido.');
      await this.load();
    });
  }

  async expel(member: TournamentMember): Promise<void> {
    const ok = await this.confirm.confirm({
      title: `Expulsar a ${member.username}`,
      message: 'Saldrá de la lista de participantes.',
      details: ['Su cupo quedará disponible.', 'No se inventarán marcadores ni puntos.'],
      confirmText: 'Expulsar del torneo',
      cancelText: 'Volver',
      icon: trashOutline,
      tone: 'danger',
      irreversible: true,
    });
    if (!ok) return;
    await this.removeMember(member, 'expelled', 'Participante expulsado.');
  }

  async withdraw(member: TournamentMember): Promise<void> {
    const t = this.detail();
    if (!t) return;
    const details =
      t.status === 'in_progress'
        ? t.format === 'knockout'
          ? [
              'Tus cruces pendientes se resolverán por W.O.',
              'Los partidos jugados conservan su resultado.',
              'Conservarás tu rol administrativo si lo tienes.',
            ]
          : [
              'Tus resultados dejarán de contar en la tabla.',
              'Los partidos pendientes se cancelarán.',
              'Conservarás tu rol administrativo si lo tienes.',
            ]
        : ['Liberarás tu cupo en el torneo.', 'Conservarás tu rol administrativo si lo tienes.'];
    const ok = await this.confirm.confirm({
      title: 'Retirarme como jugador',
      message: 'Tu participación competitiva terminará.',
      details,
      confirmText: 'Retirarme',
      cancelText: 'Volver',
      icon: exitOutline,
      tone: 'danger',
      irreversible: t.status === 'in_progress',
    });
    if (!ok) return;
    await this.removeMember(member, 'withdrawn', 'Te retiraste del torneo.');
  }

  private async removeMember(
    member: TournamentMember,
    reason: TournamentRemovalRequest['reason'],
    message: string,
  ): Promise<void> {
    await this.run(async () => {
      await this.api.remove(this.id, member.id, reason);
      this.message.set(message);
      await this.load();
    });
  }

  async transfer(event: CustomEvent<{ value?: string | null }>): Promise<void> {
    const memberId = event.detail?.value;
    if (!memberId) return;
    const member = this.members().find((item) => item.id === memberId);
    const name = member?.username ?? 'Este jugador';
    const ok = await this.confirm.confirm({
      title: `Transferir organización a ${name}`,
      message: `${name} pasará a organizar el torneo.`,
      details: [
        `${name} podrá configurar, iniciar, cancelar y gestionar el torneo.`,
        'Tú pasarás a colaborador y conservarás tu participación.',
        'Los resultados e inscripciones no cambian.',
      ],
      confirmText: 'Transferir organización',
      cancelText: 'Volver',
      icon: swapHorizontalOutline,
      tone: 'warning',
    });
    if (!ok) return;
    await this.run(async () => {
      await this.api.transfer(this.id, memberId);
      this.message.set('Organización transferida.');
      await this.load();
    });
  }

  async cancelTournament(): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Cancelar el torneo',
      message: 'La competición se detendrá de inmediato.',
      details: [
        'Los partidos sin confirmar se cancelan.',
        'Se conservan los resultados confirmados y las evidencias.',
        'El torneo pasará a Cancelado.',
      ],
      confirmText: 'Cancelar torneo',
      cancelText: 'Volver',
      icon: warningOutline,
      tone: 'danger',
      irreversible: true,
    });
    if (!ok) return;
    await this.run(async () => {
      await this.api.cancel(this.id);
      this.message.set('Torneo cancelado.');
      await this.load();
    });
  }

  async copyCode(): Promise<void> {
    const code = this.detail()?.inviteCode;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      this.message.set('Código copiado.');
    } catch {
      this.error.set('No se pudo copiar el código.');
    }
  }

  async copyJoinLink(): Promise<void> {
    const link = this.joinLink();
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      this.message.set('Enlace de invitación copiado.');
    } catch {
      this.error.set('No se pudo copiar el enlace.');
    }
  }

  async shareInvite(): Promise<void> {
    const link = this.joinLink();
    if (!link) return;
    const title = this.detail()?.name || 'Torneo FCMatch';
    try {
      if (navigator.share) {
        await navigator.share({ title, text: `Únete a ${title} en FCMatch`, url: link });
      } else {
        await navigator.clipboard.writeText(link);
        this.message.set('Enlace copiado para compartir.');
      }
    } catch {
      /* El usuario canceló. */
    }
  }

  joinLink(): string {
    const detail = this.detail();
    if (!detail) return '';
    try {
      return new URL(detail.joinLink, this.webClientUrl).href;
    } catch {
      return `${this.webClientUrl}${detail.joinLink}`;
    }
  }

  format(value: TournamentView['format']): string {
    return formatLabel(value);
  }

  status(value: TournamentView['status']): string {
    return statusLabel(value);
  }

  badgeIcon(value: TournamentView) {
    if (value.badge === 'shield') return shieldOutline;
    if (value.badge === 'trophy') return trophyOutline;
    return footballOutline;
  }

  tone(value: TournamentView['status']): string {
    if (value === 'in_progress') return 'live';
    if (value === 'open') return 'info';
    if (value === 'finished') return 'success';
    if (value === 'cancelled') return 'danger';
    return 'locked';
  }

  matchTone(status: MatchStatus): string {
    return matchStatusTone(status);
  }

  matchStatus(status: MatchStatus): string {
    return matchStatusLabel(status);
  }

  matchPriority(status: MatchStatus): number {
    return { disputed: 0, reported: 1, pending: 2, confirmed: 3, cancelled: 4, wo: 4, blocked: 5 }[
      status
    ];
  }

  matchRound(match: MatchView): string {
    if (match.stage === 'regular') {
      const group = match.groupId ? this.groupLetterById(match.groupId) : '';
      return group ? `Grupo ${group} · Jornada ${match.round}` : `Jornada ${match.round}`;
    }
    const total = this.bracket()?.rounds?.length ?? 0;
    return `${roundLabel(total, match.round)} · ${legLabel(match.leg)}`;
  }

  roundOptionLabel(round: number): string {
    if (this.detail()?.format === 'league' || this.detail()?.format === 'groups') {
      return `Jornada ${round}`;
    }
    return roundLabel(this.bracket()?.rounds?.length ?? 0, round);
  }

  groupLetterById(groupId: string): string {
    const group = this.groups()?.groups.find((item) => item.id === groupId);
    return group ? this.groupLetter(group.number) : '';
  }

  groupLetter(number: number): string {
    return String.fromCharCode(64 + number);
  }

  restingNames(ids: string[]): string {
    return ids
      .map((id) => this.nameByPublicId(id))
      .filter(Boolean)
      .join(', ');
  }

  scheduleMatchLabel(match: MatchView): string {
    const group = match.groupId ? `Grupo ${this.groupLetterById(match.groupId)} · ` : '';
    return `${group}${match.homeUsername} ${match.homeScore ?? '–'} · ${match.awayScore ?? '–'} ${match.awayUsername}`;
  }

  jumpBracket(roundNumber: number, index: number): void {
    this.activeBracketRound.set(roundNumber);
    const scroll = this.bracketHost()?.nativeElement.querySelector<HTMLElement>('.bracket-scroll');
    const rounds = scroll?.querySelectorAll<HTMLElement>('.bracket-round');
    const target = rounds?.[index];
    if (!scroll || !target) return;
    this.bracketScrollLock = Date.now() + 650;
    const left =
      target.getBoundingClientRect().left - scroll.getBoundingClientRect().left + scroll.scrollLeft;
    scroll.scrollTo({ left: Math.max(0, left - 4), behavior: 'smooth' });
  }

  onBracketScroll(scroll: HTMLElement): void {
    if (Date.now() < this.bracketScrollLock) return;
    const rounds = Array.from(scroll.querySelectorAll<HTMLElement>('.bracket-round'));
    if (!rounds.length) return;
    const box = scroll.getBoundingClientRect();
    const threshold = box.left + Math.min(box.width * 0.4, 140);
    let index = 0;
    rounds.forEach((round, position) => {
      if (round.getBoundingClientRect().left <= threshold) index = position;
    });
    const board = this.bracket();
    const round = board?.rounds[index];
    if (round) this.activeBracketRound.set(round.number);
  }

  nameByPublicId(publicId: string | null): string {
    if (!publicId) return '';
    return this.members().find((member) => member.publicId === publicId)?.username ?? '';
  }

  memberByPublicId(publicId: string | null): TournamentMember | undefined {
    if (!publicId) return undefined;
    return this.members().find((member) => member.publicId === publicId);
  }

  memberName(memberId: string): string {
    return this.members().find((member) => member.id === memberId)?.username ?? 'Jugador';
  }

  isQualified(standings: StandingsView, row: StandingsView['rows'][number]): boolean {
    if (standings.qualifiedPublicIds) return standings.qualifiedPublicIds.includes(row.publicId);
    return row.position <= (standings.qualificationSlots ?? 0);
  }

  standingsLegend(standings: StandingsView): string {
    if (standings.completionReason === 'sole_eligible_player')
      return 'Finalizó con un único participante elegible.';
    if (standings.completionReason === 'no_eligible_players')
      return 'Finalizó sin participantes elegibles.';
    if (standings.qualifiedPublicIds) return 'Clasificación definitiva de la fase regular.';
    return `Clasifican los ${standings.qualificationSlots ?? 0} primeros.`;
  }

  scoreLabel(match: MatchView): string {
    return match.homeScore === null || match.awayScore === null
      ? 'VS'
      : `${match.homeScore}–${match.awayScore}`;
  }

  isPersonal(match: MatchView): boolean {
    const member = this.sessionMember();
    return Boolean(
      member && (match.homePublicId === member.publicId || match.awayPublicId === member.publicId),
    );
  }

  isWinner(match: MatchView, side: 'home' | 'away'): boolean {
    if (match.status !== 'confirmed' || match.homeScore === null || match.awayScore === null)
      return false;
    return side === 'home' ? match.homeScore > match.awayScore : match.awayScore > match.homeScore;
  }

  initials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    return parts.length === 1
      ? parts[0]!.slice(0, 2).toUpperCase()
      : `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  }

  memberRole(member: TournamentMember): string {
    if (member.isOrganizer) return 'Organizador';
    if (member.isCollaborator) return 'Colaborador';
    if (member.isParticipant) return 'Participante';
    return 'Miembro';
  }

  memberStatus(member: TournamentMember): string {
    if (member.status === 'withdrawn') return 'Retirado';
    if (member.status === 'expelled') return 'Expulsado';
    if (member.status === 'disqualified') return 'Descalificado';
    return 'Activo';
  }

  isSelf(member: TournamentMember): boolean {
    return member.publicId === this.session.profile()?.profile.publicId;
  }

  memberWeight(member: TournamentMember): number {
    if (member.isOrganizer) return 0;
    if (member.isCollaborator) return 1;
    if (member.isParticipant) return 2;
    return 3;
  }

  private nextPowerOfTwo(value: number): number {
    let size = 2;
    while (size < value) size *= 2;
    return size;
  }
}
