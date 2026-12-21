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
import { RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonModal } from '@ionic/angular/ion-modal';
import { IonSpinner } from '@ionic/angular/ion-spinner';
import {
  checkmarkCircleOutline,
  closeCircleOutline,
  closeOutline,
  mailOpenOutline,
  refreshOutline,
  warningOutline,
} from 'ionicons/icons';
import { InvitationsApi } from '../../core/social/invitations-api';
import { rejectInvitationConfirm } from '../../core/social/confirm-presets';
import {
  extractApiError,
  formatLocalDate,
  socialErrorMessage,
} from '../../core/social/social-error';
import { UiService } from '../../core/proto/ui';
import { Session } from '../../core/session/session';
import type { TournamentInvitationItem } from '../../core/api/types.gen';

export type InvitationPillTone = 'success' | 'warning' | 'danger' | 'locked' | 'muted';

export interface InvitationPresentation {
  readonly label: string;
  readonly tone: InvitationPillTone;
  readonly isFull: boolean;
  readonly isClosed: boolean;
}

const FORMAT_TEXT: Record<string, string> = {
  league: 'Liga',
  knockout: 'Eliminación directa',
  groups: 'Grupos + eliminación',
};

const TOURNAMENT_STATUS_TEXT: Record<string, string> = {
  draft: 'Borrador',
  open: 'Abierto',
  in_progress: 'En curso',
  finished: 'Finalizado',
  cancelled: 'Cancelado',
};

export function invitationFormatLabel(
  format: TournamentInvitationItem['tournamentFormat'],
): string {
  return format ? (FORMAT_TEXT[format] ?? format) : 'Torneo';
}

export function invitationTournamentStatusLabel(
  status: TournamentInvitationItem['tournamentStatus'],
): string {
  return TOURNAMENT_STATUS_TEXT[status] ?? status;
}

export function invitationPresentation(item: TournamentInvitationItem): InvitationPresentation {
  const isFull =
    item.maxParticipants !== null &&
    item.maxParticipants > 0 &&
    item.occupiedSlots >= item.maxParticipants;
  const isClosed = item.tournamentStatus !== 'open';
  if (item.status === 'accepted') {
    return { label: 'Aceptada', tone: 'success', isFull, isClosed };
  }
  if (item.status === 'rejected') {
    return { label: 'Rechazada', tone: 'danger', isFull, isClosed };
  }
  if (item.status === 'revoked') {
    return { label: 'Revocada', tone: 'muted', isFull, isClosed };
  }
  if (item.status === 'invalidated') {
    return { label: 'No disponible', tone: 'locked', isFull, isClosed };
  }
  if (isClosed) {
    return { label: 'Inscripciones cerradas', tone: 'locked', isFull, isClosed };
  }
  if (item.alreadyMember) {
    return { label: 'Ya participas', tone: 'success', isFull, isClosed };
  }
  if (isFull || !item.canAccept) {
    return { label: 'Sin cupos', tone: 'warning', isFull: true, isClosed };
  }
  return { label: 'Pendiente', tone: 'warning', isFull, isClosed };
}

