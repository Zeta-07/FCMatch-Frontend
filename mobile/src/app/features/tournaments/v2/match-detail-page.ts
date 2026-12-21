import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import type { OnDestroy } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { ActionSheetController } from '@ionic/angular/action-sheet-controller';
import { IonBackButton } from '@ionic/angular/ion-back-button';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonContent } from '@ionic/angular/ion-content';
import { IonFooter } from '@ionic/angular/ion-footer';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonInput } from '@ionic/angular/ion-input';
import { IonModal } from '@ionic/angular/ion-modal';
import { IonTextarea } from '@ionic/angular/ion-textarea';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import {
  add,
  alertCircleOutline,
  cameraOutline,
  chatbubbleEllipsesOutline,
  checkmarkCircleOutline,
  chevronDownOutline,
  closeOutline,
  expandOutline,
  eyeOutline,
  flagOutline,
  imageOutline,
  lockClosedOutline,
  pencilOutline,
  peopleOutline,
  remove,
  sendOutline,
  shieldCheckmarkOutline,
  timeOutline,
  trashOutline,
} from 'ionicons/icons';
import { MATCH_STATUS_LABELS, Match } from '../../../core/proto/models';
import type { MatchDetail, MatchEvidence } from '../../../core/api/types.gen';
import { matchError } from '../../../core/matches/matches-api';
import { auditActionLabel } from '../competition-labels';
import { PrototypeStore } from '../../../core/tournaments/tournaments-store';
import {
  dateTimeLabel,
  matchTone,
  playerById,
  playerFlag,
  playerFlagTone,
  playerName,
} from '../../../core/proto/selectors';
import { UiService } from '../../../core/proto/ui';
import { PollingSession } from '../../../core/sync/polling';
import { Avatar } from '../../../shared/proto/avatar';
import { StatusPill } from '../../../shared/proto/status-pill';
import { buildEvidenceReportContext, ReportContext } from '../../../core/social/reports-api';
import { ReportModal } from '../../../shared/social/report-modal';

type ScoreMode = 'report' | 'edit' | 'direct' | 'resolve';
type ActionKind = ScoreMode | 'confirm' | 'dispute' | 'delegate';

interface MatchAction {
  kind: ActionKind;
  label: string;
  danger?: boolean;
}

