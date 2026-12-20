import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import type { OnDestroy } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonContent } from '@ionic/angular/ion-content';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonSegment } from '@ionic/angular/ion-segment';
import { IonSegmentButton } from '@ionic/angular/ion-segment-button';
import {
  arrowBackOutline,
  chevronForwardOutline,
  flagOutline,
  mailOpenOutline,
} from 'ionicons/icons';
import { FORMAT_LABELS, Tournament } from '../../../core/proto/models';
import { PrototypeStore, type TournamentVM } from '../../../core/tournaments/tournaments-store';
import { InvitationsApi } from '../../../core/social/invitations-api';
import { Session } from '../../../core/session/session';
import { InvitationsInbox } from '../../../shared/social/invitations-inbox';
import {
  championOf,
  matchProgress,
  missingPlayersLabel,
  playerName,
  playersLabel,
  tournamentTone,
} from '../../../core/proto/selectors';
import { Emblem } from '../../../shared/proto/emblem';
import { Pager } from '../../../shared/proto/pager';
import { StatusPill } from '../../../shared/proto/status-pill';
import { PollingSession } from '../../../core/sync/polling';
import { BrandHeader } from '../../../shared/design/brand-header';
import { JoinCodeDialog } from './join-code-dialog';

type Filter = 'all' | 'live' | 'open' | 'draft' | 'history';

