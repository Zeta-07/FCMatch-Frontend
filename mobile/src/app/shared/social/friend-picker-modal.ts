import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonModal } from '@ionic/angular/ion-modal';
import { IonSearchbar } from '@ionic/angular/ion-searchbar';
import { IonSkeletonText } from '@ionic/angular/ion-skeleton-text';
import {
  checkmarkCircleOutline,
  closeOutline,
  personAddOutline,
  timeOutline,
  warningOutline,
} from 'ionicons/icons';
import { InvitationsApi } from '../../core/social/invitations-api';
import { formatCooldownLabel, socialErrorMessage } from '../../core/social/social-error';
import { UiService } from '../../core/proto/ui';
import { Session } from '../../core/session/session';
import { Pager } from '../proto/pager';
import { SocialAvatar } from './social-avatar';
import type { EligibleFriendItem, TournamentInvitationItem } from '../../core/api/types.gen';

const PAGE_SIZE = 4;

@Component({
  selector: 'fc-friend-picker-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonModal, IonButton, IonIcon, IonSearchbar, IonSkeletonText, Pager, SocialAvatar],
  template: `<ion-modal
    class="social-modal friend-picker-modal"
    [isOpen]="!!tournamentId()"
    (didDismiss)="onDidDismiss()"
  >
    <ng-template>
      <div
        class="social-modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="friend-picker-title"
      >
        <header class="social-modal-header">
          <div class="social-modal-heading">
            <span class="social-modal-icon tone-primary" aria-hidden="true">
              <ion-icon [icon]="addIcon" />
            </span>
            <div>
              @if (tournamentName()) {
                <p class="context-label">{{ tournamentName() }}</p>
              }
              <h2 id="friend-picker-title">Invitar amigos</h2>
            </div>
          </div>
          <ion-button
            fill="clear"
            class="modal-close-btn"
            (click)="close()"
            aria-label="Cerrar selector de amigos"
          >
            <ion-icon slot="icon-only" [icon]="closeIcon" aria-hidden="true" />
          </ion-button>
        </header>

        <div class="friend-picker-top">
          <ion-searchbar
            placeholder="Buscar por usuario o ID"
            [value]="query()"
            [debounce]="200"
            (ionInput)="onSearch($event.detail.value)"
            (ionClear)="onSearch('')"
            aria-label="Buscar amigos para invitar"
          />

          @if (!tournamentOpen()) {
            <div class="social-inline-banner tone-info" role="status">
              <p>Solo pueden enviarse invitaciones personales mientras el torneo esté abierto.</p>
            </div>
          } @else if (tournamentFull()) {
            <div class="social-inline-banner tone-info" role="status">
              <p>El torneo está lleno. No se pueden enviar nuevas invitaciones.</p>
            </div>
          }

          @if (error()) {
            <div class="social-inline-banner tone-danger" role="alert">
              <ion-icon [icon]="warningIcon" aria-hidden="true" />
              <p>{{ error() }}</p>
            </div>
          }
        </div>

        <div class="friend-picker-scroll">
          @if (loading() && !items().length) {
            <ul class="social-list" aria-label="Cargando amigos elegibles" aria-busy="true">
              @for (slot of skeletonSlots; track slot) {
                <li class="social-row skeleton-row">
                  <ion-skeleton-text [animated]="true" class="skeleton-avatar" />
                  <div class="social-copy">
                    <ion-skeleton-text [animated]="true" class="skeleton-line wide" />
                    <ion-skeleton-text [animated]="true" class="skeleton-line short" />
                  </div>
                </li>
              }
            </ul>
          } @else if (!items().length) {
            <section class="request-state-panel" role="status">
              <h3>
                {{ query().trim() ? 'Sin coincidencias' : 'No tienes amigos para invitar' }}
              </h3>
              <p class="muted">
                {{
                  query().trim()
                    ? 'Prueba con otro nombre de usuario o ID público.'
                    : 'Agrega amigos desde la sección Amigos para enviarles invitaciones personales.'
                }}
              </p>
            </section>
          } @else {
            <ul class="social-list" aria-label="Amigos disponibles para invitar">
              @for (friend of items(); track friend.user.publicNumber) {
                <li class="social-row">
                  <div class="social-identity-static">
                    <fc-social-avatar
                      [username]="friend.user.username"
                      [avatarUrl]="friend.user.avatar?.url"
                      [suppressed]="friend.user.avatarSuppressed"
                    />
                    <div class="social-copy">
                      <span class="social-name">&#64;{{ friend.user.username }}</span>
                      <span class="search-public-id">ID {{ friend.user.publicNumber }}</span>
                      @if (friend.user.leagueName) {
                        <span class="social-meta">{{ friend.user.leagueName }}</span>
                      }
                    </div>
                  </div>

                  <div class="social-row-actions">
                    @switch (friend.state) {
                      @case ('eligible') {
                        <ion-button
                          class="accept-btn"
                          size="small"
                          (click)="invite(friend)"
                          [disabled]="busyId() === friend.user.publicNumber"
                        >
                          <ion-icon slot="start" [icon]="addIcon" aria-hidden="true" />
                          {{ busyId() === friend.user.publicNumber ? 'Enviando…' : 'Invitar' }}
                        </ion-button>
                      }
                      @case ('pending_invitation') {
                        <span class="row-state row-state--warning">Invitado</span>
                      }
                      @case ('already_member') {
                        <span class="row-state row-state--success">
                          <ion-icon [icon]="checkIcon" aria-hidden="true" />
                          Ya participa
                        </span>
                      }
                      @case ('cooldown') {
                        <span class="row-state row-state--muted">
                          <ion-icon [icon]="timeIcon" aria-hidden="true" />
                          {{ formatCooldown(friend.cooldownUntil) }}
                        </span>
                      }
                      @case ('tournament_full') {
                        <span class="row-state row-state--muted">Sin cupos</span>
                      }
                      @default {
                        <span class="row-state row-state--muted">Cerrado</span>
                      }
                    }
                  </div>
                </li>
              }
            </ul>
          }
        </div>

        @if (total() > pageSize) {
          <footer class="friend-picker-footer">
            <fc-pager
              [page]="page()"
              [total]="total()"
              [pageSize]="pageSize"
              label="amigos"
              (pageChange)="goToPage($event)"
            />
          </footer>
        }
      </div>
    </ng-template>
  </ion-modal>`,
})
export class FriendPickerModal {
  readonly pageSize = PAGE_SIZE;
  readonly skeletonSlots = [1, 2, 3];
  readonly addIcon = personAddOutline;
  readonly closeIcon = closeOutline;
  readonly checkIcon = checkmarkCircleOutline;
  readonly timeIcon = timeOutline;
  readonly warningIcon = warningOutline;

