import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonModal } from '@ionic/angular/ion-modal';
import { helpCircleOutline, warningOutline } from 'ionicons/icons';
import { ConfirmOptions, ConfirmService, ConfirmTone } from '../../core/ui/confirm';

@Component({
  selector: 'fc-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonModal, IonButton, IonIcon],
  template: `<ion-modal
    class="confirm-modal"
    [isOpen]="!!service.dialog()"
    [backdropDismiss]="false"
    (didDismiss)="service.resolve(false)"
  >
    <ng-template>
      @if (service.dialog(); as dialog) {
        <div
          class="confirm-panel"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          aria-describedby="confirm-message"
        >
          <span class="confirm-icon" [class]="'tone-' + tone(dialog)">
            <ion-icon [icon]="dialog.icon ?? defaultIcon" aria-hidden="true" />
          </span>
          <div class="confirm-copy">
            <h2 id="confirm-title">{{ dialog.title }}</h2>
            <p id="confirm-message">{{ dialog.message }}</p>
            @if (dialog.details?.length) {
              <ul>
                @for (detail of dialog.details; track detail) {
                  <li>{{ detail }}</li>
                }
              </ul>
            }
            @if (dialog.irreversible) {
              <p class="confirm-warning">
                <ion-icon [icon]="warning" aria-hidden="true" />
                Esta acción no se puede deshacer.
              </p>
            }
          </div>
          <div class="confirm-actions">
            <ion-button fill="clear" class="quiet-action" (click)="service.resolve(false)">
              {{ dialog.cancelText ?? 'Volver' }}
            </ion-button>
            <ion-button [class]="confirmClass(dialog)" (click)="service.resolve(true)">
              {{ dialog.confirmText }}
            </ion-button>
          </div>
        </div>
      }
    </ng-template>
  </ion-modal>`,
  styles: `
    .confirm-modal {
      --width: min(calc(100% - 2rem), 26rem);
      --height: auto;
      --border-radius: 1.35rem;
      --background: var(--bg-elevated);
      --box-shadow: var(--arena-shadow);
      --backdrop-opacity: 0.72;
    }
    .confirm-panel {
      display: grid;
      justify-items: center;
      gap: 0.75rem;
      padding: 1.5rem 1.25rem 1.15rem;
      text-align: center;
    }
    .confirm-icon {
      --tone: var(--arena-action);
      display: grid;
      place-items: center;
      width: 3.4rem;
      height: 3.4rem;
      border-radius: 50%;
      background: color-mix(in srgb, var(--tone) 14%, var(--bg-transparent));
      color: color-mix(in srgb, var(--tone) 64%, var(--text-primary));
      font-size: 1.6rem;
    }
    .confirm-icon.tone-danger {
      --tone: var(--status-danger);
    }
    .confirm-icon.tone-warning {
      --tone: var(--status-warning);
    }
    .confirm-icon.tone-success {
      --tone: var(--status-success);
    }
    .confirm-copy {
      display: grid;
      gap: 0.4rem;
      justify-items: center;
    }
    h2 {
      margin: 0;
      font-family: var(--font-display);
      font-size: 1.5rem;
      font-style: italic;
      font-weight: 700;
      letter-spacing: -0.02em;
      line-height: 1.08;
    }
    p {
      margin: 0;
      color: var(--text-secondary);
      font-size: 0.88rem;
      line-height: 1.5;
    }
    ul {
      display: grid;
      gap: 0.35rem;
      width: 100%;
      margin: 0.45rem 0 0;
      padding: 0;
      list-style: none;
      text-align: left;
    }
    li {
      position: relative;
      padding-left: 1rem;
      color: var(--text-secondary);
      font-size: 0.8rem;
      line-height: 1.45;
    }
    li::before {
      position: absolute;
      top: 0.5rem;
      left: 0.15rem;
      width: 0.35rem;
      height: 0.35rem;
      border-radius: 50%;
      background: var(--arena-action);
      content: '';
    }
    .confirm-warning {
      display: flex;
      align-items: flex-start;
      gap: 0.4rem;
      margin-top: 0.5rem;
      padding: 0.55rem 0.65rem;
      border: 1px solid color-mix(in srgb, var(--status-danger) 35%, var(--border-subtle));
      border-radius: 0.75rem;
      background: color-mix(in srgb, var(--status-danger) 8%, var(--bg-transparent));
      color: color-mix(in srgb, var(--status-danger) 62%, var(--text-primary));
      font-size: 0.78rem;
      font-weight: 650;
      line-height: 1.4;
      text-align: left;
    }
    .confirm-warning ion-icon {
      flex: none;
      margin-top: 0.1rem;
      font-size: 1rem;
    }
    .confirm-actions {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr);
      gap: 0.5rem;
      width: 100%;
      margin-top: 0.35rem;
    }
    .confirm-actions ion-button {
      margin: 0;
      font-size: 0.82rem;
    }
    .danger-solid {
      --background: var(--danger-solid);
      --color: var(--color-on-danger);
    }
    .warning-solid {
      --background: var(--status-warning);
      --color: var(--color-on-primary);
    }
    .success-solid {
      --background: var(--status-success);
      --color: var(--color-on-primary);
    }
    @media (max-width: 360px) {
      .confirm-actions {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class ConfirmDialog {
  readonly service = inject(ConfirmService);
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
