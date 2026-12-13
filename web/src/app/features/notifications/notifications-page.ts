import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import type { OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular/alert-controller';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonItem } from '@ionic/angular/ion-item';
import { IonList } from '@ionic/angular/ion-list';
import { IonSegment } from '@ionic/angular/ion-segment';
import { IonSegmentButton } from '@ionic/angular/ion-segment-button';
import { notificationsOutline, refreshOutline } from 'ionicons/icons';
import {
  Notifications,
  isRemovalNotification,
  notificationLabel,
} from '../../core/notifications/notifications';
import { Session } from '../../core/session/session';
import type { Notification, TournamentRemovalNotice } from '../../core/api/types.gen';
import { HttpErrorResponse } from '@angular/common/http';
import { PollingSession } from '../../core/sync/polling';
import { PrototypeStore } from '../../core/tournaments/tournaments-store';
import { AccessiblePage } from '../../shared/identity/accessible-page';
import { Feedback } from '../../shared/identity/feedback';
import { PageFrame } from '../../shared/identity/page-frame';
import { RemovalNotice } from '../../shared/proto/removal-notice';
import { CLIENT_PLATFORM } from '../../shared/identity/client-platform';

@Component({
  selector: 'app-notifications-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    PageFrame,
    Feedback,
    RemovalNotice,
    IonButton,
    IonIcon,
    IonItem,
    IonList,
    IonSegment,
    IonSegmentButton,
  ],
  styleUrl: './notifications-page.scss',
  template: `@if (visible()) {
    <fc-page-frame>
      <div class="notifications-page" [class.is-mobile]="platform === 'mobile'">
        <header class="activity-heading">
          <div class="activity-intro">
            <h1 #pageHeading id="inbox-title" class="arena-display" tabindex="-1">
              Tu actividad, al día.
            </h1>
            <p>Consulta y organiza tus notificaciones de FCMatch.</p>
          </div>
          <p class="unread-count" role="status" aria-atomic="true">
            @if (notifications.countReady()) {
              {{ notifications.unreadCount() }} sin leer en total
            } @else {
              Contador no disponible. Actualiza para volver a consultarlo.
            }
          </p>
        </header>

        <section class="activity-inbox arena-panel" aria-labelledby="inbox-title">
          <div class="inbox-toolbar">
            <div class="inbox-actions" role="group" aria-label="Acciones de la bandeja">
              <ion-button fill="outline" (click)="notifications.refresh()" [disabled]="pending()">
                <ion-icon slot="start" [icon]="refreshIcon" aria-hidden="true" />
                Actualizar
              </ion-button>
              <ion-button
                fill="outline"
                (click)="notifications.markAllRead()"
                [disabled]="
                  pending() || !notifications.countReady() || notifications.unreadCount() === 0
                "
                >Marcar todas como leídas</ion-button
              >
              <ion-button
                class="delete-read"
                fill="clear"
                (click)="confirmDeleteRead()"
                [disabled]="pending() || !notifications.canDeleteRead()"
                >Eliminar leídas</ion-button
              >
            </div>
          </div>

          <ion-segment
            aria-label="Filtrar notificaciones por lectura"
            [value]="notifications.filter()"
            [disabled]="pending()"
            (ionChange)="changeFilter($event.detail.value)"
          >
            <ion-segment-button value="all">Todas</ion-segment-button>
            <ion-segment-button value="unread">No leídas</ion-segment-button>
            <ion-segment-button value="read">Leídas</ion-segment-button>
          </ion-segment>

          <div class="inbox-feedback">
            <fc-feedback
              [busy]="
                notifications.loading() || notifications.loadingMore() || notifications.busy()
              "
              [error]="notifications.error()"
              [message]="notifications.message()"
            />
            @if (notifications.error()) {
              <ion-button fill="outline" (click)="notifications.refresh()" [disabled]="pending()"
                >Reintentar</ion-button
              >
            }
          </div>

          <div
            [attr.aria-busy]="
              notifications.loading() || notifications.loadingMore() || notifications.busy()
            "
          >
            @if (notifications.items().length) {
              <ion-list aria-label="Bandeja de notificaciones" class="notification-list">
                @for (item of notifications.items(); track item.id) {
                  <ion-item lines="none" [class.is-unread]="!item.readAt">
                    <div class="notification-row">
                      <div class="notification-copy">
                        <span class="reading-state">{{ item.readAt ? 'Leída' : 'No leída' }}</span>
                        <h3>{{ label(item.type) }}</h3>
                        @if (tournamentName(item); as tournament) {
                          <p class="meta">{{ tournament }}</p>
                        }
                        <time [attr.datetime]="item.createdAt">{{
                          item.createdAt | date: 'dd/MM/y, HH:mm'
                        }}</time>
                      </div>
                      <div class="notification-actions">
                        <ion-button
                          fill="outline"
                          (click)="open(item)"
                          [disabled]="pending()"
                          [attr.aria-label]="'Abrir: ' + label(item.type)"
                          >Abrir</ion-button
                        >
                        @if (!item.readAt) {
                          <ion-button
                            fill="clear"
                            (click)="markRead(item)"
                            [disabled]="pending()"
                            [attr.aria-label]="'Marcar como leída: ' + label(item.type)"
                            >Marcar como leída</ion-button
                          >
                        }
                      </div>
                    </div>
                  </ion-item>
                }
              </ion-list>
            } @else if (!pending() && !notifications.error()) {
              <div class="inbox-empty" role="status">
                <ion-icon [icon]="notificationIcon" aria-hidden="true" />
                <h3>{{ emptyTitle() }}</h3>
                <p>{{ emptyMessage() }}</p>
              </div>
            }
          </div>

          @if (notifications.nextCursor()) {
            <div class="inbox-pagination">
              <ion-button
                fill="outline"
                (click)="notifications.loadMore()"
                [disabled]="pending()"
                >{{ notifications.loadingMore() ? 'Cargando más…' : 'Cargar más' }}</ion-button
              >
            </div>
          } @else if (
            notifications.items().length && !notifications.loading() && !notifications.error()
          ) {
            <p class="inbox-end">Has llegado al final de esta bandeja.</p>
          }
        </section>

        <fc-removal-notice
          [isOpen]="removalOpen()"
          [tournamentName]="removalTournamentName()"
          [detail]="removalDetail()"
          [notificationType]="removalType()"
          [loading]="removalLoading()"
          [error]="removalError()"
          (dismissed)="closeRemoval()"
          (openTournament)="openRemovalTournament()"
        />
      </div>
    </fc-page-frame>
  }`,
})
export class NotificationsPage extends AccessiblePage implements OnInit, OnDestroy {
  private entered = false;
  private active = true;
  private poller: PollingSession | undefined;
  readonly visible = signal(true);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private dismissAlert: (() => Promise<boolean>) | undefined;
  private readonly session = inject(Session);
  readonly platform = inject(CLIENT_PLATFORM);
  readonly notifications = inject(Notifications);
  private readonly alerts = inject(AlertController);
  private readonly store = inject(PrototypeStore);
  private readonly router = inject(Router);
  private readonly pageHeading = viewChild.required<ElementRef<HTMLElement>>('pageHeading');
  private readonly confirming = signal(false);
  readonly removalOpen = signal(false);
  readonly removalLoading = signal(false);
  readonly removalError = signal('');
  readonly removalDetail = signal<TournamentRemovalNotice | null>(null);
  readonly removalType = signal<Notification['type']>('participation_ended');
  readonly removalTournamentName = signal('');
  private readonly tournamentNames = signal<Record<string, string>>({});
  private removalTournamentId = '';
  private removalRequest = 0;
  readonly refreshIcon = refreshOutline;
  readonly notificationIcon = notificationsOutline;
  readonly label = notificationLabel;
  readonly pending = computed(
    () =>
      this.notifications.loading() ||
      this.notifications.loadingMore() ||
      this.notifications.busy() ||
      this.confirming(),
  );
  readonly emptyTitle = computed(() => {
    switch (this.notifications.filter()) {
      case 'unread':
        return 'No tienes notificaciones sin leer.';
      case 'read':
        return 'Todavía no hay notificaciones leídas.';
      default:
        return 'Tu bandeja está vacía.';
    }
  });
  readonly emptyMessage = computed(() =>
    this.notifications.filter() === 'all'
      ? 'Las novedades de tu actividad aparecerán aquí.'
      : 'Puedes consultar el resto en Todas.',
  );

