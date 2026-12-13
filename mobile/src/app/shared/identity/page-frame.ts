import { Component, computed, inject, input, output, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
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
  searchOutline,
  settingsOutline,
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
    RouterLinkActive,
  ],
  template: ` @if (platform === 'mobile') {
      <fc-brand-header>
        @if (back()) {
          @if (historyBack()) {
            <ion-back-button
              header-start
              [defaultHref]="back()"
              text=""
              [icon]="backIcon"
              aria-label="Volver"
            />
          } @else if (back()) {
            <ion-button header-start [routerLink]="backTree()" aria-label="Volver" fill="clear"
              ><ion-icon slot="icon-only" [icon]="backIcon" aria-hidden="true"
            /></ion-button>
          }
        }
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
                  [class.active]="tournamentsSection()"
                  [attr.aria-current]="tournamentsSection() ? 'page' : null"
                  ><ion-icon [icon]="tournamentsIcon" aria-hidden="true" /><span class="nav-label"
                    >Torneos</span
                  ></a
                >
                <a routerLink="/buscar" routerLinkActive="active" ariaCurrentWhenActive="page"
                  ><ion-icon [icon]="searchIcon" aria-hidden="true" /><span class="nav-label"
                    >Buscar usuarios</span
                  ></a
                >
                <a routerLink="/perfil" routerLinkActive="active" ariaCurrentWhenActive="page"
                  ><ion-icon [icon]="profileIcon" aria-hidden="true" /><span class="nav-label"
                    >Mi perfil</span
                  ></a
                >
                <a routerLink="/ajustes" routerLinkActive="active" ariaCurrentWhenActive="page"
                  ><ion-icon [icon]="settingsIcon" aria-hidden="true" /><span class="nav-label"
                    >Ajustes</span
                  ></a
                >
              </nav>
            }
            <ion-buttons class="arena-header-actions">
              @if (platform === 'web' && session.authenticated()) {
                <ion-button
                  routerLink="/notificaciones"
                  class="notification-bell"
                  fill="clear"
                  [attr.aria-label]="notifications.countLabel()"
                  (focus)="notifications.refreshCount()"
                >
                  <ion-icon [icon]="notificationsIcon" aria-hidden="true" />
                  @if (notifications.countReady()) {
                    <span class="notification-count" aria-hidden="true">{{
                      notifications.unreadCount()
                    }}</span>
                  }
                </ion-button>
              }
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
    .notification-bell,
    .notification-bell::part(native) {
      min-width: 2.75rem;
      min-height: 2.75rem;
    }
  `,
})
export class PageFrame {
  readonly tournamentsIcon = trophyOutline;
  readonly notificationsIcon = notificationsOutline;
  readonly notifications = inject(Notifications);
  readonly loginIcon = logInOutline;
  readonly registerIcon = personAddOutline;
  readonly backIcon = arrowBackOutline;
  readonly searchIcon = searchOutline;
  readonly profileIcon = personOutline;
  readonly settingsIcon = settingsOutline;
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
  /** El detalle de un partido sigue perteneciendo a la sección Torneos. */
  readonly tournamentsSection = computed(() => {
    const path = this.currentUrl().split(/[?#]/)[0] ?? '';
    return (
      path === '/torneos' ||
      path.startsWith('/torneos/') ||
      path === '/partidos' ||
      path.startsWith('/partidos/')
    );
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