  private readonly api = inject(InvitationsApi);
  private readonly ui = inject(UiService);
  private readonly session = inject(Session);

  readonly tournamentId = input<string | null>(null);
  readonly tournamentName = input('');
  readonly closed = output<void>();
  readonly invited = output<TournamentInvitationItem>();

  readonly query = signal('');
  readonly page = signal(1);
  readonly total = signal(0);
  readonly tournamentFull = signal(false);
  readonly tournamentOpen = signal(true);
  readonly items = signal<EligibleFriendItem[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly busyId = signal('');
  private fetchVersion = 0;

  constructor() {
    effect(() => {
      const id = this.tournamentId();
      if (!id) {
        untracked(() => this.reset());
        return;
      }
      const q = this.query();
      const p = this.page();
      untracked(() => {
        void this.load(id, q, p);
      });
    });
  }

  formatCooldown(iso: string | null): string {
    return formatCooldownLabel(iso);
  }

  private reset(): void {
    this.fetchVersion++;
    this.query.set('');
    this.page.set(1);
    this.total.set(0);
    this.tournamentFull.set(false);
    this.tournamentOpen.set(true);
    this.items.set([]);
    this.loading.set(false);
    this.error.set('');
    this.busyId.set('');
  }

  onSearch(value: string | null | undefined): void {
    const next = value ?? '';
    if (next === this.query()) return;
    this.page.set(1);
    this.query.set(next);
  }

  goToPage(nextPage: number): void {
    this.page.set(nextPage);
  }

  private async load(tournamentId: string, query: string, page: number): Promise<void> {
    const version = ++this.fetchVersion;
    const revision = this.session.revision();
    this.loading.set(true);
    this.error.set('');
    try {
      const res = await this.api.listEligibleFriends(tournamentId, query, page, PAGE_SIZE);
      if (version !== this.fetchVersion || revision !== this.session.revision()) return;
      this.items.set(res.items);
      this.total.set(res.total);
      this.tournamentFull.set(res.tournamentFull);
      this.tournamentOpen.set(res.tournamentOpen);
    } catch (err) {
      if (version !== this.fetchVersion || revision !== this.session.revision()) return;
      this.error.set(socialErrorMessage(err));
    } finally {
      if (version === this.fetchVersion) this.loading.set(false);
    }
  }

  async invite(friend: EligibleFriendItem): Promise<void> {
    const tournamentId = this.tournamentId();
    if (!tournamentId || this.busyId()) return;
    this.busyId.set(friend.user.publicNumber);
    this.error.set('');
    const revision = this.session.revision();
    try {
      const created = await this.api.sendTournamentInvitation(
        tournamentId,
        friend.user.publicNumber,
      );
      if (revision !== this.session.revision()) return;
      this.items.update((list) =>
        list.map((entry) =>
          entry.user.publicNumber === friend.user.publicNumber
            ? { ...entry, state: 'pending_invitation' }
            : entry,
        ),
      );
      this.invited.emit(created);
      void this.ui.notify(`Invitación enviada a @${friend.user.username}.`, 'success');
    } catch (err) {
      if (revision !== this.session.revision()) return;
      this.error.set(socialErrorMessage(err));
      void this.load(tournamentId, this.query(), this.page());
    } finally {
      this.busyId.set('');
    }
  }

  close(): void {
    this.closed.emit();
  }

  onDidDismiss(): void {
    if (this.tournamentId()) {
      this.closed.emit();
    }
    this.reset();
  }
}
