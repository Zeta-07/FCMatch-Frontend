import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AlertController } from '@ionic/angular/alert-controller';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonInput } from '@ionic/angular/ion-input';
import { IonSelect } from '@ionic/angular/ion-select';
import { IonSelectOption } from '@ionic/angular/ion-select-option';
import { IonTextarea } from '@ionic/angular/ion-textarea';
import { checkmarkCircleOutline } from 'ionicons/icons';
import type {
  Bracket,
  MatchDetail,
  MatchEvidence,
  MatchView,
  TournamentDetail,
  TournamentMember,
} from '../../core/api/types.gen';
import { IdentityApi } from '../../core/api/identity-api';
import { MatchesApi, matchError } from '../../core/matches/matches-api';
import { Feedback } from '../../shared/identity/feedback';
import { PageFrame } from '../../shared/identity/page-frame';
import { TournamentPageBase } from './tournament-page-base';
import {
  auditActionLabel,
  legLabel,
  matchStatusLabel,
  matchStatusTone,
  roundLabel,
} from './competition-labels';

type AuditItem = {
  id: string;
  action: string;
  actorPublicId: string | null;
  data: Record<string, unknown>;
  createdAt: string;
};

@Component({
  selector: 'app-match-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    PageFrame,
    Feedback,
    RouterLink,
    IonButton,
    IonIcon,
    IonInput,
    IonSelect,
    IonSelectOption,
    IonTextarea,
  ],
  styleUrl: './competition.scss',
  template: `@if (visible()) {
    <fc-page-frame [back]="backLink()"
      ><header class="match-heading">
        <div>
          <h1 class="arena-display">{{ heading() }}</h1>
          <p>{{ seriesLabel() }}</p>
        </div>
        <ion-button fill="outline" (click)="load()" [disabled]="busy()">Actualizar</ion-button>
      </header>
      <fc-feedback [busy]="busy()" [error]="error()" [message]="message()" />
      @if (error()) {
        <ion-button fill="outline" (click)="load()" [disabled]="busy()">Reintentar</ion-button>
        <ion-button fill="clear" routerLink="/torneos">Volver a mis torneos</ion-button>
      }
      @if (match(); as item) {
        <section class="arena-panel" aria-labelledby="score-heading">
          <div class="match-heading">
            <h2 id="score-heading" tabindex="-1">{{ tournament()?.name || 'Partido' }}</h2>
            <span class="match-status tone-{{ tone(item.status) }}">{{
              matchStatus(item.status)
            }}</span>
          </div>
          <div class="scoreboard">
            <div class="score-team">
              <h3>{{ item.homeUsername }}</h3>
              <p>Local · ID {{ publicNumber(item.homePublicId) }}</p>
            </div>
            <div class="score-values" aria-label="Marcador">
              @if (displayScore(); as score) {
                <span>{{ score.home }}</span><span class="score-sep" aria-hidden="true">–</span
                ><span>{{ score.away }}</span>
              } @else {
                <span class="score-pending">{{
                  item.status === 'wo' || item.status === 'cancelled'
                    ? 'Sin marcador'
                    : 'Sin resultado'
                }}</span>
              }
            </div>
            <div class="score-team away">
              <h3>{{ item.awayUsername }}</h3>
              <p>Visitante · ID {{ publicNumber(item.awayPublicId) }}</p>
            </div>
          </div>
          @if (displayScore() && !item.confirmedAt) {
            <p class="hint">Marcador reportado, pendiente de confirmación.</p>
          }
          <p class="hint">
            {{ leg(item.leg) }}. Gana la eliminatoria por marcador global; si persiste el empate se
            añade un partido que no admite empate.
          </p>
          @if (item.report; as report) {
            @if (item.status === 'reported' || item.status === 'disputed') {
              <p role="status" class="hint">
                Reporte v{{ report.version }}: {{ report.homeScore }}–{{ report.awayScore }}. Se
                confirmará automáticamente el {{ report.autoConfirmAt | date: 'dd/MM/y, HH:mm' }} si
                el rival no responde.
              </p>
            }
          }
          @if (item.dispute; as dispute) {
            @if (item.status === 'disputed') {
              <p class="notice dispute-note">Motivo de la disputa: {{ dispute.reason }}</p>
            }
          }
          @if (item.confirmedAt) {
            <p class="hint">
              Resultado confirmado e inmutable el {{ item.confirmedAt | date: 'dd/MM/y, HH:mm' }}.
            </p>
          }
          @if (item.status === 'wo') {
            <p class="notice">
              El partido se resolvió por W.O. a causa de un retiro, expulsión o descalificación. No
              se inventan marcadores.
            </p>
          }
          @if (item.status === 'cancelled') {
            <p class="notice">El partido quedó cancelado y ya no admite acciones.</p>
          }
          @if (item.status === 'blocked') {
            <p class="notice">Este partido se habilitará cuando se confirme el partido de ida.</p>
          }
        </section>
        @if (series().length) {
          <section class="arena-panel" aria-labelledby="series-heading">
            <h2 id="series-heading">Serie</h2>
            <p class="hint">
              Cada partido muestra su local y visitante. El global se calcula siempre en el orden
              del cruce: {{ seriesSides().home }}–{{ seriesSides().away }}.
            </p>
            <ul class="leg-list">
              @for (legItem of series(); track legItem.id) {
                <li class="leg-item">
                  <span
                    >{{ leg(legItem.leg) }} · {{ legItem.homeUsername }} vs
                    {{ legItem.awayUsername }}</span
                  >
                  <span
                    class="leg-score"
                    [class.pending]="legItem.homeScore === null || legItem.awayScore === null"
                  >
                    @if (legItem.homeScore !== null && legItem.awayScore !== null) {
                      {{ legItem.homeScore }}–{{ legItem.awayScore }}
                    } @else {
                      Sin resultado
                    }
                  </span>
                </li>
              }
            </ul>
            @if (seriesTotals(); as totals) {
              <p class="series-total">
                <strong>Global:</strong> {{ totals.homeName }} {{ totals.home }}–{{ totals.away }}
                {{ totals.awayName }}
              </p>
            }
          </section>
        }
        @if (item.status === 'pending' && isPlayer()) {
          <section class="arena-panel" aria-labelledby="report-heading">
            <h2 id="report-heading">Reportar resultado</h2>
            <p class="hint">
              Adjunta una imagen PNG, JPG o WebP de hasta 5 MiB. El rival podrá confirmar o
              disputar; sin respuesta, el resultado se confirma a las 24 horas.
            </p>
            <div class="form-grid">
              <p class="hint">
                Local: {{ item.homeUsername }} · Visitante: {{ item.awayUsername }}
              </p>
              <div class="field-row">
                <ion-input
                  label="Goles del local"
                  labelPlacement="stacked"
                  fill="outline"
                  type="number"
                  inputmode="numeric"
                  [value]="homeScore()"
                  (ionInput)="homeScore.set($event.detail.value ?? '')"
                />
                <ion-input
                  label="Goles del visitante"
                  labelPlacement="stacked"
                  fill="outline"
                  type="number"
                  inputmode="numeric"
                  [value]="awayScore()"
                  (ionInput)="awayScore.set($event.detail.value ?? '')"
                />
              </div>
              <div class="file-field">
                <span class="file-title">Evidencia (1 imagen)</span>
                <input
                  #reportInput
                  class="visually-hidden"
                  id="report-evidence"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  tabindex="-1"
                  [disabled]="busy()"
                  (change)="pickFile($event)"
                />
                <div class="file-actions">
                  <ion-button
                    fill="outline"
                    [disabled]="busy()"
                    aria-describedby="report-evidence-help"
                    (click)="reportInput.click()"
                    >{{ file() ? 'Sustituir imagen' : 'Seleccionar imagen' }}</ion-button
                  >
                  <span class="file-note" role="status">{{ filesLabel() }}</span>
                </div>
                <span id="report-evidence-help" class="file-note"
                  >PNG, JPG o WebP reales · máximo 5 MiB. Se conserva la imagen completa.</span
                >
              </div>
              @if (preview(); as source) {
                <div class="thumbs">
                  <figure class="thumb-figure">
                    <img class="thumb" [src]="source" alt="Vista previa de la evidencia" />
                    <figcaption>
                      <ion-button fill="clear" (click)="clearFile()" [disabled]="busy()"
                        >Quitar imagen</ion-button
                      >
                    </figcaption>
                  </figure>
                </div>
              }
              <div class="match-actions">
                <ion-button (click)="report()" [disabled]="busy()">Enviar reporte</ion-button>
              </div>
            </div>
          </section>
        }
        @if (item.status === 'reported' && item.report; as report) {
          @if (isReporter(report.reporterPublicId)) {
            <section class="arena-panel" aria-labelledby="edit-heading">
              <h2 id="edit-heading">Editar reporte</h2>
              <p class="hint">
                Puedes corregir el marcador y la evidencia mientras el rival no haya actuado.
                Guardar reinicia el plazo de 24 horas y actualiza la versión del reporte.
              </p>
              <div class="form-grid">
                <p class="hint">
                  Local: {{ item.homeUsername }} · Visitante: {{ item.awayUsername }}
                </p>
                <div class="field-row">
                  <ion-input
                    label="Goles del local"
                    labelPlacement="stacked"
                    fill="outline"
                    type="number"
                    inputmode="numeric"
                    [value]="homeScore()"
                    (ionInput)="homeScore.set($event.detail.value ?? '')"
                  />
                  <ion-input
                    label="Goles del visitante"
                    labelPlacement="stacked"
                    fill="outline"
                    type="number"
                    inputmode="numeric"
                    [value]="awayScore()"
                    (ionInput)="awayScore.set($event.detail.value ?? '')"
                  />
                </div>
                <div class="file-field">
                  <span class="file-title">Nueva evidencia (1 imagen)</span>
                  <input
                    #editInput
                    class="visually-hidden"
                    id="edit-evidence"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    tabindex="-1"
                    [disabled]="busy()"
                    (change)="pickFile($event)"
                  />
                  <div class="file-actions">
                    <ion-button
                      fill="outline"
                      [disabled]="busy()"
                      aria-describedby="edit-evidence-help"
                      (click)="editInput.click()"
                      >{{ file() ? 'Sustituir imagen' : 'Seleccionar imagen' }}</ion-button
                    >
                    <span class="file-note" role="status">{{ filesLabel() }}</span>
                  </div>
                  <span id="edit-evidence-help" class="file-note"
                    >La imagen anterior se sustituye. Se conserva la imagen completa.</span
                  >
                </div>
                @if (preview(); as source) {
                  <div class="thumbs">
                    <figure class="thumb-figure">
                      <img class="thumb" [src]="source" alt="Vista previa de la evidencia" />
                      <figcaption>
                        <ion-button fill="clear" (click)="clearFile()" [disabled]="busy()"
                          >Quitar imagen</ion-button
                        >
                      </figcaption>
                    </figure>
                  </div>
                }
                <div class="match-actions">
                  <ion-button (click)="editReport(report.version)" [disabled]="busy()"
                    >Guardar cambios</ion-button
                  >
                  <ion-button fill="clear" (click)="cancelEdit(report)" [disabled]="busy()"
                    >Descartar cambios</ion-button
                  >
                </div>
              </div>
            </section>
          } @else if (isPlayer()) {
            <section class="arena-panel" aria-labelledby="answer-heading">
              <h2 id="answer-heading">Responder al reporte</h2>
              <p class="hint">
                Revisa el marcador y la evidencia privada. Si no coincides, indica un motivo breve.
                Un moderador ajeno al partido resolverá la disputa.
              </p>
              <div class="match-actions">
                <ion-button (click)="confirmReport(report.version)" [disabled]="busy()"
                  ><ion-icon slot="start" [icon]="checkIcon" aria-hidden="true" />Confirmar
                  resultado</ion-button
                >
              </div>
              <div class="form-grid">
                <ion-textarea
                  label="Motivo de la disputa"
                  labelPlacement="stacked"
                  fill="outline"
                  [autoGrow]="true"
                  [value]="reason()"
                  (ionInput)="reason.set($event.detail.value ?? '')"
                />
                <span class="file-note">Máximo 500 caracteres. Sin contraevidencia.</span>
                <div class="match-actions">
                  <ion-button
                    class="danger"
                    fill="outline"
                    (click)="dispute(report.version)"
                    [disabled]="busy()"
                    >Disputar resultado</ion-button
                  >
                </div>
              </div>
            </section>
          }
        }
        @if (canResolve()) {
          <section class="arena-panel" aria-labelledby="resolve-heading">
            <h2 id="resolve-heading">Resolver disputa</h2>
            <p class="hint">
              Solo puede resolver un moderador ajeno al partido o el tercero temporal vigente. Se
              comprueba el conflicto de interés y la delegación.
            </p>
            <p class="hint">Local: {{ item.homeUsername }} · Visitante: {{ item.awayUsername }}</p>
            <div class="field-row">
              <ion-input
                label="Goles del local"
                labelPlacement="stacked"
                fill="outline"
                type="number"
                inputmode="numeric"
                [value]="homeScore()"
                (ionInput)="homeScore.set($event.detail.value ?? '')"
              />
              <ion-input
                label="Goles del visitante"
                labelPlacement="stacked"
                fill="outline"
                type="number"
                inputmode="numeric"
                [value]="awayScore()"
                (ionInput)="awayScore.set($event.detail.value ?? '')"
              />
            </div>
            <div class="match-actions">
              <ion-button (click)="resolveDispute()" [disabled]="busy()"
                >Confirmar marcador final</ion-button
              >
            </div>
          </section>
        }
        @if (canRegisterResult()) {
          <section class="arena-panel" aria-labelledby="direct-heading">
            <h2 id="direct-heading">Registro directo de moderación</h2>
            <p class="hint">
              Un moderador puede registrar el resultado sin evidencia obligatoria. Queda confirmado
              de inmediato y solo puede corregirse antes de confirmarse.
            </p>
            <p class="hint">Local: {{ item.homeUsername }} · Visitante: {{ item.awayUsername }}</p>
            <div class="field-row">
              <ion-input
                label="Goles del local"
                labelPlacement="stacked"
                fill="outline"
                type="number"
                inputmode="numeric"
                [value]="homeScore()"
                (ionInput)="homeScore.set($event.detail.value ?? '')"
              />
              <ion-input
                label="Goles del visitante"
                labelPlacement="stacked"
                fill="outline"
                type="number"
                inputmode="numeric"
                [value]="awayScore()"
                (ionInput)="awayScore.set($event.detail.value ?? '')"
              />
            </div>
            <div class="match-actions">
              <ion-button fill="outline" (click)="directResult()" [disabled]="busy()"
                >Registrar y confirmar</ion-button
              >
            </div>
          </section>
        }
        @if (canDelegate()) {
          <section class="arena-panel" aria-labelledby="delegation-heading">
            <h2 id="delegation-heading">Tercero de confianza temporal</h2>
            <p class="hint">
              Si ambos jugadores son los únicos moderadores, designa un tercero. Solo podrá ver las
              evidencias y resolver esta disputa; no recibe moderación global.
            </p>
            <ion-select
              label="Tercero temporal"
              labelPlacement="stacked"
              fill="outline"
              cancelText="Cancelar"
              okText="Aceptar"
              [value]="delegateId()"
              [disabled]="busy()"
              (ionChange)="delegateId.set($event.detail.value ?? '')"
            >
              <ion-select-option value="">Selecciona un miembro</ion-select-option>
              @for (candidate of delegateCandidates(); track candidate.id) {
                <ion-select-option [value]="candidate.publicId"
                  >{{ candidate.username }} · ID {{ candidate.publicNumber }}</ion-select-option
                >
              }
            </ion-select>
            <div class="match-actions">
              <ion-button (click)="delegate()" [disabled]="busy() || !delegateId()"
                >Designar tercero</ion-button
              >
            </div>
          </section>
        }
        @if (canReview()) {
          <section class="arena-panel" aria-labelledby="evidence-heading">
            <h2 id="evidence-heading">Evidencias privadas</h2>
            <p class="hint">
              Las imágenes se sirven con enlaces firmados de corta duración. Vuelve a cargarlas si
              el enlace caduca; se eliminan cuando el torneo finaliza.
            </p>
            @if (tournament()?.status === 'finished') {
              <p role="status" class="empty-state">
                El torneo finalizó. Las evidencias privadas se eliminaron automáticamente; la
                auditoría del partido sigue disponible.
              </p>
            } @else {
              <div class="match-actions">
                <ion-button fill="outline" (click)="loadEvidence()" [disabled]="busy()">{{
                  evidenceLoaded() ? 'Volver a cargar evidencias' : 'Ver evidencias'
                }}</ion-button>
              </div>
              @if (evidenceLoaded()) {
                @if (evidence(); as gallery) {
                  @if (gallery.items.length) {
                    <div class="evidence-grid">
                      @for (image of gallery.items; track image.id; let index = $index) {
                        <figure class="evidence-figure">
                          <img
                            [src]="image.url"
                            [alt]="'Evidencia ' + (index + 1) + ' de ' + gallery.items.length"
                            loading="lazy"
                          />
                          <figcaption>
                            Imagen {{ index + 1 }} · caduca
                            {{ image.expiresAt | date: 'HH:mm' }}
                          </figcaption>
                        </figure>
                      }
                    </div>
                  } @else {
                    <p role="status" class="empty-state">
                      No hay evidencias disponibles para este partido.
                    </p>
                  }
                }
              }
            }
          </section>
        }
        @if (canReview()) {
          <section class="arena-panel" aria-labelledby="audit-heading">
            <h2 id="audit-heading">Historial de acciones</h2>
            <p class="hint">
              La auditoría se conserva aunque las imágenes se eliminen. No incluye enlaces firmados
              ni datos privados de otras disputas.
            </p>
            <div class="match-actions">
              <ion-button fill="outline" (click)="loadAudit()" [disabled]="busy()">{{
                auditLoaded() ? 'Actualizar historial' : 'Ver historial'
              }}</ion-button>
            </div>
            @if (auditLoaded()) {
              @if (audit().length) {
                <ul class="audit-list">
                  @for (entry of audit(); track entry.id) {
                    <li class="audit-item">
                      <strong>{{ actionLabel(entry.action) }}</strong>
                      <span
                        >{{ entry.createdAt | date: 'dd/MM/y, HH:mm' }} ·
                        {{ actorName(entry.actorPublicId) }}</span
                      >
                      @if (auditDetail(entry)) {
                        <span>{{ auditDetail(entry) }}</span>
                      }
                    </li>
                  }
                </ul>
                @if (auditHasMore()) {
                  <div class="match-actions">
                    <ion-button fill="outline" (click)="moreAudit()" [disabled]="busy()"
                      >Cargar más acciones</ion-button
                    >
                  </div>
                }
              } @else {
                <p role="status" class="empty-state">Todavía no hay acciones registradas.</p>
              }
            }
          </section>
        }
        @if (tournament()?.status === 'finished') {
          <p class="hint">
            El torneo finalizó. Las evidencias privadas se eliminaron automáticamente y los
            resultados confirmados permanecen inmutables.
          </p>
        }
      }
    </fc-page-frame>
  }`,
})
export class MatchPage extends TournamentPageBase {
  private readonly route = inject(ActivatedRoute);
  private readonly alerts = inject(AlertController);
  private readonly identity = inject(IdentityApi);
  private readonly matchesApi = inject(MatchesApi);
  readonly match = signal<MatchDetail | undefined>(undefined);
  readonly tournament = signal<TournamentDetail | undefined>(undefined);
  readonly bracket = signal<Bracket | undefined>(undefined);
  readonly series = signal<MatchView[]>([]);
  readonly seriesSides = computed(() => {
    const tie = this.tie();
    const first = this.series().find((row) => row.leg === 1) ?? this.series()[0];
    return {
      home: tie?.homePublicId
        ? this.participantName(tie.homePublicId)
        : (first?.homeUsername ?? 'Local'),
      away: tie?.awayPublicId
        ? this.participantName(tie.awayPublicId)
        : (first?.awayUsername ?? 'Visitante'),
    };
  });
  readonly seriesTotals = computed(() => {
    const tie = this.tie();
    const homeId = tie?.homePublicId;
    const awayId = tie?.awayPublicId;
    if (!homeId || !awayId) return null;
    let home = 0;
    let away = 0;
    let count = 0;
    for (const row of this.series()) {
      if (row.status !== 'confirmed' || row.homeScore === null || row.awayScore === null) continue;
      if (row.homePublicId === homeId) {
        home += row.homeScore;
        away += row.awayScore;
      } else if (row.awayPublicId === homeId) {
        home += row.awayScore;
        away += row.homeScore;
      } else {
        continue;
      }
      count++;
    }
    if (!count) return null;
    return {
      home,
      away,
      homeName: this.participantName(homeId),
      awayName: this.participantName(awayId),
    };
  });
  readonly members = signal<TournamentMember[]>([]);
  readonly profilePublicId = signal('');
  readonly evidence = signal<MatchEvidence | undefined>(undefined);
  readonly audit = signal<AuditItem[]>([]);
  readonly auditHasMore = signal(false);
  readonly evidenceLoaded = signal(false);
  readonly auditLoaded = signal(false);
  readonly homeScore = signal<string>('');
  readonly awayScore = signal<string>('');
  readonly reason = signal('');
  readonly delegateId = signal('');
  readonly preview = signal('');
  readonly file = signal<File | null>(null);
  readonly checkIcon = checkmarkCircleOutline;
  readonly matchStatus = matchStatusLabel;
  readonly tone = matchStatusTone;
  readonly leg = legLabel;
  readonly actionLabel = auditActionLabel;
  readonly filesLabel = computed(() => {
    const selected = this.file();
    if (!selected) return 'Ninguna imagen seleccionada.';
    return `1 imagen seleccionada: ${selected.name}`;
  });
  readonly displayScore = computed(() => {
    const item = this.match();
    if (!item) return null;
    if (item.homeScore !== null && item.awayScore !== null)
      return { home: item.homeScore, away: item.awayScore };
    const report = item.report;
    if (report) return { home: report.homeScore, away: report.awayScore };
    return null;
  });
  readonly isPlayer = computed(() => {
    const item = this.match();
    const actor = this.profilePublicId();
    return Boolean(item && actor && (item.homePublicId === actor || item.awayPublicId === actor));
  });
  private readonly actorMember = computed(() =>
    this.members().find((member) => member.publicId === this.profilePublicId()),
  );
  readonly isModerator = computed(
    () =>
      this.actorMember()?.status === 'active' &&
      (this.actorMember()?.isOrganizer === true || this.actorMember()?.isCollaborator === true),
  );
  readonly isOrganizer = computed(() => this.actorMember()?.isOrganizer === true);
  readonly outsider = computed(
    () => Boolean(this.profilePublicId()) && this.members().length === 0,
  );
  readonly canResolve = computed(() => {
    const item = this.match();
    return Boolean(
      item &&
      item.status === 'disputed' &&
      !this.isPlayer() &&
      (this.isModerator() || this.outsider()),
    );
  });
  readonly canRegisterResult = computed(() => {
    const item = this.match();
    return Boolean(
      item &&
      (item.status === 'pending' || item.status === 'reported') &&
      this.isModerator() &&
      !this.isPlayer(),
    );
  });
  readonly canDelegate = computed(() => {
    const item = this.match();
    return Boolean(
      item &&
      item.status === 'disputed' &&
      this.isOrganizer() &&
      this.delegateCandidates().length > 0,
    );
  });
  readonly canSeePrivate = computed(() => this.isPlayer() || this.isModerator() || this.outsider());
  readonly canReview = computed(() => {
    const item = this.match();
    return Boolean(
      item && this.canSeePrivate() && item.status !== 'pending' && item.status !== 'blocked',
    );
  });
  readonly delegateCandidates = computed(() => {
    const item = this.match();
    if (!item) return [];
    return this.members().filter(
      (member) =>
        member.status === 'active' &&
        member.publicId !== item.homePublicId &&
        member.publicId !== item.awayPublicId,
    );
  });
  readonly backLink = computed(() => {
    const item = this.match();
    return item ? `/torneos/${item.tournamentId}` : '/torneos';
  });
  readonly heading = computed(() => {
    const item = this.match();
    if (!item) return 'Partido.';
    const round = this.roundName();
    return round ? `${round}, ${legLabel(item.leg)}.` : `Partido, ${legLabel(item.leg)}.`;
  });
  readonly seriesLabel = computed(() => {
    const tie = this.tie();
    if (!tie) return 'Serie al mejor marcador global.';
    return `Serie #${tie.position} · ${this.roundName() ?? 'Eliminatoria'}`;
  });
  private auditPage = 0;
  private previewUrl = '';
  private readonly fileInput = { current: undefined as HTMLInputElement | undefined };
  get matchId() {
    return this.route.snapshot.paramMap.get('id') ?? '';
  }
  private tie() {
    const item = this.match();
    const board = this.bracket();
    if (!item || !board) return undefined;
    for (const round of board.rounds)
      for (const tie of round.ties) if (tie.id === item.tieId) return tie;
    return undefined;
  }
  private roundName() {
    const board = this.bracket();
    const tie = this.tie();
    if (!board || !tie) return '';
    const round = board.rounds.find((candidate) =>
      candidate.ties.some((item) => item.id === tie.id),
    );
    return round ? roundLabel(board.rounds.length, round.number) : '';
  }
  publicNumber(publicId: string) {
    return this.members().find((member) => member.publicId === publicId)?.publicNumber ?? '—';
  }
  private actorNameOf(publicId: string | null) {
    if (!publicId) return 'Sistema';
    return this.members().find((member) => member.publicId === publicId)?.username ?? 'Usuario';
  }
  private participantName(publicId: string) {
    return (
      this.members().find((member) => member.publicId === publicId)?.username ?? 'Participante'
    );
  }
  actorName(publicId: string | null) {
    return this.actorNameOf(publicId);
  }
  isReporter(publicId: string) {
    return publicId === this.profilePublicId();
  }
  auditDetail(entry: AuditItem) {
    const data = entry.data ?? {};
    const home = data['homeScore'];
    const away = data['awayScore'];
    if (typeof home === 'number' && typeof away === 'number') return `Marcador ${home}–${away}.`;
    const reason = data['reason'];
    if (typeof reason === 'string' && reason.trim()) return `Motivo: ${reason.trim()}`;
    const publicId = data['publicId'];
    if (typeof publicId === 'string') return `Tercero: ${this.actorNameOf(publicId)}.`;
    const version = data['version'];
    if (typeof version === 'number') return `Versión del reporte: ${version}.`;
    return '';
  }
  protected reset() {
    this.match.set(undefined);
    this.tournament.set(undefined);
    this.bracket.set(undefined);
    this.series.set([]);
    this.members.set([]);
    this.profilePublicId.set('');
    this.evidence.set(undefined);
    this.audit.set([]);
    this.auditHasMore.set(false);
    this.evidenceLoaded.set(false);
    this.auditLoaded.set(false);
    this.homeScore.set('');
    this.awayScore.set('');
    this.reason.set('');
    this.delegateId.set('');
    this.file.set(null);
    this.releasePreview();
    this.auditPage = 0;
  }
  protected override mapError(error: unknown) {
    return matchError(error);
  }
  async load() {
    await this.run((valid) => this.refresh(valid));
  }
  private async refresh(valid: () => boolean) {
    const detail = await this.matchesApi.detail(this.matchId);
    if (!valid()) return;
    this.match.set(detail);
    const profile = this.session.profile() ? this.session.profile()! : await this.identity.own();
    if (!valid()) return;
    this.profilePublicId.set(profile.profile.publicId);
    this.prefill(detail);
    const tournament = await this.api.get(detail.tournamentId).catch(() => undefined);
    if (!valid()) return;
    this.tournament.set(tournament);
    const members = await this.loadMembers(detail.tournamentId);
    if (!valid()) return;
    this.members.set(members);
    const board = await this.matchesApi.bracket(detail.tournamentId).catch(() => undefined);
    if (!valid()) return;
    this.bracket.set(board);
    const series = await this.loadSeries(detail).catch(() => []);
    if (!valid()) return;
    this.series.set(series);
  }
  private async loadMembers(tournamentId: string) {
    const first = await this.api.members(tournamentId, 1, 50);
    const rows = [...first.items];
    let page = first.page;
    while (rows.length < first.total) {
      const next = await this.api.members(tournamentId, ++page, 50);
      rows.push(...next.items);
      if (!next.items.length) break;
    }
    return rows;
  }
  private async loadSeries(detail: MatchDetail) {
    const first = await this.matchesApi.matches(detail.tournamentId, { page: 1, limit: 50 });
    const rows = [...first.items];
    let page = first.page;
    while (rows.length < first.total) {
      const next = await this.matchesApi.matches(detail.tournamentId, {
        page: ++page,
        limit: 50,
      });
      rows.push(...next.items);
      if (!next.items.length) break;
    }
    return rows.filter((row) => row.tieId === detail.tieId).sort((a, b) => a.leg - b.leg);
  }
  private prefill(detail: MatchDetail) {
    if (detail.report && this.isReporter(detail.report.reporterPublicId)) {
      this.homeScore.set(String(detail.report.homeScore));
      this.awayScore.set(String(detail.report.awayScore));
    } else {
      this.homeScore.set(detail.homeScore === null ? '' : String(detail.homeScore));
      this.awayScore.set(detail.awayScore === null ? '' : String(detail.awayScore));
    }
  }
  cancelEdit(report: NonNullable<MatchDetail['report']>) {
    this.homeScore.set(String(report.homeScore));
    this.awayScore.set(String(report.awayScore));
    this.file.set(null);
    this.releasePreview();
    this.message.set('Cambios descartados.');
  }
  pickFile(event: Event) {
    const input = event.target as HTMLInputElement;
    this.fileInput.current = input;
    const selected = input.files?.[0];
    this.message.set('');
    this.error.set('');
    if (!selected) {
      this.clearFile();
      return;
    }
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(selected.type)) {
      this.clearFile();
      input.value = '';
      this.error.set('Selecciona una imagen PNG, JPG o WebP.');
      return;
    }
    if (selected.size > 5 * 1024 * 1024) {
      this.clearFile();
      input.value = '';
      this.error.set('La imagen debe pesar como máximo 5 MiB.');
      return;
    }
    this.releasePreview();
    this.file.set(selected);
    this.previewUrl = URL.createObjectURL(selected);
    this.preview.set(this.previewUrl);
  }
  clearFile() {
    this.releasePreview();
    this.file.set(null);
    this.message.set('');
    this.error.set('');
  }
  private releasePreview() {
    if (this.previewUrl) URL.revokeObjectURL(this.previewUrl);
    this.previewUrl = '';
    this.preview.set('');
  }
  private scoreInput() {
    const home = Number(this.homeScore());
    const away = Number(this.awayScore());
    if (
      !Number.isInteger(home) ||
      !Number.isInteger(away) ||
      home < 0 ||
      away < 0 ||
      home > 999 ||
      away > 999
    ) {
      this.error.set('Escribe un marcador entero entre 0 y 999 para cada jugador.');
      return undefined;
    }
    return { homeScore: home, awayScore: away };
  }
  async report() {
    const score = this.scoreInput();
    if (!score) return;
    const evidence = this.file();
    if (!evidence) {
      this.error.set('Adjunta una imagen como evidencia.');
      return;
    }
    await this.run(async (valid) => {
      const result = await this.matchesApi.report(this.matchId, score, evidence);
      if (!valid()) return;
      this.afterWrite(`Reporte enviado. Versión ${result.version} vigente.`, valid);
    });
  }
  async editReport(version: number) {
    const score = this.scoreInput();
    if (!score) return;
    const evidence = this.file();
    if (!evidence) {
      this.error.set('Adjunta una nueva imagen para sustituir la anterior.');
      return;
    }
    await this.run(async (valid) => {
      const result = await this.matchesApi.updateReport(
        this.matchId,
        { version, ...score },
        evidence,
      );
      if (!valid()) return;
      this.afterWrite(
        `Reporte actualizado. Versión ${result.version}; el plazo de 24 h se reinició.`,
        valid,
      );
    });
  }
  async confirmReport(version: number) {
    this.confirmAction(
      '¿Confirmar el resultado?',
      'El resultado quedará confirmado e inmutable. No podrá corregirse después.',
      () => this.matchesApi.confirm(this.matchId, version),
      'Resultado confirmado.',
    );
  }
  async dispute(version: number) {
    const reason = this.reason().trim();
    if (!reason) {
      this.error.set('Escribe un motivo breve para la disputa.');
      return;
    }
    if (reason.length > 500) {
      this.error.set('El motivo no puede superar 500 caracteres.');
      return;
    }
    await this.run(async (valid) => {
      await this.matchesApi.dispute(this.matchId, version, reason);
      if (!valid()) return;
      this.afterWrite('Disputa abierta. Un moderador ajeno al partido la resolverá.', valid);
    });
  }
  async resolveDispute() {
    const score = this.scoreInput();
    if (!score) return;
    this.confirmAction(
      '¿Confirmar el marcador final?',
      'La disputa se cerrará y el marcador quedará confirmado e inmutable.',
      () => this.matchesApi.resolve(this.matchId, score.homeScore, score.awayScore),
      'Disputa resuelta y resultado confirmado.',
    );
  }
  async directResult() {
    const score = this.scoreInput();
    if (!score) return;
    this.confirmAction(
      '¿Registrar el resultado directamente?',
      'Quedará confirmado de inmediato y no podrá modificarse. Úsalo solo tras comprobar el marcador.',
      () => this.matchesApi.result(this.matchId, score.homeScore, score.awayScore),
      'Resultado registrado y confirmado.',
    );
  }
  private async confirmAction(
    header: string,
    text: string,
    work: () => Promise<unknown>,
    success: string,
  ) {
    await this.run(async (valid) => {
      const alert = await this.alerts.create({
        header,
        message: text,
        buttons: [
          { text: 'Volver', role: 'cancel' },
          { text: 'Confirmar', role: 'confirm' },
        ],
      });
      this.dismissAlert = () => alert.dismiss(undefined, 'cancel');
      if (!valid()) {
        this.dismissAlert = undefined;
        return;
      }
      try {
        await alert.present();
        const result = await alert.onDidDismiss();
        if (result.role !== 'confirm' || !valid() || !this.session.authenticated()) return;
        await work();
        if (!valid()) return;
        this.afterWrite(success, valid);
      } finally {
        this.dismissAlert = undefined;
      }
    });
  }
  private async afterWrite(message: string, valid: () => boolean) {
    this.releasePreview();
    this.file.set(null);
    this.reason.set('');
    if (this.fileInput.current) this.fileInput.current.value = '';
    await this.refresh(valid);
    this.message.set(message);
  }
  async delegate() {
    const publicId = this.delegateId();
    if (!publicId) return;
    await this.run(async (valid) => {
      await this.matchesApi.delegate(this.matchId, publicId);
      if (!valid()) return;
      this.delegateId.set('');
      await this.refresh(valid);
      this.message.set('Tercero temporal designado para esta disputa.');
    });
  }
  async loadEvidence() {
    await this.run(async (valid) => {
      const gallery = await this.matchesApi.evidence(this.matchId);
      if (!valid()) return;
      this.evidence.set(gallery);
      this.evidenceLoaded.set(true);
    });
  }
  async loadAudit() {
    await this.run(async (valid) => {
      const page = await this.matchesApi.audit(this.matchId, 1);
      if (!valid()) return;
      this.audit.set(page.items);
      this.auditHasMore.set(page.items.length === page.limit);
      this.auditPage = page.page;
      this.auditLoaded.set(true);
    });
  }
  async moreAudit() {
    await this.run(async (valid) => {
      const page = await this.matchesApi.audit(this.matchId, this.auditPage + 1);
      if (!valid()) return;
      const ids = new Set(this.audit().map((item) => item.id));
      this.audit.update((items) => [...items, ...page.items.filter((item) => !ids.has(item.id))]);
      this.auditHasMore.set(page.items.length === page.limit);
      this.auditPage = page.page;
    });
  }
}
