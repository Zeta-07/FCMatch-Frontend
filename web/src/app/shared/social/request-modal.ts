import {
  ChangeDetectionStrategy,
  Component,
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
  personAddOutline,
  timeOutline,
} from 'ionicons/icons';
import { FriendsApi } from '../../core/social/friends-api';
import { cancelRequestConfirm, rejectRequestConfirm } from '../../core/social/confirm-presets';
import {
  extractApiError,
  formatLocalDate,
  socialErrorMessage,
} from '../../core/social/social-error';
import { UiService } from '../../core/proto/ui';
import { Session } from '../../core/session/session';
import type { FriendRequestItem } from '../../core/api/types.gen';
import { SocialAvatar } from './social-avatar';

@Component({
  selector: 'fc-request-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonModal, IonButton, IonIcon, IonSpinner, RouterLink, SocialAvatar],
  template: `<ion-modal
    class="social-modal request-modal"
    [isOpen]="!!requestId()"
    (didDismiss)="onDidDismiss()"
  >
    <ng-template>
      <div
        class="social-modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="request-modal-title"
      >
        <header class="social-modal-header">
          <div class="social-modal-heading">
            <span class="social-modal-icon tone-primary" aria-hidden="true">
              <ion-icon [icon]="addIcon" />
            </span>
            <div>
              <h2 id="request-modal-title">Solicitud de amistad</h2>
              <p class="muted">Revisa el estado actual antes de responder.</p>
            </div>
          </div>
          <ion-button
            fill="clear"
            class="modal-close-btn"
            (click)="close()"
            aria-label="Cerrar detalle de solicitud"
            [disabled]="acting()"
          >
            <ion-icon slot="icon-only" [icon]="closeIcon" aria-hidden="true" />
          </ion-button>
        </header>

        <div class="social-modal-body">
          @if (loading()) {
            <div class="social-modal-loading" role="status">
              <ion-spinner name="crescent" />
              <p class="muted">Cargando solicitud…</p>
            </div>
          } @else if (notFound()) {
            <section class="request-state-panel" role="status">
              <span class="social-modal-icon tone-muted" aria-hidden="true">
                <ion-icon [icon]="closeCircleIcon" />
              </span>
              <h3>Solicitud no disponible</h3>
              <p class="muted">Puede haber sido cancelada o invalidada.</p>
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
          } @else if (item(); as req) {
            <div class="request-user-card">
              <fc-social-avatar
                [username]="req.counterpart.username"
                [avatarUrl]="req.counterpart.avatar?.url"
                [suppressed]="req.counterpart.avatarSuppressed"
              />
              <div class="social-copy">
                <h3>&#64;{{ req.counterpart.username }}</h3>
                <p class="search-public-id">ID {{ req.counterpart.publicNumber }}</p>
                @if (req.counterpart.leagueName) {
                  <p class="muted">{{ req.counterpart.leagueName }}</p>
                }
                <p class="muted request-date">Enviada el {{ formatDate(req.createdAt) }}</p>
              </div>
            </div>

            @if (error()) {
              <div class="social-inline-banner tone-danger" role="alert">
                <p>{{ error() }}</p>
              </div>
            }

            @switch (req.status) {
              @case ('pending') {
                @if (req.direction === 'received') {
                  <div class="social-modal-actions">
                    <ion-button
                      fill="outline"
                      [routerLink]="['/usuarios', req.counterpart.publicNumber]"
                      [queryParams]="{ origen: 'amigos' }"
                      (click)="close()"
                    >
                      Ver perfil
                    </ion-button>
                    <ion-button
                      fill="outline"
                      class="danger-action"
                      (click)="reject(req)"
                      [disabled]="acting()"
                    >
                      Rechazar
                    </ion-button>
                    <ion-button class="action" (click)="accept(req)" [disabled]="acting()">
                      {{ acting() ? 'Procesando…' : 'Aceptar' }}
                    </ion-button>
                  </div>
                } @else {
                  <p class="request-status-note muted" role="status">
                    <ion-icon [icon]="timeIcon" aria-hidden="true" />
                    Pendiente de respuesta.
                  </p>
                  <div class="social-modal-actions">
                    <ion-button
                      fill="outline"
                      [routerLink]="['/usuarios', req.counterpart.publicNumber]"
                      [queryParams]="{ origen: 'amigos' }"
                      (click)="close()"
                    >
                      Ver perfil
                    </ion-button>
                    <ion-button
                      fill="outline"
                      class="danger-action"
                      (click)="cancel(req)"
                      [disabled]="acting()"
                    >
                      Cancelar solicitud
                    </ion-button>
                  </div>
                }
              }
              @case ('accepted') {
                <section class="request-state-panel" role="status">
                  <span class="social-modal-icon tone-success" aria-hidden="true">
                    <ion-icon [icon]="checkIcon" />
                  </span>
                  <h3>Ahora son amigos</h3>
                  <p class="muted">
                    Ya puedes encontrar a &#64;{{ req.counterpart.username }} en Mis amigos.
                  </p>
                  <div class="social-modal-actions">
                    <ion-button
                      class="action"
                      [routerLink]="['/usuarios', req.counterpart.publicNumber]"
                      [queryParams]="{ origen: 'amigos' }"
                      (click)="close()"
                    >
                      Ver perfil
                    </ion-button>
                    <ion-button fill="clear" class="quiet-action" (click)="close()">
                      Cerrar
                    </ion-button>
                  </div>
                </section>
              }
              @case ('rejected') {
                <section class="request-state-panel" role="status">
                  <span class="social-modal-icon tone-muted" aria-hidden="true">
                    <ion-icon [icon]="closeCircleIcon" />
                  </span>
                  <h3>Solicitud rechazada</h3>
                  <p class="muted">No se envió aviso.</p>
                  <div class="social-modal-actions">
                    <ion-button fill="outline" (click)="close()">Cerrar</ion-button>
                  </div>
                </section>
              }
              @default {
                <section class="request-state-panel" role="status">
                  <span class="social-modal-icon tone-muted" aria-hidden="true">
                    <ion-icon [icon]="closeCircleIcon" />
                  </span>
                  <h3>Solicitud no disponible</h3>
                  <p class="muted">Puede haber sido cancelada o invalidada.</p>
                  <div class="social-modal-actions">
                    <ion-button fill="outline" (click)="close()">Cerrar</ion-button>
                  </div>
                </section>
              }
            }
          }
        </div>
      </div>
    </ng-template>
  </ion-modal>`,
})
export class RequestModal {
  readonly addIcon = personAddOutline;
  readonly closeIcon = closeOutline;
  readonly checkIcon = checkmarkCircleOutline;
  readonly closeCircleIcon = closeCircleOutline;
  readonly timeIcon = timeOutline;

