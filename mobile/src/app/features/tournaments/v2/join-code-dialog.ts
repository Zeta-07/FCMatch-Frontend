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
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonInput } from '@ionic/angular/ion-input';
import { IonModal } from '@ionic/angular/ion-modal';
import { alertCircleOutline, keyOutline } from 'ionicons/icons';
import { validTournamentCode } from '../tournament-labels';

@Component({
  selector: 'fc-join-code-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonModal, IonInput, IonButton, IonIcon],
  template: `
    <ion-modal class="confirm-modal" [isOpen]="isOpen()" (didDismiss)="dismissed.emit()">
      <ng-template>
        <div
          class="confirm-panel"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="join-code-title"
          aria-describedby="join-code-message"
        >
          <span class="confirm-panel__icon">
            <ion-icon [icon]="key" aria-hidden="true" />
          </span>
          <div class="confirm-panel__copy">
            <h2 id="join-code-title" class="confirm-panel__title">Unirse por código</h2>
            <p id="join-code-message" class="confirm-panel__message">
              Escribe el código de 32 caracteres que te compartieron.
            </p>
          </div>
          <ion-input
            class="join-code-field"
            label="Código del torneo"
            labelPlacement="stacked"
            fill="outline"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            [value]="code()"
            [class.field-invalid]="!!error()"
            [attr.aria-invalid]="error() ? 'true' : null"
            [attr.aria-describedby]="error() ? 'join-code-help join-code-error' : 'join-code-help'"
            (ionInput)="onInput($event)"
          />
          <p id="join-code-help" class="field-help join-code-copy">
            32 caracteres: letras, números, guion o guion bajo.
          </p>
          @if (error()) {
            <p id="join-code-error" class="field-error join-code-copy" role="alert">
              <ion-icon [icon]="alert" aria-hidden="true" />{{ error() }}
            </p>
          }
          <div class="confirm-panel__actions">
            <ion-button fill="clear" class="quiet-action" (click)="dismissed.emit()">
              Cancelar
            </ion-button>
            <ion-button class="action" (click)="submit()">Consultar torneo</ion-button>
          </div>
        </div>
      </ng-template>
    </ion-modal>
  `,
  styles: `
    .join-code-field {
      width: 100%;
      text-align: start;
    }
    .join-code-copy {
      width: 100%;
      margin: 0;
      text-align: start;
    }
  `,
})
export class JoinCodeDialog {
  readonly isOpen = input(false);
  readonly dismissed = output<void>();
  readonly confirmed = output<string>();

  private readonly codeValue = signal('');
  private readonly submitted = signal(false);
  private wasOpen = false;

  readonly code = this.codeValue.asReadonly();
  readonly key = keyOutline;
  readonly alert = alertCircleOutline;

  readonly error = computed(() => {
    if (!this.submitted()) return '';
    return validTournamentCode(this.codeValue().trim())
      ? ''
      : 'Introduce un código válido de 32 caracteres.';
  });

  constructor() {
    effect(() => {
      const open = this.isOpen();
      if (open && !this.wasOpen) {
        this.codeValue.set('');
        this.submitted.set(false);
      }
      this.wasOpen = open;
    });
  }

  onInput(event: CustomEvent<{ value?: string | null }>): void {
    this.codeValue.set(event.detail?.value ?? '');
  }

  submit(): void {
    this.submitted.set(true);
    const value = this.codeValue().trim();
    if (!validTournamentCode(value)) return;
    this.confirmed.emit(value);
  }
}