@Component({
  selector: 'app-match-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonContent,
    IonFooter,
    IonButton,
    IonIcon,
    IonInput,
    IonModal,
    IonTextarea,
    Avatar,
    StatusPill,
    ReportModal,
  ],
  host: { class: 'app-page' },
  template: `@if (tournament(); as t) {
      @if (match(); as m) {
        <ion-header class="app-header">
          <ion-toolbar class="app-toolbar">
            <ion-buttons slot="start">
              <ion-back-button [defaultHref]="backHref" text="" aria-label="Volver al torneo" />
            </ion-buttons>
            <ion-title>Partido</ion-title>
          </ion-toolbar>
        </ion-header>

        <ion-content>
          <div class="page-body">
            <section class="scoreboard" aria-labelledby="scoreboard-title">
              <div class="scoreboard__top">
                <span class="scoreboard__round">{{ roundLabel(m) }}</span>
                <fc-status [tone]="tone(m)" [label]="label(m)" />
              </div>
              <div class="scoreboard__grid">
                <div class="scoreboard__team">
                  @if (homePlayer(); as home) {
                    <fc-avatar [player]="home" size="lg" />
                  }
                  <span id="scoreboard-title" class="scoreboard__name">{{ name(m.homeId) }}</span>
                  @if (flag(m.homeId); as flagLabel) {
                    <span [class]="'player-flag tone-' + flagTone(m.homeId)">{{ flagLabel }}</span>
                  }
                </div>
                <div class="scoreboard__center">
                  @if (hasScore(m)) {
                    <span class="scoreboard__score">
                      <span>{{ m.homeGoals }}</span>
                      <span class="scoreboard__separator">:</span>
                      <span>{{ m.awayGoals }}</span>
                    </span>
                  } @else {
                    <span class="scoreboard__pending">Sin resultado</span>
                  }
                </div>
                <div class="scoreboard__team">
                  @if (awayPlayer(); as away) {
                    <fc-avatar [player]="away" size="lg" />
                  }
                  <span class="scoreboard__name">{{ name(m.awayId) }}</span>
                  @if (flag(m.awayId); as flagLabel) {
                    <span [class]="'player-flag tone-' + flagTone(m.awayId)">{{ flagLabel }}</span>
                  }
                </div>
              </div>
              <p class="scoreboard__note">{{ statusNote(m) }}</p>
              @if (deadlineNote(); as deadline) {
                <p class="deadline-note">
                  <ion-icon [icon]="clock" aria-hidden="true" />
                  {{ deadline }}
                </p>
              }
            </section>

            @if (series(); as s) {
              <div class="section-head">
                <h2 class="section-title">Serie</h2>
                <span class="meta meta--tight">{{ s.view.legs.length }} partidos</span>
              </div>
              <div class="series">
                @for (leg of s.view.legs; track leg.id) {
                  <div class="series__row" [class.is-current]="leg.id === m.id">
                    <span class="series__leg">{{ leg.label }}</span>
                    <span class="series__teams"
                      >{{ name(leg.homeId) }} vs {{ name(leg.awayId) }}</span
                    >
                    <span class="series__score">{{ legScore(leg) }}</span>
                  </div>
                }
                <div class="series__row is-global">
                  <span class="series__leg">Global</span>
                  <span class="series__teams">
                    {{ name(tieHome(s)) }} vs {{ name(tieAway(s)) }}
                  </span>
                  <span class="series__score">{{ globalScore(s) }}</span>
                </div>
              </div>
              @if (s.view.hasAdditional) {
                <p class="meta meta--tight series-note">El partido adicional decide la serie.</p>
              } @else if (seriesHasUnconfirmed()) {
                <p class="meta meta--tight series-note">
                  El global suma solo los partidos confirmados.
                </p>
              }
            }

            @if (t.status !== 'finished' && canViewEvidence()) {
              <div class="section-head">
                <h2 class="section-title">Evidencia</h2>
                <span class="meta meta--tight"
                  >{{ evidenceItems().length }}
                  {{ evidenceItems().length === 1 ? 'imagen' : 'imágenes' }}</span
                >
              </div>
              <div class="evidence-card">
                @if (evidenceItems().length) {
                  <button
                    type="button"
                    class="evidence-preview evidence-preview--action"
                    (click)="evidenceOpen.set(true)"
                    aria-label="Ampliar evidencia del reporte"
                  >
                    <img [src]="evidenceItems()[0].url" alt="Evidencia del reporte" />
                    <span class="evidence-preview__expand" aria-hidden="true">
                      <ion-icon [icon]="expand" />
                    </span>
                  </button>
                  <div class="evidence-meta">
                    <span>Solo tú, el rival y la organización pueden verla.</span>
                    <ion-button fill="clear" class="quiet-action" (click)="evidenceOpen.set(true)">
                      <ion-icon slot="start" [icon]="eye" aria-hidden="true" />Ampliar
                    </ion-button>
                  </div>
                } @else if (!evidenceLoaded()) {
                  <button type="button" class="upload-button" (click)="loadEvidence()">
                    <ion-icon [icon]="eye" aria-hidden="true" />
                    <span>Ver evidencia</span>
                    <small>Enlace privado de corta duración.</small>
                  </button>
                } @else {
                  <p class="meta evidence-note">
                    <ion-icon [icon]="shield" aria-hidden="true" />
                    Este partido no tiene evidencias disponibles.
                  </p>
                }
              </div>
            } @else if (t.status === 'finished' && canViewEvidence()) {
              <p class="meta evidence-note">
                <ion-icon [icon]="trash" aria-hidden="true" />
                Las evidencias se eliminaron al finalizar el torneo.
              </p>
            } @else if (m.status === 'confirmed') {
              <p class="meta evidence-note">
                <ion-icon [icon]="shield" aria-hidden="true" />
                La evidencia es privada para los jugadores y la organización.
              </p>
            }

            <details class="audit" (toggle)="onAuditToggle($event)">
              <summary>
                <span>Historial</span>
                <ion-icon class="audit__chevron" [icon]="chevronDown" aria-hidden="true" />
              </summary>
              @if (auditLoaded()) {
                @if (auditItems().length) {
                  <ul class="audit-list">
                    @for (event of auditItems(); track event.id) {
                      <li class="audit-item">
                        <span class="audit-dot" aria-hidden="true"></span>
                        <span>
                          <strong>{{ event.title }}</strong>
                          @if (event.detail) {
                            {{ event.detail }}
                          }
                        </span>
                      </li>
                    }
                  </ul>
                } @else {
                  <p class="meta">Todavía no hay acciones registradas.</p>
                }
              } @else {
                <p class="meta">Cargando historial…</p>
              }
            </details>
          </div>
        </ion-content>

        <ion-footer class="action-footer">
          <div class="action-footer__buttons">
            @if (primaryAction(); as action) {
              <ion-button class="action" expand="block" (click)="run(action)">
                <ion-icon slot="start" [icon]="actionIcon(action)" aria-hidden="true" />
                {{ action.label }}
              </ion-button>
            }
            @if (secondaryActions().length) {
              <div class="action-footer__row">
                @for (action of secondaryActions(); track action.kind) {
                  <ion-button
                    [class]="action.danger ? 'danger-action' : 'outline-action'"
                    expand="block"
                    (click)="run(action)"
                  >
                    <ion-icon slot="start" [icon]="actionIcon(action)" aria-hidden="true" />
                    {{ action.label }}
                  </ion-button>
                }
              </div>
            }
            @if (!primaryAction() && !secondaryActions().length) {
              <div class="locked-note">
                <ion-icon [icon]="lockedIcon(m)" aria-hidden="true" />
                {{ lockedLabel(m) }}
              </div>
            }
          </div>
        </ion-footer>

        <ion-modal [isOpen]="scoreOpen()" (didDismiss)="scoreOpen.set(false)" class="score-modal">
          <ng-template>
            <ion-header class="app-header">
              <ion-toolbar class="app-toolbar">
                <ion-title>{{ scoreTitle() }}</ion-title>
                <ion-buttons slot="end">
                  <ion-button
                    fill="clear"
                    class="icon-button"
                    (click)="scoreOpen.set(false)"
                    aria-label="Cerrar"
                  >
                    <ion-icon slot="icon-only" [icon]="close" aria-hidden="true" />
                  </ion-button>
                </ion-buttons>
              </ion-toolbar>
            </ion-header>
            <ion-content>
              <div class="score-form">
                <p class="meta">{{ scoreHint() }}</p>
                @if (remoteConflict()) {
                  <p class="field-error" role="alert">
                    <ion-icon [icon]="alert" aria-hidden="true" />{{ remoteConflictMessage() }}
                  </p>
                }
                <div class="score-input-row">
                  <span class="score-input-row__name">{{ name(m.homeId) }}</span>
                  <div class="score-stepper">
                    <ion-button
                      fill="clear"
                      (click)="adjust('home', -1)"
                      aria-label="Quitar un gol al local"
                    >
                      <ion-icon slot="icon-only" [icon]="minus" aria-hidden="true" />
                    </ion-button>
                    <ion-input
                      class="score-stepper__input"
                      type="text"
                      inputmode="numeric"
                      pattern="[0-9]*"
                      [value]="homeText()"
                      [attr.aria-label]="'Goles de ' + name(m.homeId)"
                      (ionInput)="onScoreInput('home', $event)"
                      (ionBlur)="normalizeScore('home')"
                    />
                    <ion-button
                      fill="clear"
                      (click)="adjust('home', 1)"
                      aria-label="Añadir un gol al local"
                    >
                      <ion-icon slot="icon-only" [icon]="plus" aria-hidden="true" />
                    </ion-button>
                  </div>
                </div>
                <div class="score-input-row">
                  <span class="score-input-row__name">{{ name(m.awayId) }}</span>
                  <div class="score-stepper">
                    <ion-button
                      fill="clear"
                      (click)="adjust('away', -1)"
                      aria-label="Quitar un gol al visitante"
                    >
                      <ion-icon slot="icon-only" [icon]="minus" aria-hidden="true" />
                    </ion-button>
                    <ion-input
                      class="score-stepper__input"
                      type="text"
                      inputmode="numeric"
                      pattern="[0-9]*"
                      [value]="awayText()"
                      [attr.aria-label]="'Goles de ' + name(m.awayId)"
                      (ionInput)="onScoreInput('away', $event)"
                      (ionBlur)="normalizeScore('away')"
                    />
                    <ion-button
                      fill="clear"
                      (click)="adjust('away', 1)"
                      aria-label="Añadir un gol al visitante"
                    >
                      <ion-icon slot="icon-only" [icon]="plus" aria-hidden="true" />
                    </ion-button>
                  </div>
                </div>

                @if (scoreError()) {
                  <p class="field-error" role="alert">
                    <ion-icon [icon]="alert" aria-hidden="true" />{{ scoreError() }}
                  </p>
                }

                @if (!evidenceRequired()) {
                  <div class="direct-note">
                    <ion-icon [icon]="shield" aria-hidden="true" />
                    <div>
                      <strong>Registro directo</strong>
                      <span>La organización no necesita evidencia.</span>
                    </div>
                  </div>
                }

                @if (evidenceRequired()) {
                  <div class="evidence-upload">
                    <input
                      #scoreEvidence
                      type="file"
                      hidden
                      accept="image/png,image/jpeg,image/webp"
                      [disabled]="scoreOpen() === false"
                      (change)="pickEvidence($event)"
                    />
                    @if (scorePreview()) {
                      <div class="evidence-preview">
                        <img [src]="scorePreview()" alt="Vista previa de la evidencia" />
                      </div>
                      <div class="evidence-actions">
                        <ion-button
                          fill="clear"
                          class="quiet-action"
                          (click)="scoreEvidence.click()"
                        >
                          <ion-icon slot="start" [icon]="camera" aria-hidden="true" />Sustituir
                        </ion-button>
                        <ion-button fill="clear" class="quiet-action" (click)="clearEvidence()">
                          <ion-icon slot="start" [icon]="trash" aria-hidden="true" />Quitar captura
                        </ion-button>
                      </div>
                    } @else {
                      <button type="button" class="upload-button" (click)="scoreEvidence.click()">
                        <ion-icon [icon]="camera" aria-hidden="true" />
                        <span>Añadir captura</span>
                        <small>PNG, JPG o WebP · máximo 5 MiB.</small>
                      </button>
                    }
                    @if (evidenceError()) {
                      <p class="field-error" role="alert">
                        <ion-icon [icon]="alert" aria-hidden="true" />Añade una captura para
                        continuar.
                      </p>
                    }
                  </div>
                }
              </div>
            </ion-content>
            <ion-footer class="modal-footer">
              <ion-button fill="clear" class="quiet-action" (click)="scoreOpen.set(false)">
                Volver
              </ion-button>
              <ion-button class="action" [disabled]="remoteConflict()" (click)="submitScore()">{{
                submitLabel()
              }}</ion-button>
            </ion-footer>
          </ng-template>
        </ion-modal>

        <ion-modal [isOpen]="disputeOpen()" (didDismiss)="closeDispute()" class="dispute-modal">
          <ng-template>
            <ion-header class="app-header">
              <ion-toolbar class="app-toolbar">
                <ion-title>Disputar resultado</ion-title>
                <ion-buttons slot="end">
                  <ion-button
                    fill="clear"
                    class="icon-button"
                    (click)="closeDispute()"
                    aria-label="Cerrar"
                  >
                    <ion-icon slot="icon-only" [icon]="close" aria-hidden="true" />
                  </ion-button>
                </ion-buttons>
              </ion-toolbar>
            </ion-header>
            <ion-content>
              <div class="page-body dispute-form">
                <div class="dispute-context">
                  <p class="dispute-context__label">
                    Reporte de {{ name(report()?.reporterPublicId ?? null) }}
                  </p>
                  <p class="dispute-context__score">{{ previewScore(m) }}</p>
                  <p class="meta">El motivo quedará en el historial del partido.</p>
                </div>
                <div>
                  <h2 class="field-label">Motivo de la disputa *</h2>
                  <ion-textarea
                    fill="outline"
                    [autoGrow]="true"
                    [counter]="true"
                    maxlength="500"
                    placeholder="Explica brevemente qué no coincide."
                    aria-label="Motivo de la disputa"
                    [value]="disputeText()"
                    [class.field-invalid]="disputeError()"
                    [attr.aria-invalid]="disputeError()"
                    [attr.aria-describedby]="
                      disputeError() ? 'dispute-help dispute-error' : 'dispute-help'
                    "
                    (ionInput)="onDisputeInput($event)"
                    (ionBlur)="disputeTouched.set(true)"
                  />
                  <p id="dispute-help" class="field-help">
                    Describe el marcador correcto o el problema con la captura. Máximo 500
                    caracteres.
                  </p>
                  @if (remoteConflict()) {
                    <p class="field-error" role="alert">
                      <ion-icon [icon]="alert" aria-hidden="true" />{{ remoteConflictMessage() }}
                    </p>
                  }
                  @if (disputeError()) {
                    <p id="dispute-error" class="field-error" role="alert">
                      <ion-icon [icon]="alert" aria-hidden="true" />Escribe un motivo para enviar la
                      disputa.
                    </p>
                  }
                </div>
                @if (m.hasEvidence) {
                  <button type="button" class="dispute-evidence" (click)="evidenceOpen.set(true)">
                    <ion-icon [icon]="image" aria-hidden="true" />
                    <span>Revisar la evidencia del reporte</span>
                    <ion-icon [icon]="eye" aria-hidden="true" />
                  </button>
                }
              </div>
            </ion-content>
            <ion-footer class="modal-footer">
              <ion-button fill="clear" class="quiet-action" (click)="closeDispute()">
                Volver
              </ion-button>
              <ion-button
                class="danger-solid"
                [disabled]="remoteConflict()"
                (click)="submitDispute()"
              >
                <ion-icon slot="start" [icon]="chat" aria-hidden="true" />Enviar disputa
              </ion-button>
            </ion-footer>
          </ng-template>
        </ion-modal>

        <ion-modal
          [isOpen]="evidenceOpen()"
          (didDismiss)="onEvidenceDismissed()"
          class="evidence-modal"
        >
          <ng-template>
            <ion-header class="app-header">
              <ion-toolbar class="app-toolbar">
                <ion-title>Evidencia</ion-title>
                <ion-buttons slot="end">
                  <ion-button
                    fill="clear"
                    class="icon-button"
                    (click)="evidenceOpen.set(false)"
                    aria-label="Cerrar"
                  >
                    <ion-icon slot="icon-only" [icon]="close" aria-hidden="true" />
                  </ion-button>
                </ion-buttons>
              </ion-toolbar>
            </ion-header>
            <ion-content>
              <div class="page-body">
                @if (evidenceItems().length) {
                  @for (item of evidenceItems(); track item.id; let index = $index) {
                    <div class="evidence-preview evidence-preview--large">
                      <img [src]="item.url" [alt]="'Evidencia ' + (index + 1)" />
                    </div>
                    @if (canReportEvidence()) {
                      <div class="evidence-report-row">
                        <ion-button
                          fill="outline"
                          size="small"
                          class="danger-action"
                          (click)="reportEvidence(item.id)"
                        >
                          <ion-icon slot="start" [icon]="flagIcon" aria-hidden="true" />
                          Denunciar evidencia
                        </ion-button>
                      </div>
                    }
                  }
                  <p class="meta evidence-note">
                    <ion-icon [icon]="image" aria-hidden="true" />
                    Enlaces privados de corta duración. La imagen se conserva completa.
                  </p>
                } @else {
                  <p class="meta evidence-note">
                    <ion-icon [icon]="shield" aria-hidden="true" />
                    No hay evidencias disponibles para este partido.
                  </p>
                }
              </div>
            </ion-content>
          </ng-template>
        </ion-modal>

        @defer (when reportContext()) {
          <fc-report-modal [context]="reportContext()" (closed)="reportContext.set(null)" />
        }
      } @else {
        <ion-header class="app-header">
          <ion-toolbar class="app-toolbar">
            <ion-buttons slot="start">
              <ion-back-button [defaultHref]="'/torneos/' + t.id" text="" aria-label="Volver" />
            </ion-buttons>
            <ion-title>Partido</ion-title>
          </ion-toolbar>
        </ion-header>
        <ion-content>
          <div class="page-body">
            <div class="gate-panel">
              @if (loading()) {
                <h2>Cargando partido…</h2>
              } @else {
                <h2>{{ error() || 'Partido no encontrado' }}</h2>
                <p>Vuelve a la lista de partidos del torneo.</p>
              }
            </div>
          </div>
        </ion-content>
      }
    } @else {
      <ion-header class="app-header">
        <ion-toolbar class="app-toolbar">
          <ion-buttons slot="start">
            <ion-back-button defaultHref="/torneos" text="" aria-label="Volver" />
          </ion-buttons>
          <ion-title>Partido</ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content>
        <div class="page-body">
          <div class="gate-panel">
            @if (loading()) {
              <h2>Cargando partido…</h2>
            } @else {
              <h2>{{ error() || 'Torneo no encontrado' }}</h2>
              <p>Vuelve a la lista de torneos.</p>
            }
          </div>
        </div>
      </ion-content>
    }`,
})
export class MatchDetailPage implements OnDestroy {
  private readonly store = inject(PrototypeStore);
  private readonly route = inject(ActivatedRoute);
  private readonly ui = inject(UiService);
  private readonly actionSheet = inject(ActionSheetController);

