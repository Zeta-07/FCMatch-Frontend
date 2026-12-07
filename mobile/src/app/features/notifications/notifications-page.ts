import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import type { OnDestroy, OnInit } from '@angular/core';
import { AlertController } from '@ionic/angular/alert-controller';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonItem } from '@ionic/angular/ion-item';
import { IonList } from '@ionic/angular/ion-list';
import { IonSegment } from '@ionic/angular/ion-segment';
import { IonSegmentButton } from '@ionic/angular/ion-segment-button';
import { notificationsOutline, refreshOutline } from 'ionicons/icons';
import { Notifications, notificationLabel } from '../../core/notifications/notifications';
import { Session } from '../../core/session/session';
import type { Notification } from '../../core/api/types.gen';
import { PollingSession } from '../../core/sync/polling';
import { AccessiblePage } from '../../shared/identity/accessible-page';
import { Feedback } from '../../shared/identity/feedback';
import { PageFrame } from '../../shared/identity/page-frame';

@Component({
  selector: 'app-notifications-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    PageFrame,
    Feedback,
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
      <div class="notifications-page">
        <header class="activity-heading">
          <div>
            <h1 class="arena-display">Tu actividad, al día.</h1>
            <p>Consulta y organiza tus notificaciones de FCMatch.</p>
          </div>
          <ion-button fill="outline" (click)="notifications.refresh()" [disabled]="pending()">
            <ion-icon slot="start" [icon]="refreshIcon" aria-hidden="true" />
            Actualizar
          </ion-button>
        </header>

        <section class="activity-inbox arena-panel" aria-labelledby="inbox-heading">
          <div class="inbox-heading">
            <div>
              <h2 #inboxHeading id="inbox-heading" tabindex="-1">Notificaciones</h2>
              <p class="unread-count" role="status" aria-atomic="true">
                @if (notifications.countReady()) {
                  {{ notifications.unreadCount() }} sin leer en total
                } @else {
                  Contador no disponible. Actualiza para volver a consultarlo.
                }
              </p>
            </div>
            <div class="inbox-actions">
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
  readonly notifications = inject(Notifications);
  private readonly alerts = inject(AlertController);
  private readonly inboxHeading = viewChild.required<ElementRef<HTMLElement>>('inboxHeading');
  private readonly confirming = signal(false);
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

  ngOnInit() {
    void this.notifications.refresh();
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
      this.inboxHeading().nativeElement.focus({ preventScroll: true });
    }
  }

  async open(item: Notification) {
    if (this.pending()) return;
    const revision = this.session.revision();
    await this.notifications.open(item);
    if (this.active && revision === this.session.revision())
      this.inboxHeading().nativeElement.focus({ preventScroll: true });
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
