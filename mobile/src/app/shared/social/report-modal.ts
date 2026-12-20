import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonModal } from '@ionic/angular/ion-modal';
import { IonSelect } from '@ionic/angular/ion-select';
import { IonSelectOption } from '@ionic/angular/ion-select-option';
import { IonTextarea } from '@ionic/angular/ion-textarea';
import {
  checkmarkCircleOutline,
  closeOutline,
  flagOutline,
  informationCircleOutline,
  warningOutline,
} from 'ionicons/icons';
import { REPORT_CATEGORIES, ReportContext, ReportsApi } from '../../core/social/reports-api';
import { extractApiError, socialErrorMessage } from '../../core/social/social-error';
import { Session } from '../../core/session/session';
import type { SafetyReportCategory } from '../../core/api/types.gen';

@Component({
  selector: 'fc-report-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonModal, IonButton, IonIcon, IonSelect, IonSelectOption, IonTextarea],
  template: `<ion-modal
    class="social-modal report-modal"
    [isOpen]="!!context()"
    [canDismiss]="canDismiss"
    (didDismiss)="onDidDismiss()"
  >
    <ng-template>
      @if (context(); as ctx) {
        <div
          class="social-modal-panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
        >
          <header class="social-modal-header">
            <div class="social-modal-heading">
              <span class="social-modal-icon tone-danger" aria-hidden="true">
                <ion-icon [icon]="flagIcon" />
              </span>
              <div>
                <h2 id="report-modal-title">{{ ctx.heading }}</h2>
                <p class="muted">{{ ctx.subject }}</p>
              </div>
            </div>
            <ion-button
              fill="clear"
              class="modal-close-btn"
              (click)="requestClose()"
              aria-label="Cerrar denuncia"
              [disabled]="busy()"
            >
              <ion-icon slot="icon-only" [icon]="closeIcon" aria-hidden="true" />
            </ion-button>
          </header>

          <div class="social-modal-body">
            @if (confirmingDiscard()) {
              <section
                class="report-discard-panel"
                role="alertdialog"
                aria-labelledby="discard-title"
              >
                <span class="social-modal-icon tone-warning" aria-hidden="true">
                  <ion-icon [icon]="warningIcon" />
                </span>
                <div class="report-discard-copy">
                  <h3 id="discard-title">¿Descartar denuncia?</h3>
                  <p class="muted">Se perderá el borrador. No se enviará ninguna denuncia.</p>
                </div>
                <div class="social-modal-actions">
                  <ion-button fill="outline" (click)="confirmingDiscard.set(false)">
                    Seguir editando
                  </ion-button>
                  <ion-button class="danger-solid" (click)="discardAndClose()">
                    Descartar
                  </ion-button>
                </div>
              </section>
            } @else if (submitted()) {
              <section class="report-result-panel" role="status">
                <span class="social-modal-icon tone-success" aria-hidden="true">
                  <ion-icon [icon]="checkIcon" />
                </span>
                <h3>Denuncia recibida</h3>
                <p class="muted">Tu identidad no se muestra al denunciado ni a la organización.</p>
                <div class="social-modal-actions">
                  <ion-button class="action" (click)="forceClose()">Cerrar</ion-button>
                </div>
              </section>
            } @else {
              @if (duplicateNotice()) {
                <div class="social-inline-banner tone-info" role="status">
                  <ion-icon [icon]="infoIcon" aria-hidden="true" />
                  <p>{{ duplicateNotice() }}</p>
                </div>
              }
              @if (error()) {
                <div class="social-inline-banner tone-danger" role="alert">
                  <ion-icon [icon]="warningIcon" aria-hidden="true" />
                  <p>{{ error() }}</p>
                </div>
              }

              <form class="report-form" (submit)="submit($event)" novalidate>
                @if (ctx.options.length > 1) {
                  <ion-select
                    label="Elemento a denunciar"
                    labelPlacement="stacked"
                    fill="outline"
                    interface="popover"
                    [interfaceOptions]="selectPopoverOptions"
                    [value]="selectedTargetIndex()"
                    (ionChange)="onTargetChange($event.detail.value)"
                    [disabled]="busy()"
                  >
                    @for (opt of ctx.options; track opt.targetType; let idx = $index) {
                      <ion-select-option [value]="idx">{{ opt.label }}</ion-select-option>
                    }
                  </ion-select>
                }

                @if (selectedOption(); as option) {
                  <p class="report-target-summary">
                    <span class="context-label">Objeto:</span> {{ option.summary }}
                  </p>
                }

                <ion-select
                  label="Motivo *"
                  labelPlacement="stacked"
                  fill="outline"
                  interface="popover"
                  placeholder="Selecciona un motivo"
                  [interfaceOptions]="selectPopoverOptions"
                  [value]="category()"
                  (ionChange)="onCategoryChange($event.detail.value)"
                  [disabled]="busy()"
                >
                  @for (item of categories; track item.code) {
                    <ion-select-option [value]="item.code">{{ item.label }}</ion-select-option>
                  }
                </ion-select>

                <ion-textarea
                  label="Detalles (opcional)"
                  labelPlacement="stacked"
                  fill="outline"
                  placeholder="Añade contexto breve si lo consideras necesario (sin datos sensibles)."
                  [value]="detail()"
                  (ionInput)="onDetailInput($event.detail.value)"
                  [maxlength]="500"
                  [counter]="true"
                  [rows]="4"
                  [autoGrow]="true"
                  [disabled]="busy()"
                />

                <p class="report-privacy-note muted">
                  No se aplican sanciones automáticas. Tu identidad no se comparte con la persona
                  denunciada ni con organizadores.
                </p>

                <div class="social-modal-actions">
                  <ion-button
                    type="button"
                    fill="clear"
                    class="quiet-action"
                    (click)="requestClose()"
                    [disabled]="busy()"
                  >
                    Cancelar
                  </ion-button>
                  <ion-button type="submit" class="danger-solid" [disabled]="busy() || !category()">
                    {{ busy() ? 'Enviando…' : 'Enviar denuncia' }}
                  </ion-button>
                </div>
              </form>
            }
          </div>
        </div>
      }
    </ng-template>
  </ion-modal>`,
})
export class ReportModal {
  readonly flagIcon = flagOutline;
  readonly closeIcon = closeOutline;
  readonly warningIcon = warningOutline;
  readonly checkIcon = checkmarkCircleOutline;
  readonly infoIcon = informationCircleOutline;
  readonly categories = REPORT_CATEGORIES;
  readonly selectPopoverOptions = { cssClass: 'match-filter-options' };

