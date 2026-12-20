import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { settingsOutline } from 'ionicons/icons';
import { PageFrame } from '../../shared/identity/page-frame';
import { AccessiblePage } from '../../shared/identity/accessible-page';
import { ProfileDetails } from '../../shared/identity/profile-details';
import { Feedback } from '../../shared/identity/feedback';
import { IdentityApi, identityError } from '../../core/api/identity-api';
import { Session } from '../../core/session/session';
import type { NumericPublicProfile } from '../../core/api/types.gen';
import { SearchReturn, TournamentProfileReturn } from '../../shared/identity/search-return';

@Component({
  imports: [PageFrame, ProfileDetails, Feedback, IonButton, IonIcon, RouterLink],
  selector: 'app-profile-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<fc-page-frame
    [publicView]="publicView"
    [back]="returnTo()"
    [historyBack]="!!returnTo()"
    ><section class="profile-page-layout">
      <h1>{{ publicView ? 'Perfil' : 'Mi perfil' }}</h1>
      @if (!publicView && session.profile()) {
        <div class="actions">
          <ion-button class="profile-edit-action" fill="outline" routerLink="/editar-perfil"
            >Editar perfil</ion-button
          >
          <ion-button class="profile-settings-action" fill="outline" routerLink="/ajustes"
            ><ion-icon slot="start" [icon]="settingsIcon" aria-hidden="true" />Ajustes</ion-button
          >
        </div>
      }
      <fc-feedback [busy]="busy()" [error]="error()" />
      @if (error()) {
        <ion-button fill="outline" (click)="load()" [disabled]="busy()">Reintentar</ion-button>
      }
      @if (publicView ? publicProfile() : session.profile()?.profile; as p) {
        <section class="identity-card profile-card">
          <fc-profile-details
            [profile]="p"
            [email]="publicView ? '' : (session.profile()?.email ?? '')"
          />
        </section>
        <div class="profile-empty">
          <section class="profile-content-section">
            <h2>Estadísticas</h2>
            <div class="identity-card empty-state"><p class="muted">Aún no disponibles.</p></div>
          </section>
          <section class="profile-content-section">
            <h2>Historial</h2>
            <div class="identity-card empty-state">
              <p class="muted">Sin torneos finalizados.</p>
            </div>
          </section>
        </div>
      }
    </section>
  </fc-page-frame>`,
})
export class ProfilePage extends AccessiblePage {
  readonly settingsIcon = settingsOutline;
  private readonly api = inject(IdentityApi);
  private readonly route = inject(ActivatedRoute);
  readonly session = inject(Session);
  readonly publicView = this.route.snapshot.data['publicView'] === true;
  private readonly searchReturn = inject(SearchReturn);
  private readonly tournamentReturn = inject(TournamentProfileReturn);
  private readonly profileTarget = this.route.snapshot.paramMap.get('publicId') ?? '';
  searchBack() {
    return this.publicView && this.searchReturn.read()?.target === this.profileTarget;
  }
  returnTo() {
    if (!this.publicView) return '';
    return this.searchBack()
      ? '/amigos?vista=buscar'
      : this.tournamentReturn.origin(this.profileTarget);
  }
  readonly publicProfile = signal<NumericPublicProfile | undefined>(undefined);
  readonly busy = signal(false);
  readonly error = signal('');
  async load() {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      if (this.publicView)
        this.publicProfile.set(
          await this.api.publicProfile(this.route.snapshot.paramMap.get('publicId') ?? ''),
        );
      else this.session.profile.set(await this.api.own());
    } catch (error) {
      this.error.set(identityError(error));
    } finally {
      this.busy.set(false);
    }
  }
  ionViewWillEnter() {
    void this.load();
  }
}