  readonly matchId =
    this.route.snapshot.paramMap.get('matchId') ?? this.route.snapshot.paramMap.get('id') ?? '';
  private readonly tournamentId = signal(
    this.route.snapshot.paramMap.get('matchId')
      ? (this.route.snapshot.paramMap.get('id') ?? '')
      : '',
  );
  readonly tournament = computed(() => this.store.byId(this.tournamentId()));
  readonly detail = signal<MatchDetail | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly match = computed(() => {
    const base = this.tournament()?.matches.find((item) => item.id === this.matchId) ?? null;
    if (!base) return null;
    const fresh = this.detail();
    if (!fresh || fresh.id !== base.id) return base;
    if (fresh.status === 'reported' || fresh.status === 'disputed') {
      const report = fresh.report;
      return {
        ...base,
        status: fresh.status,
        homeGoals: report?.homeScore ?? fresh.homeScore,
        awayGoals: report?.awayScore ?? fresh.awayScore,
      };
    }
    return {
      ...base,
      status: fresh.status,
      homeGoals: fresh.homeScore,
      awayGoals: fresh.awayScore,
    };
  });
  readonly report = computed(() => this.detail()?.report ?? null);
  private readonly origin = (() => {
    const value = this.route.snapshot.queryParamMap.get('volver');
    return value === 'resumen' ||
      value === 'competicion' ||
      value === 'eliminatorias' ||
      value === 'partidos' ||
      value === 'jugadores' ||
      value === 'admin'
      ? value
      : 'partidos';
  })();
  get backHref(): string {
    return `/torneos/${this.tournamentId()}?ver=${this.origin}`;
  }
  readonly sessionId = computed(() => this.store.sessionPlayerId(this.tournament()));
  readonly homePlayer = computed(() => {
    const t = this.tournament();
    return t ? playerById(t, this.match()?.homeId ?? null) : null;
  });
  readonly awayPlayer = computed(() => {
    const t = this.tournament();
    return t ? playerById(t, this.match()?.awayId ?? null) : null;
  });

