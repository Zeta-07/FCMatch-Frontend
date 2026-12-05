import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular/alert-controller';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonSegment } from '@ionic/angular/ion-segment';
import { IonSegmentButton } from '@ionic/angular/ion-segment-button';
import {
  add,
  chevronForwardOutline,
  footballOutline,
  shieldOutline,
  trophyOutline,
} from 'ionicons/icons';
import type { TournamentDetail, TournamentView } from '../../core/api/types.gen';
import { PageFrame } from '../../shared/identity/page-frame';
import { Feedback } from '../../shared/identity/feedback';
import { Pagination } from '../../shared/design/pagination';
import { PaginationState } from '../../shared/design/pagination-state';
import { TournamentPageBase } from './tournament-page-base';
import { formatLabel, statusLabel, validTournamentCode } from './tournament-labels';

type Filter = 'all' | 'live' | 'open' | 'draft' | 'history';
const PAGE_SIZE = 4;

@Component({
  selector: 'app-integrated-tournaments-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    PageFrame,
    Feedback,
    Pagination,
    IonButton,
    IonIcon,
    IonSegment,
    IonSegmentButton,
    IonLabel,
  ],
  template: `@if (visible()) {
    <fc-page-frame>
      <header class="tr-list-head">
        <div>
          <h1 class="tr-page-title">Tus torneos</h1>
          <p class="tr-meta">{{ totalLabel() }}</p>
        </div>
        <ion-button class="tr-primary" (click)="create()">
          <ion-icon slot="start" [icon]="plus" aria-hidden="true" />Crear
        </ion-button>
      </header>

      <div class="tr-toolbar">
        <button type="button" class="tr-join" (click)="openJoin()">
          <span>Unirse por código</span>
          <ion-icon [icon]="chevron" aria-hidden="true" />
        </button>
      </div>

      <ion-segment
        class="tr-filter"
        [value]="filter()"
        scrollable
        (ionChange)="changeFilter($event)"
        aria-label="Filtrar torneos"
      >
        <ion-segment-button value="all"><ion-label>Todos</ion-label></ion-segment-button>
        <ion-segment-button value="live"><ion-label>En curso</ion-label></ion-segment-button>
        <ion-segment-button value="open"><ion-label>Abiertos</ion-label></ion-segment-button>
        <ion-segment-button value="draft"><ion-label>Borrador</ion-label></ion-segment-button>
        <ion-segment-button value="history"><ion-label>Historial</ion-label></ion-segment-button>
      </ion-segment>

      <fc-feedback [busy]="busy()" [error]="error()" />
      @if (error()) {
        <ion-button fill="outline" (click)="load()" [disabled]="busy()">Reintentar</ion-button>
      }

      <div class="tr-list" [attr.aria-busy]="busy()">
        @for (item of visibleItems(); track item.id) {
          <button
            type="button"
            class="tr-card"
            (click)="open(item)"
            [attr.aria-label]="'Abrir ' + (item.name || 'torneo')"
          >
            <span class="tr-emblem" [class]="'badge-' + item.badge">
              <ion-icon [icon]="badgeIcon(item)" aria-hidden="true" />
            </span>
            <span class="tr-card__body">
              <span class="tr-card__name">{{ item.name || 'Torneo sin nombre' }}</span>
              <span class="tr-card__meta">
                {{ format(item.format) }} · {{ participants(item) }}
              </span>
              <span class="tr-card__foot">
                <span class="tr-status" [class]="'tone-' + tone(item.status)">
                  <span class="tr-dot" aria-hidden="true"></span>{{ status(item.status) }}
                </span>
                <span class="tr-card__note">{{ note(item) }}</span>
              </span>
            </span>
            <ion-icon class="tr-chevron" [icon]="chevron" aria-hidden="true" />
          </button>
        } @empty {
          @if (!busy() && !error()) {
            <div class="tr-empty">
              <ion-icon [icon]="ball" aria-hidden="true" />
              <p>No hay torneos con este filtro.</p>
            </div>
          }
        }
      </div>

      <fc-pagination
        [page]="page()"
        [total]="filtered().length"
        [pageSize]="pageSize"
        label="torneos"
        (pageChange)="goToPage($event)"
      />
    </fc-page-frame>
  }`,
})
export class IntegratedTournamentsPage extends TournamentPageBase {
  private readonly router = inject(Router);
  private readonly alert = inject(AlertController);
  private readonly pagination = inject(PaginationState);
  private readonly tournaments = signal<TournamentDetail[]>([]);
  readonly pageSize = PAGE_SIZE;
  readonly filter = signal<Filter>('all');
  readonly page = signal(1);
  readonly plus = add;
  readonly chevron = chevronForwardOutline;
  readonly ball = footballOutline;

