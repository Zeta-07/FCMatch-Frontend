import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonModal } from '@ionic/angular/ion-modal';
import { closeOutline, eyeOutline, warningOutline } from 'ionicons/icons';
import type { Notification, TournamentRemovalNotice } from '../../core/api/types.gen';

@Component({
  selector: 'fc-removal-notice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, IonButton, IonIcon, IonModal],
  template: `
    <ion-modal [isOpen]="isOpen()" (didDismiss)="dismissed.emit()" class="removal-notice-modal">
      <ng-template>
        <section class="removal-notice-panel" aria-labelledby="removal-notice-title">
          <header class="removal-notice-header">
            <h2 id="removal-notice-title">{{ title() }}</h2>
            <ion-button
              fill="clear"
              class="icon-button"
              (click)="dismissed.emit()"
              aria-label="Cerrar"
            >
              <ion-icon slot="icon-only" [icon]="close" aria-hidden="true" />
            </ion-button>
          </header>
          <div class="removal-notice-body">
            @if (tournamentName()) {
              <p class="removal-notice-tournament">{{ tournamentName() }}</p>
            }
            @if (loading()) {
              <p class="meta" role="status">Consultando la baja registrada…</p>
            } @else if (error()) {
              <p class="field-error" role="alert">
                <ion-icon [icon]="warning" aria-hidden="true" />{{ error() }}
              </p>
            } @else if (detail(); as item) {
              <div class="removal-notice-reason">
                <span class="removal-notice-label">Tipo de baja</span>
                <p>{{ reasonLabel(item.reason) }}</p>
                <p class="meta">{{ description() }}</p>
              </div>
              @if (item.explanation) {
                <div class="removal-notice-explanation">
                  <span class="removal-notice-label">Explicación registrada</span>
                  <blockquote>{{ item.explanation }}</blockquote>
                </div>
                <p class="meta">
                  Solo el jugador afectado y la organización autorizada pueden consultar esta
                  explicación.
                </p>
              }
              <p class="meta">Registrada el {{ item.createdAt | date: 'dd/MM/y, HH:mm' }}.</p>
            }
          </div>
          <footer class="removal-notice-footer">
            <ion-button fill="clear" class="quiet-action" (click)="dismissed.emit()">
              Cerrar
            </ion-button>
            <ion-button class="action" (click)="openTournament.emit()">
              <ion-icon slot="start" [icon]="eye" aria-hidden="true" />
              Ver torneo
            </ion-button>
          </footer>
        </section>
      </ng-template>
    </ion-modal>
  `,
  styles: `
    .removal-notice-panel {
      background: var(--bg-primary);
      max-height: calc(100dvh - 2rem);
      overflow-y: auto;
      overscroll-behavior: contain;
      overflow-wrap: anywhere;
    }
    .removal-notice-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      padding: 0.75rem 1rem;
      border-bottom: 1px solid var(--border-subtle);
    }
    .removal-notice-header h2 {
      margin: 0;
      font-size: 1rem;
      line-height: 1.35;
    }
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
      max-height: none;
      overflow: visible;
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
  readonly detail = input<TournamentRemovalNotice | null>(null);
  readonly notificationType = input<Notification['type']>('participation_ended');
  readonly loading = input(false);
  readonly error = input('');
  readonly dismissed = output<void>();
  readonly openTournament = output<void>();

  readonly close = closeOutline;
  readonly eye = eyeOutline;
  readonly warning = warningOutline;

  readonly title = computed(() => {
    const reason = this.reason();
    if (reason === 'expelled') return 'Expulsión del torneo';
    if (reason === 'withdrawn') return 'Retirada del torneo';
    if (reason === 'disqualified') return 'Descalificación del torneo';
    return 'Baja del torneo';
  });

  readonly reason = computed(
    () =>
      this.detail()?.reason ??
      (this.notificationType() === 'participation_withdrawn'
        ? 'withdrawn'
        : this.notificationType() === 'participation_expelled'
          ? 'expelled'
          : this.notificationType() === 'participation_disqualified'
            ? 'disqualified'
            : null),
  );
  readonly description = computed(() => {
    const self = this.detail()?.audience === 'self';
    if (this.reason() === 'withdrawn')
      return self
        ? 'Te retiraste voluntariamente como jugador.'
        : 'Un participante se retiró voluntariamente del torneo.';
    if (this.reason() === 'expelled')
      return self
        ? 'Tu participación terminó por expulsión.'
        : 'Un participante fue expulsado del torneo.';
    return self
      ? 'Tu participación terminó por descalificación.'
      : 'Un participante fue descalificado del torneo.';
  });

  reasonLabel(reason: TournamentRemovalNotice['reason']): string {
    if (reason === 'expelled') return 'Expulsión';
    if (reason === 'withdrawn') return 'Retirada voluntaria';
    return 'Descalificación';
  }
}
