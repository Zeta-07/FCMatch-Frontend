import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { IonTabs } from '@ionic/angular/ion-tabs';
import { IonTabBar } from '@ionic/angular/ion-tab-bar';
import { IonTabButton } from '@ionic/angular/ion-tab-button';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonBadge } from '@ionic/angular/ion-badge';
import { notificationsOutline, peopleOutline, personOutline, trophyOutline } from 'ionicons/icons';
import { Notifications } from '../core/notifications/notifications';

@Component({
  imports: [IonTabs, IonTabBar, IonTabButton, IonLabel, IonIcon, IonBadge],
  template: `<ion-tabs
    ><ion-tab-bar slot="bottom">
      <ion-tab-button
        tab="torneos"
        href="/torneos"
        [class.tab-selected]="activeSection() === 'torneos'"
        [attr.aria-current]="activeSection() === 'torneos' ? 'page' : null"
        ><ion-icon [icon]="tournaments" aria-hidden="true" /><ion-label
          >Torneos</ion-label
        ></ion-tab-button
      >
      <ion-tab-button
        tab="amigos"
        href="/amigos"
        [class.tab-selected]="activeSection() === 'amigos'"
        [attr.aria-current]="activeSection() === 'amigos' ? 'page' : null"
        ><ion-icon [icon]="friends" aria-hidden="true" /><ion-label>Amigos</ion-label>
      </ion-tab-button>
      <ion-tab-button
        tab="avisos"
        href="/avisos"
        [class.tab-selected]="activeSection() === 'avisos'"
        [attr.aria-current]="activeSection() === 'avisos' ? 'page' : null"
        [attr.aria-label]="notifications.countLabel()"
        (focus)="notifications.refreshCount()"
        ><ion-icon [icon]="bell" aria-hidden="true" /><ion-label>Avisos</ion-label>
        @if (notifications.countReady() && notifications.unreadCount() > 0) {
          <ion-badge aria-hidden="true">{{
            notifications.unreadCount() > 99 ? '99+' : notifications.unreadCount()
          }}</ion-badge>
        }
      </ion-tab-button>
      <ion-tab-button
        tab="perfil"
        href="/perfil"
        [class.tab-selected]="activeSection() === 'perfil'"
        [attr.aria-current]="activeSection() === 'perfil' ? 'page' : null"
        ><ion-icon [icon]="person" aria-hidden="true" /><ion-label>Perfil</ion-label>
      </ion-tab-button>
    </ion-tab-bar></ion-tabs
  >`,
  styles: `
    ion-tab-bar {
      --border: 1px solid var(--border-subtle);
      background: var(--bg-primary);
      padding-bottom: env(safe-area-inset-bottom);
    }
    ion-tab-button {
      min-width: 0;
      font-size: 0.72rem;
      font-weight: 600;
      --padding-start: 0.125rem;
      --padding-end: 0.125rem;
      --color: var(--text-secondary);
      --color-selected: var(--arena-action);
    }
    ion-tab-button[aria-current='page'] {
      color: var(--arena-action);
      --color: var(--arena-action);
    }
    ion-label {
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    ion-icon {
      font-size: 1.25rem;
    }
    ion-badge {
      --background: var(--arena-action);
      --color: var(--color-on-primary);
      font-size: 0.6rem;
    }
  `,
})
export class IdentityTabs {
  readonly tournaments = trophyOutline;
  readonly friends = peopleOutline;
  readonly notifications = inject(Notifications);
  readonly bell = notificationsOutline;
  readonly person = personOutline;
  private readonly router = inject(Router);
  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  readonly activeSection = computed<'torneos' | 'amigos' | 'avisos' | 'perfil'>(() => {
    const path = this.currentUrl().split(/[?#]/)[0] ?? '';
    if (
      path === '/torneos' ||
      path.startsWith('/torneos/') ||
      path === '/partidos' ||
      path.startsWith('/partidos/')
    ) {
      return 'torneos';
    }
    if (path === '/avisos' || path.startsWith('/avisos/') || path === '/notificaciones') {
      return 'avisos';
    }
    if (path === '/amigos' || path.startsWith('/amigos/') || path === '/buscar') {
      return 'amigos';
    }
    return 'perfil';
  });
}
