import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonInput } from '@ionic/angular/ion-input';
import { IonSelect } from '@ionic/angular/ion-select';
import { IonSelectOption } from '@ionic/angular/ion-select-option';
import { IonTextarea } from '@ionic/angular/ion-textarea';
import {
  checkmarkCircleOutline,
  cloudUploadOutline,
  documentTextOutline,
  flagOutline,
  handLeftOutline,
  imageOutline,
  informationCircleOutline,
  peopleOutline,
  refreshOutline,
  shieldCheckmarkOutline,
  timeOutline,
  warningOutline,
} from 'ionicons/icons';
import type { GroupStageView, MatchDetail } from '../../core/api/types.gen';
import { MatchesApi } from '../../core/matches/matches-api';
import { ConfirmService } from '../../core/ui/confirm';
import { Feedback } from '../../shared/identity/feedback';
import { PageFrame } from '../../shared/identity/page-frame';
import { MatchPage } from './match-page';

@Component({
  selector: 'app-integrated-match-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    PageFrame,
    Feedback,
    IonButton,
    IonIcon,
    IonInput,
    IonSelect,
    IonSelectOption,
    IonTextarea,
  ],
  template: `@if (visible()) {
    <fc-page-frame [back]="backLink()">
      <fc-feedback [busy]="busy()" [error]="error()" [message]="message()" />
      @if (error()) {
        <div class="mp-actions">
          <ion-button fill="outline" (click)="load()" [disabled]="busy()">Reintentar</ion-button>
        </div>
      }
      @if (match(); as item) {
        <div class="mp-page">
          <header class="mp-head">
            <div class="mp-head__copy">
              <span class="mp-chip" [class]="'tone-' + tone(item.status)">
                <span class="mp-dot" aria-hidden="true"></span>{{ matchStatus(item.status) }}
              </span>
              <h1 class="mp-title">{{ heading() }}</h1>
              <p class="mp-meta">{{ tournament()?.name || 'Partido' }} · {{ stageName(item) }}</p>
            </div>
            <ion-button
              fill="clear"
              class="mp-icon-button"
              (click)="load()"
              [disabled]="busy()"
              aria-label="Actualizar partido"
            >
              <ion-icon [icon]="refreshIcon" aria-hidden="true" />
            </ion-button>
          </header>

          <section class="mp-score" aria-labelledby="mp-score-title">
            <h2 id="mp-score-title" class="mp-sr">Marcador</h2>
            <div class="mp-score__side">
              <span class="mp-avatar">{{ initials(item.homeUsername) }}</span>
              <span class="mp-team">{{ item.homeUsername }}</span>
              <span class="mp-role">Local</span>
            </div>
            <div class="mp-score__value" aria-label="Marcador">
              @if (displayScore(); as score) {
                <span>{{ score.home }}</span><span class="mp-sep" aria-hidden="true">–</span
                ><span>{{ score.away }}</span>
              } @else {
                <span class="mp-pending">{{
                  item.status === 'wo' || item.status === 'cancelled' ? 'Sin marcador' : 'VS'
                }}</span>
              }
            </div>
            <div class="mp-score__side mp-score__side--end">
              <span class="mp-avatar">{{ initials(item.awayUsername) }}</span>
              <span class="mp-team">{{ item.awayUsername }}</span>
              <span class="mp-role">Visitante</span>
            </div>
          </section>

          @if (item.report; as report) {
            @if (item.status === 'reported') {
              <div class="mp-banner mp-banner--warning" role="status">
                <ion-icon [icon]="clockIcon" aria-hidden="true" />
                <div>
                  <strong>{{ deadlineLabel() }}</strong>
                  <p>
                    Reporte v{{ report.version }} · {{ report.homeScore }}–{{ report.awayScore }}.
                    Se confirma solo el {{ report.autoConfirmAt | date: 'dd/MM/y, HH:mm' }} si el
                    rival no responde.
                  </p>
                </div>
              </div>
            }
          }

          @if (item.dispute; as dispute) {
            @if (item.status === 'disputed') {
              <div class="mp-banner mp-banner--danger">
                <ion-icon [icon]="warning" aria-hidden="true" />
                <div>
                  <strong>Disputa abierta</strong>
                  <p>{{ dispute.reason || 'Sin motivo detallado.' }}</p>
                  @if (item.report; as report) {
                    <p>
                      Marcador reportado: {{ report.homeScore }}–{{ report.awayScore }} · v{{
                        report.version
                      }}.
                    </p>
                  }
                </div>
              </div>
            }
          }

          @if (item.confirmedAt) {
            <div class="mp-banner mp-banner--success">
              <ion-icon [icon]="check" aria-hidden="true" />
              <div>
                <strong>Resultado confirmado</strong>
                <p>
                  Confirmado el {{ item.confirmedAt | date: 'dd/MM/y, HH:mm' }}. El marcador es
                  inmutable.
                </p>
              </div>
            </div>
          }

          @if (item.status === 'wo') {
            <div class="mp-banner">
              <ion-icon [icon]="flag" aria-hidden="true" />
              <div>
                <strong>Resuelto por W.O.</strong>
                <p>
                  El rival avanzó por retiro, expulsión o descalificación. No se inventan
                  marcadores.
                </p>
              </div>
            </div>
          }

          @if (item.status === 'cancelled') {
            <div class="mp-banner">
              <ion-icon [icon]="info" aria-hidden="true" />
              <div>
                <strong>Partido cancelado</strong>
                <p>Quedó fuera del calendario y ya no admite acciones.</p>
              </div>
            </div>
          }

          @if (item.status === 'blocked') {
            <div class="mp-banner">
              <ion-icon [icon]="info" aria-hidden="true" />
              <div>
                <strong>Pendiente de habilitarse</strong>
                <p>Se habilitará cuando se confirme el partido de ida.</p>
              </div>
            </div>
          }

          @if (item.tieId && series().length) {
            <section class="mp-card" aria-labelledby="mp-series-title">
              <div class="mp-card__head">
                <h2 id="mp-series-title" class="mp-card__title">Serie</h2>
                <span class="mp-meta">{{ series().length }} partidos</span>
              </div>
              <p class="mp-help">
                El global se calcula en el orden del cruce:
                {{ seriesSides().home }}–{{ seriesSides().away }}.
              </p>
              <ul class="mp-legs">
                @for (legItem of series(); track legItem.id) {
                  <li class="mp-leg" [class.is-current]="legItem.id === item.id">
                    <span class="mp-leg__label">{{ leg(legItem.leg) }}</span>
                    <span class="mp-leg__names"
                      >{{ legItem.homeUsername }} vs {{ legItem.awayUsername }}</span
                    >
                    <span class="mp-leg__score">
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
                <p class="mp-total">
                  <span>Global</span>
                  <strong
                    >{{ totals.homeName }} {{ totals.home }}–{{ totals.away }}
                    {{ totals.awayName }}</strong
                  >
                </p>
              }
            </section>
          }

          @if (item.status === 'pending' && isPlayer()) {
            <section class="mp-card" aria-labelledby="mp-report-title">
              <div class="mp-card__head">
                <h2 id="mp-report-title" class="mp-card__title">Reportar resultado</h2>
                <ion-icon [icon]="upload" aria-hidden="true" />
              </div>
              <p class="mp-help">
                Adjunta una imagen real del marcador. El rival podrá confirmar o disputar; sin
                respuesta, se confirma a las 24 horas.
              </p>
              <div class="mp-form">
                <div class="mp-score-inputs">
                  <ion-input
                    label="Goles local"
                    labelPlacement="stacked"
                    fill="outline"
                    type="number"
                    inputmode="numeric"
                    [value]="homeScore()"
                    (ionInput)="homeScore.set($event.detail.value ?? '')"
                  />
                  <ion-input
                    label="Goles visitante"
                    labelPlacement="stacked"
                    fill="outline"
                    type="number"
                    inputmode="numeric"
                    [value]="awayScore()"
                    (ionInput)="awayScore.set($event.detail.value ?? '')"
                  />
                </div>
                <div class="mp-file">
                  <span class="mp-file__title"
                    ><ion-icon [icon]="image" aria-hidden="true" /> Evidencia obligatoria</span
                  >
                  <input
                    #reportInput
                    class="mp-hidden"
                    id="report-evidence"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    tabindex="-1"
                    [disabled]="busy()"
                    (change)="pickFile($event)"
                  />
                  <div class="mp-file__actions">
                    <ion-button fill="outline" [disabled]="busy()" (click)="reportInput.click()">
                      {{ file() ? 'Sustituir imagen' : 'Seleccionar imagen' }}
                    </ion-button>
                    <span class="mp-file__note" role="status">{{ filesLabel() }}</span>
                  </div>
                  <span class="mp-file__note"
                    >PNG, JPG o WebP · máximo 5 MiB. Se conserva completa.</span
                  >
                </div>
                @if (preview(); as source) {
                  <figure class="mp-preview">
                    <img [src]="source" alt="Vista previa de la evidencia" />
                    <figcaption>
                      <ion-button fill="clear" (click)="clearFile()" [disabled]="busy()"
                        >Quitar imagen</ion-button
                      >
                    </figcaption>
                  </figure>
                }
                <ion-button
                  expand="block"
                  class="mp-primary"
                  (click)="report()"
                  [disabled]="busy()"
                >
                  Enviar reporte
                </ion-button>
              </div>
            </section>
          }

          @if (item.status === 'reported' && item.report; as report) {
            @if (isReporter(report.reporterPublicId)) {
              <section class="mp-card" aria-labelledby="mp-edit-title">
                <div class="mp-card__head">
                  <h2 id="mp-edit-title" class="mp-card__title">Editar reporte</h2>
                  <span class="mp-chip">{{ 'v' + report.version }}</span>
                </div>
                <p class="mp-help">
                  Corrige el marcador y la evidencia mientras el rival no actúe. Guardar reinicia el
                  plazo de 24 horas.
                </p>
                <div class="mp-form">
                  <div class="mp-score-inputs">
                    <ion-input
                      label="Goles local"
                      labelPlacement="stacked"
                      fill="outline"
                      type="number"
                      inputmode="numeric"
                      [value]="homeScore()"
                      (ionInput)="homeScore.set($event.detail.value ?? '')"
                    />
                    <ion-input
                      label="Goles visitante"
                      labelPlacement="stacked"
                      fill="outline"
                      type="number"
                      inputmode="numeric"
                      [value]="awayScore()"
                      (ionInput)="awayScore.set($event.detail.value ?? '')"
                    />
                  </div>
                  <div class="mp-file">
                    <span class="mp-file__title"
                      ><ion-icon [icon]="image" aria-hidden="true" /> Nueva evidencia</span
                    >
                    <input
                      #editInput
                      class="mp-hidden"
                      id="edit-evidence"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      tabindex="-1"
                      [disabled]="busy()"
                      (change)="pickFile($event)"
                    />
                    <div class="mp-file__actions">
                      <ion-button fill="outline" [disabled]="busy()" (click)="editInput.click()">
                        {{ file() ? 'Sustituir imagen' : 'Seleccionar imagen' }}
                      </ion-button>
                      <span class="mp-file__note" role="status">{{ filesLabel() }}</span>
                    </div>
                    <span class="mp-file__note"
                      >La imagen anterior se sustituye en el reporte activo.</span
                    >
                  </div>
                  @if (preview(); as source) {
                    <figure class="mp-preview">
                      <img [src]="source" alt="Vista previa de la evidencia" />
                      <figcaption>
                        <ion-button fill="clear" (click)="clearFile()" [disabled]="busy()"
                          >Quitar imagen</ion-button
                        >
                      </figcaption>
                    </figure>
                  }
                  <div class="mp-actions">
                    <ion-button
                      class="mp-primary"
                      (click)="editReport(report.version)"
                      [disabled]="busy()"
                    >
                      Guardar y reiniciar plazo
                    </ion-button>
                    <ion-button fill="clear" (click)="cancelEdit(report)" [disabled]="busy()"
                      >Descartar</ion-button
                    >
                  </div>
                </div>
              </section>
            } @else if (isPlayer()) {
              <section class="mp-card" aria-labelledby="mp-answer-title">
                <div class="mp-card__head">
                  <h2 id="mp-answer-title" class="mp-card__title">Responder al reporte</h2>
                  <ion-icon [icon]="hand" aria-hidden="true" />
                </div>
                <p class="mp-help">
                  Revisa el marcador y la evidencia privada antes de decidir. Si no coincide,
                  describe el motivo; un moderador ajeno al partido resolverá.
                </p>
                <ion-button
                  expand="block"
                  class="mp-primary"
                  (click)="confirmReport(report.version)"
                  [disabled]="busy()"
                >
                  <ion-icon slot="start" [icon]="check" aria-hidden="true" />Confirmar resultado
                </ion-button>
                <div class="mp-form">
                  <ion-textarea
                    class="mp-textarea"
                    label="Motivo de la disputa"
                    labelPlacement="stacked"
                    fill="outline"
                    [autoGrow]="true"
                    [value]="reason()"
                    (ionInput)="reason.set($event.detail.value ?? '')"
                  />
                  <span class="mp-file__note">{{ reason().length }}/500 · sin contraevidencia</span>
                  <ion-button
                    expand="block"
                    fill="outline"
                    class="mp-danger"
                    (click)="dispute(report.version)"
                    [disabled]="busy()"
                  >
                    Disputar resultado
                  </ion-button>
                </div>
              </section>
            }
          }

          @if (canResolve()) {
            <section class="mp-card" aria-labelledby="mp-resolve-title">
              <div class="mp-card__head">
                <h2 id="mp-resolve-title" class="mp-card__title">Resolver disputa</h2>
                <ion-icon [icon]="shield" aria-hidden="true" />
              </div>
              <p class="mp-help">
                Solo resuelve un moderador ajeno al partido o el tercero temporal vigente. El
                Backend comprueba el conflicto de interés y la delegación.
              </p>
              <div class="mp-score-inputs">
                <ion-input
                  label="Goles local"
                  labelPlacement="stacked"
                  fill="outline"
                  type="number"
                  inputmode="numeric"
                  [value]="homeScore()"
                  (ionInput)="homeScore.set($event.detail.value ?? '')"
                />
                <ion-input
                  label="Goles visitante"
                  labelPlacement="stacked"
                  fill="outline"
                  type="number"
                  inputmode="numeric"
                  [value]="awayScore()"
                  (ionInput)="awayScore.set($event.detail.value ?? '')"
                />
              </div>
              <ion-button
                expand="block"
                class="mp-primary"
                (click)="resolveDispute()"
                [disabled]="busy()"
              >
                Confirmar marcador final
              </ion-button>
            </section>
          }

          @if (canRegisterResult()) {
            <section class="mp-card" aria-labelledby="mp-direct-title">
              <div class="mp-card__head">
                <h2 id="mp-direct-title" class="mp-card__title">Registro directo</h2>
                <ion-icon [icon]="document" aria-hidden="true" />
              </div>
              <p class="mp-help">
                Moderación puede registrar el resultado sin evidencia obligatoria. Queda confirmado
                de inmediato y no admite cambios.
              </p>
              <div class="mp-score-inputs">
                <ion-input
                  label="Goles local"
                  labelPlacement="stacked"
                  fill="outline"
                  type="number"
                  inputmode="numeric"
                  [value]="homeScore()"
                  (ionInput)="homeScore.set($event.detail.value ?? '')"
                />
                <ion-input
                  label="Goles visitante"
                  labelPlacement="stacked"
                  fill="outline"
                  type="number"
                  inputmode="numeric"
                  [value]="awayScore()"
                  (ionInput)="awayScore.set($event.detail.value ?? '')"
                />
              </div>
              <ion-button
                expand="block"
                fill="outline"
                (click)="directResult()"
                [disabled]="busy()"
              >
                Registrar y confirmar
              </ion-button>
            </section>
          }

          @if (canDelegate()) {
            <section class="mp-card" aria-labelledby="mp-delegate-title">
              <div class="mp-card__head">
                <h2 id="mp-delegate-title" class="mp-card__title">Tercero de confianza</h2>
                <ion-icon [icon]="people" aria-hidden="true" />
              </div>
              <p class="mp-help">
                Si ambos jugadores son los únicos moderadores, designa un tercero. Solo verá estas
                evidencias y resolverá esta disputa.
              </p>
              <ion-select
                label="Tercero temporal"
                labelPlacement="stacked"
                fill="outline"
                interface="popover"
                cancelText="Cancelar"
                okText="Aceptar"
                [value]="delegateId()"
                [disabled]="busy()"
                (ionChange)="delegateId.set($event.detail.value ?? '')"
              >
                <ion-select-option value="">Selecciona un miembro</ion-select-option>
                @for (candidate of delegateCandidates(); track candidate.id) {
                  <ion-select-option [value]="candidate.publicId">{{
                    candidate.username
                  }}</ion-select-option>
                }
              </ion-select>
              <ion-button expand="block" (click)="delegate()" [disabled]="busy() || !delegateId()">
                Designar tercero
              </ion-button>
            </section>
          }

          @if (canReview()) {
            <section class="mp-card" aria-labelledby="mp-evidence-title">
              <div class="mp-card__head">
                <h2 id="mp-evidence-title" class="mp-card__title">Evidencias privadas</h2>
                <ion-icon [icon]="image" aria-hidden="true" />
              </div>
              <p class="mp-help">
                Se sirven con enlaces firmados de corta duración. Vuelve a cargarlas si caducan.
              </p>
              @if (tournament()?.status === 'finished') {
                <p class="mp-empty" role="status">
                  El torneo finalizó y las evidencias se eliminaron automáticamente. La auditoría
                  sigue disponible.
                </p>
              } @else {
                <ion-button
                  expand="block"
                  fill="outline"
                  (click)="loadEvidence()"
                  [disabled]="busy()"
                >
                  {{ evidenceLoaded() ? 'Volver a cargar evidencias' : 'Ver evidencias' }}
                </ion-button>
                @if (evidenceLoaded()) {
                  @if (evidence(); as gallery) {
                    @if (gallery.items.length) {
                      <div class="mp-gallery">
                        @for (image of gallery.items; track image.id; let index = $index) {
                          <figure class="mp-gallery__item">
                            <img
                              [src]="image.url"
                              [alt]="'Evidencia ' + (index + 1) + ' de ' + gallery.items.length"
                              loading="lazy"
                            />
                            <figcaption>
                              Imagen {{ index + 1 }} · caduca {{ image.expiresAt | date: 'HH:mm' }}
                            </figcaption>
                          </figure>
                        }
                      </div>
                    } @else {
                      <p class="mp-empty" role="status">
                        No hay evidencias disponibles para este partido.
                      </p>
                    }
                  }
                }
              }
            </section>
          }

          @if (canReview()) {
            <section class="mp-card" aria-labelledby="mp-audit-title">
              <div class="mp-card__head">
                <h2 id="mp-audit-title" class="mp-card__title">Historial</h2>
                <ion-icon [icon]="document" aria-hidden="true" />
              </div>
              <p class="mp-help">
                La auditoría se conserva aunque se eliminen las imágenes. No expone enlaces
                firmados.
              </p>
              <ion-button expand="block" fill="outline" (click)="loadAudit()" [disabled]="busy()">
                {{ auditLoaded() ? 'Actualizar historial' : 'Ver historial' }}
              </ion-button>
              @if (auditLoaded()) {
                @if (audit().length) {
                  <ol class="mp-audit">
                    @for (entry of audit(); track entry.id) {
                      <li class="mp-audit__item">
                        <span class="mp-audit__mark" aria-hidden="true"></span>
                        <div>
                          <strong>{{ actionLabel(entry.action) }}</strong>
                          <span
                            >{{ entry.createdAt | date: 'dd/MM/y, HH:mm' }} ·
                            {{ actorName(entry.actorPublicId) }}</span
                          >
                          @if (auditDetail(entry)) {
                            <span>{{ auditDetail(entry) }}</span>
                          }
                        </div>
                      </li>
                    }
                  </ol>
                  @if (auditHasMore()) {
                    <ion-button
                      expand="block"
                      fill="outline"
                      (click)="moreAudit()"
                      [disabled]="busy()"
                    >
                      Cargar más acciones
                    </ion-button>
                  }
                } @else {
                  <p class="mp-empty" role="status">Todavía no hay acciones registradas.</p>
                }
              }
            </section>
          }

          @if (tournament()?.status === 'finished') {
            <p class="mp-help">
              El torneo finalizó. Las evidencias privadas se eliminaron y los resultados confirmados
              permanecen inmutables.
            </p>
          }
        </div>
      } @else if (!busy() && !error()) {
        <p class="mp-empty">No se encontró el partido.</p>
      }
    </fc-page-frame>
  }`,
})
export class IntegratedMatchPage extends MatchPage {
  private readonly matchApi = inject(MatchesApi);
  private readonly confirm = inject(ConfirmService);
  private readonly clock = signal(Date.now());
  private timer: ReturnType<typeof setInterval> | undefined;
  readonly groups = signal<GroupStageView | null>(null);

