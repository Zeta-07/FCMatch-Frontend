import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonSegment } from '@ionic/angular/ion-segment';
import { IonSegmentButton } from '@ionic/angular/ion-segment-button';
import { IonSelect } from '@ionic/angular/ion-select';
import { IonSelectOption } from '@ionic/angular/ion-select-option';
import {
  arrowForwardOutline,
  copyOutline,
  linkOutline,
  lockClosedOutline,
  peopleOutline,
  personAddOutline,
  playOutline,
  shareSocialOutline,
  swapHorizontalOutline,
  trashOutline,
  warningOutline,
} from 'ionicons/icons';
import { PrototypeRole } from '../../../core/proto/models';
import type { TournamentVM } from '../../../core/tournaments/tournaments-store';
import { PrototypeStore } from '../../../core/tournaments/tournaments-store';
import { WEB_CLIENT_URL } from '../../../core/api/api-base-url';
import {
  matchProgress,
  openDisputes,
  playerName,
  playersLabel,
} from '../../../core/proto/selectors';
import { UiService } from '../../../core/proto/ui';
import { InvitationsApi } from '../../../core/social/invitations-api';
import { revokeInvitationConfirm } from '../../../core/social/confirm-presets';
import { formatLocalDate, socialErrorMessage } from '../../../core/social/social-error';
import { Session } from '../../../core/session/session';
import { Pager } from '../../../shared/proto/pager';
import { SocialAvatar } from '../../../shared/social/social-avatar';
import { FriendPickerModal } from '../../../shared/social/friend-picker-modal';
import { invitationPresentation } from '../../../shared/social/invitation-modal';
import type { TournamentInvitationItem } from '../../../core/api/types.gen';

