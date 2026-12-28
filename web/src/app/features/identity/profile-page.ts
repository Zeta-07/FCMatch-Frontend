import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  HostListener,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import {
  banOutline,
  checkmarkCircleOutline,
  ellipsisHorizontal,
  flagOutline,
  lockClosedOutline,
  personAddOutline,
  personRemoveOutline,
  settingsOutline,
  timeOutline,
} from 'ionicons/icons';
import { PageFrame } from '../../shared/identity/page-frame';
import { AccessiblePage } from '../../shared/identity/accessible-page';
import { ProfileDetails } from '../../shared/identity/profile-details';
import { Feedback } from '../../shared/identity/feedback';
import { IdentityApi, formatModerationUntil, identityError } from '../../core/api/identity-api';
import { Session } from '../../core/session/session';
import { FriendsApi } from '../../core/social/friends-api';
import { BlocksApi } from '../../core/social/blocks-api';
import { buildUserReportContext, ReportContext } from '../../core/social/reports-api';
import {
  blockUserConfirm,
  cancelRequestConfirm,
  removeFriendConfirm,
} from '../../core/social/confirm-presets';
import {
  formatCooldownLabel,
  isProfileUnavailableError,
  socialErrorMessage,
} from '../../core/social/social-error';
import { UiService } from '../../core/proto/ui';
import { ReportModal } from '../../shared/social/report-modal';
import type { NumericPublicProfile } from '../../core/api/types.gen';
import {
  buildAmigosReturnUrl,
  SearchReturn,
  TournamentProfileReturn,
} from '../../shared/identity/search-return';

