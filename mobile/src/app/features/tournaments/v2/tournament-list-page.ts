import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import type { OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonSegment } from '@ionic/angular/ion-segment';
import { IonSegmentButton } from '@ionic/angular/ion-segment-button';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { chevronForwardOutline, flagOutline } from 'ionicons/icons';
import { FORMAT_LABELS, Tournament } from '../../../core/proto/models';
import { PrototypeStore, type TournamentVM } from '../../../core/tournaments/tournaments-store';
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
import { BrandMark } from '../../../shared/proto/brand-mark';
import { ThemeToggle } from '../../../shared/design/theme-toggle';
import { JoinCodeDialog } from './join-code-dialog';

type Filter = 'all' | 'live' | 'open' | 'draft' | 'history';

@Component({
  selector: 'app-tournament-list-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonHeader,
    IonToolbar,
    IonContent,
    IonButton,
    IonIcon,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    BrandMark,
    ThemeToggle,
    Emblem,
    StatusPill,
    Pager,
    JoinCodeDialog,
  ],
  host: { class: 'app-page' },
  template: `<ion-header class="app-header app-header--brand">
      <ion-toolbar class="app-toolbar">
        <fc-brand slot="start" />
        <fc-theme-toggle slot="end" />
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <div class="page-body">
        <header class="page-head list-head">
          <div>
            <h1 class="page-title">Tus torneos</h1>
            <p class="meta">{{ store.tournaments().length }} torneos</p>
          </div>
          <div class="page-actions">
            <ion-button fill="outline" class="outline-action" (click)="showJoinCode()">
              Unirse por código
            </ion-button>
            <ion-button class="action page-create" (click)="create()">+ Crear torneo</ion-button>
          </div>
        </header>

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
          <ion-segment-button value="history"><ion-label>Historial</ion-label></ion-segment-button>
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
  private readonly router = inject(Router);
  readonly filter = signal<Filter>('all');
  readonly page = signal(1);
  readonly joinOpen = signal(false);
  readonly flag = flagOutline;
  readonly chevron = chevronForwardOutline;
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
    void this.store.loadList().then(() => {
      if (this.viewActive) this.startPolling();
    });
  }

  ionViewWillLeave(): void {
    this.viewActive = false;
    this.stopPolling();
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