  constructor() {
    super();
    effect(() => {
      for (const item of this.notifications.items()) {
        if (item.target.kind === 'tournament' && isRemovalNotification(item.type))
          void this.ensureTournamentName(item.target.id);
      }
    });
  }

  ngOnInit() {
    void this.notifications.refresh();
  }

  tournamentName(item: Notification): string {
    return item.target.kind === 'tournament' ? (this.tournamentNames()[item.target.id] ?? '') : '';
  }

  private async ensureTournamentName(id: string): Promise<void> {
    if (this.tournamentNames()[id] !== undefined) return;
    const name = await this.store.tournamentName(id);
    if (name) this.tournamentNames.update((names) => ({ ...names, [id]: name }));
  }

  ionViewWillEnter() {
    this.active = true;
    this.visible.set(true);
    this.changeDetector.detectChanges();
    if (this.entered) void this.notifications.refresh();
    this.entered = true;
    this.startPolling();
  }

  ionViewWillLeave() {
    this.active = false;
    this.closeRemoval();
    this.visible.set(false);
    this.stopPolling();
    // Ionic detaches cached views from change detection. Remove private DOM
    // before detachment, rather than waiting for a later logout signal.
    this.changeDetector.detectChanges();
  }

  ionViewDidLeave() {
    this.active = false;
    this.stopPolling();
    void this.dismissAlert?.();
  }

