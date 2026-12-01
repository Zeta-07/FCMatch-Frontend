import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AlertController } from '@ionic/angular/alert-controller';
import { IonButton } from '@ionic/angular/ion-button';
import { IonList } from '@ionic/angular/ion-list';
import { IonItem } from '@ionic/angular/ion-item';
import type {
  TournamentDetail,
  TournamentMember,
  TournamentRemovalRequest,
} from '../../core/api/types.gen';
import { IdentityApi } from '../../core/api/identity-api';
import { WEB_CLIENT_URL } from '../../core/api/api-base-url';
import { PageFrame } from '../../shared/identity/page-frame';
import { Feedback } from '../../shared/identity/feedback';
import { TournamentPageBase } from './tournament-page-base';
import { TournamentProfileReturn } from '../../shared/identity/search-return';
import { formatLabel, statusLabel } from './tournament-labels';

@Component({
  selector: 'app-tournament-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageFrame, Feedback, IonButton, IonList, IonItem, RouterLink, DatePipe],
  styleUrl: './tournaments-page.scss',
  template: `@if (visible()) {
    <fc-page-frame back="/torneos"
      ><header class="tournament-heading">
        <div>
          <h1 class="arena-display">{{ tournament()?.name || 'Tu torneo.' }}</h1>
          <p>Una vista para organizar la competición.</p>
        </div>
        <ion-button fill="outline" (click)="load()" [disabled]="busy()">Actualizar</ion-button>
      </header>
      <fc-feedback [busy]="busy()" [error]="error()" [message]="message()" />
      @if (error()) {
        <ion-button fill="outline" (click)="load()" [disabled]="busy()">Reintentar</ion-button>
      }
      @if (tournament(); as item) {
        <nav class="tournament-nav" aria-label="Secciones del torneo">
          <a href="#tournament-summary" (click)="goTo('tournament-summary', $event)">Resumen</a
          ><a href="#tournament-members" (click)="goTo('tournament-members', $event)"
            >Participantes</a
          >
          @if (owner()) {
            <a href="#tournament-admin" (click)="goTo('tournament-admin', $event)"
              >Administración</a
            >
          }
        </nav>
        <section class="arena-panel" id="tournament-summary" aria-labelledby="summary-heading">
          <h2 id="summary-heading">Resumen</h2>
          <p>{{ item.description || 'Sin descripción.' }}</p>
          <dl>
            <div>
              <dt>Estado</dt>
              <dd>{{ status(item.status) }}</dd>
            </div>
            <div>
              <dt>Formato</dt>
              <dd>{{ format(item.format) }}</dd>
            </div>
            <div>
              <dt>Participantes inscritos</dt>
              <dd>{{ item.participantCount }} / {{ item.maxParticipants ?? 'sin definir' }}</dd>
            </div>
            <div>
              <dt>Insignia</dt>
              <dd>{{ badgeLabel(item.badge) }}</dd>
            </div>
            <div>
              <dt>Modalidad</dt>
              <dd>
                {{
                  item.advanceMode === 'free'
                    ? 'Ritmo libre'
                    : item.advanceMode === 'rounds'
                      ? 'Por jornadas'
                      : 'No definida / no aplica'
                }}
              </dd>
            </div>
            <div>
              <dt>Inicio informativo, hora local</dt>
              <dd>
                {{ item.startDate ? (item.startDate | date: 'dd/MM/y, HH:mm') : 'Sin definir' }}
              </dd>
            </div>
          </dl>
          <p class="notice">
            Inicio competitivo pendiente de siguiente fase. Partidos, grupos, cuadros y estadísticas
            no están disponibles todavía.
          </p>
          <h3>Compartir invitación</h3>
          <p>El enlace abre una confirmación; no inscribe automáticamente.</p>
          <code class="code">{{ item.inviteCode }}</code><a class="code" [href]="shareLink()">{{
            shareLink()
          }}</a>
          <div class="actions">
            <ion-button fill="outline" (click)="copyLink()" [disabled]="busy()"
              >Copiar enlace</ion-button
            >
          </div>
          @if (actor(); as self) {
            @if (
              !self.isParticipant &&
              (self.isOrganizer || self.isCollaborator) &&
              item.status === 'open'
            ) {
              <div class="actions">
                <ion-button (click)="enroll()" [disabled]="busy()"
                  >Inscribirme como participante</ion-button
                >
              </div>
            }
            @if (self.isParticipant && self.status === 'active' && item.status === 'open') {
              <div class="actions">
                <ion-button
                  class="danger"
                  fill="outline"
                  (click)="remove(self, 'withdrawn')"
                  [disabled]="busy()"
                  >Dejar de participar</ion-button
                >
              </div>
              <p>Si eres organizador o colaborador, conservarás ese rol al dejar de jugar.</p>
            }
          }
        </section>
        <section class="arena-panel" id="tournament-members" aria-labelledby="members-heading">
          <h2 id="members-heading">Participantes y equipo organizador</h2>
          <p>
            {{ membersLabel() }}
            {{ actorKnown() ? 'Roles actualizados.' : 'Comprobando tu rol…' }}
          </p>
          <ion-list aria-label="Miembros del torneo">
            @for (member of members(); track member.id) {
              <ion-item lines="none"
                ><div class="tournament-row">
                  <div class="tournament-copy">
                    <h3>
                      <a
                        [routerLink]="['/usuarios', member.publicNumber]"
                        (click)="rememberProfile(member.publicNumber, $event)"
                        >{{ member.username }}</a
                      >
                    </h3>
                    <p>ID {{ member.publicNumber }}</p>
                    <p>
                      {{
                        member.isOrganizer
                          ? 'Organizador'
                          : member.isCollaborator
                            ? 'Colaborador'
                            : 'Miembro'
                      }}{{ member.isParticipant ? ' · Participante' : '' }} ·
                      {{ memberStatus(member.status) }}
                    </p>
                  </div>
                  @if (owner() && !member.isOrganizer && member.status === 'active' && mutable()) {
                    <div class="actions">
                      <ion-button
                        fill="outline"
                        (click)="collaborator(member)"
                        [disabled]="busy()"
                        >{{
                          member.isCollaborator ? 'Retirar colaboración' : 'Asignar colaborador'
                        }}</ion-button
                      >
                      @if (
                        member.status === 'active' &&
                        (member.isParticipant || member.isCollaborator)
                      ) {
                        <ion-button fill="outline" (click)="transfer(member)" [disabled]="busy()"
                          >Transferir organización</ion-button
                        >
                      }
                      @if (member.isParticipant && item.status === 'open') {
                        <ion-button
                          class="danger"
                          fill="clear"
                          (click)="remove(member, 'expelled')"
                          [disabled]="busy()"
                          >Expulsar</ion-button
                        ><ion-button
                          class="danger"
                          fill="clear"
                          (click)="remove(member, 'disqualified')"
                          [disabled]="busy()"
                          >Descalificar</ion-button
                        >
                      }
                    </div>
                  }
                </div></ion-item
              >
            }
          </ion-list>
          @if (members().length < membersTotal()) {
            <div class="actions">
              <ion-button fill="outline" (click)="moreMembers()" [disabled]="busy()"
                >Cargar más miembros</ion-button
              >
            </div>
          }
        </section>
        @if (owner()) {
          <section class="arena-panel" id="tournament-admin" aria-labelledby="admin-heading">
            <h2 id="admin-heading">Administración del torneo</h2>
            <p>El servidor comprueba los permisos y el estado en cada acción.</p>
            <div class="actions">
              @if (item.status === 'draft' || item.status === 'open') {
                <ion-button [routerLink]="['/torneos', item.id, 'editar']" [disabled]="busy()"
                  >Editar configuración</ion-button
                >
              }
              @if (mutable()) {
                <ion-button class="danger" fill="outline" (click)="cancel()" [disabled]="busy()"
                  >Cancelar torneo</ion-button
                >
              }
            </div>
            <p>
              Las invitaciones directas a amigos y el inicio competitivo pertenecen a fases
              posteriores.
            </p>
          </section>
        }
      }
    </fc-page-frame>
  }`,
})
export class TournamentPage extends TournamentPageBase {
  private readonly webClientUrl = inject(WEB_CLIENT_URL);
  private readonly route = inject(ActivatedRoute);
  private readonly identity = inject(IdentityApi);
  private readonly alerts = inject(AlertController);
  readonly tournament = signal<TournamentDetail | undefined>(undefined);
  readonly members = signal<TournamentMember[]>([]);
  readonly membersTotal = signal(0);
  readonly actor = signal<TournamentMember | undefined>(undefined);
  readonly actorKnown = signal(false);
  readonly owner = computed(() => this.actorKnown() && this.actor()?.isOrganizer === true);
  readonly mutable = computed(() => {
    const status = this.tournament()?.status;
    return status === 'draft' || status === 'open';
  });
  readonly status = statusLabel;
  readonly format = formatLabel;
  private readonly profileReturn = inject(TournamentProfileReturn);
  membersLabel() {
    const total = this.membersTotal();
    return `${total} ${total === 1 ? 'miembro' : 'miembros'} en total.`;
  }
  goTo(id: string, event: Event) {
    event.preventDefault();
    const section = this.pageHost.nativeElement.querySelector<HTMLElement>(`#${id}`);
    if (!section) return;
    section.scrollIntoView({ block: 'start' });
    const heading = section.querySelector<HTMLElement>('h2');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }
  rememberProfile(publicNumber: string, event: MouseEvent) {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
      return;
    this.profileReturn.save(publicNumber, `/torneos/${this.id}`);
  }
  override ionViewWillEnter() {
    // A consumed return link must not leak into an unrelated public profile later.
    this.profileReturn.clear();
    super.ionViewWillEnter();
  }
  private memberPage = 0;
  get id() {
    return this.route.snapshot.paramMap.get('id') ?? '';
  }
  readonly shareLink = computed(() => {
    const item = this.tournament();
    return item
      ? new URL(`/join/${encodeURIComponent(item.inviteCode)}`, this.webClientUrl).href
      : '';
  });
  badgeLabel(badge: TournamentDetail['badge']) {
    return { generic: 'Genérica', shield: 'Escudo', trophy: 'Trofeo' }[badge];
  }
  memberStatus(status: TournamentMember['status']) {
    return {
      active: 'Activo',
      withdrawn: 'Retirado',
      expelled: 'Expulsado',
      disqualified: 'Descalificado',
    }[status];
  }
  protected reset() {
    this.tournament.set(undefined);
    this.members.set([]);
    this.membersTotal.set(0);
    this.actor.set(undefined);
    this.actorKnown.set(false);
    this.memberPage = 0;
  }
  private async refresh(valid: () => boolean) {
    this.actorKnown.set(false);
    this.actor.set(undefined);
    const [item, first, profile] = await Promise.all([
      this.api.get(this.id),
      this.api.members(this.id),
      this.session.profile() ? Promise.resolve(this.session.profile()!) : this.identity.own(),
    ]);
    if (!valid()) return;
    this.tournament.set(item);
    this.members.set(first.items);
    this.membersTotal.set(first.total);
    this.memberPage = first.page;
    // Identify the actor independently of the visible page, including historical members.
    let self = first.items.find((member) => member.publicId === profile.profile.publicId);
    let page = first.page;
    let seen = first.items.length;
    while (!self && seen < first.total) {
      const result = await this.api.members(this.id, ++page);
      if (!valid()) return;
      self = result.items.find((member) => member.publicId === profile.profile.publicId);
      seen += result.items.length;
      if (!result.items.length) break;
    }
    if (!valid()) return;
    this.actor.set(self);
    this.actorKnown.set(true);
  }
  async load() {
    await this.run((valid) => this.refresh(valid));
  }
  async moreMembers() {
    await this.run(async (valid) => {
      const result = await this.api.members(this.id, this.memberPage + 1);
      if (!valid()) return;
      this.members.update((items) => [...items, ...result.items]);
      this.membersTotal.set(result.total);
      this.memberPage = result.page;
    });
  }
  async copyLink() {
    await this.run(async (valid) => {
      try {
        await navigator.clipboard.writeText(this.shareLink());
        if (valid()) this.message.set('Enlace copiado.');
      } catch {
        if (valid())
          this.error.set('No se pudo copiar. Selecciona el enlace para copiarlo manualmente.');
      }
    });
  }
  async enroll() {
    const item = this.tournament();
    if (!item) return;
    await this.run(async (valid) => {
      const result = await this.api.join(item.id, item.inviteCode);
      if (!valid()) return;
      await this.refresh(valid);
      if (valid())
        this.message.set(
          result.outcome === 'joined'
            ? 'Inscripción confirmada.'
            : 'No se realizó la inscripción. El torneo está disponible como espectador.',
        );
    });
  }
  private async confirm(header: string, message: string, work: () => Promise<unknown>) {
    await this.run(async (valid) => {
      const alert = await this.alerts.create({
        header,
        message,
        buttons: [
          { text: 'Volver', role: 'cancel' },
          { text: 'Confirmar', role: 'confirm' },
        ],
      });
      this.dismissAlert = () => alert.dismiss(undefined, 'cancel');
      if (!valid()) {
        this.dismissAlert = undefined;
        return;
      }
      try {
        await alert.present();
        const result = await alert.onDidDismiss();
        if (result.role !== 'confirm' || !valid() || !this.session.authenticated()) return;
        await work();
        if (!valid()) return;
        await this.refresh(valid);
        if (valid()) {
          this.message.set('Cambio guardado.');
          this.ionViewDidEnter();
        }
      } finally {
        this.dismissAlert = undefined;
      }
    });
  }
  async collaborator(member: TournamentMember) {
    if (!this.owner()) return;
    await this.confirm(
      member.isCollaborator ? '¿Retirar colaboración?' : '¿Asignar colaborador?',
      'Cambiará el permiso de colaboración de este miembro. La participación como jugador no cambia.',
      () => this.api.collaborator(this.id, member.id, !member.isCollaborator),
    );
  }
  async transfer(member: TournamentMember) {
    if (!this.owner()) return;
    await this.confirm(
      '¿Transferir la organización?',
      'El miembro seleccionado será el nuevo organizador. Perderás los permisos exclusivos de organización.',
      () => this.api.transfer(this.id, member.id),
    );
  }
  async remove(member: TournamentMember, reason: TournamentRemovalRequest['reason']) {
    if (reason !== 'withdrawn' && !this.owner()) return;
    await this.confirm(
      reason === 'withdrawn'
        ? '¿Dejar de participar?'
        : reason === 'expelled'
          ? '¿Expulsar participante?'
          : '¿Descalificar participante?',
      'Esta acción cambia la participación en el torneo. El servidor conservará el historial y aplicará los efectos correspondientes. Los roles de organización y colaboración se conservan cuando corresponda.',
      () => this.api.remove(this.id, member.id, reason),
    );
  }
  async cancel() {
    if (!this.owner()) return;
    await this.confirm(
      '¿Cancelar el torneo?',
      'El torneo quedará cancelado y no se podrá continuar la competición. Esta acción no se puede deshacer.',
      () => this.api.cancel(this.id),
    );
  }
}