  readonly filtered = computed(() => {
    const list = this.tournaments();
    switch (this.filter()) {
      case 'live':
        return list.filter((item) => item.status === 'in_progress');
      case 'open':
        return list.filter((item) => item.status === 'open');
      case 'draft':
        return list.filter((item) => item.status === 'draft');
      case 'history':
        return list.filter((item) => item.status === 'finished' || item.status === 'cancelled');
      default:
        return list;
    }
  });

  readonly visibleItems = computed(() => {
    const start = (this.page() - 1) * PAGE_SIZE;
    return this.filtered().slice(start, start + PAGE_SIZE);
  });

  readonly totalLabel = computed(() => {
    const count = this.tournaments().length;
    return count === 1 ? '1 torneo' : `${count} torneos`;
  });

  override ionViewWillEnter() {
    this.page.set(this.pagination.get('tournaments'));
    super.ionViewWillEnter();
  }

  override ionViewWillLeave() {
    this.pagination.set('tournaments', this.page());
    super.ionViewWillLeave();
  }

  protected reset() {
    this.tournaments.set([]);
    this.filter.set('all');
    this.page.set(1);
  }

  async load(): Promise<void> {
    await this.run(async (valid) => {
      const items: TournamentDetail[] = [];
      let page = 1;
      let total: number;
      do {
        const result = await this.api.list(page, 50);
        if (!valid()) return;
        total = result.total;
        items.push(...result.items);
        page++;
      } while (items.length < total && page <= 10);
      this.tournaments.set(items);
      const lastPage = Math.max(1, Math.ceil(this.filtered().length / PAGE_SIZE));
      this.page.set(Math.min(this.page(), lastPage));
      this.pagination.set('tournaments', this.page());
    });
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

  goToPage(page: number): void {
    if (page < 1 || page === this.page()) return;
    this.page.set(page);
    this.pagination.set('tournaments', page);
  }

  create(): void {
    void this.router.navigate(['/torneos/crear']);
  }

  open(item: TournamentDetail): void {
    void this.router.navigate(['/torneos', item.id]);
  }

  async openJoin(): Promise<void> {
    const prompt = await this.alert.create({
      header: 'Unirse por código',
      message: 'Escribe el código de 32 caracteres que te compartieron.',
      inputs: [{ name: 'code', type: 'text', placeholder: 'Código del torneo' }],
      buttons: [
        { text: 'Volver', role: 'cancel' },
        { text: 'Consultar', role: 'confirm' },
      ],
    });
    await prompt.present();
    const { data, role } = await prompt.onDidDismiss<{ values?: Record<string, string> }>();
    if (role !== 'confirm') return;
    const code = (data?.values?.['code'] ?? '').trim();
    if (!validTournamentCode(code)) {
      this.error.set('Introduce un código válido de 32 caracteres.');
      return;
    }
    void this.router.navigate(['/join', code]);
  }

  badgeIcon(item: TournamentView) {
    if (item.badge === 'shield') return shieldOutline;
    if (item.badge === 'trophy') return trophyOutline;
    return footballOutline;
  }

  status(value: TournamentView['status']): string {
    return statusLabel(value);
  }

  format(value: TournamentView['format']): string {
    return formatLabel(value);
  }

  participants(item: TournamentView): string {
    return `${item.participantCount}${item.maxParticipants ? `/${item.maxParticipants}` : ''} jugadores`;
  }

  tone(value: TournamentView['status']): string {
    if (value === 'in_progress') return 'live';
    if (value === 'open') return 'info';
    if (value === 'finished') return 'success';
    if (value === 'cancelled') return 'danger';
    return 'locked';
  }

  note(item: TournamentView): string {
    if (item.status === 'draft') return 'Configuración pendiente';
    if (item.status === 'open') return 'Inscripciones abiertas';
    if (item.status === 'in_progress') return 'Competición activa';
    if (item.status === 'finished') return 'Competición cerrada';
    return 'Sin actividad';
  }
}