@Component({
  selector: 'fc-admin-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonButton,
    IonIcon,
    IonLabel,
    IonSegment,
    IonSegmentButton,
    IonSelect,
    IonSelectOption,
    Pager,
    SocialAvatar,
    FriendPickerModal,
  ],
  template: `
    @if (role() !== 'organizer' && role() !== 'collaborator') {
      <div class="gate-panel">
        <span class="gate-panel__icon" aria-hidden="true">
          <ion-icon [icon]="lock" />
        </span>
        <h2>Solo organización</h2>
        <p>Esta sección se abre con un rol de organización.</p>
      </div>
    } @else {
      @if (role() === 'organizer') {
        <section class="admin-card">
          <header class="admin-card__head">
            <h2 class="admin-card__title">Enlace y código</h2>
            <span class="meta meta--tight"
              >{{ tournament().participants.length }} / {{ tournament().maxParticipants }}</span
            >
          </header>
          <div class="invite-code" [class.is-readonly]="readOnly()">
            <span>{{ tournament().inviteCode }}</span>
            @if (!readOnly()) {
              <ion-button
                fill="clear"
                class="icon-button"
                (click)="copyCode()"
                aria-label="Copiar código"
              >
                <ion-icon slot="icon-only" [icon]="copy" aria-hidden="true" />
              </ion-button>
            }
          </div>
          @if (!readOnly()) {
            <div class="invite-actions">
              <ion-button
                fill="outline"
                class="outline-action"
                size="small"
                [disabled]="!invitationActive()"
                (click)="copyLink()"
              >
                <ion-icon slot="start" [icon]="link" aria-hidden="true" />Copiar enlace
              </ion-button>
              <ion-button
                fill="clear"
                class="quiet-action"
                size="small"
                [disabled]="!invitationActive()"
                (click)="shareInvitation()"
              >
                <ion-icon slot="start" [icon]="shareIcon" aria-hidden="true" />Compartir
              </ion-button>
            </div>
          }
          @if (!invitationActive()) {
            <p class="meta meta--tight invite-note">
              {{
                tournament().status === 'draft'
                  ? 'La invitación se activa al publicar el torneo.'
                  : 'Las inscripciones están cerradas; el código se conserva como referencia.'
              }}
            </p>
          }
          @if (readOnly()) {
            <div class="admin-row">
              <div class="admin-row__body">
                <strong>Jugadores</strong>
                <span>{{ playerCount() }} en el torneo</span>
              </div>
            </div>
          } @else {
            <div class="admin-row">
              <div class="admin-row__body">
                <strong>Jugadores</strong>
                <span>Altas, expulsiones y colaboradores</span>
              </div>
              <ion-button fill="clear" class="quiet-action" (click)="goPlayers.emit()">
                Gestionar
                <ion-icon slot="end" [icon]="arrow" aria-hidden="true" />
              </ion-button>
            </div>
          }
        </section>

        <section class="admin-card admin-invitations-card">
          <header class="admin-card__head">
            <div>
              <h2 class="admin-card__title">Invitaciones personales</h2>
              <span class="meta meta--tight">{{ pendingInvitationsLabel() }}</span>
            </div>
            <ion-button
              class="action"
              size="small"
              [disabled]="!invitationActive() || isFull()"
              (click)="openPicker()"
            >
              <ion-icon slot="start" [icon]="addFriendIcon" aria-hidden="true" />
              Invitar amigos
            </ion-button>
          </header>

          @if (!invitationActive()) {
            <p class="meta meta--tight invite-note">
              Solo pueden enviarse invitaciones personales mientras el torneo esté abierto.
            </p>
          } @else if (isFull()) {
            <p class="meta meta--tight invite-note" role="status">
              El torneo está lleno. No se pueden enviar nuevas invitaciones; las pendientes siguen
              activas.
            </p>
          }

          <ion-segment
            class="inner-segment"
            [value]="invFilter()"
            (ionChange)="selectInvFilter($event.detail.value)"
            aria-label="Filtrar invitaciones enviadas"
          >
            <ion-segment-button value="pending">
              <ion-label>Pendientes ({{ invPendingTotal() }})</ion-label>
            </ion-segment-button>
            <ion-segment-button value="history">
              <ion-label>Historial</ion-label>
            </ion-segment-button>
          </ion-segment>

          @if (invError()) {
            <div class="social-inline-banner tone-danger" role="alert">
              <p>{{ invError() }}</p>
            </div>
            <ion-button fill="outline" size="small" (click)="reloadInvitations()">
              Reintentar
            </ion-button>
          } @else if (!invLoading() && !sentInvitations().length) {
            <p class="meta meta--tight" role="status">
              {{
                invFilter() === 'pending'
                  ? 'No hay invitaciones pendientes.'
                  : 'Sin invitaciones en el historial.'
              }}
            </p>
          } @else if (sentInvitations().length) {
            <ul class="social-list admin-invitations-list" aria-label="Invitaciones enviadas">
              @for (inv of sentInvitations(); track inv.id) {
                <li class="social-row">
                  <div class="social-identity-static">
                    <fc-social-avatar
                      [username]="inv.invitee.username"
                      [avatarUrl]="inv.invitee.avatar?.url"
                      [suppressed]="inv.invitee.avatarSuppressed"
                    />
                    <div class="social-copy">
                      <span class="social-name">&#64;{{ inv.invitee.username }}</span>
                      <span class="search-public-id">ID {{ inv.invitee.publicNumber }}</span>
                      <span class="social-meta">Enviada el {{ formatDate(inv.createdAt) }}</span>
                    </div>
                  </div>
                  <div class="social-row-actions">
                    @if (inv.status === 'pending' && invitationActive()) {
                      <ion-button
                        fill="outline"
                        size="small"
                        class="danger-action"
                        [disabled]="revokingId() === inv.id"
                        (click)="revokeInvitation(inv)"
                      >
                        Revocar invitación
                      </ion-button>
                    } @else {
                      <span [class]="'row-state row-state--' + invitationTone(inv)">
                        {{ invitationLabel(inv) }}
                      </span>
                    }
                  </div>
                </li>
              }
            </ul>

            <fc-pager
              [page]="invPage()"
              [total]="invTotal()"
              [pageSize]="4"
              label="invitaciones enviadas"
              (pageChange)="invPage.set($event)"
            />
          }
        </section>

        @defer (when pickerOpen()) {
          <fc-friend-picker-modal
            [tournamentId]="pickerOpen() ? tournament().id : null"
            [tournamentName]="tournament().name"
            (invited)="onFriendInvited()"
            (closed)="pickerOpen.set(false)"
          />
        }
      }

      <section class="admin-card">
        <header class="admin-card__head">
          <h2 class="admin-card__title">Competición</h2>
          <span class="meta meta--tight">{{ progressLabel() }}</span>
        </header>
        @if (tournament().status === 'open') {
          @if (canStart()) {
            <div class="admin-row">
              <div class="admin-row__body">
                <strong>Listo para iniciar</strong>
                <span>{{ playerCount() }}</span>
              </div>
              <ion-button class="action" (click)="start.emit()">
                <ion-icon slot="start" [icon]="play" aria-hidden="true" />Iniciar
              </ion-button>
            </div>
          } @else {
            <div class="admin-row">
              <div class="admin-row__body">
                <strong>Faltan jugadores</strong>
                <span>Mínimo 8 para iniciar</span>
              </div>
              <ion-button fill="outline" class="outline-action" disabled>Iniciar</ion-button>
            </div>
          }
        }
        @if (disputes().length && !readOnly()) {
          <div class="admin-row">
            <div class="admin-row__body">
              <strong>{{ disputes().length }} disputa abierta</strong>
              <span>Revisión de evidencias</span>
            </div>
            <ion-button fill="clear" class="quiet-action" (click)="reviewDisputes.emit()">
              Revisar
            </ion-button>
          </div>
        }
        @if (disputes().length && readOnly()) {
          <p class="meta">Las disputas quedaron cerradas con el torneo.</p>
        }
        @if (!disputes().length && tournament().status === 'in_progress') {
          <p class="meta">Sin disputas pendientes.</p>
        }
        @if (tournament().status === 'draft') {
          @if (role() === 'organizer' && !readOnly()) {
            <div class="admin-row">
              <div class="admin-row__body">
                <strong>Borrador listo para publicar</strong>
                <span>Revisa la configuración antes de abrir las inscripciones.</span>
              </div>
              <ion-button class="action" (click)="publish()">Publicar</ion-button>
            </div>
          } @else {
            <p class="meta">Se habilita cuando el organizador publique el torneo.</p>
          }
        }
        @if (tournament().status === 'finished') {
          <p class="meta">Competición cerrada.</p>
        }
        @if (tournament().status === 'cancelled') {
          <p class="meta">Torneo cancelado. No admite acciones pendientes.</p>
        }
      </section>

      @if (readOnly()) {
        <section class="admin-card">
          <header class="admin-card__head">
            <h2 class="admin-card__title">Organización</h2>
            <span class="meta meta--tight">{{ collaboratorLabel() }}</span>
          </header>
          <div class="admin-row">
            <div class="admin-row__body">
              <strong>{{ name(tournament().organizerId) }}</strong>
              <span>Organizador</span>
            </div>
          </div>
          @for (id of tournament().collaboratorIds; track id) {
            <div class="admin-row">
              <div class="admin-row__body">
                <strong>{{ name(id) }}</strong>
                <span>Colaborador</span>
              </div>
            </div>
          }
          @if (!tournament().collaboratorIds.length) {
            <p class="meta">Sin colaboradores.</p>
          }
        </section>
      } @else if (role() === 'organizer') {
        <section class="admin-card">
          <header class="admin-card__head">
            <h2 class="admin-card__title">Organización</h2>
            <span class="meta meta--tight">{{ collaboratorLabel() }}</span>
          </header>
          @for (id of tournament().collaboratorIds; track id) {
            <div class="admin-row">
              <div class="admin-row__body">
                <strong>{{ name(id) }}</strong>
                <span>Colaborador</span>
              </div>
              <ion-button fill="clear" class="quiet-action" (click)="removeCollaborator(id)">
                Quitar
              </ion-button>
            </div>
          }
          @if (collaboratorCandidates().length) {
            <h3 class="field-label">Añadir colaborador</h3>
            <ion-select
              fill="outline"
              interface="popover"
              placeholder="Elegir jugador"
              [value]="selectedCollaborator()"
              (ionChange)="addCollaborator($event)"
              aria-label="Añadir colaborador"
            >
              @for (member of collaboratorCandidates(); track member.id) {
                <ion-select-option [value]="member.id">{{ member.username }}</ion-select-option>
              }
            </ion-select>
          } @else {
            <p class="meta">Todos los jugadores ya colaboran.</p>
          }

          @if (transferCandidates().length) {
            <div class="admin-row">
              <div class="admin-row__body">
                <strong>Transferir organización</strong>
                <span>Entrega el torneo a otro jugador</span>
              </div>
            </div>
            <h3 class="field-label">Nuevo organizador</h3>
            <ion-select
              fill="outline"
              interface="popover"
              placeholder="Elegir jugador"
              [value]="selectedOrganizer()"
              (ionChange)="transfer($event)"
              aria-label="Transferir organización"
            >
              @for (member of transferCandidates(); track member.id) {
                <ion-select-option [value]="member.id">{{ member.username }}</ion-select-option>
              }
            </ion-select>
          }
        </section>
      }

      @if (canCancel()) {
        <section class="admin-card">
          <header class="admin-card__head">
            <h2 class="admin-card__title admin-card__title--danger">Cancelar torneo</h2>
            <ion-icon [icon]="warning" aria-hidden="true" />
          </header>
          <p class="meta">
            Detiene la competición. Los partidos sin confirmar se cancelan; se conservan los
            resultados confirmados y las evidencias.
          </p>
          <ion-button expand="block" class="danger-action" (click)="cancel()">
            <ion-icon slot="start" [icon]="trash" aria-hidden="true" />Cancelar torneo
          </ion-button>
        </section>
      }
    }
  `,
})
export class AdminSection {
  readonly tournament = input.required<TournamentVM>();
  readonly role = input.required<PrototypeRole>();
  readonly start = output<void>();
  readonly goPlayers = output<void>();
  readonly reviewDisputes = output<void>();

