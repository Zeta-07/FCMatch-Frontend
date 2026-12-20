import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  output,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonSegment } from '@ionic/angular/ion-segment';
import { IonSegmentButton } from '@ionic/angular/ion-segment-button';
import { IonSkeletonText } from '@ionic/angular/ion-skeleton-text';
import { mailOpenOutline } from 'ionicons/icons';
import { InvitationsApi } from '../../core/social/invitations-api';
import { socialErrorMessage } from '../../core/social/social-error';
import { Session } from '../../core/session/session';
import { Pager } from '../proto/pager';
import { InvitationModal, invitationFormatLabel, invitationPresentation } from './invitation-modal';
import type { TournamentInvitationItem } from '../../core/api/types.gen';

const PAGE_SIZE = 4;

type InboxFilter = 'pendientes' | 'historial';

function parseFilter(value: string | null): InboxFilter {
  return value === 'historial' ? 'historial' : 'pendientes';
}

function parsePage(value: string | null): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 ? n : 1;
}

@Component({
  selector: 'fc-invitations-inbox',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonButton,
    IonIcon,
    IonLabel,
    IonSegment,
    IonSegmentButton,
    IonSkeletonText,
    Pager,
    InvitationModal,
  ],
  template: `<section class="invitations-inbox">
    <ion-segment
      class="inner-segment invite-filter"
      [value]="filter()"
      (ionChange)="selectFilter($event.detail.value)"
      aria-label="Filtrar invitaciones recibidas"
    >
      <ion-segment-button value="pendientes">
        <ion-label>Pendientes ({{ pendingTotal() }})</ion-label>
      </ion-segment-button>
      <ion-segment-button value="historial">
        <ion-label>Historial</ion-label>
      </ion-segment-button>
    </ion-segment>

    @if (error()) {
      <section class="identity-card social-state-card" role="alert">
        <p>{{ error() }}</p>
        <ion-button fill="outline" (click)="reload()" [disabled]="loading()">Reintentar</ion-button>
      </section>
    } @else if (loading() && !items().length) {
      <ul class="social-list" aria-label="Cargando invitaciones" aria-busy="true">
        @for (slot of skeletonSlots; track slot) {
          <li class="social-row skeleton-row">
            <div class="social-copy">
              <ion-skeleton-text [animated]="true" class="skeleton-line wide" />
              <ion-skeleton-text [animated]="true" class="skeleton-line short" />
            </div>
          </li>
        }
      </ul>
    } @else if (!items().length) {
      <section class="identity-card empty-state" role="status">
        <ion-icon [icon]="mailIcon" aria-hidden="true" />
        <h2>
          {{
            filter() === 'pendientes'
              ? 'No tienes invitaciones pendientes'
              : 'Sin invitaciones en el historial'
          }}
        </h2>
        <p class="muted">
          {{
            filter() === 'pendientes'
              ? 'Cuando un organizador te invite a un torneo aparecerá aquí.'
              : 'Aquí verás invitaciones aceptadas, rechazadas, revocadas o cerradas.'
          }}
        </p>
      </section>
    } @else {
      <ul class="social-list" aria-label="Invitaciones recibidas">
        @for (inv of items(); track inv.id) {
          <li class="social-row invitation-card">
            <div class="social-copy invitation-card__body">
              <div class="invitation-card__head">
                <span class="social-name">{{ inv.tournamentName ?? 'Torneo' }}</span>
                <span [class]="'row-state row-state--' + presentationOf(inv).tone">
                  {{ presentationOf(inv).label }}
                </span>
              </div>
              <span class="social-meta">
                {{ formatLabel(inv.tournamentFormat) }} · Invitó &#64;{{ inv.inviter.username }}
                @if (inv.inviter.publicId !== inv.currentOrganizer.publicId) {
                  · Organiza &#64;{{ inv.currentOrganizer.username }}
                }
              </span>
              <span class="social-meta">
                @if (presentationOf(inv).isFull && inv.status === 'pending' && !inv.alreadyMember) {
                  Cupos: {{ inv.occupiedSlots }} / {{ inv.maxParticipants ?? '—' }} · Sigue
                  pendiente mientras el torneo siga abierto.
                } @else {
                  Cupos: {{ inv.occupiedSlots }} / {{ inv.maxParticipants ?? '—' }}
                }
              </span>
            </div>

            <div class="social-row-actions">
              <ion-button fill="outline" (click)="openDetail(inv.id)">Ver invitación</ion-button>
            </div>
          </li>
        }
      </ul>

      <fc-pager
        [page]="page()"
        [total]="total()"
        [pageSize]="pageSize"
        label="invitaciones"
        (pageChange)="goToPage($event)"
      />
    }

    @defer (when detailId()) {
      <fc-invitation-modal
        [invitationId]="detailId()"
        (updated)="onModalUpdated()"
        (closed)="closeDetail()"
      />
    }
  </section>`,
})
export class InvitationsInbox {
  readonly pageSize = PAGE_SIZE;
  readonly skeletonSlots = [1, 2, 3];
  readonly mailIcon = mailOpenOutline;

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(InvitationsApi);
  private readonly session = inject(Session);