@Component({
  selector: 'fc-invitation-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonModal, IonButton, IonIcon, IonSpinner, RouterLink],
  template: `<ion-modal
    class="social-modal invitation-modal"
    [isOpen]="!!invitationId()"
    (didDismiss)="onDidDismiss()"
  >
    <ng-template>
      <div
        class="social-modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="invitation-modal-title"
      >
        <header class="social-modal-header">
          <div class="social-modal-heading">
            <span class="social-modal-icon tone-primary" aria-hidden="true">
              <ion-icon [icon]="mailIcon" />
            </span>
            <div>
              <p class="context-label">Invitación a torneo</p>
              <h2 id="invitation-modal-title">
                {{ item()?.tournamentName ?? 'Invitación personal' }}
              </h2>
            </div>
          </div>
          <ion-button
            fill="clear"
            class="modal-close-btn"
            (click)="close()"
            aria-label="Cerrar invitación"
            [disabled]="acting()"
          >
            <ion-icon slot="icon-only" [icon]="closeIcon" aria-hidden="true" />
          </ion-button>
        </header>

        <div class="social-modal-body">
          @if (loading()) {
            <div class="social-modal-loading" role="status">
              <ion-spinner name="crescent" />
              <p class="muted">Cargando invitación…</p>
            </div>
          } @else if (notFound()) {
            <section class="request-state-panel" role="status">
              <span class="social-modal-icon tone-muted" aria-hidden="true">
                <ion-icon [icon]="closeCircleIcon" />
              </span>
              <h3>Invitación no disponible</h3>
              <p class="muted">Esta invitación ya no está disponible.</p>
              <div class="social-modal-actions">
                <ion-button fill="outline" (click)="close()">Cerrar</ion-button>
              </div>
            </section>
          } @else if (error() && !item()) {
            <section class="request-state-panel" role="alert">
              <p>{{ error() }}</p>
              <div class="social-modal-actions">
                <ion-button fill="outline" (click)="reload()">Reintentar</ion-button>
                <ion-button fill="clear" class="quiet-action" (click)="close()">Cerrar</ion-button>
              </div>
            </section>
          } @else if (item(); as inv) {
            <div class="invitation-meta-strip">
              <span [class]="'row-state row-state--' + presentation()!.tone">
                {{ presentation()!.label }}
              </span>
              <span class="muted">{{ formatLabel(inv.tournamentFormat) }}</span>
            </div>

            <dl class="facts-grid invitation-facts">
              <div>
                <dt>Invitó</dt>
                <dd>&#64;{{ inv.inviter.username }}</dd>
              </div>
              @if (isOrganizerView(inv)) {
                <div>
                  <dt>Invitado</dt>
                  <dd>&#64;{{ inv.invitee.username }}</dd>
                </div>
              }
              @if (wasTransferred(inv)) {
                <div>
                  <dt>Organiza</dt>
                  <dd>&#64;{{ inv.currentOrganizer.username }}</dd>
                </div>
              }
              <div>
                <dt>Cupos</dt>
                <dd>{{ inv.occupiedSlots }} / {{ inv.maxParticipants ?? '—' }}</dd>
              </div>
              <div>
                <dt>Torneo</dt>
                <dd>{{ statusLabel(inv.tournamentStatus) }}</dd>
              </div>
              <div>
                <dt>Recibida</dt>
                <dd>{{ formatDate(inv.createdAt) }}</dd>
              </div>
            </dl>

            @if (error()) {
              <div class="social-inline-banner tone-danger" role="alert">
                <ion-icon [icon]="warningIcon" aria-hidden="true" />
                <p>{{ error() }}</p>
              </div>
            }

            @if (inv.status === 'accepted') {
              <section class="request-state-panel" role="status">
                <span class="social-modal-icon tone-success" aria-hidden="true">
                  <ion-icon [icon]="checkIcon" />
                </span>
                <h3>Invitación aceptada</h3>
                <p class="muted">
                  {{
                    isOrganizerView(inv)
                      ? '@' +
                        inv.invitee.username +
                        ' aceptó la invitación y ya participa en el torneo.'
                      : acceptedOutcome() === 'already_member'
                        ? 'Ya participabas en este torneo; tu plaza no cambió.'
                        : 'Tu plaza en el torneo está confirmada.'
                  }}
                </p>
                <div class="social-modal-actions">
                  <ion-button
                    class="action"
                    [routerLink]="['/torneos', inv.tournamentId]"
                    (click)="close()"
                  >
                    Ver torneo
                  </ion-button>
                  <ion-button fill="clear" class="quiet-action" (click)="close()"
                    >Cerrar</ion-button
                  >
                </div>
              </section>
            } @else if (inv.status === 'rejected') {
              <section class="request-state-panel" role="status">
                <h3>Invitación rechazada</h3>
                <p class="muted">No se envió aviso a la organización.</p>
                <div class="social-modal-actions">
                  <ion-button fill="outline" (click)="close()">Cerrar</ion-button>
                </div>
              </section>
            } @else if (inv.status === 'revoked') {
              <section class="request-state-panel" role="status">
                <h3>Invitación revocada</h3>
                <p class="muted">La organización retiró esta invitación.</p>
                <div class="social-modal-actions">
                  <ion-button fill="outline" (click)="close()">Cerrar</ion-button>
                </div>
              </section>
            } @else if (inv.status === 'invalidated') {
              <section class="request-state-panel" role="status">
                <h3>Invitación no disponible</h3>
                <p class="muted">Esta invitación ya no está disponible.</p>
                <div class="social-modal-actions">
                  <ion-button fill="outline" (click)="close()">Cerrar</ion-button>
                </div>
              </section>
            } @else if (presentation()!.isClosed) {
              <div class="social-inline-banner tone-info" role="status">
                <p>Las inscripciones de este torneo ya no están abiertas.</p>
              </div>
              <div class="social-modal-actions">
                <ion-button
                  fill="outline"
                  [routerLink]="['/torneos', inv.tournamentId]"
                  (click)="close()"
                >
                  Ver torneo
                </ion-button>
                <ion-button fill="clear" class="quiet-action" (click)="close()">Cerrar</ion-button>
              </div>
            } @else if (inv.alreadyMember) {
              <div class="social-inline-banner tone-info" role="status">
                <p>Ya participas en este torneo. Aceptar no duplica tu plaza.</p>
              </div>
              <div class="social-modal-actions">
                <ion-button
                  fill="outline"
                  [routerLink]="['/torneos', inv.tournamentId]"
                  (click)="close()"
                >
                  Ver torneo
                </ion-button>
                <ion-button
                  fill="outline"
                  class="danger-action"
                  (click)="reject(inv)"
                  [disabled]="acting()"
                >
                  Rechazar
                </ion-button>
                <ion-button class="action" (click)="accept(inv)" [disabled]="acting()">
                  {{ acting() ? 'Procesando…' : 'Aceptar invitación' }}
                </ion-button>
              </div>
            } @else if (presentation()!.isFull) {
              <div class="social-inline-banner tone-info" role="status">
                <p>
                  Sin cupos por ahora. La invitación sigue pendiente mientras el torneo siga
                  abierto.
                </p>
              </div>
              <div class="social-modal-actions">
                <ion-button
                  fill="outline"
                  [routerLink]="['/torneos', inv.tournamentId]"
                  (click)="close()"
                >
                  Ver torneo
                </ion-button>
                <ion-button
                  fill="outline"
                  class="danger-action"
                  (click)="reject(inv)"
                  [disabled]="acting()"
                >
                  Rechazar
                </ion-button>
                <ion-button fill="outline" (click)="reload()" [disabled]="loading() || acting()">
                  <ion-icon slot="start" [icon]="refreshIcon" aria-hidden="true" />
                  Actualizar
                </ion-button>
              </div>
            } @else {
              <div class="social-modal-actions">
                <ion-button
                  fill="outline"
                  [routerLink]="['/torneos', inv.tournamentId]"
                  (click)="close()"
                >
                  Ver torneo
                </ion-button>
                <ion-button
                  fill="outline"
                  class="danger-action"
                  (click)="reject(inv)"
                  [disabled]="acting()"
                >
                  Rechazar
                </ion-button>
                <ion-button class="action" (click)="accept(inv)" [disabled]="acting()">
                  {{ acting() ? 'Procesando…' : 'Aceptar' }}
                </ion-button>
              </div>
            }
          }
        </div>
      </div>
    </ng-template>
  </ion-modal>`,
})
export class InvitationModal {
  readonly mailIcon = mailOpenOutline;
  readonly closeIcon = closeOutline;
  readonly checkIcon = checkmarkCircleOutline;
  readonly closeCircleIcon = closeCircleOutline;
  readonly warningIcon = warningOutline;
  readonly refreshIcon = refreshOutline;

