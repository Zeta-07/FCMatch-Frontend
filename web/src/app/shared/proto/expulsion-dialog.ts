import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonContent } from '@ionic/angular/ion-content';
import { IonFooter } from '@ionic/angular/ion-footer';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonModal } from '@ionic/angular/ion-modal';
import { IonTextarea } from '@ionic/angular/ion-textarea';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { alertCircleOutline, closeOutline, trashOutline, warningOutline } from 'ionicons/icons';
import type { TournamentFormat, TournamentStatus } from '../../core/proto/models';

export function normalizeExpulsionExplanation(value: string): string {
  return value
    .replace(/\p{Cc}/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

@Component({
  selector: 'fc-expulsion-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonButton,
    IonButtons,
    IonContent,
    IonFooter,
    IonHeader,
    IonIcon,
    IonModal,
    IonTextarea,
    IonTitle,
    IonToolbar,
  ],
  template: `
    <ion-modal [isOpen]="isOpen()" (didDismiss)="dismissed.emit()" class="expulsion-modal">
      <ng-template>
        <ion-header class="app-header">
          <ion-toolbar class="app-toolbar">
            <ion-title>Expulsar a {{ targetName() }}</ion-title>
            <ion-buttons slot="end">
              <ion-button
                fill="clear"
                class="icon-button"
                (click)="dismissed.emit()"
                [disabled]="busy()"
                aria-label="Cerrar"
              >
                <ion-icon slot="icon-only" [icon]="close" aria-hidden="true" />
              </ion-button>
            </ion-buttons>
          </ion-toolbar>
        </ion-header>
        <ion-content>
          <div class="expulsion-body">
            <div class="expulsion-context">
              <p class="expulsion-label">Expulsión del torneo</p>
              <p class="meta">{{ consequences() }}</p>
            </div>

            <div class="expulsion-warning" role="note">
              <ion-icon [icon]="warning" aria-hidden="true" />
              <div>
                <strong>Esta acción no se puede deshacer.</strong>
                <span
                  >El jugador no podrá volver a inscribirse en este torneo y la decisión queda
                  registrada.</span
                >
              </div>
            </div>

            <div class="expulsion-field">
              <div class="expulsion-field__label">
                <label for="expulsion-explanation">Explicación obligatoria *</label>
                <span class="expulsion-counter" aria-live="polite">{{ characters() }}/500</span>
              </div>
              <ion-textarea
                id="expulsion-explanation"
                fill="outline"
                [autoGrow]="true"
                maxlength="500"
                placeholder="Describe el motivo concreto de la expulsión."
                aria-label="Explicación de la expulsión"
                [value]="text()"
                [class.field-invalid]="error()"
                [attr.aria-invalid]="error() ? 'true' : null"
                [attr.aria-describedby]="
                  error() ? 'expulsion-help expulsion-error' : 'expulsion-help'
                "
                (ionInput)="onInput($event)"
              />
              <p id="expulsion-help" class="field-help">
                Entre 1 y 500 caracteres. La explicación solo podrá consultarla el jugador afectado
                y la organización autorizada.
              </p>
              @if (error()) {
                <p id="expulsion-error" class="field-error" role="alert">
                  <ion-icon [icon]="alert" aria-hidden="true" />{{ error() }}
                </p>
              }
            </div>
          </div>
        </ion-content>
        <ion-footer class="expulsion-footer">
          <ion-button
            fill="clear"
            class="quiet-action"
            (click)="dismissed.emit()"
            [disabled]="busy()"
          >
            Volver
          </ion-button>
          <ion-button class="danger-solid expulsion-confirm" [disabled]="busy()" (click)="submit()">
            <ion-icon slot="start" [icon]="trash" aria-hidden="true" />
            {{ busy() ? 'Expulsando…' : 'Expulsar del torneo' }}
          </ion-button>
        </ion-footer>
      </ng-template>
    </ion-modal>
  `,
  styles: `
    .expulsion-body {
      display: grid;
      gap: 1rem;
      padding: 1rem;
    }
    .expulsion-label {
      margin: 0 0 0.25rem;
      color: var(--status-danger);
      font-weight: 700;
    }
    .expulsion-warning {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 0.65rem;
      padding: 0.85rem;
      border: 1px solid var(--status-danger);
      border-radius: 0.75rem;
      background: color-mix(in srgb, var(--status-danger) 12%, var(--bg-surface));
    }
    .expulsion-warning ion-icon {
      color: var(--status-danger);
      font-size: 1.35rem;
    }
    .expulsion-warning strong,
    .expulsion-warning span {
      display: block;
    }
    .expulsion-warning span {
      color: var(--text-secondary);
      font-size: 0.9rem;
    }
    .expulsion-field {
      display: grid;
      gap: 0.4rem;
    }
    .expulsion-field__label {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 0.75rem;
    }
    .expulsion-field__label label {
      font-weight: 700;
    }
    .expulsion-counter {
      color: var(--text-secondary);
      font-variant-numeric: tabular-nums;
      font-size: 0.85rem;
    }
    .expulsion-footer {
      --background: var(--bg-primary);
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 0.5rem;
      padding: 0.75rem 1rem calc(0.75rem + env(safe-area-inset-bottom));
    }
    .expulsion-confirm {
      max-width: 100%;
    }
    @media (max-width: 420px) {
      .expulsion-footer ion-button {
        flex: 1 1 10rem;
      }
    }
  `,
})
export class ExpulsionDialog {
  readonly isOpen = input(false);
  readonly targetName = input('jugador');
  readonly tournamentStatus = input<TournamentStatus>('open');
  readonly format = input<TournamentFormat | null>(null);
  readonly busy = input(false);
  readonly dismissed = output<void>();
  readonly confirmed = output<string>();

  private readonly textValue = signal('');
  private readonly submitted = signal(false);
  private wasOpen = false;
  readonly text = this.textValue.asReadonly();
  readonly alert = alertCircleOutline;
  readonly close = closeOutline;
  readonly trash = trashOutline;
  readonly warning = warningOutline;

  readonly characters = computed(() => normalizeExpulsionExplanation(this.textValue()).length);

  readonly error = computed(() => {
    if (!this.submitted()) return '';
    const value = normalizeExpulsionExplanation(this.textValue());
    if (!value) return 'Escribe una explicación para continuar.';
    if (value.length > 500) return 'La explicación admite como máximo 500 caracteres.';
    return '';
  });

  readonly consequences = computed(() => {
    const status = this.tournamentStatus();
    if (status === 'draft' || status === 'open') {
      return 'Se liberará su cupo. Todavía no hay partidos en curso que cancelar.';
    }
    if (this.format() === 'knockout') {
      return 'Se conservan los resultados confirmados. En los cruces pendientes, el rival avanzará por W.O.; no se crearán marcadores ficticios.';
    }
    return 'Se conservan los resultados confirmados, pero dejarán de contar para la tabla. Los partidos pendientes se cancelarán; no se crearán marcadores ficticios.';
  });

  constructor() {
    effect(() => {
      const open = this.isOpen();
      if (open && !this.wasOpen) {
        this.textValue.set('');
        this.submitted.set(false);
      }
      this.wasOpen = open;
    });
  }

  onInput(event: CustomEvent<{ value?: string | null }>): void {
    this.textValue.set(event.detail?.value ?? '');
  }

  submit(): void {
    this.submitted.set(true);
    const value = normalizeExpulsionExplanation(this.textValue());
    if (!value || value.length > 500) return;
    this.confirmed.emit(value);
  }
}
