import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AlertController } from '@ionic/angular/alert-controller';
import { IonButton } from '@ionic/angular/ion-button';
import { IonList } from '@ionic/angular/ion-list';
import { IonItem } from '@ionic/angular/ion-item';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonIcon } from '@ionic/angular/ion-icon';
import {
  banOutline,
  lockClosedOutline,
  logOutOutline,
  mailOutline,
  warningOutline,
} from 'ionicons/icons';
import { PageFrame } from '../../shared/identity/page-frame';
import { AccessiblePage } from '../../shared/identity/accessible-page';
import { Feedback } from '../../shared/identity/feedback';
import { Session } from '../../core/session/session';
import { identityError } from '../../core/api/identity-api';
import { BlocksApi } from '../../core/social/blocks-api';

@Component({
  imports: [PageFrame, Feedback, IonButton, RouterLink, IonList, IonItem, IonLabel, IonIcon],
  selector: 'app-settings-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<fc-page-frame back="/perfil"
    ><header class="page-heading">
      <div>
        <h1>Ajustes</h1>
        <p class="muted">Gestiona tu cuenta y el acceso a FCMatch.</p>
      </div>
    </header>
    <div class="settings-layout">
      <section class="settings-section">
        <h2>Cuenta</h2>
        <ion-list class="settings-list" lines="inset">
          <ion-item routerLink="/cambiar-correo" aria-label="Cambiar correo" [detail]="true"
            ><ion-icon slot="start" [icon]="mailIcon" aria-hidden="true" /><ion-label
              ><h3>Cambiar correo</h3>
              <p>Verifica tu nueva dirección antes de cambiarla.</p></ion-label
            ></ion-item
          >
          <ion-item routerLink="/cambiar-contrasena" aria-label="Cambiar contraseña" [detail]="true"
            ><ion-icon slot="start" [icon]="lockIcon" aria-hidden="true" /><ion-label
              ><h3>Cambiar contraseña</h3>
              <p>Actualiza tus credenciales de acceso.</p></ion-label
            ></ion-item
          >
        </ion-list>
      </section>
      <section class="settings-section">
        <h2>Privacidad y seguridad</h2>
        <ion-list class="settings-list" lines="inset">
          <ion-item
            routerLink="/ajustes/bloqueados"
            aria-label="Usuarios bloqueados"
            [detail]="true"
          >
            <ion-icon slot="start" [icon]="banIcon" aria-hidden="true" />
            <ion-label>
              <h3>Usuarios bloqueados</h3>
              <p>{{ blockedSummary() }}</p>
            </ion-label>
          </ion-item>
        </ion-list>
      </section>
      <section class="settings-section">
        <h2>Sesiones</h2>
        <div class="identity-card session-card">
          <p class="muted">Controla dónde permanece abierta tu cuenta.</p>
          <div class="settings-actions">
            <ion-button fill="outline" (click)="logout(false)" [disabled]="busy()"
              ><ion-icon slot="start" [icon]="logoutIcon" aria-hidden="true" />Cerrar
              sesión</ion-button
            ><ion-button
              class="danger-action"
              fill="outline"
              (click)="confirmAll()"
              [disabled]="busy()"
              ><ion-icon slot="start" [icon]="warningIcon" aria-hidden="true" />Cerrar todas las
              sesiones</ion-button
            >
          </div>
        </div>
      </section>
    </div>
    <fc-feedback [busy]="busy()" [error]="error()" />
  </fc-page-frame>`,
})
export class SettingsPage extends AccessiblePage {
  readonly mailIcon = mailOutline;
  readonly lockIcon = lockClosedOutline;
  readonly banIcon = banOutline;
  readonly logoutIcon = logOutOutline;
  readonly warningIcon = warningOutline;
  private readonly session = inject(Session);
  private readonly blocksApi = inject(BlocksApi);
  private readonly router = inject(Router);
  private readonly alerts = inject(AlertController);
  private blockedVersion = 0;

  readonly busy = signal(false);
  readonly error = signal('');
  readonly blockedTotal = signal<number | null>(null);
  readonly blockedSummary = computed(() => {
    const count = this.blockedTotal();
    if (count === null) return 'Gestiona las cuentas que has bloqueado.';
    if (count === 0) return 'Sin usuarios bloqueados.';
    if (count === 1) return '1 cuenta bloqueada.';
    return `${count} cuentas bloqueadas.`;
  });

  async confirmAll() {
    if (this.busy()) return;
    const alert = await this.alerts.create({
      header: '¿Cerrar todas las sesiones?',
      message: 'Se cerrarán también en este dispositivo.',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Cerrar todas',
          handler: () => {
            void this.logout(true);
          },
        },
      ],
    });
    await alert.present();
  }
  async logout(all: boolean) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.session.logout(all);
      await this.router.navigateByUrl('/iniciar-sesion', { replaceUrl: true });
    } catch (error) {
      this.error.set(identityError(error));
    } finally {
      this.busy.set(false);
    }
  }

  private async loadBlockedCount(): Promise<void> {
    const version = ++this.blockedVersion;
    const revision = this.session.revision();
    try {
      const page = await this.blocksApi.listBlocked(1, 1);
      if (version !== this.blockedVersion || revision !== this.session.revision()) return;
      this.blockedTotal.set(page.total);
    } catch {
      if (version === this.blockedVersion) this.blockedTotal.set(null);
    }
  }

  ionViewWillEnter(): void {
    void this.loadBlockedCount();
  }

  ionViewWillLeave(): void {
    ++this.blockedVersion;
    this.blockedTotal.set(null);
  }

  ionViewDidLeave() {
    this.error.set('');
  }
}