  readonly scoreOpen = signal(false);
  readonly scoreMode = signal<ScoreMode>('report');
  readonly homeGoals = signal(0);
  readonly awayGoals = signal(0);
  readonly homeText = signal('0');
  readonly awayText = signal('0');
  readonly scoreFile = signal<File | null>(null);
  readonly scorePreview = signal('');
  readonly evidenceError = signal(false);
  readonly scoreError = signal('');
  readonly evidenceOpen = signal(false);
  readonly reportContext = signal<ReportContext | null>(null);
  private pendingReport: ReportContext | null = null;
  readonly disputeOpen = signal(false);
  readonly disputeText = signal('');
  readonly disputeTouched = signal(false);
  readonly evidenceItems = signal<MatchEvidence['items']>([]);
  readonly evidenceLoaded = signal(false);
  readonly auditItems = signal<Array<{ id: string; title: string; detail: string }>>([]);
  readonly auditLoaded = signal(false);
  readonly remoteConflict = signal(false);
  readonly remoteConflictMessage = signal('');
  private poller: PollingSession | undefined;
  private viewActive = false;

  constructor() {
    effect(() => {
      if (!this.scoreOpen() && !this.disputeOpen()) {
        this.remoteConflict.set(false);
        this.remoteConflictMessage.set('');
      }
    });
  }