  readonly changed = output<void>();

  private readonly params = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });
  readonly filter = computed<InboxFilter>(() => parseFilter(this.params().get('filtro')));
  readonly page = computed(() => parsePage(this.params().get('pagina')));
  readonly detailId = computed(() => this.params().get('detalle'));

  readonly items = signal<TournamentInvitationItem[]>([]);
  readonly total = signal(0);
  readonly pendingTotal = signal(0);
  readonly loading = signal(false);
  readonly error = signal('');
  private loadVersion = 0;

  constructor() {
    effect(() => {
      const f = this.filter();
      const p = this.page();
      this.session.revision();
      untracked(() => {
        void this.load(f, p);
      });
    });
  }

  presentationOf(inv: TournamentInvitationItem) {
    return invitationPresentation(inv);
  }

  formatLabel(format: TournamentInvitationItem['tournamentFormat']): string {
    return invitationFormatLabel(format);
  }

  selectFilter(value: string | number | undefined): void {
    const next = parseFilter(typeof value === 'string' ? value : null);
    if (next === this.filter() && this.page() === 1) return;
    const queryParams: Record<string, string> = { vista: 'invitaciones' };
    if (next === 'historial') queryParams['filtro'] = 'historial';
    const tree = this.router.createUrlTree(['/torneos'], { queryParams });
    void this.router.navigateByUrl(tree, { replaceUrl: true });
  }

  goToPage(nextPage: number): void {
    const queryParams: Record<string, string> = { vista: 'invitaciones' };
    if (this.filter() === 'historial') queryParams['filtro'] = 'historial';
    if (nextPage > 1) queryParams['pagina'] = String(nextPage);
    const tree = this.router.createUrlTree(['/torneos'], { queryParams });
    void this.router.navigateByUrl(tree, { replaceUrl: true });
  }

  openDetail(id: string): void {
    const queryParams: Record<string, string> = { vista: 'invitaciones', detalle: id };
    if (this.filter() === 'historial') queryParams['filtro'] = 'historial';
    if (this.page() > 1) queryParams['pagina'] = String(this.page());
    const tree = this.router.createUrlTree(['/torneos'], { queryParams });
    void this.router.navigateByUrl(tree, { replaceUrl: true });
  }

  closeDetail(): void {
    if (!this.detailId()) return;
    const queryParams: Record<string, string> = { vista: 'invitaciones' };
    if (this.filter() === 'historial') queryParams['filtro'] = 'historial';
    if (this.page() > 1) queryParams['pagina'] = String(this.page());
    const tree = this.router.createUrlTree(['/torneos'], { queryParams });
    void this.router.navigateByUrl(tree, { replaceUrl: true });
  }

  onModalUpdated(): void {
    void this.load(this.filter(), this.page());
    this.changed.emit();
  }

  reload(): void {
    void this.load(this.filter(), this.page());
  }

  private async load(filter: InboxFilter, page: number): Promise<void> {
    const version = ++this.loadVersion;
    const revision = this.session.revision();
    this.loading.set(true);
    this.error.set('');
    const apiStatus = filter === 'historial' ? 'history' : 'pending';
    try {
      const [primary, pendingCount] = await Promise.all([
        this.api.listMyInvitations(apiStatus, page, PAGE_SIZE),
        apiStatus === 'history'
          ? this.api.listMyInvitations('pending', 1, 1).catch(() => null)
          : Promise.resolve(null),
      ]);
      if (version !== this.loadVersion || revision !== this.session.revision()) return;
      if (apiStatus === 'pending') {
        this.pendingTotal.set(primary.total);
      } else if (pendingCount) {
        this.pendingTotal.set(pendingCount.total);
      }
      if (!primary.items.length && page > 1 && primary.total > 0) {
        this.goToPage(Math.max(1, Math.ceil(primary.total / PAGE_SIZE)));
        return;
      }
      this.items.set(primary.items);
      this.total.set(primary.total);
    } catch (err) {
      if (version !== this.loadVersion || revision !== this.session.revision()) return;
      this.error.set(socialErrorMessage(err));
    } finally {
      if (version === this.loadVersion) this.loading.set(false);
    }
  }
}
