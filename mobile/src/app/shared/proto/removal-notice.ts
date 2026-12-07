import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonContent } from '@ionic/angular/ion-content';
import { IonFooter } from '@ionic/angular/ion-footer';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonModal } from '@ionic/angular/ion-modal';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { closeOutline, eyeOutline, warningOutline } from 'ionicons/icons';
import type { TournamentRemovalDetail } from '../../core/api/types.gen';

@Component({
  selector: 'fc-removal-notice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    IonButton,
    IonButtons,
    IonContent,
    IonFooter,
    IonHeader,
    IonIcon,
    IonModal,
    IonTitle,
    IonToolbar,
  ],
  template: `
    <ion-modal [isOpen]="isOpen()" (didDismiss)="dismissed.emit()" class="removal-notice-modal">
      <ng-template>
        <ion-header class="app-header">
          <ion-toolbar class="app-toolbar">
            <ion-title>{{ title() }}</ion-title>
            <ion-buttons slot="end">
              <ion-button
                fill="clear"
                class="icon-button"
                (click)="dismissed.emit()"
                aria-label="Cerrar"
              >
                <ion-icon slot="icon-only" [icon]="close" aria-hidden="true" />
              </ion-button>
            </ion-buttons>
          </ion-toolbar>
        </ion-header>
        <ion-content>
          <div class="removal-notice-body">
            @if (tournamentName()) {
              <p class="removal-notice-tournament">{{ tournamentName() }}</p>
            }
            @if (loading()) {
              <p class="meta" role="status">Consultando el motivo registrado…</p>
            } @else if (error()) {
              <p class="field-error" role="alert">
                <ion-icon [icon]="warning" aria-hidden="true" />{{ error() }}
              </p>
            } @else if (detail(); as item) {
              <div class="removal-notice-reason">
                <span class="removal-notice-label">Motivo</span>
                <p>{{ reasonLabel(item.reason) }}</p>
              </div>
              <div class="removal-notice-explanation">
                <span class="removal-notice-label">Explicación registrada</span>
                @if (item.explanation) {
                  <blockquote>{{ item.explanation }}</blockquote>
                } @else {
                  <p class="meta">No se registró una explicación para esta baja.</p>
                }
              </div>
              <p class="meta">
                Registrada el {{ item.createdAt | date: 'dd/MM/y, HH:mm' }}. Solo tú y la
                organización autorizada pueden consultar este motivo.
              </p>
            }
          </div>
        </ion-content>
        <ion-footer class="removal-notice-footer">
          <ion-button fill="clear" class="quiet-action" (click)="dismissed.emit()">
            Cerrar
          </ion-button>
          <ion-button class="action" (click)="openTournament.emit()">
            <ion-icon slot="start" [icon]="eye" aria-hidden="true" />
            Ver torneo como espectador
          </ion-button>
        </ion-footer>
      </ng-template>
    </ion-modal>
  `,
  styles: `
    .removal-notice-body {
      display: grid;
      gap: 1rem;
      padding: 1rem;
    }
    .removal-notice-tournament {
      margin: 0;
      font-size: 1.05rem;
      font-weight: 700;
      color: var(--text-primary);
    }
    .removal-notice-reason,
    .removal-notice-explanation {
      display: grid;
      gap: 0.3rem;
      padding: 0.85rem;
      border: 1px solid var(--border-color);
      border-radius: 0.75rem;
      background: var(--bg-surface);
    }
    .removal-notice-label {
      color: var(--text-secondary);
      font-size: 0.78rem;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .removal-notice-reason p,
    .removal-notice-explanation blockquote {
      margin: 0;
      color: var(--text-primary);
    }
    .removal-notice-explanation blockquote {
      padding-left: 0.75rem;
      border-left: 3px solid var(--color-primary);
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .removal-notice-footer {
      --background: var(--bg-primary);
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 0.5rem;
      padding: 0.75rem 1rem calc(0.75rem + env(safe-area-inset-bottom));
    }
    @media (max-width: 420px) {
      .removal-notice-footer ion-button {
        flex: 1 1 10rem;
      }
    }
  `,
})
export class RemovalNotice {
  readonly isOpen = input(false);
  readonly tournamentName = input('');
  readonly detail = input<TournamentRemovalDetail | null>(null);
  readonly loading = input(false);
  readonly error = input('');
  readonly dismissed = output<void>();
  readonly openTournament = output<void>();

  readonly close = closeOutline;
  readonly eye = eyeOutline;
  readonly warning = warningOutline;

  readonly title = computed(() => {
    const reason = this.detail()?.reason;
    if (reason === 'expelled') return 'Expulsión del torneo';
    if (reason === 'withdrawn') return 'Retirada del torneo';
    if (reason === 'disqualified') return 'Descalificación del torneo';
    return 'Baja del torneo';
  });

  reasonLabel(reason: TournamentRemovalDetail['reason']): string {
    if (reason === 'expelled') return 'Expulsión';
    if (reason === 'withdrawn') return 'Retirada voluntaria';
    return 'Descalificación';
  }
}
