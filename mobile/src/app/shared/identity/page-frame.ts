import { Component, computed, inject, input, output, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonButton } from '@ionic/angular/ion-button';
import { IonContent } from '@ionic/angular/ion-content';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonBackButton } from '@ionic/angular/ion-back-button';
import {
  arrowBackOutline,
  personOutline,
  peopleOutline,
  logInOutline,
  personAddOutline,
  notificationsOutline,
  trophyOutline,
} from 'ionicons/icons';
import { BrandLogo } from '../design/brand-logo';
import { BrandHeader } from '../design/brand-header';
import { ThemeToggle } from '../design/theme-toggle';
import { ArenaHero } from '../design/arena-hero';
import { Session } from '../../core/session/session';
import { CLIENT_PLATFORM } from './client-platform';
import { Notifications } from '../../core/notifications/notifications';

@Component({
  selector: 'fc-page-frame',
  host: {
    '[class.web-frame]': "platform === 'web'",
    '[class.mobile-frame]': "platform === 'mobile'",
  },
  imports: [
    IonHeader,
    IonToolbar,
    IonButtons,
    IonButton,
    IonContent,
    IonIcon,
    IonBackButton,
    BrandLogo,
    BrandHeader,
    ThemeToggle,
    ArenaHero,
    RouterLink,
  ],
  template: ` @if (platform === 'mobile') {
      <fc-brand-header [back]="back()" [historyBack]="historyBack()">
        @if (publicView() && !session.authenticated()) {
          <ng-container ngProjectAs="[header-end]">
            <ion-button
              header-end
              routerLink="/iniciar-sesion"
              fill="clear"
              aria-label="Iniciar sesión"
              ><ion-icon slot="icon-only" [icon]="loginIcon" aria-hidden="true"
            /></ion-button>
            <ion-button header-end routerLink="/registro" fill="clear" aria-label="Crear cuenta"
              ><ion-icon slot="icon-only" [icon]="registerIcon" aria-hidden="true"
            /></ion-button>
          </ng-container>
        }
      </fc-brand-header>
    } @else {
      <ion-header class="identity-header" [class.detail]="!!back()"
        ><ion-toolbar>
          <div class="arena-header-row">
            @if (back()) {
              <ion-buttons class="arena-back">
                @if (back() && historyBack()) {
                  <ion-back-button
                    [defaultHref]="back()"
                    text=""
                    [icon]="backIcon"
                    aria-label="Volver"
                  />
                } @else if (back()) {
                  <ion-button [routerLink]="backTree()" aria-label="Volver" fill="clear"
                    ><ion-icon slot="icon-only" [icon]="backIcon" aria-hidden="true"
                  /></ion-button>
                }
              </ion-buttons>
            }
            <a class="arena-brand" routerLink="/" aria-label="Inicio de FCMatch">
              <fc-brand-logo /><span aria-hidden="true">FCMatch</span>
            </a>
            @if (platform === 'web' && session.authenticated()) {
              <nav aria-label="Principal" class="top-nav">
                <a
                  routerLink="/torneos"
                  [class.active]="activeSection() === 'torneos'"
                  [attr.aria-current]="activeSection() === 'torneos' ? 'page' : null"
                  ><ion-icon [icon]="tournamentsIcon" aria-hidden="true" /><span class="nav-label"
                    >Torneos</span
                  ></a
                >
                <a
                  routerLink="/amigos"
                  [class.active]="activeSection() === 'amigos'"
                  [attr.aria-current]="activeSection() === 'amigos' ? 'page' : null"
                  ><ion-icon [icon]="friendsIcon" aria-hidden="true" /><span class="nav-label"
                    >Amigos</span
                  ></a
                >
                <a
                  routerLink="/avisos"
                  [class.active]="activeSection() === 'avisos'"
                  [attr.aria-current]="activeSection() === 'avisos' ? 'page' : null"
                  [attr.aria-label]="notifications.countLabel()"
                  (focus)="notifications.refreshCount()"
                  ><ion-icon [icon]="notificationsIcon" aria-hidden="true" /><span class="nav-label"
                    >Avisos</span
                  >
                  @if (unreadBadge(); as badge) {
                    <span class="nav-badge" aria-hidden="true">{{ badge }}</span>
                  }
                </a>
                <a
                  routerLink="/perfil"
                  [class.active]="activeSection() === 'perfil'"
                  [attr.aria-current]="activeSection() === 'perfil' ? 'page' : null"
                  ><ion-icon [icon]="profileIcon" aria-hidden="true" /><span class="nav-label"
                    >Perfil</span
                  ></a
                >
              </nav>
            }
            <ion-buttons class="arena-header-actions">
              @if (publicView() && !session.authenticated()) {
                <ion-button routerLink="/iniciar-sesion" fill="clear" aria-label="Iniciar sesión"
                  >Iniciar sesión</ion-button
                >
                <ion-button routerLink="/registro" fill="clear" aria-label="Crear cuenta"
                  >Crear cuenta</ion-button
                >
              }
              <fc-theme-toggle />
            </ion-buttons>
          </div>
        </ion-toolbar>
      </ion-header>
    }
    <ion-content
      role="region"
      aria-label="Contenido"
      [scrollEvents]="trackScroll()"
      (ionScroll)="scrollPosition.emit($event.detail.scrollTop)"
      ><main
        class="identity-shell"
        [class.narrow]="narrow()"
        [class.auth-layout]="authLayout()"
        [class.mobile-profile-editor]="platform === 'mobile' && profileEditor()"
      >
        @if (authLayout()) {
          <fc-arena-hero />
        }
        <ng-content /></main
    ></ion-content>
    <ng-content select="[footer]" />`,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      height: 100%;
      min-height: 0;
      min-width: 0;
    }
    ion-content {
      flex: 1;
    }
  `,
})
export class PageFrame {
  readonly tournamentsIcon = trophyOutline;
  readonly friendsIcon = peopleOutline;
  readonly notificationsIcon = notificationsOutline;
  readonly notifications = inject(Notifications);
  readonly loginIcon = logInOutline;
  readonly registerIcon = personAddOutline;
  readonly backIcon = arrowBackOutline;
  readonly profileIcon = personOutline;
  readonly session = inject(Session);
  readonly platform = inject(CLIENT_PLATFORM);
  private readonly router = inject(Router);
  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  readonly unreadBadge = computed(() => {
    if (!this.notifications.countReady()) return '';
    const count = this.notifications.unreadCount();
    if (count <= 0) return '';
    return count > 99 ? '99+' : String(count);
  });

  readonly activeSection = computed<'torneos' | 'amigos' | 'avisos' | 'perfil'>(() => {
    const url = this.currentUrl();
    const path = url.split(/[?#]/)[0] ?? '';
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
    if (path.startsWith('/usuarios/')) {
      const parsed = this.router.parseUrl(url);
      const origin = parsed.queryParams['origen'];
      if (origin === 'torneos') return 'torneos';
      if (origin === 'avisos') return 'avisos';
      return 'amigos';
    }
    return 'perfil';
  });

  readonly back = input('');
  readonly historyBack = input(false);
  readonly backTree = computed(() => {
    const target = this.back();
    return target ? this.router.parseUrl(target) : null;
  });
  readonly profileEditor = input(false);
  readonly trackScroll = input(false);
  readonly scrollPosition = output<number>();
  private readonly content = viewChild.required(IonContent);
  scrollTo(top: number) {
    return this.content().scrollToPoint(0, top, 0);
  }
  readonly narrow = input(false);
  readonly publicView = input(false);
  readonly authLayout = input(false);
}