  readonly alert = alertCircleOutline;
  readonly camera = cameraOutline;
  readonly chat = chatbubbleEllipsesOutline;
  readonly close = closeOutline;
  readonly clock = timeOutline;
  readonly expand = expandOutline;
  readonly eye = eyeOutline;
  readonly flagIcon = flagOutline;
  readonly image = imageOutline;
  readonly shield = shieldCheckmarkOutline;
  readonly trash = trashOutline;
  readonly people = peopleOutline;
  readonly minus = remove;
  readonly plus = add;
  readonly editIcon = pencilOutline;
  readonly confirmIcon = checkmarkCircleOutline;
  readonly chevronDown = chevronDownOutline;
  readonly lock = lockClosedOutline;

  canReportEvidence(): boolean {
    const reporter = this.report()?.reporterPublicId;
    const me = this.sessionId();
    return !reporter || !me || reporter !== me;
  }

  reportEvidence(itemId: string): void {
    const home = this.homePlayer()?.username ?? 'Local';
    const away = this.awayPlayer()?.username ?? 'Visitante';
    this.pendingReport = buildEvidenceReportContext({
      id: itemId,
      matchLabel: `${home} vs ${away}`,
    });
    this.evidenceOpen.set(false);
  }

  onEvidenceDismissed(): void {
    this.evidenceOpen.set(false);
    if (this.pendingReport) {
      const next = this.pendingReport;
      this.pendingReport = null;
      this.reportContext.set(next);
    }
  }

  async ionViewWillEnter(): Promise<void> {
    this.viewActive = true;
    await this.initialize();
    if (this.viewActive) this.startPolling();
  }

  ionViewWillLeave(): void {
    this.viewActive = false;
    this.pendingReport = null;
    this.reportContext.set(null);
    this.stopPolling();
  }

  ngOnDestroy(): void {
    this.viewActive = false;
    this.stopPolling();
  }

  private startPolling(): void {
    if (this.poller) return;
    this.poller = new PollingSession({
      intervalMs: 10_000,
      task: async (isCurrent) => {
        const detail = await this.store.detail(this.matchId);
        if (!isCurrent()) return;
        this.applyRemoteDetail(detail);
      },
    });
    this.poller.start();
  }

  private stopPolling(): void {
    this.poller?.stop();
    this.poller = undefined;
  }

  private applyRemoteDetail(next: MatchDetail): void {
    const previous = this.detail();
    const editing = this.scoreOpen() || this.disputeOpen();
    const changed =
      !previous ||
      previous.status !== next.status ||
      previous.report?.version !== next.report?.version ||
      previous.homeScore !== next.homeScore ||
      previous.awayScore !== next.awayScore ||
      previous.dispute?.id !== next.dispute?.id;
    this.detail.set(next);
    this.tournamentId.set(next.tournamentId);
    this.store.applyMatchDetail(next);
    if (editing && changed) {
      this.remoteConflict.set(true);
      this.remoteConflictMessage.set(
        'El partido cambió mientras editabas. Cierra este formulario y vuelve a abrirlo para revisar el estado actual.',
      );
    }
    if (this.canViewEvidence() && !this.evidenceLoaded()) void this.loadEvidence();
  }