  private readonly api = inject(FriendsApi);
  private readonly ui = inject(UiService);
  private readonly session = inject(Session);

  readonly requestId = input<string | null>(null);
  readonly closed = output<void>();
  readonly updated = output<FriendRequestItem>();

  readonly loading = signal(false);
  readonly acting = signal(false);
  readonly notFound = signal(false);
  readonly error = signal('');
  readonly item = signal<FriendRequestItem | null>(null);
  private fetchVersion = 0;

  constructor() {
    effect(() => {
      const id = this.requestId();
      if (!id) {
        this.reset();
        return;
      }
      void this.load(id);
    });
  }

  formatDate(iso: string): string {
    return formatLocalDate(iso);
  }

  private reset(): void {
    this.fetchVersion++;
    this.loading.set(false);
    this.acting.set(false);
    this.notFound.set(false);
    this.error.set('');
    this.item.set(null);
  }

  reload(): void {
    const id = this.requestId();
    if (id) void this.load(id);
  }

  private async load(id: string): Promise<void> {
    const version = ++this.fetchVersion;
    const revision = this.session.revision();
    this.loading.set(true);
    this.notFound.set(false);
    this.error.set('');
    this.item.set(null);
    try {
      const data = await this.api.getRequest(id);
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

  async accept(req: FriendRequestItem): Promise<void> {
    if (this.acting()) return;
    this.acting.set(true);
    this.error.set('');
    const revision = this.session.revision();
    try {
      const result = await this.api.acceptRequest(req.id);
      if (revision !== this.session.revision()) return;
      this.item.set(result);
      this.updated.emit(result);
      void this.ui.notify(`Ahora eres amigo de @${req.counterpart.username}.`, 'success');
    } catch (err) {
      if (revision !== this.session.revision()) return;
      this.error.set(socialErrorMessage(err));
    } finally {
      this.acting.set(false);
    }
  }

  async reject(req: FriendRequestItem): Promise<void> {
    if (this.acting()) return;
    const confirmed = await this.ui.confirm(rejectRequestConfirm(req.counterpart.username));
    if (!confirmed) return;
    this.acting.set(true);
    this.error.set('');
    const revision = this.session.revision();
    try {
      const result = await this.api.rejectRequest(req.id);
      if (revision !== this.session.revision()) return;
      this.item.set(result);
      this.updated.emit(result);
      void this.ui.notify('Solicitud rechazada.');
    } catch (err) {
      if (revision !== this.session.revision()) return;
      this.error.set(socialErrorMessage(err));
    } finally {
      this.acting.set(false);
    }
  }

  async cancel(req: FriendRequestItem): Promise<void> {
    if (this.acting()) return;
    const confirmed = await this.ui.confirm(cancelRequestConfirm(req.counterpart.username));
    if (!confirmed) return;
    this.acting.set(true);
    this.error.set('');
    const revision = this.session.revision();
    try {
      const result = await this.api.cancelRequest(req.id);
      if (revision !== this.session.revision()) return;
      this.item.set(result);
      this.updated.emit(result);
      void this.ui.notify('Solicitud cancelada.');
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
    if (this.requestId()) {
      this.closed.emit();
    }
    this.reset();
  }
}