  private readonly api = inject(InvitationsApi);
  private readonly ui = inject(UiService);
  private readonly session = inject(Session);

  readonly invitationId = input<string | null>(null);
  readonly closed = output<void>();
  readonly updated = output<TournamentInvitationItem>();

  readonly loading = signal(false);
  readonly acting = signal(false);
  readonly notFound = signal(false);
  readonly error = signal('');
  readonly item = signal<TournamentInvitationItem | null>(null);
  readonly acceptedOutcome = signal<'joined' | 'already_member' | null>(null);
  private fetchVersion = 0;

  readonly presentation = computed(() => {
    const inv = this.item();
    return inv ? invitationPresentation(inv) : null;
  });

  constructor() {
    effect(() => {
      const id = this.invitationId();
      if (!id) {
        this.reset();
        return;
      }
      void this.load(id);
    });
  }

  formatLabel(format: TournamentInvitationItem['tournamentFormat']): string {
    return invitationFormatLabel(format);
  }

  statusLabel(status: TournamentInvitationItem['tournamentStatus']): string {
    return invitationTournamentStatusLabel(status);
  }

  formatDate(iso: string): string {
    return formatLocalDate(iso);
  }

  wasTransferred(inv: TournamentInvitationItem): boolean {
    return inv.inviter.publicId !== inv.currentOrganizer.publicId;
  }