  private readonly store = inject(PrototypeStore);
  private readonly webBase = inject(WEB_CLIENT_URL);
  private readonly ui = inject(UiService);
  private readonly invitationsApi = inject(InvitationsApi);
  private readonly session = inject(Session);
  readonly selectedCollaborator = signal('');
  readonly selectedOrganizer = signal('');
  readonly lock = lockClosedOutline;
  readonly copy = copyOutline;
  readonly link = linkOutline;
  readonly shareIcon = shareSocialOutline;
  readonly arrow = arrowForwardOutline;
  readonly play = playOutline;
  readonly warning = warningOutline;
  readonly trash = trashOutline;
  readonly people = peopleOutline;
  readonly addFriendIcon = personAddOutline;
  readonly swap = swapHorizontalOutline;

  readonly pickerOpen = signal(false);
  readonly invFilter = signal<'pending' | 'history'>('pending');
  readonly invPage = signal(1);
  readonly invTotal = signal(0);
  readonly invPendingTotal = signal(0);
  readonly sentInvitations = signal<TournamentInvitationItem[]>([]);
  readonly invLoading = signal(false);
  readonly invError = signal('');
  readonly revokingId = signal('');
  private invVersion = 0;

  readonly isFull = computed(
    () => this.tournament().participants.length >= this.tournament().maxParticipants,
  );
  readonly pendingInvitationsLabel = computed(() => {
    const count = this.invPendingTotal();
    return count === 1 ? '1 pendiente' : `${count} pendientes`;
  });