@Component({
  imports: [PageFrame, ProfileDetails, Feedback, ReportModal, IonButton, IonIcon, RouterLink],
  selector: 'app-profile-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<fc-page-frame
    [publicView]="publicView"
    [back]="returnTo()"
    [historyBack]="!!returnTo()"
    ><section class="profile-page-layout">
      <h1>{{ publicView ? 'Perfil' : 'Mi perfil' }}</h1>
      @if (!publicView && activeView() && session.profile()) {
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

      @if (!publicView && activeView() && session.profile()?.accountRestriction; as restriction) {
        <section class="identity-card account-restriction-banner" role="status" aria-live="polite">
          <div class="account-restriction-head">
            <ion-icon [icon]="timeIcon" aria-hidden="true" />
            <h2>Cuenta con restricciones temporales</h2>
          </div>
          <p>
            Algunas acciones nuevas (crear o publicar torneos, inscribirte o enviar solicitudes e
            invitaciones) están pausadas hasta el
            <strong>{{ formatRestrictionUntil(restriction.expiresAt) }}</strong>.
          </p>
          <p class="muted">
            Puedes seguir completando tus torneos, partidos y responsabilidades vigentes.
            @if (restriction.supportContact) {
              Si necesitas ayuda, escribe a {{ restriction.supportContact }}.
            }
          </p>
        </section>
      }

      @if (publicView && unavailable()) {
        <section class="identity-card restricted-profile-card" role="status">
          <span class="social-modal-icon tone-muted" aria-hidden="true">
            <ion-icon [icon]="lockIcon" />
          </span>
          <h2>Este perfil no está disponible</h2>
          <p class="muted">No puedes consultar la información de este usuario.</p>
          <ion-button fill="outline" (click)="goBack()">Volver</ion-button>
        </section>
      } @else if (
        activeView() && (publicView ? publicProfile() : session.profile()?.profile);
        as p
      ) {
        <section class="identity-card profile-card">
          <fc-profile-details
            [profile]="p"
            [email]="publicView ? '' : (session.profile()?.email ?? '')"
          />

          @if (publicView && session.authenticated() && !isSelf(p)) {
            <div class="profile-social-bar">
              <div class="profile-social-primary">
                @switch (relationshipKind(p)) {
                  @case ('friends') {
                    <span class="row-state row-state--success">
                      <ion-icon [icon]="checkIcon" aria-hidden="true" />
                      Amigos
                    </span>
                  }
                  @case ('outgoing_request') {
                    <span class="row-state row-state--warning">Solicitud enviada</span>
                    @if (p.relationship?.requestId) {
                      <ion-button
                        fill="outline"
                        class="danger-action"
                        (click)="cancelRequest(p)"
                        [disabled]="acting()"
                      >
                        Cancelar solicitud
                      </ion-button>
                    }
                  }
                  @case ('incoming_request') {
                    <ion-button class="accept-btn" (click)="respondIncoming(p)">
                      Responder solicitud
                    </ion-button>
                  }
                  @case ('cooldown') {
                    <span class="row-state row-state--muted">
                      <ion-icon [icon]="timeIcon" aria-hidden="true" />
                      {{ formatCooldown(p.relationship?.cooldownUntil) }}
                    </span>
                  }
                  @default {
                    <ion-button class="action" (click)="sendFriendRequest(p)" [disabled]="acting()">
                      <ion-icon slot="start" [icon]="addIcon" aria-hidden="true" />
                      Añadir amigo
                    </ion-button>
                  }
                }
              </div>

              <div class="row-menu-wrap">
                <ion-button
                  fill="outline"
                  class="profile-more-btn"
                  aria-haspopup="menu"
                  [attr.aria-expanded]="openMenu()"
                  aria-label="Más opciones"
                  [disabled]="acting()"
                  (click)="toggleMenu($event)"
                >
                  <ion-icon slot="start" [icon]="moreIcon" aria-hidden="true" />
                  Más opciones
                </ion-button>
                @if (openMenu()) {
                  <div class="row-menu" role="menu">
                    @if (p.relationship?.status === 'friends') {
                      <button
                        type="button"
                        class="row-menu-item"
                        role="menuitem"
                        (click)="removeFriend(p)"
                      >
                        <ion-icon [icon]="removeIcon" aria-hidden="true" />
                        <span>Eliminar amistad</span>
                      </button>
                    }
                    <button
                      type="button"
                      class="row-menu-item"
                      role="menuitem"
                      (click)="openReport(p)"
                    >
                      <ion-icon [icon]="flagIcon" aria-hidden="true" />
                      <span>Denunciar</span>
                    </button>
                    <button
                      type="button"
                      class="row-menu-item danger-item"
                      role="menuitem"
                      (click)="blockUser(p)"
                    >
                      <ion-icon [icon]="banIcon" aria-hidden="true" />
                      <span>Bloquear usuario</span>
                    </button>
                  </div>
                }
              </div>
            </div>
          }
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

    @defer (when reportContext()) {
      <fc-report-modal [context]="reportContext()" (closed)="reportContext.set(null)" />
    }
  </fc-page-frame>`,
})
export class ProfilePage extends AccessiblePage {
  readonly settingsIcon = settingsOutline;
  readonly lockIcon = lockClosedOutline;
  readonly addIcon = personAddOutline;
  readonly checkIcon = checkmarkCircleOutline;
  readonly timeIcon = timeOutline;
  readonly moreIcon = ellipsisHorizontal;
  readonly removeIcon = personRemoveOutline;
  readonly flagIcon = flagOutline;
  readonly banIcon = banOutline;

  private readonly api = inject(IdentityApi);
  private readonly friendsApi = inject(FriendsApi);
  private readonly blocksApi = inject(BlocksApi);
  private readonly ui = inject(UiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  readonly session = inject(Session);
  readonly activeView = signal(true);
  readonly publicView = this.route.snapshot.data['publicView'] === true;
  private readonly searchReturn = inject(SearchReturn);
  private readonly tournamentReturn = inject(TournamentProfileReturn);
  private loadVersion = 0;

  private profileTarget(): string {
    return this.route.snapshot.paramMap.get('publicId') ?? '';
  }

  readonly returnTo = computed(() => {
    if (!this.publicView) return '';
    const target = this.profileTarget();
    const snapshot = this.searchReturn.read();
    if (snapshot?.target === target) return buildAmigosReturnUrl(snapshot);
    const tournamentOrigin = this.tournamentReturn.origin(target);
    if (tournamentOrigin) return tournamentOrigin;
    const origin = this.route.snapshot.queryParamMap.get('origen');
    if (origin === 'torneos') return '/torneos';
    if (origin === 'avisos') return '/avisos';
    if (origin === 'amigos') return '/amigos';
    return '';
  });

  readonly publicProfile = signal<NumericPublicProfile | undefined>(undefined);
  readonly unavailable = signal(false);
  readonly busy = signal(false);
  readonly acting = signal(false);
  readonly error = signal('');
  readonly openMenu = signal(false);
  readonly reportContext = signal<ReportContext | null>(null);

  @HostListener('document:click', ['$event'])
  closeMenuOnOutsideClick(event: Event): void {
    if (!this.openMenu()) return;
    if (event.target instanceof Element && event.target.closest('.row-menu-wrap')) return;
    this.openMenu.set(false);
  }

  @HostListener('document:keydown.escape')
  closeMenuOnEscape(): void {
    if (this.openMenu()) this.openMenu.set(false);
  }

  toggleMenu(event: Event): void {
    event.stopPropagation();
    this.openMenu.update((open) => !open);
  }

  isSelf(p: NumericPublicProfile): boolean {
    return (
      p.relationship?.status === 'self' ||
      p.publicNumber === this.session.profile()?.profile?.publicNumber
    );
  }

  relationshipKind(
    p: NumericPublicProfile,
  ): 'friends' | 'outgoing_request' | 'incoming_request' | 'cooldown' | 'none' {
    const rel = p.relationship;
    if (!rel || rel.status === 'self') return 'none';
    if (rel.status === 'none' && !rel.canSendRequest) return 'cooldown';
    return rel.status;
  }

  formatCooldown(iso: string | null | undefined): string {
    return formatCooldownLabel(iso);
  }

  formatRestrictionUntil(iso: string | null | undefined): string {
    return formatModerationUntil(iso) || 'el vencimiento de la medida';
  }

  goBack(): void {
    const target =
      this.returnTo() || (this.session.authenticated() ? '/amigos' : '/iniciar-sesion');
    void this.router.navigateByUrl(target, { replaceUrl: true });
  }

  async load(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.unavailable.set(false);
    const version = ++this.loadVersion;
    const revision = this.session.revision();
    try {
      if (this.publicView) {
        const profile = await this.api.publicProfile(this.profileTarget());
        if (version !== this.loadVersion) return;
        this.publicProfile.set(profile);
      } else {
        const own = await this.api.own();
        if (version !== this.loadVersion || revision !== this.session.revision()) return;
        this.session.profile.set(own);
      }
    } catch (error) {
      if (version !== this.loadVersion) return;
      if (this.publicView && isProfileUnavailableError(error)) {
        this.publicProfile.set(undefined);
        this.unavailable.set(true);
      } else {
        this.error.set(identityError(error));
      }
    } finally {
      if (version === this.loadVersion) this.busy.set(false);
    }
  }

  async sendFriendRequest(p: NumericPublicProfile): Promise<void> {
    if (this.acting()) return;
    this.acting.set(true);
    const revision = this.session.revision();
    try {
      const created = await this.friendsApi.sendRequest(p.publicNumber);
      if (revision !== this.session.revision()) return;
      this.publicProfile.set({
        ...p,
        relationship: {
          status: 'outgoing_request',
          requestId: created.id,
          canSendRequest: false,
          cooldownUntil: null,
        },
      });
      void this.ui.notify(`Solicitud enviada a @${p.username}.`, 'success');
    } catch (err) {
      if (revision !== this.session.revision()) return;
      void this.ui.notify(socialErrorMessage(err), 'danger');
    } finally {
      this.acting.set(false);
    }
  }

  async cancelRequest(p: NumericPublicProfile): Promise<void> {
    const requestId = p.relationship?.requestId;
    if (!requestId || this.acting()) return;
    const confirmed = await this.ui.confirm(cancelRequestConfirm(p.username));
    if (!confirmed) return;
    this.acting.set(true);
    const revision = this.session.revision();
    try {
      await this.friendsApi.cancelRequest(requestId);
      if (revision !== this.session.revision()) return;
      void this.ui.notify('Solicitud cancelada.');
      this.acting.set(false);
      await this.load();
    } catch (err) {
      if (revision !== this.session.revision()) return;
      void this.ui.notify(socialErrorMessage(err), 'danger');
      this.acting.set(false);
    }
  }

  respondIncoming(p: NumericPublicProfile): void {
    const requestId = p.relationship?.requestId;
    const tree = this.router.createUrlTree(['/amigos'], {
      queryParams: {
        vista: 'solicitudes',
        tipo: 'recibidas',
        ...(requestId ? { detalle: requestId } : {}),
      },
    });
    void this.router.navigateByUrl(tree);
  }

  async removeFriend(p: NumericPublicProfile): Promise<void> {
    this.openMenu.set(false);
    if (this.acting()) return;
    const confirmed = await this.ui.confirm(removeFriendConfirm(p.username));
    if (!confirmed) return;
    this.acting.set(true);
    const revision = this.session.revision();
    try {
      await this.friendsApi.removeFriend(p.publicNumber);
      if (revision !== this.session.revision()) return;
      void this.ui.notify(`Eliminaste a @${p.username} de Mis amigos.`);
      this.acting.set(false);
      await this.load();
    } catch (err) {
      if (revision !== this.session.revision()) return;
      void this.ui.notify(socialErrorMessage(err), 'danger');
      this.acting.set(false);
    }
  }

  openReport(p: NumericPublicProfile): void {
    this.openMenu.set(false);
    this.reportContext.set(
      buildUserReportContext({
        publicId: p.publicNumber,
        publicNumber: p.publicNumber,
        username: p.username,
        hasAvatar: !!p.avatar?.url,
      }),
    );
  }

  async blockUser(p: NumericPublicProfile): Promise<void> {
    this.openMenu.set(false);
    if (this.acting()) return;
    const confirmed = await this.ui.confirm(blockUserConfirm(p.username));
    if (!confirmed) return;
    this.acting.set(true);
    const revision = this.session.revision();
    try {
      await this.blocksApi.block(p.publicNumber);
      if (revision !== this.session.revision()) return;
      this.publicProfile.set(undefined);
      this.unavailable.set(true);
      void this.ui.notify(`Bloqueaste a @${p.username}.`);
    } catch (err) {
      if (revision !== this.session.revision()) return;
      void this.ui.notify(socialErrorMessage(err), 'danger');
    } finally {
      this.acting.set(false);
    }
  }

  ionViewWillEnter(): void {
    this.activeView.set(true);
    void this.load();
  }

  ionViewWillLeave(): void {
    ++this.loadVersion;
    this.activeView.set(false);
    this.openMenu.set(false);
    this.reportContext.set(null);
    if (this.publicView) {
      this.publicProfile.set(undefined);
      this.unavailable.set(false);
      this.error.set('');
    }
    this.cdr.detectChanges();
  }
}