  readonly refreshIcon = refreshOutline;
  readonly clockIcon = timeOutline;
  readonly check = checkmarkCircleOutline;
  readonly warning = warningOutline;
  readonly info = informationCircleOutline;
  readonly flag = flagOutline;
  readonly upload = cloudUploadOutline;
  readonly image = imageOutline;
  readonly hand = handLeftOutline;
  readonly shield = shieldCheckmarkOutline;
  readonly document = documentTextOutline;
  readonly people = peopleOutline;

  readonly deadlineLabel = computed(() => {
    const at = this.match()?.report?.autoConfirmAt;
    if (!at) return 'Confirmación automática pendiente';
    const remaining = new Date(at).getTime() - this.clock();
    if (remaining <= 0) return 'Confirmación automática en curso';
    return `Se confirma automáticamente en ${this.humanRemaining(remaining)}`;
  });

  override ionViewWillEnter(): void {
    super.ionViewWillEnter();
    this.clock.set(Date.now());
    this.timer = setInterval(() => this.clock.set(Date.now()), 30_000);
  }

  override ionViewWillLeave(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
    super.ionViewWillLeave();
  }

  override async load(): Promise<void> {
    await super.load();
    const item = this.match();
    if (!item?.groupId) {
      this.groups.set(null);
      return;
    }
    if (this.groups()?.groups.some((group) => group.id === item.groupId)) return;
    try {
      const stage = await this.api.groups(item.tournamentId);
      this.groups.set(stage);
    } catch {
      this.groups.set(null);
    }
  }

