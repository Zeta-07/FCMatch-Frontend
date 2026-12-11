import { Component } from '@angular/core';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { BrandLogo } from '../../shared/design/brand-logo';
import { ThemeToggle } from '../../shared/design/theme-toggle';
import { ApiStatus } from '../../shared/design/api-status';

@Component({
  imports: [IonContent, IonHeader, IonToolbar, IonButtons, BrandLogo, ThemeToggle, ApiStatus],
  template: `<ion-header
      ><ion-toolbar>
        <div class="arena-brand arena-status-brand">
          <fc-brand-logo /><span aria-hidden="true">FCMatch</span>
        </div>
        <ion-buttons slot="end"><fc-theme-toggle /></ion-buttons> </ion-toolbar
    ></ion-header>
    <ion-content
      ><main class="page-shell arena-status-shell">
        <section class="arena-panel arena-status-panel">
          <p class="muted">Conexión</p>
          <h1 class="arena-display">Estado de la conexión</h1>
          <p class="muted">Comprueba que la aplicación puede comunicarse con el servicio.</p>
          <fc-api-status />
        </section></main
    ></ion-content>`,
})
export class StatusPage {}