  private async initialize(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      await this.store.ensureProfile();
      const detail = await this.store.detail(this.matchId);
      this.detail.set(detail);
      this.tournamentId.set(detail.tournamentId);
      if (this.store.byId(detail.tournamentId)) {
        this.store.applyMatchDetail(detail);
        void this.store.refreshSilent(detail.tournamentId);
      } else {
        await this.store.loadTournament(detail.tournamentId);
      }
      if (this.canViewEvidence() && !this.evidenceLoaded()) void this.loadEvidence();
    } catch (error) {
      this.error.set(
        error instanceof Error && error.message ? error.message : 'No se pudo cargar el partido.',
      );
    } finally {
      this.loading.set(false);
    }
  }

  readonly isPlayer = computed(() => {
    const session = this.sessionId();
    const m = this.match();
    return Boolean(session && m && (m.homeId === session || m.awayId === session));
  });
  readonly isReporter = computed(() => {
    const reporter = this.report()?.reporterPublicId;
    return Boolean(reporter && reporter === this.sessionId());
  });
  readonly canReport = computed(() => this.match()?.status === 'pending' && this.isPlayer());
  readonly canConfirm = computed(
    () => this.match()?.status === 'reported' && this.isPlayer() && !this.isReporter(),
  );
  readonly canEdit = computed(() => this.match()?.status === 'reported' && this.isReporter());
  readonly canResolve = computed(
    () => this.match()?.status === 'disputed' && this.store.isModerator() && !this.isPlayer(),
  );
  readonly canDirect = computed(
    () =>
      this.store.isModerator() &&
      !this.isPlayer() &&
      (this.match()?.status === 'pending' || this.match()?.status === 'reported'),
  );
  readonly canViewEvidence = computed(() => {
    const m = this.match();
    if (
      !m ||
      m.status === 'blocked' ||
      m.status === 'pending' ||
      m.status === 'cancelled' ||
      m.status === 'wo'
    )
      return false;
    if (this.store.isModerator()) return true;
    return this.isPlayer();
  });
  readonly delegateCandidates = computed(() => {
    const backend = this.store.backendOf(this.tournamentId());
    if (!backend) return [];
    const m = this.match();
    return backend.members.filter(
      (member) =>
        member.status === 'active' &&
        member.publicId !== m?.homeId &&
        member.publicId !== m?.awayId,
    );
  });
  readonly canDelegate = computed(
    () =>
      this.match()?.status === 'disputed' &&
      this.store.role() === 'organizer' &&
      !this.isPlayer() &&
      this.delegateCandidates().length > 0,
  );

  readonly primaryAction = computed<MatchAction | null>(() => {
    const m = this.match();
    if (!m) return null;
    if (m.status === 'pending') {
      if (this.canReport()) return { kind: 'report', label: 'Reportar resultado' };
      if (this.canDirect()) return { kind: 'direct', label: 'Registrar resultado' };
      return null;
    }
    if (m.status === 'reported') {
      if (this.canConfirm()) return { kind: 'confirm', label: 'Confirmar resultado' };
      if (this.canEdit()) return { kind: 'edit', label: 'Editar reporte' };
      if (this.canDirect()) return { kind: 'direct', label: 'Registrar resultado' };
      return null;
    }
    if (m.status === 'disputed' && this.canResolve()) {
      return { kind: 'resolve', label: 'Resolver disputa' };
    }
    return null;
  });

  readonly secondaryActions = computed<MatchAction[]>(() => {
    const actions: MatchAction[] = [];
    if (this.canConfirm())
      actions.push({ kind: 'dispute', label: 'Disputar resultado', danger: true });
    if (this.canDelegate()) actions.push({ kind: 'delegate', label: 'Tercero de confianza' });
    return actions;
  });

  readonly series = computed(() => {
    const t = this.tournament();
    const m = this.match();
    if (!t || !m?.tieId) return null;
    const tie = t.ties.find((x) => x.id === m.tieId);
    const view = t.tieViews[m.tieId];
    return tie && view ? { tie, view } : null;
  });
  readonly seriesHasUnconfirmed = computed(
    () => this.series()?.view.legs.some((leg) => leg.status !== 'confirmed') ?? false,
  );

  readonly scoreTitle = computed(
    () =>
      ({
        report: 'Reportar resultado',
        edit: 'Editar reporte',
        direct: 'Registrar resultado',
        resolve: 'Resolver disputa',
      })[this.scoreMode()],
  );
  readonly scoreHint = computed(
    () =>
      ({
        report: 'Agrega el marcador y una captura del partido.',
        edit: 'La edición reinicia el plazo de 24 h.',
        direct: 'El resultado queda confirmado al guardar.',
        resolve: 'Fija el marcador final. Después confirmarás el cierre definitivo.',
      })[this.scoreMode()],
  );
  readonly submitLabel = computed(
    () =>
      ({
        report: 'Enviar reporte',
        edit: 'Guardar cambios',
        direct: 'Confirmar resultado',
        resolve: 'Revisar resolución',
      })[this.scoreMode()],
  );
  readonly evidenceRequired = computed(
    () => this.scoreMode() === 'report' || this.scoreMode() === 'edit',
  );
  readonly disputeError = computed(
    () => this.disputeTouched() && this.disputeText().trim().length === 0,
  );
  readonly deadlineNote = computed(() => {
    const report = this.report();
    if (!report || this.match()?.status !== 'reported') return null;
    const remaining = new Date(report.autoConfirmAt).getTime() - Date.now();
    const hours = Math.max(0, Math.ceil(remaining / 3_600_000));
    return `Se confirmará automáticamente el ${dateTimeLabel(report.autoConfirmAt)} (en ${hours} h) si el rival no responde.`;
  });

  name(id: string | null): string {
    const t = this.tournament();
    return t ? playerName(t, id) : 'Por definir';
  }

  flag(id: string | null): string {
    const t = this.tournament();
    return t ? playerFlag(t, id) : '';
  }

  flagTone(id: string | null): string {
    const t = this.tournament();
    return t ? playerFlagTone(t, id) : '';
  }

  tone(m: Match) {
    return matchTone(m.status);
  }

  label(m: Match): string {
    return MATCH_STATUS_LABELS[m.status];
  }

  roundLabel(m: Match): string {
    const group = m.group ? `${m.group} · ` : '';
    return `${group}${m.round}${m.leg ? ' · ' + m.leg : ''}`;
  }

  hasScore(m: Match): boolean {
    return m.homeGoals !== null && m.awayGoals !== null;
  }

  previewScore(m: Match): string {
    return this.hasScore(m) ? `${m.homeGoals}–${m.awayGoals}` : 'Sin resultado';
  }

  statusNote(m: Match): string {
    if (m.status === 'blocked')
      return 'Este partido aún no está habilitado. Se activará cuando se confirmen los partidos previos que lo alimentan.';
    if (m.status === 'pending')
      return 'Sin resultado. Cualquiera de los dos jugadores puede reportarlo.';
    if (m.status === 'reported') return 'Marcador reportado, pendiente de confirmación.';
    if (m.status === 'disputed')
      return 'Marcador en disputa. La organización revisará las evidencias.';
    if (m.status === 'confirmed') return 'Resultado confirmado y bloqueado.';
    if (m.status === 'wo') return 'Avance por W.O.';
    return 'Partido cancelado.';
  }

  legScore(leg: { homeGoals: number | null; awayGoals: number | null }): string {
    return leg.homeGoals === null || leg.awayGoals === null
      ? 'Sin resultado'
      : `${leg.homeGoals}–${leg.awayGoals}`;
  }

  tieHome(s: { tie: { homeId: string | null } }): string | null {
    return s.tie.homeId;
  }

  tieAway(s: { tie: { awayId: string | null } }): string | null {
    return s.tie.awayId;
  }

  globalScore(s: { view: { homeGoals: number | null; awayGoals: number | null } }): string {
    return s.view.homeGoals === null || s.view.awayGoals === null
      ? 'Sin resultado'
      : `${s.view.homeGoals}–${s.view.awayGoals}`;
  }

  lockedLabel(m: Match): string {
    if (m.status === 'blocked') return 'Bloqueado hasta habilitarse';
    if (m.status === 'confirmed') return 'Confirmado y bloqueado';
    if (m.status === 'cancelled') return 'Partido cancelado';
    if (m.status === 'disputed') {
      return this.store.isModerator() ? 'Resuelve otro moderador' : 'Esperando resolución';
    }
    return 'Solo lectura';
  }

  lockedIcon(m: Match) {
    return m.status === 'confirmed' ? this.lock : this.alert;
  }

  actionIcon(action: MatchAction) {
    switch (action.kind) {
      case 'confirm':
        return this.confirmIcon;
      case 'edit':
        return this.editIcon;
      case 'resolve':
        return this.shield;
      case 'dispute':
        return this.chat;
      case 'delegate':
        return this.people;
      default:
        return sendOutline;
    }
  }

  run(action: MatchAction): void {
    if (action.kind === 'confirm') void this.confirm();
    else if (action.kind === 'dispute') this.openDispute();
    else if (action.kind === 'delegate') void this.openDelegate();
    else this.openScore(action.kind);
  }

  openScore(mode: ScoreMode): void {
    const m = this.match();
    if (!m) return;
    this.scoreMode.set(mode);
    const report = this.report();
    const home = mode === 'edit' && report ? report.homeScore : (m.homeGoals ?? 0);
    const away = mode === 'edit' && report ? report.awayScore : (m.awayGoals ?? 0);
    this.homeGoals.set(home);
    this.awayGoals.set(away);
    this.homeText.set(String(home));
    this.awayText.set(String(away));
    this.clearEvidence();
    this.evidenceError.set(false);
    this.scoreError.set('');
    this.scoreOpen.set(true);
  }

  pickEvidence(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    this.clearEvidence();
    this.evidenceError.set(false);
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      this.scoreError.set('Selecciona una imagen PNG, JPG o WebP.');
      input.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.scoreError.set('La imagen debe pesar como máximo 5 MiB.');
      input.value = '';
      return;
    }
    this.scoreFile.set(file);
    this.scorePreview.set(URL.createObjectURL(file));
  }

  clearEvidence(): void {
    const preview = this.scorePreview();
    if (preview) URL.revokeObjectURL(preview);
    this.scorePreview.set('');
    this.scoreFile.set(null);
  }

  adjust(side: 'home' | 'away', delta: number): void {
    const goals = side === 'home' ? this.homeGoals : this.awayGoals;
    const text = side === 'home' ? this.homeText : this.awayText;
    const next = Math.max(0, Math.min(99, goals() + delta));
    goals.set(next);
    text.set(String(next));
    this.scoreError.set('');
  }

  onScoreInput(side: 'home' | 'away', event: CustomEvent<{ value?: string | null }>): void {
    const raw = (event.detail?.value ?? '').replace(/[^\d]/g, '');
    const text = side === 'home' ? this.homeText : this.awayText;
    const goals = side === 'home' ? this.homeGoals : this.awayGoals;
    text.set(raw);
    goals.set(raw === '' ? 0 : Math.min(99, Number(raw)));
    this.scoreError.set('');
  }

  normalizeScore(side: 'home' | 'away'): void {
    const goals = side === 'home' ? this.homeGoals : this.awayGoals;
    const text = side === 'home' ? this.homeText : this.awayText;
    const value = Math.max(0, Math.min(99, goals()));
    goals.set(value);
    text.set(String(value));
  }

  async submitScore(): Promise<void> {
    const m = this.match();
    if (!m) return;
    if (this.remoteConflict()) {
      this.scoreError.set(this.remoteConflictMessage());
      return;
    }
    if (m.status === 'blocked') {
      this.scoreError.set(
        'El partido está bloqueado. Se habilitará cuando se confirmen los partidos previos que lo alimentan.',
      );
      return;
    }
    this.normalizeScore('home');
    this.normalizeScore('away');
    this.scoreError.set('');
    if (m.leg === 'Adicional' && this.homeGoals() === this.awayGoals()) {
      this.scoreError.set('El partido adicional no admite empate.');
      return;
    }
    const file = this.scoreFile();
    if (this.evidenceRequired() && !file) {
      this.evidenceError.set(true);
      return;
    }
    if (this.scoreMode() === 'resolve') {
      const confirmed = await this.ui.confirm({
        title: 'Resolver disputa',
        message: 'El marcador final quedará confirmado y bloqueado.',
        details: [
          'Se aplicará el resultado que fijaste en la revisión.',
          'Ni la organización podrá modificarlo después.',
          'Los jugadores implicados recibirán la notificación.',
        ],
        confirmText: 'Resolver definitivamente',
        cancelText: 'Volver',
        icon: this.shield,
        tone: 'danger',
        irreversible: true,
      });
      if (!confirmed) return;
    }
    try {
      if (this.scoreMode() === 'report' && file) {
        await this.store.report(m.id, this.homeGoals(), this.awayGoals(), file);
        void this.ui.notify('Resultado reportado', 'success');
      } else if (this.scoreMode() === 'edit' && file) {
        const version = this.report()?.version;
        if (!version) return;
        await this.store.updateReport(m.id, version, this.homeGoals(), this.awayGoals(), file);
        void this.ui.notify('Reporte actualizado', 'success');
      } else if (this.scoreMode() === 'direct') {
        await this.store.directResult(m.id, this.homeGoals(), this.awayGoals());
        void this.ui.notify('Resultado registrado y confirmado', 'success');
      } else if (this.scoreMode() === 'resolve') {
        await this.store.resolve(m.id, this.homeGoals(), this.awayGoals());
        void this.ui.notify('Disputa resuelta', 'success');
      }
      await this.refreshDetail();
      this.clearEvidence();
      this.scoreOpen.set(false);
      if (this.canViewEvidence()) void this.loadEvidence();
    } catch (error) {
      this.notifyFailure(error, 'No se pudo guardar el resultado.');
    }
  }

  async confirm(): Promise<void> {
    const m = this.match();
    const version = this.report()?.version;
    if (!m || !version) return;
    const confirmed = await this.ui.confirm({
      title: 'Confirmar resultado',
      message: 'El marcador del rival quedará confirmado y bloqueado.',
      details: [
        'El rival ya no podrá editar ni disputar este reporte.',
        'El resultado contará para la tabla y las estadísticas.',
        'Un resultado confirmado no admite cambios posteriores.',
      ],
      confirmText: 'Confirmar resultado',
      cancelText: 'Volver',
      icon: this.confirmIcon,
      tone: 'success',
      irreversible: true,
    });
    if (!confirmed) return;
    try {
      await this.store.confirm(m.id, version);
      await this.refreshDetail();
      await this.ui.notify('Resultado confirmado', 'success');
    } catch (error) {
      this.notifyFailure(error, 'No se pudo confirmar el resultado.');
    }
  }

  openDispute(): void {
    this.disputeText.set('');
    this.disputeTouched.set(false);
    this.disputeOpen.set(true);
  }

  closeDispute(): void {
    this.disputeOpen.set(false);
    this.disputeTouched.set(false);
  }

  onDisputeInput(event: CustomEvent<{ value?: string | null }>): void {
    const value = event.detail?.value ?? '';
    this.disputeText.set(value);
    if (value.trim()) this.disputeTouched.set(false);
  }

  async submitDispute(): Promise<void> {
    if (this.remoteConflict()) return;
    const m = this.match();
    const version = this.report()?.version;
    if (!m || !version) return;
    this.disputeTouched.set(true);
    const reason = this.disputeText().trim();
    if (!reason) return;
    try {
      await this.store.dispute(m.id, version, reason);
      await this.refreshDetail();
      this.disputeOpen.set(false);
      this.disputeText.set('');
      this.disputeTouched.set(false);
      void this.ui.notify('Disputa enviada', 'success');
    } catch (error) {
      this.notifyFailure(error, 'No se pudo enviar la disputa.');
    }
  }

  async openDelegate(): Promise<void> {
    const candidates = this.delegateCandidates();
    if (!candidates.length) return;
    const sheet = await this.actionSheet.create({
      header: 'Tercero de confianza',
      subHeader: 'Solo verá estas evidencias y resolverá esta disputa.',
      buttons: [
        ...candidates.map((member) => ({ text: member.username, role: member.publicId })),
        { text: 'Cancelar', role: 'cancel' },
      ],
    });
    await sheet.present();
    const { role } = await sheet.onDidDismiss();
    if (!role || role === 'cancel' || role === 'backdrop') return;
    try {
      await this.store.delegate(this.matchId, role);
      void this.ui.notify('Tercero designado', 'success');
      await this.refreshDetail();
    } catch (error) {
      this.notifyFailure(error, 'No se pudo designar al tercero.');
    }
  }

  async loadEvidence(): Promise<void> {
    try {
      const gallery = await this.store.evidence(this.matchId);
      this.evidenceItems.set(gallery.items);
      this.evidenceLoaded.set(true);
    } catch {
      this.evidenceItems.set([]);
      this.evidenceLoaded.set(true);
    }
  }

  async loadAudit(): Promise<void> {
    if (this.auditLoaded()) return;
    try {
      const page = await this.store.audit(this.matchId, 1);
      this.auditItems.set(
        page.items.map((entry) => ({
          id: entry.id,
          title: auditActionLabel(entry.action),
          detail: this.auditDetail(entry.data ?? {}),
        })),
      );
      this.auditLoaded.set(true);
    } catch {
      this.auditLoaded.set(true);
    }
  }

  onAuditToggle(event: Event): void {
    if ((event.target as HTMLDetailsElement).open) void this.loadAudit();
  }

  private auditDetail(data: Record<string, unknown>): string {
    const home = data['homeScore'];
    const away = data['awayScore'];
    if (typeof home === 'number' && typeof away === 'number') return `Marcador ${home}–${away}.`;
    const reason = data['reason'];
    if (typeof reason === 'string' && reason.trim()) return `Motivo: ${reason.trim()}`;
    return '';
  }

  private notifyFailure(error: unknown, fallback: string): void {
    const message =
      error instanceof HttpErrorResponse
        ? matchError(error)
        : error instanceof Error && error.message.trim()
          ? error.message
          : fallback;
    void this.ui.notify(message || fallback, 'danger');
  }

  private async refreshDetail(): Promise<void> {
    const detail = await this.store.detail(this.matchId).catch(() => null);
    if (detail) this.detail.set(detail);
  }
}