  constructor() {
    effect(() => {
      if (this.role() !== 'organizer') return;
      const tournamentId = this.tournament().id;
      const filter = this.invFilter();
      const page = this.invPage();
      this.session.revision();
      untracked(() => {
        void this.loadSentInvitations(tournamentId, filter, page);
      });
    });
  }

  formatDate(iso: string): string {
    return formatLocalDate(iso);
  }

  invitationLabel(inv: TournamentInvitationItem): string {
    return invitationPresentation(inv).label;
  }

  invitationTone(inv: TournamentInvitationItem): string {
    return invitationPresentation(inv).tone;
  }

  openPicker(): void {
    if (!this.invitationActive() || this.isFull()) return;
    this.pickerOpen.set(true);
  }

  selectInvFilter(value: string | number | undefined): void {
    const next = value === 'history' ? 'history' : 'pending';
    if (next === this.invFilter()) return;
    this.invFilter.set(next);
    this.invPage.set(1);
  }

  onFriendInvited(): void {
    void this.reloadInvitations();
  }

  reloadInvitations(): void {
    void this.loadSentInvitations(this.tournament().id, this.invFilter(), this.invPage());
  }

  private async loadSentInvitations(
    tournamentId: string,
    filter: 'pending' | 'history',
    page: number,
  ): Promise<void> {
    const version = ++this.invVersion;
    const revision = this.session.revision();
    this.invLoading.set(true);
    this.invError.set('');
    try {
      const [primary, pendingCount] = await Promise.all([
        this.invitationsApi.listTournamentInvitations(tournamentId, filter, page, 4),
        filter === 'history'
          ? this.invitationsApi
              .listTournamentInvitations(tournamentId, 'pending', 1, 1)
              .catch(() => null)
          : Promise.resolve(null),
      ]);
      if (version !== this.invVersion || revision !== this.session.revision()) return;
      if (filter === 'pending') {
        this.invPendingTotal.set(primary.total);
      } else if (pendingCount) {
        this.invPendingTotal.set(pendingCount.total);
      }
      if (!primary.items.length && page > 1 && primary.total > 0) {
        this.invPage.set(Math.max(1, Math.ceil(primary.total / 4)));
        return;
      }
      this.sentInvitations.set(primary.items);
      this.invTotal.set(primary.total);
    } catch (err) {
      if (version !== this.invVersion || revision !== this.session.revision()) return;
      this.invError.set(socialErrorMessage(err));
    } finally {
      if (version === this.invVersion) this.invLoading.set(false);
    }
  }