@Component({
  selector: 'app-tournament-list-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonContent,
    IonButton,
    IonIcon,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    BrandHeader,
    Emblem,
    StatusPill,
    Pager,
    JoinCodeDialog,
    InvitationsInbox,
  ],
  host: { class: 'app-page' },
  template: `<fc-brand-header />

    <ion-content>
      <div class="page-body">
        <header class="page-head list-head">
          <div>
            <h1 class="page-title">
              {{ showInvitations() ? 'Invitaciones recibidas' : 'Tus torneos' }}
            </h1>
            <p class="meta">
              {{
                showInvitations()
                  ? 'Acepta o rechaza tus invitaciones personales.'
                  : store.tournaments().length + ' torneos'
              }}
            </p>
          </div>
          <div class="page-actions">
            @if (showInvitations()) {
              <ion-button fill="outline" class="outline-action" (click)="openTournamentsView()">
                <ion-icon slot="start" [icon]="backIcon" aria-hidden="true" />
                Volver a Torneos
              </ion-button>
            } @else {
              <ion-button fill="outline" class="outline-action" (click)="openInvitationsView()">
                <ion-icon slot="start" [icon]="mailIcon" aria-hidden="true" />
                Invitaciones
                @if (pendingInvitations() > 0) {
                  <span class="button-count">{{ pendingInvitations() }}</span>
                }
              </ion-button>
              <ion-button fill="outline" class="outline-action" (click)="showJoinCode()">
                Unirse por código
              </ion-button>
              <ion-button class="action page-create" (click)="create()">+ Crear torneo</ion-button>
            }
          </div>
        </header>

        @if (showInvitations()) {
          @defer (when showInvitations()) {
            <fc-invitations-inbox (changed)="onInvitationsChanged()" />
          }
        } @else {
          <ion-segment
            class="filter-segment"
            [value]="filter()"
            (ionChange)="changeFilter($event)"
            aria-label="Filtrar torneos"
          >
            <ion-segment-button value="all"><ion-label>Todos</ion-label></ion-segment-button>
            <ion-segment-button value="live"><ion-label>En curso</ion-label></ion-segment-button>
            <ion-segment-button value="open"><ion-label>Abiertos</ion-label></ion-segment-button>
            <ion-segment-button value="draft"><ion-label>Borrador</ion-label></ion-segment-button>
            <ion-segment-button value="history"
              ><ion-label>Historial</ion-label></ion-segment-button
            >
          </ion-segment>

          @if (store.error()) {
            <div class="empty-state" role="alert">
              <ion-icon [icon]="flag" aria-hidden="true" />
              <p>{{ store.error() }}</p>
            </div>
          }
          <div class="tournament-list" [attr.aria-busy]="store.loading()">
            @for (tournament of visible(); track tournament.id) {
              <button
                type="button"
                class="tournament-card"
                (click)="open(tournament)"
                [attr.aria-label]="'Abrir ' + tournament.name"
              >
                <fc-emblem [badge]="tournament.badge" size="sm" />
                <span class="tournament-card__body">
                  <span class="tournament-card__head">
                    <span class="tournament-card__name">{{ tournament.name }}</span>
                  </span>
                  <span class="tournament-card__meta">
                    {{ formatLabel(tournament) }} · {{ playerCount(tournament.participantCount) }}
                  </span>
                  <span class="tournament-card__note">
                    <fc-status
                      [tone]="tone(tournament)"
                      [label]="store.statusLabel(tournament.status)"
                    />
                    <span class="tournament-card__note-text">{{ note(tournament) }}</span>
                  </span>
                  @if (tournament.status === 'in_progress') {
                    <span
                      class="progress"
                      role="progressbar"
                      [attr.aria-label]="'Partidos confirmados de ' + tournament.name"
                      [attr.aria-valuenow]="progressOf(tournament).confirmed"
                      [attr.aria-valuemin]="0"
                      [attr.aria-valuemax]="progressOf(tournament).total"
                    >
                      <span [style.width.%]="progressPercent(tournament)"></span>
                    </span>
                  }
                </span>
                <ion-icon class="tournament-card__chevron" [icon]="chevron" aria-hidden="true" />
              </button>
            } @empty {
              <div class="empty-state">
                <ion-icon [icon]="flag" aria-hidden="true" />
                <p>No hay torneos con este filtro.</p>
              </div>
            }
          </div>

          <fc-pager
            [page]="page()"
            [total]="filtered().length"
            label="torneos"
            (pageChange)="page.set($event)"
          />
        }
      </div>
    </ion-content>

    <fc-join-code-dialog
      [isOpen]="joinOpen()"
      (dismissed)="hideJoinCode()"
      (confirmed)="openJoin($event)"
    />`,
  styles: `
    .list-head {
      flex-wrap: wrap;
    }
    .page-actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 0.5rem;
    }
    @media (max-width: 480px) {
      .page-actions {
        width: 100%;
      }
      .page-actions ion-button {
        flex: 1 1 9rem;
      }
    }
  `,
})
export class TournamentListPage implements OnDestroy {
  readonly store = inject(PrototypeStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly invitationsApi = inject(InvitationsApi);
  private readonly session = inject(Session);
  private readonly params = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });
  readonly showInvitations = computed(() => this.params().get('vista') === 'invitaciones');
  readonly pendingInvitations = signal(0);
  readonly filter = signal<Filter>('all');
  readonly page = signal(1);
  readonly joinOpen = signal(false);
  readonly flag = flagOutline;
  readonly chevron = chevronForwardOutline;
  readonly mailIcon = mailOpenOutline;
  readonly backIcon = arrowBackOutline;
  private poller: PollingSession | undefined;
  private viewActive = false;

  readonly filtered = computed(() => {
    const list = this.store.tournaments();
    switch (this.filter()) {
      case 'live':
        return list.filter((t) => t.status === 'in_progress');
      case 'open':
        return list.filter((t) => t.status === 'open');
      case 'draft':
        return list.filter((t) => t.status === 'draft');
      case 'history':
        return list.filter((t) => t.status === 'finished' || t.status === 'cancelled');
      default:
        return list;
    }
  });

  readonly visible = computed(() => {
    const start = (this.page() - 1) * 4;
    return this.filtered().slice(start, start + 4);
  });

  constructor() {
    effect(() => {
      const ids = this.visible().map((item) => item.id);
      if (ids.length) void this.store.ensureSummaries(ids);
    });
    effect(() => {
      const max = Math.max(1, Math.ceil(this.filtered().length / 4));
      if (this.page() > max) this.page.set(max);
    });
  }

  formatLabel(t: Tournament): string {
    return FORMAT_LABELS[t.format];
  }

  playerCount(count: number): string {
    return playersLabel(count);
  }

  tone(t: Tournament) {
    return tournamentTone(t.status);
  }

  progressOf(t: TournamentVM) {
    return matchProgress(t);
  }

  progressPercent(t: TournamentVM): number {
    const progress = matchProgress(t);
    return progress.total ? Math.round((progress.confirmed / progress.total) * 100) : 0;
  }

  note(t: TournamentVM): string {
    if (t.status === 'open') {
      const missing = Math.max(0, 8 - t.participantCount);
      return missing > 0 ? missingPlayersLabel(missing) : 'Listo';
    }
    if (t.status === 'in_progress') {
      const progress = matchProgress(t);
      return progress.total
        ? `${progress.confirmed} de ${progress.total} partidos`
        : 'Competición activa';
    }
    if (t.status === 'finished') {
      const champion = championOf(t);
      return champion ? `Campeón · ${playerName(t, champion.id)}` : 'Finalizado';
    }
    if (t.status === 'draft') {
      return `${t.participantCount} de ${t.maxParticipants} jugadores`;
    }
    return 'Sin actividad';
  }

  ionViewWillEnter(): void {
    this.viewActive = true;
    void this.refreshInvitationsCount();
    void this.store.loadList().then(() => {
      if (this.viewActive) this.startPolling();
    });
  }

  ionViewWillLeave(): void {
    this.viewActive = false;
    this.pendingInvitations.set(0);
    this.stopPolling();
  }

  openInvitationsView(): void {
    const tree = this.router.createUrlTree(['/torneos'], {
      queryParams: { vista: 'invitaciones' },
    });
    void this.router.navigateByUrl(tree);
  }

  openTournamentsView(): void {
    void this.router.navigateByUrl('/torneos');
  }

  onInvitationsChanged(): void {
    void this.refreshInvitationsCount();
    void this.store.loadList();
  }

  private async refreshInvitationsCount(): Promise<void> {
    const revision = this.session.revision();
    try {
      const page = await this.invitationsApi.listMyInvitations('pending', 1, 1);
      if (revision !== this.session.revision() || !this.viewActive) return;
      this.pendingInvitations.set(page.total);
    } catch {
      // Secondary counter refresh must not break the tournament list.
    }
  }

  ngOnDestroy(): void {
    this.viewActive = false;
    this.stopPolling();
  }

  private startPolling(): void {
    if (this.poller) return;
    this.poller = new PollingSession({
      intervalMs: 30_000,
      task: async (isCurrent) => {
        if (!isCurrent()) return;
        await this.store.pollList();
      },
    });
    this.poller.start();
  }

  private stopPolling(): void {
    this.poller?.stop();
    this.poller = undefined;
  }

  changeFilter(event: CustomEvent<{ value?: string | number | null }>): void {
    const value = event.detail?.value;
    if (
      value === 'all' ||
      value === 'live' ||
      value === 'open' ||
      value === 'draft' ||
      value === 'history'
    ) {
      this.filter.set(value);
      this.page.set(1);
    }
  }

  open(t: Tournament): void {
    void this.router.navigate(['/torneos', t.id]);
  }

  create(): void {
    void this.router.navigate(['/torneos/crear']);
  }

  showJoinCode(): void {
    this.joinOpen.set(true);
  }

  hideJoinCode(): void {
    this.joinOpen.set(false);
  }

  openJoin(code: string): void {
    this.joinOpen.set(false);
    void this.router.navigate(['/join', code]);
  }
}
