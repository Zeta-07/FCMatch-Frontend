import { ChangeDetectionStrategy, Component } from '@angular/core';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { BrandLogo } from './brand-logo';
import { ThemeToggle } from './theme-toggle';

/**
 * Cabecera principal de la app móvil. Reúne marca, acciones y tema con la
 * misma altura y alineación en Torneos, Perfil y Avisos. Admite contenido
 * proyectado para volver o para acciones públicas, sin duplicar estilos.
 */
@Component({
  selector: 'fc-brand-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonHeader, IonToolbar, IonButtons, BrandLogo, ThemeToggle],
  template: `<ion-header class="brand-header">
    <ion-toolbar>
      <ion-buttons slot="start"><ng-content select="[header-start]" /></ion-buttons>
      <span class="brand-title">
        <fc-brand-logo />
        <span class="brand-name" aria-hidden="true">FCMatch</span>
      </span>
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
export class BrandHeader {}
