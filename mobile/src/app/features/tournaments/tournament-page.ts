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
import {
  closeCircleOutline,
  exitOutline,
  informationCircleOutline,
  listOutline,
  peopleOutline,
  settingsOutline,
  trophyOutline,
} from 'ionicons/icons';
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
import { Pagination } from '../../shared/design/pagination';
import { TournamentPageBase } from './tournament-page-base';
import { TournamentProfileReturn } from '../../shared/identity/search-return';
import { TournamentViewState } from './tournament-view-state';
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
    Pagination,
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
          <button
            type="button"
            class="nav-chip"
            [class.active]="activeSection() === 'tournament-summary'"
            [attr.aria-current]="activeSection() === 'tournament-summary' ? 'location' : null"
            (click)="goTo('tournament-summary', $event)"
          >
            <ion-icon [icon]="summaryIcon" aria-hidden="true" /><span>Resumen</span>
          </button>
          @if (item.format === 'knockout' && item.status !== 'draft') {
            <button
              type="button"
              class="nav-chip"
              [class.active]="activeSection() === 'tournament-competition'"
              [attr.aria-current]="activeSection() === 'tournament-competition' ? 'location' : null"
              (click)="goTo('tournament-competition', $event)"
            >
              <ion-icon [icon]="competitionIcon" aria-hidden="true" /><span>Competición</span>
            </button>
          }
          @if (bracket()) {
            <button
              type="button"
              class="nav-chip"
              [class.active]="activeSection() === 'tournament-matches'"
              [attr.aria-current]="activeSection() === 'tournament-matches' ? 'location' : null"
              (click)="goTo('tournament-matches', $event)"
            >
              <ion-icon [icon]="matchesIcon" aria-hidden="true" /><span>Partidos</span>
            </button>
          }
          <button
            type="button"
            class="nav-chip"
            [class.active]="activeSection() === 'tournament-members'"
            [attr.aria-current]="activeSection() === 'tournament-members' ? 'location' : null"
            (click)="goTo('tournament-members', $event)"
          >
            <ion-icon [icon]="membersIcon" aria-hidden="true" /><span>Participantes</span>
          </button>
          @if (owner()) {
            <button
              type="button"
              class="nav-chip"
              [class.active]="activeSection() === 'tournament-admin'"
              [attr.aria-current]="activeSection() === 'tournament-admin' ? 'location' : null"
              (click)="goTo('tournament-admin', $event)"
            >
              <ion-icon [icon]="adminIcon" aria-hidden="true" /><span>Administración</span>
            </button>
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
              <dt>Participantes</dt>
              <dd>{{ item.participantCount }} de {{ item.maxParticipants ?? 'sin definir' }}</dd>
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
                        : 'Sin definir'
                }}
              </dd>
            </div>
            <div>
              <dt>Fecha de inicio (informativa)</dt>
              <dd>
                {{ item.startDate ? (item.startDate | date: 'dd/MM/y, HH:mm') : 'Sin definir' }}
              </dd>
            </div>
          </dl>
          @if (item.format === 'knockout' && item.status === 'open') {
            @if (readyToStart()) {
              <p class="notice" role="status">
                Todo listo para comenzar. Organiza los enfrentamientos e inicia el torneo cuando
                quieras.
              </p>
            } @else {
              <p class="notice">
                Reúne al menos ocho participantes para poder iniciar. Después podrás organizar los
                enfrentamientos y comenzar.
              </p>
            }
          } @else if (item.format !== 'knockout') {
            <p class="notice">Por ahora no hay partidos disponibles para este formato.</p>
          }
          <h3>Invita a tus jugadores</h3>
          <p>Quien abra el enlace podrá confirmar su inscripción.</p>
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
            @if (canWithdraw()) {
              <div class="actions">
                <ion-button
                  class="danger"
                  fill="outline"
                  (click)="remove(self, 'withdrawn')"
                  [disabled]="busy()"
                >
                  <ion-icon slot="start" [icon]="withdrawIcon" aria-hidden="true" />Retirarme del
                  torneo</ion-button
                >
              </div>
              <p>
                @if (item.status === 'in_progress') {
                  Tu rival avanzará por W.O. en los cruces pendientes. Se conservan los partidos
                  confirmados y el historial.
                } @else {
                  Dejarás de ocupar tu cupo en el torneo.
                }
                Si eres organizador o colaborador, conservarás ese rol al dejar de jugar.
              </p>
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
                <h3>Organiza los enfrentamientos</h3>
                <p>
                  Elige cómo formar los cruces. El sorteo automático es la opción recomendada; la
                  organización manual es una alternativa avanzada.
                </p>
                <p role="status">
                  Participantes: <strong>{{ activePlayers().length }}</strong>. Para iniciar
                  necesitas al menos 8 y el torneo admite hasta {{ item.maxParticipants ?? 64 }}.
                </p>
                @if (activePlayers().length < 8) {
                  <p class="notice" role="status">
                    Aún no hay participantes suficientes. Comparte el enlace hasta reunir al menos
                    ocho.
                  </p>
                } @else {
                  <ion-segment
                    aria-label="Organización de enfrentamientos"
                    [value]="seedingMode()"
                    [disabled]="busy()"
                    (ionChange)="changeSeedingMode($event.detail.value)"
                  >
                    <ion-segment-button value="random">Sorteo automático</ion-segment-button>
                    <ion-segment-button value="manual">Organización manual</ion-segment-button>
                  </ion-segment>
                  @if (seedingMode() === 'manual') {
                    <p class="hint">
                      El orden define los cruces. La primera posición recibe la mejor ventaja y, si
                      el número no es potencia de dos, los pases directos a la siguiente ronda se
                      asignan a las primeras posiciones.
                    </p>
                    @if (seedingSaved()) {
                      <p class="notice" role="status">Organización manual guardada.</p>
                    }
                    <ol class="seed-list" aria-label="Organización manual de enfrentamientos">
                      @for (player of seedingRows(); track player.id; let local = $index) {
                        <li class="seed-item">
                          <span class="seed-position">{{ seedIndex(local) + 1 }}</span>
                          <span class="seed-copy">
                            <strong>{{ player.username }}</strong>
                            <span>ID {{ player.publicNumber }}</span>
                          </span>
                          <span class="seed-actions">
                            <ion-button
                              fill="clear"
                              [disabled]="busy() || seedIndex(local) === 0"
                              [attr.aria-label]="'Subir a ' + player.username"
                              (click)="moveSeed(local, -1)"
                              >Subir</ion-button
                            >
                            <ion-button
                              fill="clear"
                              [disabled]="busy() || seedIndex(local) === seeding().length - 1"
                              [attr.aria-label]="'Bajar a ' + player.username"
                              (click)="moveSeed(local, 1)"
                              >Bajar</ion-button
                            >
                          </span>
                        </li>
                      }
                    </ol>
                    <fc-pagination
                      [page]="seedingPage()"
                      [total]="seeding().length"
                      label="participantes"
                      (pageChange)="goToSeedingPage($event)"
                    />
                  }
                  <div class="actions">
                    <ion-button fill="outline" (click)="saveSeeding()" [disabled]="busy()">{{
                      seedingMode() === 'random'
                        ? 'Guardar sorteo automático'
                        : 'Guardar organización manual'
                    }}</ion-button>
                    <ion-button
                      (click)="startTournament()"
                      [disabled]="busy() || (seedingMode() === 'manual' && !seedingSaved())"
                      >Iniciar torneo</ion-button
                    >
                  </div>
                  @if (seedingMode() === 'manual' && !seedingSaved()) {
                    <p class="hint">
                      Guarda la organización manual para habilitar el inicio. Si cambia la
                      inscripción, vuelve a guardarla.
                    </p>
                  } @else if (seedingMode() === 'random' && !seedingSaved()) {
                    <p class="hint">
                      Si inicias sin guardar, se sortearán los cruces automáticamente y los pases
                      directos a la siguiente ronda irán a las primeras posiciones.
                    </p>
                  }
                }
              } @else {
                <p class="notice" role="status">
                  El torneo aún no ha comenzado. Cuando lo haga, aquí verás el cuadro y los
                  partidos.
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
                <h3 id="tournament-matches" tabindex="-1">Partidos</h3>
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
                  <fc-pagination
                    [page]="matchPage()"
                    [total]="matchesTotal()"
                    label="partidos"
                    (pageChange)="goToMatchPage($event)"
                  />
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
          <p>{{ membersLabel() }}</p>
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
          <fc-pagination
            [page]="membersPage()"
            [total]="membersTotal()"
            label="miembros"
            (pageChange)="goToMembersPage($event)"
          />
        </section>
        @if (owner()) {
          <section class="arena-panel" id="tournament-admin" aria-labelledby="admin-heading">
            <h2 id="admin-heading">Administración del torneo</h2>
            <p>
              Solo el organizador puede cambiar la configuración, cancelar el torneo y gestionar las
              bajas.
            </p>
            <div class="actions">
              @if (item.status === 'draft' || item.status === 'open') {
                <ion-button [routerLink]="['/torneos', item.id, 'editar']" [disabled]="busy()"
                  >Editar configuración</ion-button
                >
              }
              @if (cancellable()) {
                <ion-button class="danger" fill="outline" (click)="cancel()" [disabled]="busy()">
                  <ion-icon slot="start" [icon]="cancelIcon" aria-hidden="true" />Cancelar
                  torneo</ion-button
                >
              }
            </div>
            @if (item.status === 'in_progress') {
              <p>
                Con el torneo en curso, los resultados confirmados son inmutables. Los retiros y
                descalificaciones se gestionan desde la lista de participantes. Si cancelas el
                torneo, la competición se detiene y se conservan resultados, historial y auditoría.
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
  readonly summaryIcon = informationCircleOutline;
  readonly withdrawIcon = exitOutline;
  readonly cancelIcon = closeCircleOutline;
  readonly competitionIcon = trophyOutline;
  readonly matchesIcon = listOutline;
  readonly membersIcon = peopleOutline;
  readonly adminIcon = settingsOutline;
  readonly trophyIcon = trophyOutline;
  readonly activeSection = signal('tournament-summary');
  readonly matchPage = signal(1);
  readonly membersPage = signal(1);
  readonly seedingPage = signal(1);
  readonly seedingRows = computed(() => {
    const start = (this.seedingPage() - 1) * 4;
    return this.seeding().slice(start, start + 4);
  });
  readonly seedingPageCount = computed(() => Math.max(1, Math.ceil(this.seeding().length / 4)));
  readonly owner = computed(() => this.actorKnown() && this.actor()?.isOrganizer === true);
  readonly mutable = computed(() => {
    const status = this.tournament()?.status;
    return status === 'draft' || status === 'open';
  });
  readonly cancellable = computed(() => {
    const status = this.tournament()?.status;
    return status === 'draft' || status === 'open' || status === 'in_progress';
  });
  readonly canWithdraw = computed(() => {
    const item = this.tournament();
    const self = this.actor();
    return Boolean(
      item &&
      self &&
      self.isParticipant &&
      self.status === 'active' &&
      (item.status === 'open' || item.status === 'in_progress'),
    );
  });
  readonly readyToStart = computed(() => {
    const item = this.tournament();
    const players = this.activePlayers().length;
    return Boolean(
      item &&
      item.status === 'open' &&
      item.format === 'knockout' &&
      item.maxParticipants !== null &&
      players >= 8 &&
      players <= item.maxParticipants,
    );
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
  private readonly viewState = inject(TournamentViewState);
  private pendingSection = '';
  private scrollTarget?: HTMLElement;
  private readonly onScroll = () => this.syncActiveSection();
  private seedingIds = '';
  membersLabel() {
    const total = this.membersTotal();
    return `${total} ${total === 1 ? 'persona' : 'personas'} en total.`;
  }
  seedIndex(localIndex: number) {
    return (this.seedingPage() - 1) * 4 + localIndex;
  }
  goToSeedingPage(page: number) {
    this.seedingPage.set(Math.max(1, Math.min(page, this.seedingPageCount())));
    this.saveViewState();
  }
  goTo(id: string, event: Event) {
    event.preventDefault();
    this.activeSection.set(id);
    this.scrollToSection(id);
  }
  private scrollToSection(id: string, focus = true) {
    const section = this.pageHost.nativeElement.querySelector<HTMLElement>(`#${id}`);
    if (!section) return;
    section.scrollIntoView({ block: 'start' });
    if (!focus) return;
    const heading = section.matches('h2, h3')
      ? section
      : section.querySelector<HTMLElement>('h2, h3');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }
  private syncActiveSection() {
    const scroll = this.scrollTarget;
    if (!scroll) return;
    const threshold = scroll.getBoundingClientRect().top + 140;
    const ids = [
      'tournament-summary',
      'tournament-competition',
      'tournament-matches',
      'tournament-members',
      'tournament-admin',
    ];
    let active = ids[0]!;
    for (const id of ids) {
      const section = this.pageHost.nativeElement.querySelector<HTMLElement>(`#${id}`);
      if (section && section.getBoundingClientRect().top <= threshold) active = id;
    }
    this.activeSection.set(active);
  }
  private async bindScrollSpy() {
    const content = this.pageHost.nativeElement.querySelector<
      HTMLElement & { getScrollElement(): Promise<HTMLElement> }
    >('ion-content');
    if (!content) return;
    const scroll = await content.getScrollElement();
    this.unbindScrollSpy();
    this.scrollTarget = scroll;
    scroll.addEventListener('scroll', this.onScroll, { passive: true });
    this.syncActiveSection();
  }
  private unbindScrollSpy() {
    if (!this.scrollTarget) return;
    this.scrollTarget.removeEventListener('scroll', this.onScroll);
    this.scrollTarget = undefined;
  }
  private saveViewState() {
    this.viewState.save(this.id, {
      round: this.roundFilter(),
      participant: this.participantFilter(),
      status: this.statusFilter(),
      matchPage: this.matchPage(),
      memberPage: this.membersPage(),
      seedingPage: this.seedingPage(),
      seedingMode: this.seedingMode(),
      section: this.activeSection(),
    });
  }
  rememberProfile(publicNumber: string, event: MouseEvent) {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
      return;
    this.profileReturn.save(publicNumber, `/torneos/${this.id}`);
  }
  override ionViewWillEnter() {
    // A consumed return link must not leak into an unrelated public profile later.
    this.profileReturn.clear();
    if (this.viewState.has(this.id)) {
      const saved = this.viewState.get(this.id);
      this.roundFilter.set(saved.round);
      this.participantFilter.set(saved.participant);
      this.statusFilter.set(saved.status);
      this.matchPage.set(saved.matchPage);
      this.membersPage.set(saved.memberPage);
      this.seedingPage.set(saved.seedingPage);
      this.seedingMode.set(saved.seedingMode);
      this.activeSection.set(saved.section);
      this.pendingSection = saved.section;
    }
    super.ionViewWillEnter();
  }
  override async ionViewDidEnter() {
    await super.ionViewDidEnter();
    await this.bindScrollSpy();
  }
  override ionViewWillLeave() {
    this.saveViewState();
    this.unbindScrollSpy();
    super.ionViewWillLeave();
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
    if (match.homeScore === null || match.awayScore === null) return 'Sin resultado';
    return `${match.homeScore}–${match.awayScore}`;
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
    this.matchPage.set(1);
    this.membersPage.set(1);
    this.seedingPage.set(1);
    this.activeSection.set('tournament-summary');
    this.pendingSection = '';
    this.seedingIds = '';
  }
  private async loadMembersPage(page: number) {
    const requested = Math.max(1, page);
    const first = await this.api.members(this.id, requested, 4);
    if (!first.items.length && first.total > 0 && requested > 1) {
      const last = Math.max(1, Math.ceil(first.total / 4));
      return this.api.members(this.id, last, 4);
    }
    return first;
  }
  private async loadMatchesPage(page: number) {
    const requested = Math.max(1, page);
    const first = await this.matchesApi.matches(this.id, this.query(requested));
    if (!first.items.length && first.total > 0 && requested > 1) {
      const last = Math.max(1, Math.ceil(first.total / 4));
      return this.matchesApi.matches(this.id, this.query(last));
    }
    return first;
  }
  private async refresh(valid: () => boolean) {
    this.actorKnown.set(false);
    this.actor.set(undefined);
    const [item, visible, rosterFirst, profile] = await Promise.all([
      this.api.get(this.id),
      this.loadMembersPage(this.membersPage()),
      this.api.members(this.id, 1, 50),
      this.session.profile() ? Promise.resolve(this.session.profile()!) : this.identity.own(),
    ]);
    if (!valid()) return;
    this.tournament.set(item);
    this.members.set(visible.items);
    this.membersTotal.set(visible.total);
    this.membersPage.set(visible.page);
    // Roster completo (máx. 64): nombres del cuadro y organización manual, sin
    // depender de la página visible. El actor se identifica en el mismo recorrido.
    const roster = [...rosterFirst.items];
    let self = rosterFirst.items.find((member) => member.publicId === profile.profile.publicId);
    let page = rosterFirst.page;
    let seen = rosterFirst.items.length;
    while (seen < rosterFirst.total) {
      const result = await this.api.members(this.id, ++page, 50);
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
    this.saveViewState();
    await this.loadCompetition(valid);
  }
  private syncSeeding() {
    const players = this.activePlayers();
    const ids = players.map((member) => member.id).join(',');
    if (ids === this.seedingIds) return;
    this.seedingIds = ids;
    this.seeding.set(players);
    this.seedingSaved.set(false);
    this.seedingPage.set(Math.min(this.seedingPage(), Math.max(1, Math.ceil(players.length / 4))));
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
      this.loadMatchesPage(this.matchPage()),
      this.loadBracketMatches(),
    ]);
    if (!valid()) return;
    this.bracket.set(board);
    this.bracketMatches.set(all);
    this.matchRows.set(page.items);
    this.matchesTotal.set(page.total);
    this.matchPage.set(page.page);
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
      limit: 4,
      ...(this.roundFilter() ? { round: this.roundFilter() } : {}),
      ...(this.participantFilter() ? { participant: this.participantFilter() } : {}),
      ...(status ? { status } : {}),
    };
  }
  async load() {
    await this.run((valid) => this.refresh(valid));
    this.focusRequestedSection();
    if (this.pendingSection) {
      const section = this.pendingSection;
      this.pendingSection = '';
      requestAnimationFrame(() => this.scrollToSection(section, false));
    }
    this.syncActiveSection();
  }
  private focusRequestedSection() {
    if (this.route.snapshot.queryParamMap.get('seccion') !== 'partidos') return;
    this.activeSection.set('tournament-competition');
    this.scrollToSection('tournament-competition');
  }
  async goToMembersPage(page: number) {
    await this.run(async (valid) => {
      const result = await this.loadMembersPage(page);
      if (!valid()) return;
      this.members.set(result.items);
      this.membersTotal.set(result.total);
      this.membersPage.set(result.page);
      this.saveViewState();
    });
  }
  async goToMatchPage(page: number) {
    await this.run(async (valid) => {
      const result = await this.loadMatchesPage(page);
      if (!valid()) return;
      this.matchRows.set(result.items);
      this.matchesTotal.set(result.total);
      this.matchPage.set(result.page);
      this.saveViewState();
    });
  }
  private async reloadMatches() {
    this.matchPage.set(1);
    await this.run(async (valid) => {
      const result = await this.loadMatchesPage(1);
      if (!valid()) return;
      this.matchRows.set(result.items);
      this.matchesTotal.set(result.total);
      this.matchPage.set(result.page);
      this.saveViewState();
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
  moveSeed(localIndex: number, delta: number) {
    const index = this.seedIndex(localIndex);
    const players = [...this.seeding()];
    const target = index + delta;
    if (target < 0 || target >= players.length) return;
    [players[index], players[target]] = [players[target]!, players[index]!];
    this.seeding.set(players);
    this.seedingSaved.set(false);
    this.seedingPage.set(Math.floor(target / 4) + 1);
    this.saveViewState();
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
          ? 'Sorteo automático guardado. Ya puedes iniciar el torneo.'
          : 'Organización manual guardada. Ya puedes iniciar el torneo.',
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
          'Se generará el cuadro con pases directos a la siguiente ronda para las mejores posiciones y todas las series a ida y vuelta, incluida la final. El torneo pasará a En curso y los participantes recibirán un aviso.',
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
  private async confirm(
    header: string,
    message: string,
    work: () => Promise<unknown>,
    confirmText = 'Confirmar',
  ) {
    await this.run(async (valid) => {
      const alert = await this.alerts.create({
        header,
        message,
        buttons: [
          { text: 'Volver', role: 'cancel' },
          { text: confirmText, role: 'confirm' },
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
    const inProgress = this.tournament()?.status === 'in_progress';
    await this.confirm(
      reason === 'withdrawn'
        ? '¿Retirarte del torneo?'
        : reason === 'expelled'
          ? '¿Expulsar participante?'
          : '¿Descalificar participante?',
      reason === 'withdrawn'
        ? inProgress
          ? 'Tu rival avanzará por W.O. en los cruces pendientes. Se conservan los partidos confirmados, el historial y la auditoría; no se inventan marcadores. Si eres organizador o colaborador, conservarás ese rol.'
          : 'Dejarás de participar y se liberará tu cupo. Si eres organizador o colaborador, conservarás ese rol.'
        : 'Esta acción cambia la participación en el torneo. Se conservará el historial y se aplicarán los efectos correspondientes. Los roles de organización y colaboración se conservan cuando corresponda.',
      () => this.api.remove(this.id, member.id, reason),
      reason === 'withdrawn' ? 'Retirarme' : reason === 'expelled' ? 'Expulsar' : 'Descalificar',
    );
  }
  async cancel() {
    if (!this.owner()) return;
    const inProgress = this.tournament()?.status === 'in_progress';
    await this.confirm(
      '¿Cancelar el torneo?',
      inProgress
        ? 'La competición se detendrá y los partidos sin confirmar se cancelarán. Se conservan los resultados confirmados, el historial y la auditoría; las evidencias privadas se mantienen mientras el torneo esté cancelado. Esta acción no se puede deshacer.'
        : 'El torneo quedará cancelado y no se podrá continuar la competición. Se conservan el historial y la auditoría. Esta acción no se puede deshacer.',
      () => this.api.cancel(this.id),
      'Cancelar torneo',
    );
  }
}
