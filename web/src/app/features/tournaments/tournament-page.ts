import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AlertController } from '@ionic/angular/alert-controller';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonItem } from '@ionic/angular/ion-item';
import { IonList } from '@ionic/angular/ion-list';
import { IonSegment } from '@ionic/angular/ion-segment';
import { IonSegmentButton } from '@ionic/angular/ion-segment-button';
import { IonSelect } from '@ionic/angular/ion-select';
import { IonSelectOption } from '@ionic/angular/ion-select-option';
import { trophyOutline } from 'ionicons/icons';
import type {
  Bracket,
  MatchStatus,
  MatchView,
  TournamentDetail,
  TournamentMember,
  TournamentRemovalRequest,
} from '../../core/api/types.gen';
import { IdentityApi } from '../../core/api/identity-api';
import { WEB_CLIENT_URL } from '../../core/api/api-base-url';
import { MatchesApi } from '../../core/matches/matches-api';
import { PageFrame } from '../../shared/identity/page-frame';
import { Feedback } from '../../shared/identity/feedback';
import { TournamentPageBase } from './tournament-page-base';
import { TournamentProfileReturn } from '../../shared/identity/search-return';
import { formatLabel, statusLabel } from './tournament-labels';
import { BracketBoard } from './bracket-board';
import { legLabel, matchStatusLabel, matchStatusTone, roundLabel } from './competition-labels';

const matchFilters: { value: MatchStatus; label: string }[] = [
  { value: 'pending', label: 'Pendiente' },
  { value: 'reported', label: 'Reportado' },
  { value: 'disputed', label: 'En disputa' },
  { value: 'confirmed', label: 'Confirmado' },
  { value: 'wo', label: 'W.O.' },
  { value: 'cancelled', label: 'Cancelado' },
  { value: 'blocked', label: 'Bloqueado' },
];