  async revokeInvitation(inv: TournamentInvitationItem): Promise<void> {
    if (this.revokingId()) return;
    const confirmed = await this.ui.confirm(revokeInvitationConfirm(inv.invitee.username));
    if (!confirmed) return;
    this.revokingId.set(inv.id);
    const revision = this.session.revision();
    try {
      await this.invitationsApi.revokeTournamentInvitation(this.tournament().id, inv.id);
      if (revision !== this.session.revision()) return;
      void this.ui.notify('Invitación revocada.');
      await this.loadSentInvitations(this.tournament().id, this.invFilter(), this.invPage());
    } catch (err) {
      if (revision !== this.session.revision()) return;
      void this.ui.notify(socialErrorMessage(err), 'danger');
    } finally {
      this.revokingId.set('');
    }
  }

  readonly disputes = computed(() => openDisputes(this.tournament()));
  readonly playerCount = computed(() => playersLabel(this.tournament().participants.length));
  readonly collaboratorLabel = computed(() => {
    const count = this.tournament().collaboratorIds.length;
    return count === 1 ? '1 colaborador' : `${count} colaboradores`;
  });
  readonly canStart = computed(
    () => this.store.canStart(this.tournament()) && this.tournament().participants.length >= 8,
  );
  readonly canCancel = computed(() => this.store.canCancel(this.tournament()));
  readonly invitationActive = computed(() => this.tournament().status === 'open');
  readonly readOnly = computed(
    () => this.tournament().status === 'finished' || this.tournament().status === 'cancelled',
  );
  readonly progressLabel = computed(() => {
    const progress = matchProgress(this.tournament());
    return progress.total ? `${progress.confirmed} / ${progress.total}` : 'Sin partidos';
  });
  readonly collaboratorCandidates = computed(() => {
    const t = this.tournament();
    return t.participants.filter(
      (p) =>
        p.id !== t.organizerId &&
        p.participationStatus === 'active' &&
        p.status === 'active' &&
        !t.collaboratorIds.includes(p.id),
    );
  });
  readonly transferCandidates = computed(() =>
    this.tournament().participants.filter(
      (p) => p.id !== this.tournament().organizerId && p.participationStatus === 'active',
    ),
  );

  name(id: string): string {
    return playerName(this.tournament(), id);
  }

  async copyCode(): Promise<void> {
    if (this.readOnly()) return;
    try {
      await navigator.clipboard.writeText(this.tournament().inviteCode);
      await this.ui.notify('Código copiado', 'success');
    } catch {
      await this.ui.notify('No se pudo copiar el código');
    }
  }

  async copyLink(): Promise<void> {
    if (!this.invitationActive()) return;
    try {
      await navigator.clipboard.writeText(this.joinUrl());
      await this.ui.notify('Enlace de invitación copiado', 'success');
    } catch {
      await this.ui.notify('No se pudo copiar el enlace');
    }
  }

  async shareInvitation(): Promise<void> {
    if (!this.invitationActive()) return;
    const text = `Únete a ${this.tournament().name} en FCMatch`;
    try {
      if (navigator.share) {
        await navigator.share({ title: text, text, url: this.joinUrl() });
      } else {
        await navigator.clipboard.writeText(this.joinUrl());
        await this.ui.notify('Enlace copiado para compartir', 'success');
      }
    } catch {
      /* El usuario canceló el diálogo. */
    }
  }

  addCollaborator(event: CustomEvent<{ value?: string | null }>): void {
    const id = event.detail?.value;
    if (!id || this.readOnly()) return;
    void (async () => {
      try {
        await this.store.addCollaborator(this.tournament().id, id);
        this.selectedCollaborator.set('');
        void this.ui.notify('Colaborador añadido', 'success');
      } catch (error) {
        this.store.notifyError(error, 'No se pudo añadir el colaborador.');
      }
    })();
  }