  override async confirmReport(version: number): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Confirmar el resultado',
      message: 'El marcador quedará confirmado de forma permanente.',
      details: [
        'Ningún moderador podrá corregirlo después.',
        'El resultado pasará a la tabla o al cuadro según corresponda.',
      ],
      confirmText: 'Confirmar resultado',
      cancelText: 'Volver',
      icon: checkmarkCircleOutline,
      tone: 'success',
      irreversible: true,
    });
    if (!ok) return;
    await this.run(async (valid) => {
      await this.matchApi.confirm(this.matchId, version);
      if (!valid()) return;
      await this.load();
      this.message.set('Resultado confirmado.');
    });
  }

  override async resolveDispute(): Promise<void> {
    const score = this.readScore();
    if (!score) return;
    const ok = await this.confirm.confirm({
      title: 'Confirmar marcador final',
      message: 'La disputa se cerrará con el marcador indicado.',
      details: [
        'El resultado quedará confirmado e inmutable.',
        'La acción se registra en la auditoría del partido.',
      ],
      confirmText: 'Cerrar disputa',
      cancelText: 'Volver',
      icon: shieldCheckmarkOutline,
      tone: 'warning',
      irreversible: true,
    });
    if (!ok) return;
    await this.run(async (valid) => {
      await this.matchApi.resolve(this.matchId, score.homeScore, score.awayScore);
      if (!valid()) return;
      await this.load();
      this.message.set('Disputa resuelta y resultado confirmado.');
    });
  }

  override async directResult(): Promise<void> {
    const score = this.readScore();
    if (!score) return;
    const ok = await this.confirm.confirm({
      title: 'Registrar resultado directamente',
      message: 'Se usará el marcador indicado como resultado oficial.',
      details: ['Quedará confirmado de inmediato.', 'No admite correcciones posteriores.'],
      confirmText: 'Registrar y confirmar',
      cancelText: 'Volver',
      icon: documentTextOutline,
      tone: 'warning',
      irreversible: true,
    });
    if (!ok) return;
    await this.run(async (valid) => {
      await this.matchApi.result(this.matchId, score.homeScore, score.awayScore);
      if (!valid()) return;
      await this.load();
      this.message.set('Resultado registrado y confirmado.');
    });
  }

  stageName(item: MatchDetail): string {
    if (item.stage === 'regular') {
      const group = this.groupLabel(item);
      return group ? `${group} · Jornada ${item.round}` : `Jornada ${item.round}`;
    }
    return `${this.leg(item.leg)}`;
  }

  groupLabel(item: MatchDetail): string {
    if (!item.groupId) return '';
    const group = this.groups()?.groups.find((candidate) => candidate.id === item.groupId);
    return group ? `Grupo ${String.fromCharCode(64 + group.number)}` : '';
  }

  initials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    return parts.length === 1
      ? parts[0]!.slice(0, 2).toUpperCase()
      : `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  }

  private readScore(): { homeScore: number; awayScore: number } | undefined {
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

  private humanRemaining(ms: number): string {
    const minutes = Math.ceil(ms / 60_000);
    if (minutes <= 1) return 'menos de un minuto';
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest ? `${hours} h ${rest} min` : `${hours} h`;
  }
}