  isOrganizerView(inv: TournamentInvitationItem): boolean {
    const me = this.session.profile()?.profile.publicNumber;
    return Boolean(me && inv.invitee.publicNumber !== me);
  }

  private reset(): void {
    this.fetchVersion++;
    this.loading.set(false);
    this.acting.set(false);
    this.notFound.set(false);
    this.error.set('');
    this.item.set(null);
    this.acceptedOutcome.set(null);
  }

  reload(): void {
    const id = this.invitationId();
    if (id) void this.load(id);
  }

  private async load(id: string): Promise<void> {
    const version = ++this.fetchVersion;
    const revision = this.session.revision();
    this.loading.set(true);
    this.notFound.set(false);
    this.error.set('');
    try {
      const data = await this.api.getMyInvitation(id);
      if (version !== this.fetchVersion || revision !== this.session.revision()) return;
      this.item.set(data);
    } catch (err) {
      if (version !== this.fetchVersion || revision !== this.session.revision()) return;
      const parsed = extractApiError(err);
      if (parsed.status === 404) {
        this.notFound.set(true);
      } else {
        this.error.set(socialErrorMessage(err));
      }
    } finally {
      if (version === this.fetchVersion) this.loading.set(false);
    }
  }

  async accept(inv: TournamentInvitationItem): Promise<void> {
    if (this.acting()) return;
    this.acting.set(true);
    this.error.set('');
    const revision = this.session.revision();
    try {
      const result = await this.api.acceptInvitation(inv.id);
      if (revision !== this.session.revision()) return;
      this.acceptedOutcome.set(result.outcome);
      this.item.set(result.invitation);
      this.updated.emit(result.invitation);
      void this.ui.notify(
        result.outcome === 'already_member'
          ? 'Invitación aceptada. Ya participabas en el torneo.'
          : `Te uniste a ${inv.tournamentName ?? 'el torneo'}.`,
        'success',
      );
    } catch (err) {
      if (revision !== this.session.revision()) return;
      const parsed = extractApiError(err);
      this.error.set(socialErrorMessage(err));
      if (parsed.status === 409) {
        this.acting.set(false);
        await this.load(inv.id);
        return;
      }
    } finally {
      this.acting.set(false);
    }
  }

  async reject(inv: TournamentInvitationItem): Promise<void> {
    if (this.acting()) return;
    const confirmed = await this.ui.confirm(
      rejectInvitationConfirm(inv.tournamentName ?? 'este torneo'),
    );
    if (!confirmed) return;
    this.acting.set(true);
    this.error.set('');
    const revision = this.session.revision();
    try {
      const result = await this.api.rejectInvitation(inv.id);
      if (revision !== this.session.revision()) return;
      this.item.set(result);
      this.updated.emit(result);
      void this.ui.notify('Invitación rechazada.');
    } catch (err) {
      if (revision !== this.session.revision()) return;
      this.error.set(socialErrorMessage(err));
    } finally {
      this.acting.set(false);
    }
  }

  close(): void {
    if (this.acting()) return;
    this.closed.emit();
  }

  onDidDismiss(): void {
    if (this.invitationId()) {
      this.closed.emit();
    }
    this.reset();
  }
}
