import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { IonBackButton } from '@ionic/angular/ion-back-button';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { arrowBackOutline } from 'ionicons/icons';
import { BrandLogo } from './brand-logo';
import { ThemeToggle } from './theme-toggle';

/**
 * Cabecera principal de la app móvil. Reúne marca, acciones, tema y el control
 * de vuelta con la misma altura y alineación en Torneos, Perfil y Avisos.
 */
@Component({
  selector: 'fc-brand-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonButton,
    IonIcon,
    RouterLink,
    BrandLogo,
    ThemeToggle,
  ],
  template: `<ion-header class="brand-header">
    <ion-toolbar>
      <ion-buttons slot="start">
        @if (back()) {
          @if (historyBack()) {
            <ion-back-button [defaultHref]="back()" text="" [icon]="backIcon" aria-label="Volver" />
          } @else {
            <ion-button [routerLink]="backTree()" fill="clear" aria-label="Volver"
              ><ion-icon slot="icon-only" [icon]="backIcon" aria-hidden="true"
            /></ion-button>
          }
        }
        <ng-content select="[header-start]" />
      </ion-buttons>
      <a class="brand-title" routerLink="/" aria-label="Inicio de FCMatch">
        <fc-brand-logo />
        <span class="brand-name" aria-hidden="true">FCMatch</span>
      </a>
      <ion-buttons slot="end">
        <ng-content select="[header-end]" />
        <fc-theme-toggle />
      </ion-buttons>
    </ion-toolbar>
  </ion-header>`,
  styles: `
    ion-header {
      box-shadow: none;
      border-bottom: 1px solid var(--border-subtle);
    }
    ion-toolbar {
      --background: var(--bg-primary);
      --color: var(--text-primary);
      --border-width: 0;
      --min-height: 4.75rem;
      --padding-start: 1rem;
      --padding-end: 0.5rem;
    }
    .brand-title {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      min-width: 0;
      color: inherit;
      text-decoration: none;
      /* Ionic añade ~5px al contenedor del toolbar; los márgenes transparentes
         del PNG absorben el ajuste sin recortar la cresta. */
      margin-block: -0.15625rem;
    }
    .brand-name {
      font-size: 1.25rem;
      font-weight: 800;
      letter-spacing: -0.02em;
      line-height: 1;
      white-space: nowrap;
    }
  `,
})
export class BrandHeader {
  readonly back = input('');
  readonly historyBack = input(false);
  readonly backIcon = arrowBackOutline;
  private readonly router = inject(Router);
  readonly backTree = computed(() => {
    const target = this.back();
    return target ? this.router.parseUrl(target) : null;
  });
}