  async removeCollaborator(id: string): Promise<void> {
    if (this.readOnly()) return;
    const member = this.tournament().participants.find((p) => p.id === id);
    const confirmed = await this.ui.confirm({
      title: `Quitar a ${member?.username ?? 'este jugador'} de la organización`,
      message: `${member?.username ?? 'Este jugador'} dejará de ser colaborador del torneo.`,
      details: [
        'Perderá el acceso a la gestión de partidos y a las evidencias.',
        'Su participación como jugador no cambia.',
        'Si está retirado, necesitará volver a inscribirse para recibir el apoyo de nuevo.',
      ],
      confirmText: 'Quitar colaborador',
      cancelText: 'Volver',
      icon: this.people,
      tone: 'warning',
    });
    if (!confirmed) return;
    try {
      await this.store.removeCollaborator(this.tournament().id, id);
      void this.ui.notify('Apoyo retirado');
    } catch (error) {
      this.store.notifyError(error, 'No se pudo retirar el apoyo.');
    }
  }

  async transfer(event: CustomEvent<{ value?: string | null }>): Promise<void> {
    const id = event.detail?.value;
    if (!id || this.readOnly()) {
      this.selectedOrganizer.set('');
      return;
    }
    const member = this.tournament().participants.find((p) => p.id === id);
    const name = member?.username ?? 'Este jugador';
    const confirmed = await this.ui.confirm({
      title: `Transferir organización a ${name}`,
      message: `${name} pasará a organizar el torneo.`,
      details: [
        `${name} podrá configurar, iniciar, cancelar y gestionar el torneo.`,
        'Tú pasarás a colaborador y conservarás tu participación como jugador.',
        'La transferencia no cambia los resultados ni las inscripciones.',
      ],
      confirmText: 'Transferir organización',
      cancelText: 'Volver',
      icon: this.swap,
      tone: 'warning',
    });
    if (!confirmed) {
      this.selectedOrganizer.set('');
      return;
    }
    try {
      await this.store.transferOrganizer(this.tournament().id, id);
      this.selectedOrganizer.set('');
      void this.ui.notify('Organización transferida', 'success');
    } catch (error) {
      this.store.notifyError(error, 'No se pudo transferir la organización.');
    }
  }

  async publish(): Promise<void> {
    if (this.readOnly() || this.tournament().status !== 'draft') return;
    const confirmed = await this.ui.confirm({
      title: 'Publicar el torneo',
      message: 'El torneo pasará a Abierto y se habilitarán las inscripciones.',
      details: [
        'La configuración quedará visible para los jugadores con el enlace.',
        'Podrás iniciar la competición cuando se alcance el mínimo.',
        'Publicar no inicia el torneo.',
      ],
      confirmText: 'Publicar torneo',
      cancelText: 'Volver',
      icon: this.play,
      tone: 'primary',
    });
    if (!confirmed) return;
    try {
      await this.store.publish(this.tournament().id);
      void this.ui.notify('Torneo publicado', 'success');
    } catch (error) {
      this.store.notifyError(error, 'No se pudo publicar el torneo.');
    }
  }

  async cancel(): Promise<void> {
    if (this.readOnly()) return;
    const confirmed = await this.ui.confirm({
      title: 'Cancelar el torneo',
      message: 'La competición se detendrá de inmediato.',
      details: [
        'Los partidos sin confirmar se cancelan.',
        'Se conservan los resultados confirmados y las evidencias.',
        'El torneo pasará a Cancelado y no admitirá nuevas acciones.',
      ],
      confirmText: 'Cancelar torneo',
      cancelText: 'Volver',
      icon: this.warning,
      tone: 'danger',
      irreversible: true,
    });
    if (!confirmed) return;
    try {
      await this.store.cancel(this.tournament().id);
      void this.ui.notify('Torneo cancelado');
    } catch (error) {
      this.store.notifyError(error, 'No se pudo cancelar el torneo.');
    }
  }

  private joinUrl(): string {
    const link = this.tournament().backend.detail.joinLink;
    try {
      return new URL(link, this.webBase).href;
    } catch {
      return `${this.webBase}${link}`;
    }
  }
}