  ngOnDestroy() {
    this.active = false;
    this.closeRemoval();
    this.stopPolling();
  }

  private startPolling() {
    if (this.poller) return;
    this.poller = new PollingSession({
      intervalMs: 15_000,
      task: async (isCurrent) => {
        if (!isCurrent() || !this.active) return;
        await this.notifications.pollInbox();
      },
    });
    this.poller.start();
  }

  private stopPolling() {
    this.poller?.stop();
    this.poller = undefined;
  }

  changeFilter(value: unknown) {
    if (this.pending()) return;
    if (value === 'all' || value === 'unread' || value === 'read') {
      void this.notifications.setFilter(value);
    }
  }

  async markRead(item: Notification) {
    if (this.pending()) return;
    const revision = this.session.revision();
    await this.notifications.markRead(item);
    if (this.active && revision === this.session.revision()) {
      this.pageHeading().nativeElement.focus({ preventScroll: true });
    }
  }

  async open(item: Notification) {
    if (this.pending()) return;
    const revision = this.session.revision();
    const result = await this.notifications.open(item);
    if (!this.active || revision !== this.session.revision()) return;
    if (result === 'removal') {
      await this.openRemoval(item);
      return;
    }
    this.pageHeading().nativeElement.focus({ preventScroll: true });
  }

  private async openRemoval(item: Notification): Promise<void> {
    if (item.target.kind !== 'tournament') return;
    const request = ++this.removalRequest;
    const revision = this.session.revision();
    const current = () =>
      this.active &&
      this.removalOpen() &&
      request === this.removalRequest &&
      revision === this.session.revision();
    this.removalTournamentId = item.target.id;
    this.removalType.set(item.type);
    this.removalOpen.set(true);
    this.removalLoading.set(true);
    this.removalError.set('');
    this.removalDetail.set(null);
    this.removalTournamentName.set(this.tournamentNames()[item.target.id] ?? '');
    try {
      const detail = await this.store.removalNotice(item.target.id, item.id);
      if (!current()) return;
      this.removalDetail.set(detail);
      const name = await this.store.tournamentName(item.target.id).catch(() => '');
      if (current() && name) this.removalTournamentName.set(name);
    } catch (error) {
      if (!current()) return;
      if (
        item.type === 'participation_ended' &&
        error instanceof HttpErrorResponse &&
        error.status === 404
      ) {
        this.closeRemoval();
        void this.router.navigate(['/torneos', item.target.id]);
        return;
      }
      const status = error instanceof HttpErrorResponse ? error.status : -1;
      this.removalError.set(
        status === 0
          ? 'No se pudo conectar. Comprueba tu conexión y vuelve a abrir el aviso.'
          : status === 401
            ? 'Tu sesión ha terminado. Inicia sesión de nuevo.'
            : status === 403
              ? 'No tienes permiso para consultar este aviso.'
              : status === 404
                ? 'Este aviso ya no está disponible o no puedes consultarlo.'
                : status === 429
                  ? 'Demasiadas solicitudes. Inténtalo más tarde.'
                  : status >= 500
                    ? 'El servidor no pudo consultar la baja. Inténtalo más tarde.'
                    : 'No se pudo consultar la baja. Vuelve a abrir el aviso.',
      );
    } finally {
      if (current()) this.removalLoading.set(false);
    }
  }

  closeRemoval(): void {
    this.removalRequest++;
    this.removalOpen.set(false);
    this.removalLoading.set(false);
    this.removalDetail.set(null);
    this.removalError.set('');
    this.removalTournamentId = '';
  }

  openRemovalTournament(): void {
    const id = this.removalTournamentId;
    this.closeRemoval();
    if (id) void this.router.navigate(['/torneos', id]);
  }

  async confirmDeleteRead() {
    if (this.pending() || !this.notifications.canDeleteRead()) return;
    const revision = this.session.revision();
    this.confirming.set(true);
    try {
      const alert = await this.alerts.create({
        header: '¿Eliminar las notificaciones leídas?',
        message:
          'Se eliminarán todas las notificaciones leídas, también las que no ves en esta página. Las no leídas se conservarán. Esta acción no se puede deshacer.',
        buttons: [
          { text: 'Cancelar', role: 'cancel' },
          { text: 'Eliminar leídas', role: 'confirm' },
        ],
      });
      this.dismissAlert = () => alert.dismiss(undefined, 'cancel');
      await alert.present();
      const result = await alert.onDidDismiss();
      if (
        result.role === 'confirm' &&
        this.active &&
        this.session.authenticated() &&
        revision === this.session.revision()
      )
        await this.notifications.deleteRead();
    } finally {
      this.dismissAlert = undefined;
      this.confirming.set(false);
    }
  }
}
