import { Component, inject } from '@angular/core';
import { IonApp } from '@ionic/angular/ion-app';
import { IonRouterOutlet } from '@ionic/angular/ion-router-outlet';
import { ConfirmDialog } from './shared/proto/confirm-dialog';
import { UiService } from './core/proto/ui';

@Component({
  imports: [IonApp, IonRouterOutlet, ConfirmDialog],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  readonly ui = inject(UiService);
}
