import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonModal } from '@ionic/angular/ion-modal';
import { helpCircleOutline, warningOutline } from 'ionicons/icons';
import { ConfirmOptions, ConfirmTone, UiService } from '../../core/proto/ui';

@Component({
  selector: 'fc-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonModal, IonButton, IonIcon],
  template: `<ion-modal
    class="confirm-modal"
    [isOpen]="!!ui.dialog()"
    [backdropDismiss]="false"
    (didDismiss)="ui.resolveConfirm(false)"
  >
    <ng-template>
      @if (ui.dialog(); as dialog) {
        <div
          class="confirm-panel"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          aria-describedby="confirm-message"
        >
          <span class="confirm-panel__icon" [class]="'tone-' + tone(dialog)">
            <ion-icon [icon]="dialog.icon ?? defaultIcon" aria-hidden="true" />
          </span>
          <div class="confirm-panel__copy">
            <h2 id="confirm-title" class="confirm-panel__title">{{ dialog.title }}</h2>
            <p id="confirm-message" class="confirm-panel__message">{{ dialog.message }}</p>
            @if (dialog.details?.length) {
              <ul class="confirm-panel__details">
                @for (detail of dialog.details; track detail) {
                  <li>{{ detail }}</li>
                }
              </ul>
            }
            @if (dialog.irreversible) {
              <p class="confirm-panel__warning">
                <ion-icon [icon]="warning" aria-hidden="true" />
                Esta acción no se puede deshacer.
              </p>
            }
          </div>
          <div class="confirm-panel__actions">
            <ion-button fill="clear" class="quiet-action" (click)="ui.resolveConfirm(false)">
              {{ dialog.cancelText ?? 'Volver' }}
            </ion-button>
            <ion-button [class]="confirmClass(dialog)" (click)="ui.resolveConfirm(true)">
              {{ dialog.confirmText }}
            </ion-button>
          </div>
        </div>
      }
    </ng-template>
  </ion-modal>`,
})
export class ConfirmDialog {
  readonly ui = inject(UiService);
  readonly defaultIcon = helpCircleOutline;
  readonly warning = warningOutline;

  tone(dialog: ConfirmOptions): ConfirmTone {
    return dialog.tone ?? 'primary';
  }

  confirmClass(dialog: ConfirmOptions): string {
    switch (this.tone(dialog)) {
      case 'danger':
        return 'danger-solid';
      case 'warning':
        return 'warning-solid';
      case 'success':
        return 'success-solid';
      default:
        return 'action';
    }
  }
}