@Component({
  selector: 'app-tournament-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    PageFrame,
    Feedback,
    IonButton,
    IonIcon,
    IonList,
    IonItem,
    IonSegment,
    IonSegmentButton,
    IonSelect,
    IonSelectOption,
    BracketBoard,
    RouterLink,
    DatePipe,
  ],
  styleUrl: './tournaments-page.scss',
  template: `@if (visible()) {
    <fc-page-frame back="/torneos"
      ><header class="tournament-heading">
        <div>
          <h1 class="arena-display">{{ tournament()?.name || 'Tu torneo.' }}</h1>
          <p>Una vista para organizar y seguir la competición.</p>
        </div>
        <ion-button fill="outline" (click)="load()" [disabled]="busy()">Actualizar</ion-button>
      </header>
      <fc-feedback [busy]="busy()" [error]="error()" [message]="message()" />
      @if (error()) {
        <ion-button fill="outline" (click)="load()" [disabled]="busy()">Reintentar</ion-button>
      }
      @if (tournament(); as item) {
        <nav class="tournament-nav" aria-label="Secciones del torneo">
          <a href="#tournament-summary" (click)="goTo('tournament-summary', $event)">Resumen</a>
          @if (item.format === 'knockout' && item.status !== 'draft') {
            <a href="#tournament-competition" (click)="goTo('tournament-competition', $event)"
              >Competición</a
            >
          }
          <a href="#tournament-members" (click)="goTo('tournament-members', $event)"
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
                  item.format === 'knockout'
                    ? 'Eliminación directa a ida y vuelta'
                    : item.advanceMode === 'free'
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
          @if (item.format === 'knockout' && item.status === 'open') {
            <p class="notice">
              El cuadro se generará al iniciar con la siembra elegida. Si no guardas una siembra, el
              servidor usará una aleatoria.
            </p>
          } @else if (item.format !== 'knockout') {
            <p class="notice">
              La competición de {{ format(item.format) }} se habilitará en su fase correspondiente.
              Este torneo todavía no genera partidos.
            </p>
          }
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
        @if (item.format === 'knockout' && item.status !== 'draft') {
          <section
            class="arena-panel"
            id="tournament-competition"
            aria-labelledby="competition-heading"
          >
            <h2 id="competition-heading" tabindex="-1">Competición</h2>
            @if (item.status === 'open') {
              @if (owner()) {
                <h3>Preparar el cuadro</h3>
                <p>
                  Elige la siembra y guarda el orden antes de iniciar. La siembra manual exige
                  exactamente las {{ activePlayers().length }} membresías participantes activas.
                </p>
                <p role="status">
                  Participantes activos: <strong>{{ activePlayers().length }}</strong>. Mínimo para
                  iniciar: 8. Máximo del torneo: {{ item.maxParticipants ?? 64 }}.
                </p>
                @if (activePlayers().length < 8) {
                  <p class="notice" role="status">
                    Aún no hay participantes suficientes. Comparte el enlace e inscribe al menos
                    ocho jugadores antes de iniciar.
                  </p>
                } @else {
                  <ion-segment
                    aria-label="Método de siembra"
                    [value]="seedingMode()"
                    [disabled]="busy()"
                    (ionChange)="changeSeedingMode($event.detail.value)"
                  >
                    <ion-segment-button value="random">Aleatoria</ion-segment-button>
                    <ion-segment-button value="manual">Manual</ion-segment-button>
                  </ion-segment>
                  @if (seedingMode() === 'manual') {
                    <p class="hint">
                      Orden de siembra: la primera posición recibe la mejor siembra y los byes se
                      asignan a las mejores cuando el número no es potencia de dos.
                    </p>
                    @if (seedingSaved()) {
                      <p class="notice" role="status">Siembra manual guardada.</p>
                    }
                    <ol class="seed-list" aria-label="Orden de siembra manual">
                      @for (player of seeding(); track player.id; let index = $index) {
                        <li class="seed-item">
                          <span class="seed-position">{{ index + 1 }}</span>
                          <span class="seed-copy">
                            <strong>{{ player.username }}</strong>
                            <span>ID {{ player.publicNumber }}</span>
                          </span>
                          <span class="seed-actions">
                            <ion-button
                              fill="clear"
                              [disabled]="busy() || index === 0"
                              [attr.aria-label]="'Subir a ' + player.username"
                              (click)="moveSeed(index, -1)"
                              >Subir</ion-button
                            >
                            <ion-button
                              fill="clear"
                              [disabled]="busy() || index === seeding().length - 1"
                              [attr.aria-label]="'Bajar a ' + player.username"
                              (click)="moveSeed(index, 1)"
                              >Bajar</ion-button
                            >
                          </span>
                        </li>
                      }
                    </ol>
                  }
                  <div class="actions">
                    <ion-button fill="outline" (click)="saveSeeding()" [disabled]="busy()"
                      >Guardar siembra
                      {{ seedingMode() === 'random' ? 'aleatoria' : 'manual' }}</ion-button
                    >
                    <ion-button
                      (click)="startTournament()"
                      [disabled]="busy() || (seedingMode() === 'manual' && !seedingSaved())"
                      >Iniciar torneo</ion-button
                    >
                  </div>
                  @if (seedingMode() === 'manual' && !seedingSaved()) {
                    <p class="hint">
                      Guarda la siembra manual para habilitar el inicio. Si la inscripción cambia
                      después, el servidor pedirá actualizarla.
                    </p>
                  } @else if (seedingMode() === 'random' && !seedingSaved()) {
                    <p class="hint">
                      Si inicias sin guardar, el servidor usará una siembra aleatoria y asignará los
                      byes a las mejores posiciones.
                    </p>
                  }
                }
              } @else {
                <p class="notice" role="status">
                  El organizador todavía no inició el torneo. Cuando lo haga, aquí aparecerán el
                  cuadro y los partidos.
                </p>
              }
            } @else {
              @if (championName(); as champion) {
                <div class="champion-panel">
                  <ion-icon [icon]="trophyIcon" aria-hidden="true" />
                  <div>
                    <h2>Campeón: {{ champion }}</h2>
                    @if (runnerUpName(); as runner) {
                      <p>Subcampeón: {{ runner }}</p>
                    }
                    <p>El torneo finalizó automáticamente al resolverse la final.</p>
                  </div>
                </div>
              }
              @if (item.status === 'cancelled') {
                <p class="notice" role="status">
                  El torneo está cancelado. Se conservan los resultados confirmados y no se
                  habilitan acciones pendientes.
                </p>
              }
              @if (bracket(); as board) {
                <h3>Cuadro eliminatorio</h3>
                <fc-bracket [rounds]="board.rounds" [matches]="allMatches()" [names]="names()" />
                <h3>Partidos</h3>
                <div class="form-grid match-filters">
                  <ion-select
                    label="Ronda"
                    labelPlacement="stacked"
                    fill="outline"
                    cancelText="Cancelar"
                    okText="Aceptar"
                    [value]="roundFilter() || ''"
                    [disabled]="busy()"
                    (ionChange)="changeRound($event.detail.value)"
                  >
                    <ion-select-option value="">Todas</ion-select-option>
                    @for (round of board.rounds; track round.number) {
                      <ion-select-option [value]="round.number">{{
                        roundName(round.number)
                      }}</ion-select-option>
                    }
                  </ion-select>
                  <ion-select
                    label="Participante"
                    labelPlacement="stacked"
                    fill="outline"
                    cancelText="Cancelar"
                    okText="Aceptar"
                    [value]="participantFilter() || ''"
                    [disabled]="busy()"
                    (ionChange)="changeParticipant($event.detail.value)"
                  >
                    <ion-select-option value="">Todos</ion-select-option>
                    @for (player of activePlayers(); track player.id) {
                      <ion-select-option [value]="player.publicId">{{
                        player.username
                      }}</ion-select-option>
                    }
                  </ion-select>
                  <ion-select
                    label="Estado"
                    labelPlacement="stacked"
                    fill="outline"
                    cancelText="Cancelar"
                    okText="Aceptar"
                    [value]="statusFilter() || ''"
                    [disabled]="busy()"
                    (ionChange)="changeStatus($event.detail.value)"
                  >
                    <ion-select-option value="">Todos</ion-select-option>
                    @for (filter of statusFilters; track filter.value) {
                      <ion-select-option [value]="filter.value">{{
                        filter.label
                      }}</ion-select-option>
                    }
                  </ion-select>
                </div>
                @if (matchRows().length) {
                  <ion-list aria-label="Partidos del torneo">
                    @for (match of matchRows(); track match.id) {
                      <ion-item lines="none">
                        <div class="tournament-row">
                          <div class="tournament-copy">
                            <h3>{{ match.homeUsername }} vs {{ match.awayUsername }}</h3>
                            <p>
                              {{ leg(match.leg) }} ·
                              <span class="match-state tone-{{ tone(match.status) }}">{{
                                matchStatus(match.status)
                              }}</span>
                            </p>
                            <p class="match-score">
                              <strong>{{ score(match) }}</strong>
                              @if (match.confirmedAt) {
                                <span>· Confirmado</span>
                              }
                            </p>
                          </div>
                          <div class="actions">
                            <ion-button
                              fill="outline"
                              [routerLink]="['/partidos', match.id]"
                              [disabled]="busy()"
                              >Abrir partido</ion-button
                            >
                          </div>
                        </div>
                      </ion-item>
                    }
                  </ion-list>
                  @if (matchRows().length < matchesTotal()) {
                    <div class="actions">
                      <ion-button fill="outline" (click)="moreMatches()" [disabled]="busy()"
                        >Cargar más partidos</ion-button
                      >
                    </div>
                  } @else {
                    <p class="hint">Has visto todos los partidos de este filtro.</p>
                  }
                } @else if (!busy()) {
                  <p role="status" class="empty-state">
                    No hay partidos que coincidan con estos filtros.
                  </p>
                }
              } @else if (!busy()) {
                <p role="status" class="empty-state">
                  El cuadro todavía no está disponible. Actualiza para volver a consultarlo.
                </p>
              }
            }
            @if (item.status === 'in_progress' || item.status === 'finished') {
              <p class="hint">
                Cada eliminatoria se juega a ida y vuelta, incluida la final. Gana el marcador
                global; si persiste el empate se añade un partido que no admite empate.
              </p>
            }
          </section>
        }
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
            @if (item.status === 'in_progress') {
              <p>
                Con el torneo en curso, los resultados confirmados son inmutables. Los retiros y
                descalificaciones se gestionan desde la lista de participantes.
              </p>
            }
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
  private readonly matchesApi = inject(MatchesApi);
  readonly tournament = signal<TournamentDetail | undefined>(undefined);
  readonly members = signal<TournamentMember[]>([]);
  readonly membersTotal = signal(0);
  readonly roster = signal<TournamentMember[]>([]);
  readonly actor = signal<TournamentMember | undefined>(undefined);
  readonly actorKnown = signal(false);
  readonly bracket = signal<Bracket | undefined>(undefined);
  readonly bracketMatches = signal<MatchView[]>([]);
  readonly matchRows = signal<MatchView[]>([]);
  readonly matchesTotal = signal(0);
  readonly roundFilter = signal(0);
  readonly participantFilter = signal('');
  readonly statusFilter = signal<'' | MatchStatus>('');
  readonly seedingMode = signal<'random' | 'manual'>('random');
  readonly seeding = signal<TournamentMember[]>([]);
  readonly seedingSaved = signal(false);
  readonly statusFilters = matchFilters;
  readonly trophyIcon = trophyOutline;
  readonly owner = computed(() => this.actorKnown() && this.actor()?.isOrganizer === true);
  readonly mutable = computed(() => {
    const status = this.tournament()?.status;
    return status === 'draft' || status === 'open';
  });
  readonly status = statusLabel;
  readonly format = formatLabel;
  readonly leg = legLabel;
  readonly matchStatus = matchStatusLabel;
  readonly tone = matchStatusTone;
  readonly activePlayers = computed(() =>
    this.roster().filter((member) => member.isParticipant && member.status === 'active'),
  );
  readonly names = computed(
    () => new Map(this.roster().map((member) => [member.publicId, member.username])),
  );
  readonly allMatches = computed(() => this.bracketMatches());
  readonly championName = computed(() => this.nameOf(this.bracket()?.championPublicId ?? null));
  readonly runnerUpName = computed(() => this.nameOf(this.bracket()?.runnerUpPublicId ?? null));
  private readonly profileReturn = inject(TournamentProfileReturn);
  private memberPage = 0;
  private matchPage = 0;
  private seedingIds = '';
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
  roundName(number: number) {
    return roundLabel(this.bracket()?.rounds.length ?? 0, number);
  }
  score(match: MatchView) {
    return `${match.homeScore ?? '—'}–${match.awayScore ?? '—'}`;
  }
  private nameOf(publicId: string | null) {
    return publicId ? (this.names().get(publicId) ?? 'Participante') : '';
  }
  protected reset() {
    this.tournament.set(undefined);
    this.members.set([]);
    this.membersTotal.set(0);
    this.roster.set([]);
    this.actor.set(undefined);
    this.actorKnown.set(false);
    this.bracket.set(undefined);
    this.bracketMatches.set([]);
    this.matchRows.set([]);
    this.matchesTotal.set(0);
    this.roundFilter.set(0);
    this.participantFilter.set('');
    this.statusFilter.set('');
    this.seedingMode.set('random');
    this.seeding.set([]);
    this.seedingSaved.set(false);
    this.memberPage = 0;
    this.matchPage = 0;
    this.seedingIds = '';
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
    // Roster completo (máx. 64): nombres del cuadro y siembra manual, sin depender
    // de la página visible. El actor se identifica en el mismo recorrido.
    const roster = [...first.items];
    let self = first.items.find((member) => member.publicId === profile.profile.publicId);
    let page = first.page;
    let seen = first.items.length;
    while (seen < first.total) {
      const result = await this.api.members(this.id, ++page);
      if (!valid()) return;
      roster.push(...result.items);
      self ??= result.items.find((member) => member.publicId === profile.profile.publicId);
      seen += result.items.length;
      if (!result.items.length) break;
    }
    if (!valid()) return;
    this.roster.set(roster);
    this.actor.set(self);
    this.actorKnown.set(true);
    this.syncSeeding();
    await this.loadCompetition(valid);
  }
  private syncSeeding() {
    const players = this.activePlayers();
    const ids = players.map((member) => member.id).join(',');
    if (ids === this.seedingIds) return;
    this.seedingIds = ids;
    this.seeding.set(players);
    this.seedingSaved.set(false);
  }
  private async loadCompetition(valid: () => boolean) {
    const item = this.tournament();
    if (!item || item.format !== 'knockout' || item.status === 'draft' || item.status === 'open') {
      this.bracket.set(undefined);
      this.bracketMatches.set([]);
      this.matchRows.set([]);
      this.matchesTotal.set(0);
      return;
    }
    const [board, page, all] = await Promise.all([
      this.matchesApi.bracket(this.id),
      this.matchesApi.matches(this.id, this.query(1)),
      this.loadBracketMatches(),
    ]);
    if (!valid()) return;
    this.bracket.set(board);
    this.bracketMatches.set(all);
    this.matchRows.set(page.items);
    this.matchesTotal.set(page.total);
    this.matchPage = page.page;
  }
  private async loadBracketMatches() {
    const first = await this.matchesApi.matches(this.id, { page: 1, limit: 50 });
    const rows = [...first.items];
    let page = first.page;
    while (rows.length < first.total) {
      const next = await this.matchesApi.matches(this.id, { page: ++page, limit: 50 });
      rows.push(...next.items);
      if (!next.items.length) break;
    }
    return rows;
  }
  private query(page: number) {
    const status = this.statusFilter();
    return {
      page,
      limit: 50,
      ...(this.roundFilter() ? { round: this.roundFilter() } : {}),
      ...(this.participantFilter() ? { participant: this.participantFilter() } : {}),
      ...(status ? { status } : {}),
    };
  }
  async load() {
    await this.run((valid) => this.refresh(valid));
    this.focusRequestedSection();
  }
  private focusRequestedSection() {
    if (this.route.snapshot.queryParamMap.get('seccion') !== 'partidos') return;
    const section =
      this.pageHost.nativeElement.querySelector<HTMLElement>('#tournament-competition');
    if (!section) return;
    section.scrollIntoView({ block: 'start' });
    const heading = section.querySelector<HTMLElement>('h2');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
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
  async moreMatches() {
    await this.run(async (valid) => {
      const result = await this.matchesApi.matches(this.id, this.query(this.matchPage + 1));
      if (!valid()) return;
      const ids = new Set(this.matchRows().map((match) => match.id));
      this.matchRows.update((rows) => [...rows, ...result.items.filter((row) => !ids.has(row.id))]);
      this.matchesTotal.set(result.total);
      this.matchPage = result.page;
    });
  }
  private async reloadMatches() {
    await this.run(async (valid) => {
      const page = await this.matchesApi.matches(this.id, this.query(1));
      if (!valid()) return;
      this.matchRows.set(page.items);
      this.matchesTotal.set(page.total);
      this.matchPage = page.page;
    });
  }
  changeRound(value: unknown) {
    const parsed = Number(value);
    this.roundFilter.set(Number.isInteger(parsed) && parsed > 0 ? parsed : 0);
    void this.reloadMatches();
  }
  changeParticipant(value: unknown) {
    this.participantFilter.set(typeof value === 'string' ? value : '');
    void this.reloadMatches();
  }
  changeStatus(value: unknown) {
    const allowed = matchFilters.some((filter) => filter.value === value);
    this.statusFilter.set(allowed ? (value as MatchStatus) : '');
    void this.reloadMatches();
  }
  changeSeedingMode(value: unknown) {
    if (value === 'random' || value === 'manual') {
      this.seedingMode.set(value);
      this.message.set('');
    }
  }
  moveSeed(index: number, delta: number) {
    const players = [...this.seeding()];
    const target = index + delta;
    if (target < 0 || target >= players.length) return;
    [players[index], players[target]] = [players[target]!, players[index]!];
    this.seeding.set(players);
    this.seedingSaved.set(false);
  }
  async saveSeeding() {
    if (!this.owner()) return;
    const mode = this.seedingMode();
    const body =
      mode === 'random'
        ? ({ mode: 'random' } as const)
        : { mode: 'manual' as const, memberIds: this.seeding().map((member) => member.id) };
    await this.run(async (valid) => {
      await this.api.setSeeding(this.id, body);
      if (!valid()) return;
      this.seedingSaved.set(true);
      this.message.set(
        mode === 'random'
          ? 'Siembra aleatoria guardada. Ya puedes iniciar el torneo.'
          : 'Siembra manual guardada. Ya puedes iniciar el torneo.',
      );
    });
  }
  async startTournament() {
    if (!this.owner()) return;
    const item = this.tournament();
    if (!item) return;
    await this.run(async (valid) => {
      const alert = await this.alerts.create({
        header: '¿Iniciar el torneo?',
        message:
          'Se generará el cuadro con byes a las mejores siembras y todas las series a ida y vuelta, incluida la final. El torneo pasará a En curso y los participantes recibirán el aviso de fase.',
        buttons: [
          { text: 'Volver', role: 'cancel' },
          { text: 'Iniciar torneo', role: 'confirm' },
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
        await this.api.start(this.id);
        if (!valid()) return;
        await this.refresh(valid);
        if (valid())
          this.message.set('Torneo iniciado. El cuadro y los partidos ya están disponibles.');
      } finally {
        this.dismissAlert = undefined;
      }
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
      reason === 'withdrawn'
        ? 'Si el torneo está en curso, tu rival avanzará por W.O. y se conservarán los partidos ya confirmados. No se inventan marcadores.'
        : 'Esta acción cambia la participación en el torneo. El servidor conservará el historial y aplicará los efectos correspondientes. Los roles de organización y colaboración se conservan cuando corresponda.',
      () => this.api.remove(this.id, member.id, reason),
    );
  }
  async cancel() {
    if (!this.owner()) return;
    await this.confirm(
      '¿Cancelar el torneo?',
      'El torneo quedará cancelado y no se podrá continuar la competición. Los resultados confirmados se conservan. Esta acción no se puede deshacer.',
      () => this.api.cancel(this.id),
    );
  }
}