  private readonly api = inject(ReportsApi);
  private readonly session = inject(Session);

  readonly context = input<ReportContext | null>(null);
  readonly closed = output<void>();

  readonly selectedTargetIndex = signal(0);
  readonly category = signal<SafetyReportCategory | ''>('');
  readonly detail = signal('');
  readonly busy = signal(false);
  readonly error = signal('');
  readonly duplicateNotice = signal('');
  readonly submitted = signal(false);
  readonly confirmingDiscard = signal(false);
  private allowDismiss = false;
  private submitVersion = 0;

  readonly selectedOption = computed(() => {
    const ctx = this.context();
    if (!ctx || !ctx.options.length) return null;
    return ctx.options[this.selectedTargetIndex()] ?? ctx.options[0];
  });

  readonly hasDraft = computed(
    () => !this.submitted() && (this.category() !== '' || this.detail().trim().length > 0),
  );

  readonly canDismiss = async (): Promise<boolean> => {
    if (this.busy()) return false;
    if (this.allowDismiss || !this.hasDraft()) return true;
    this.confirmingDiscard.set(true);
    return false;
  };

  constructor() {
    effect(() => {
      this.context();
      this.resetState();
    });
  }

  private resetState(): void {
    this.selectedTargetIndex.set(0);
    this.category.set('');
    this.detail.set('');
    this.busy.set(false);
    this.error.set('');
    this.duplicateNotice.set('');
    this.submitted.set(false);
    this.confirmingDiscard.set(false);
    this.allowDismiss = false;
    this.submitVersion++;
  }

  onTargetChange(value: unknown): void {
    const idx = typeof value === 'number' ? value : Number(value);
    if (Number.isInteger(idx) && idx >= 0) {
      this.selectedTargetIndex.set(idx);
      this.duplicateNotice.set('');
      this.error.set('');
    }
  }

  onCategoryChange(value: unknown): void {
    if (typeof value === 'string') {
      this.category.set(value as SafetyReportCategory);
      this.error.set('');
    }
  }

  onDetailInput(value: string | null | undefined): void {
    this.detail.set((value ?? '').slice(0, 500));
    this.error.set('');
  }

  requestClose(): void {
    if (this.busy()) return;
    if (this.hasDraft()) {
      this.confirmingDiscard.set(true);
      return;
    }
    this.forceClose();
  }

  discardAndClose(): void {
    this.confirmingDiscard.set(false);
    this.forceClose();
  }

  forceClose(): void {
    this.allowDismiss = true;
    this.closed.emit();
  }

  onDidDismiss(): void {
    if (this.context()) {
      this.closed.emit();
    }
    this.resetState();
  }

  async submit(event: Event): Promise<void> {
    event.preventDefault();
    const option = this.selectedOption();
    const cat = this.category();
    if (!option || !cat || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.duplicateNotice.set('');
    const version = ++this.submitVersion;
    const revision = this.session.revision();
    try {
      const trimmed = this.detail().trim();
      await this.api.submit({
        targetType: option.targetType,
        targetId: option.targetId,
        category: cat,
        detail: trimmed ? trimmed : null,
      });
      if (version !== this.submitVersion || revision !== this.session.revision()) return;
      this.submitted.set(true);
    } catch (err) {
      if (version !== this.submitVersion || revision !== this.session.revision()) return;
      const parsed = extractApiError(err);
      if (parsed.code === 'REPORT_ALREADY_SUBMITTED') {
        this.duplicateNotice.set('Ya denunciaste este contenido. Tu denuncia ya fue registrada.');
      } else {
        this.error.set(
          socialErrorMessage(err, 'No se pudo enviar. Tu selección y texto se conservan.'),
        );
      }
    } finally {
      if (version === this.submitVersion) this.busy.set(false);
    }
  }
}
