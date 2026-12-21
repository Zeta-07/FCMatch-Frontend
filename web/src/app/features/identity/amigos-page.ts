import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  HostListener,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { disabled, form, FormField, submit, validate } from '@angular/forms/signals';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonSegment } from '@ionic/angular/ion-segment';
import { IonSegmentButton } from '@ionic/angular/ion-segment-button';
import { IonSkeletonText } from '@ionic/angular/ion-skeleton-text';
import {
  banOutline,
  checkmarkCircleOutline,
  ellipsisVertical,
  flagOutline,
  personAddOutline,
  personRemoveOutline,
  searchOutline,
  timeOutline,
} from 'ionicons/icons';
import { PageFrame } from '../../shared/identity/page-frame';
import { AccessiblePage } from '../../shared/identity/accessible-page';
import { TextField } from '../../shared/identity/text-field';
import { Feedback } from '../../shared/identity/feedback';
import { IdentityApi } from '../../core/api/identity-api';
import { Session } from '../../core/session/session';
import { FriendsApi } from '../../core/social/friends-api';
import { BlocksApi } from '../../core/social/blocks-api';
import { buildUserReportContext, ReportContext } from '../../core/social/reports-api';
import {
  blockUserConfirm,
  cancelRequestConfirm,
  rejectRequestConfirm,
  removeFriendConfirm,
} from '../../core/social/confirm-presets';
import {
  formatCooldownLabel,
  formatLocalDate,
  socialErrorMessage,
} from '../../core/social/social-error';
import { UiService } from '../../core/proto/ui';
import { Pager } from '../../shared/proto/pager';
import { SocialAvatar } from '../../shared/social/social-avatar';
import { ReportModal } from '../../shared/social/report-modal';
import { RequestModal } from '../../shared/social/request-modal';
import type {
  FriendItem,
  FriendRequestItem,
  NumericPublicProfile,
  ViewerRelationship,
} from '../../core/api/types.gen';
import {
  AmigosReturnDirection,
  AmigosReturnTab,
  SearchReturn,
} from '../../shared/identity/search-return';

const PAGE_SIZE = 4;

function parseTab(value: string | null): AmigosReturnTab {
  if (value === 'solicitudes' || value === 'buscar' || value === 'mis-amigos') return value;
  return 'mis-amigos';
}

function parseDirection(value: string | null): AmigosReturnDirection {
  return value === 'enviadas' ? 'enviadas' : 'recibidas';
}

function parsePage(value: string | null): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 ? n : 1;
}

@Component({
  imports: [
    PageFrame,
    TextField,
    Feedback,
    FormField,
    Pager,
    SocialAvatar,
    ReportModal,
    RequestModal,
    IonButton,
    IonIcon,
    IonLabel,
    IonSegment,
    IonSegmentButton,
    IonSkeletonText,
    RouterLink,
  ],
  selector: 'app-amigos-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<fc-page-frame [trackScroll]="true" (scrollPosition)="scrollTop = $event">
    <header class="page-heading">
      <div>
        <h1>Amigos</h1>
        <p class="muted">Encuentra jugadores y gestiona tus relaciones en FCMatch.</p>
      </div>
    </header>

    <ion-segment
      class="amigos-segment"
      [value]="activeTab()"
      (ionChange)="selectTab($event.detail.value)"
      aria-label="Secciones de Amigos"
    >
      <ion-segment-button value="mis-amigos">
        <ion-label>Mis amigos</ion-label>
      </ion-segment-button>
      <ion-segment-button value="solicitudes">
        <ion-label class="seg-label">
          <span class="seg-text">Solicitudes</span>
          @if (receivedTotal() > 0) {
            <span class="seg-count">({{ receivedTotal() }})</span>
          }
        </ion-label>
      </ion-segment-button>
      <ion-segment-button value="buscar">
        <ion-label>Buscar</ion-label>
      </ion-segment-button>
    </ion-segment>

    @if (activeTab() === 'mis-amigos') {
      @if (friendsError()) {
        <section class="identity-card social-state-card" role="alert">
          <p>{{ friendsError() }}</p>
          <ion-button fill="outline" (click)="loadFriends()" [disabled]="friendsLoading()">
            Reintentar
          </ion-button>
        </section>
      } @else if (friendsLoading() && !friends().length) {
        <ul class="social-list" aria-label="Cargando amigos" aria-busy="true">
          @for (slot of skeletonSlots; track slot) {
            <li class="social-row skeleton-row">
              <ion-skeleton-text [animated]="true" class="skeleton-avatar" />
              <div class="social-copy">
                <ion-skeleton-text [animated]="true" class="skeleton-line wide" />
                <ion-skeleton-text [animated]="true" class="skeleton-line short" />
              </div>
            </li>
          }
        </ul>
      } @else if (!friends().length) {
        <section class="identity-card empty-state" role="status">
          <h2>Aún no tienes amigos</h2>
          <p class="muted">Busca usuarios por su nombre o ID público para enviar una solicitud.</p>
          <ion-button fill="outline" (click)="selectTab('buscar')">
            <ion-icon slot="start" [icon]="searchIcon" aria-hidden="true" />
            Buscar usuarios
          </ion-button>
        </section>
      } @else {
        <section class="social-section">
          <h2 class="social-section-title">Mis amigos ({{ friendsTotal() }})</h2>
          <ul class="social-list" aria-label="Mis amigos">
            @for (item of friends(); track item.friendshipId) {
              <li class="social-row">
                <a
                  class="social-identity-link"
                  [routerLink]="['/usuarios', item.user.publicNumber]"
                  [queryParams]="{ origen: 'amigos' }"
                  (click)="rememberProfile($event, item.user.publicNumber)"
                >
                  <fc-social-avatar
                    [username]="item.user.username"
                    [avatarUrl]="item.user.avatar?.url"
                    [suppressed]="item.user.avatarSuppressed"
                  />
                  <div class="social-copy">
                    <span class="social-name">&#64;{{ item.user.username }}</span>
                    <span class="search-public-id">ID {{ item.user.publicNumber }}</span>
                    @if (item.user.leagueName) {
                      <span class="social-meta">{{ item.user.leagueName }}</span>
                    }
                    @if (item.since) {
                      <span class="social-meta">Amigos desde {{ formatDate(item.since) }}</span>
                    }
                  </div>
                </a>
                <div class="social-row-actions">
                  <div class="row-menu-wrap">
                    <ion-button
                      fill="clear"
                      class="row-menu-trigger"
                      aria-haspopup="menu"
                      [attr.aria-expanded]="openMenuId() === item.user.publicNumber"
                      [attr.aria-label]="'Más opciones para ' + item.user.username"
                      [disabled]="busyId() === item.user.publicNumber"
                      (click)="toggleMenu($event, item.user.publicNumber)"
                    >
                      <ion-icon slot="icon-only" [icon]="moreIcon" aria-hidden="true" />
                    </ion-button>
                    @if (openMenuId() === item.user.publicNumber) {
                      <div class="row-menu" role="menu">
                        <button
                          type="button"
                          class="row-menu-item"
                          role="menuitem"
                          (click)="removeFriend(item)"
                        >
                          <ion-icon [icon]="removeIcon" aria-hidden="true" />
                          <span>Eliminar amistad</span>
                        </button>
                        <button
                          type="button"
                          class="row-menu-item"
                          role="menuitem"
                          (click)="reportFriend(item)"
                        >
                          <ion-icon [icon]="flagIcon" aria-hidden="true" />
                          <span>Denunciar</span>
                        </button>
                        <button
                          type="button"
                          class="row-menu-item danger-item"
                          role="menuitem"
                          (click)="blockFriend(item)"
                        >
                          <ion-icon [icon]="banIcon" aria-hidden="true" />
                          <span>Bloquear usuario</span>
                        </button>
                      </div>
                    }
                  </div>
                </div>
              </li>
            }
          </ul>
          <fc-pager
            [page]="currentPage()"
            [total]="friendsTotal()"
            [pageSize]="pageSize"
            label="amigos"
            (pageChange)="goToPage($event)"
          />
        </section>
      }
    } @else if (activeTab() === 'solicitudes') {
      <ion-segment
        class="inner-segment"
        [value]="activeDirection()"
        (ionChange)="selectDirection($event.detail.value)"
        aria-label="Tipo de solicitudes"
      >
        <ion-segment-button value="recibidas">
          <ion-label>Recibidas ({{ receivedTotal() }})</ion-label>
        </ion-segment-button>
        <ion-segment-button value="enviadas">
          <ion-label>Enviadas ({{ sentTotal() }})</ion-label>
        </ion-segment-button>
      </ion-segment>

      @if (requestsError()) {
        <section class="identity-card social-state-card" role="alert">
          <p>{{ requestsError() }}</p>
          <ion-button fill="outline" (click)="loadRequests()" [disabled]="requestsLoading()">
            Reintentar
          </ion-button>
        </section>
      } @else if (requestsLoading() && !requests().length) {
        <ul class="social-list" aria-label="Cargando solicitudes" aria-busy="true">
          @for (slot of skeletonSlots; track slot) {
            <li class="social-row skeleton-row">
              <ion-skeleton-text [animated]="true" class="skeleton-avatar" />
              <div class="social-copy">
                <ion-skeleton-text [animated]="true" class="skeleton-line wide" />
                <ion-skeleton-text [animated]="true" class="skeleton-line short" />
              </div>
            </li>
          }
        </ul>
      } @else if (!requests().length) {
        <section class="identity-card empty-state" role="status">
          @if (activeDirection() === 'recibidas') {
            <h2>Sin solicitudes recibidas</h2>
            <p class="muted">Las nuevas solicitudes aparecerán aquí.</p>
          } @else {
            <h2>Sin solicitudes enviadas</h2>
            <p class="muted">Envía solicitudes desde Buscar o desde un perfil.</p>
            <ion-button fill="outline" (click)="selectTab('buscar')">
              <ion-icon slot="start" [icon]="searchIcon" aria-hidden="true" />
              Buscar usuarios
            </ion-button>
          }
        </section>
      } @else {
        <section class="social-section">
          <ul
            class="social-list"
            [attr.aria-label]="
              activeDirection() === 'recibidas' ? 'Solicitudes recibidas' : 'Solicitudes enviadas'
            "
          >
            @for (req of requests(); track req.id) {
              <li class="social-row">
                <a
                  class="social-identity-link"
                  [routerLink]="['/usuarios', req.counterpart.publicNumber]"
                  [queryParams]="{ origen: 'amigos' }"
                  (click)="rememberProfile($event, req.counterpart.publicNumber)"
                >
                  <fc-social-avatar
                    [username]="req.counterpart.username"
                    [avatarUrl]="req.counterpart.avatar?.url"
                    [suppressed]="req.counterpart.avatarSuppressed"
                  />
                  <div class="social-copy">
                    <span class="social-name">&#64;{{ req.counterpart.username }}</span>
                    <span class="search-public-id">ID {{ req.counterpart.publicNumber }}</span>
                    @if (req.counterpart.leagueName) {
                      <span class="social-meta">{{ req.counterpart.leagueName }}</span>
                    }
                    <span class="social-meta">Enviada el {{ formatDate(req.createdAt) }}</span>
                  </div>
                </a>
                <div class="social-row-actions">
                  @if (req.direction === 'received') {
                    <ion-button
                      class="accept-btn"
                      (click)="acceptRequest(req)"
                      [disabled]="busyId() === req.id"
                    >
                      Aceptar
                    </ion-button>
                    <ion-button
                      fill="outline"
                      class="danger-action"
                      (click)="rejectRequest(req)"
                      [disabled]="busyId() === req.id"
                    >
                      Rechazar
                    </ion-button>
                  } @else {
                    <ion-button
                      fill="outline"
                      class="danger-action"
                      (click)="cancelRequest(req)"
                      [disabled]="busyId() === req.id"
                    >
                      Cancelar solicitud
                    </ion-button>
                  }
                </div>
              </li>
            }
          </ul>
          <fc-pager
            [page]="currentPage()"
            [total]="requestsTotal()"
            [pageSize]="pageSize"
            label="solicitudes"
            (pageChange)="goToPage($event)"
          />
        </section>
      }
    } @else {
      <section class="identity-card search-card">
        <form class="search-form" (submit)="search($event)" novalidate>
          <fc-text-field
            label="Usuario o ID público"
            type="search"
            helper="Inicio del usuario (mín. 2 caracteres) o ID de 8 dígitos."
            [formField]="fields.search"
          />
          <ion-button type="submit" [disabled]="busy()">Buscar</ion-button>
        </form>
        <fc-feedback [busy]="busy()" [error]="error()" />
        @if (searched() && !busy() && !error() && !items().length) {
          <p class="search-empty" role="status">Sin resultados.</p>
        }
      </section>

      @if (items().length) {
        <ul class="social-list search-results" aria-label="Usuarios">
          @for (user of items(); track user.publicNumber) {
            <li class="social-row">
              <a
                class="social-identity-link"
                [routerLink]="['/usuarios', user.publicNumber]"
                [queryParams]="{ origen: 'amigos' }"
                (click)="rememberProfile($event, user.publicNumber)"
              >
                <fc-social-avatar [username]="user.username" [avatarUrl]="user.avatar?.url" />
                <div class="social-copy">
                  <span class="social-name">
                    &#64;{{ user.username }}
                    @if (isSelf(user)) {
                      <span class="muted">· Tú</span>
                    }
                  </span>
                  <span class="search-public-id">ID {{ user.publicNumber }}</span>
                  @if (user.leagueName) {
                    <span class="social-meta">{{ user.leagueName }}</span>
                  }
                </div>
              </a>

              <div class="social-row-actions">
                @switch (relationshipKind(user)) {
                  @case ('self') {
                    <span class="row-state row-state--muted">Tú</span>
                  }
                  @case ('friends') {
                    <span class="row-state row-state--success">
                      <ion-icon [icon]="checkIcon" aria-hidden="true" />
                      Amigos
                    </span>
                  }
                  @case ('outgoing_request') {
                    <span class="row-state row-state--warning">Enviada</span>
                    @if (user.relationship?.requestId) {
                      <ion-button
                        fill="outline"
                        class="danger-action"
                        (click)="cancelSearchRequest(user)"
                        [disabled]="busyId() === user.publicNumber"
                      >
                        Cancelar
                      </ion-button>
                    }
                  }
                  @case ('incoming_request') {
                    <ion-button
                      class="accept-btn"
                      (click)="openRequestDetail(user.relationship?.requestId ?? null)"
                    >
                      Responder
                    </ion-button>
                  }
                  @case ('cooldown') {
                    <span class="row-state row-state--muted">
                      <ion-icon [icon]="timeIcon" aria-hidden="true" />
                      {{ formatCooldown(user.relationship?.cooldownUntil) }}
                    </span>
                  }
                  @default {
                    <ion-button
                      fill="outline"
                      (click)="sendFriendRequest(user)"
                      [disabled]="busyId() === user.publicNumber"
                    >
                      <ion-icon slot="start" [icon]="addIcon" aria-hidden="true" />
                      Añadir amigo
                    </ion-button>
                  }
                }
                <ion-button
                  fill="clear"
                  [routerLink]="['/usuarios', user.publicNumber]"
                  [queryParams]="{ origen: 'amigos' }"
                  routerDirection="forward"
                  (click)="rememberProfile($event, user.publicNumber)"
                  [attr.aria-label]="'Ver perfil de ' + user.username"
                >
                  Ver perfil
                </ion-button>
              </div>
            </li>
          }
        </ul>
      }
      @if (cursor()) {
        <div class="social-load-more">
          <ion-button fill="outline" (click)="more()" [disabled]="busy()">Cargar más</ion-button>
        </div>
      }
    }

    @defer (when detailId()) {
      <fc-request-modal
        [requestId]="detailId()"
        (updated)="onRequestModalUpdated($event)"
        (closed)="closeRequestModal()"
      />
    }

    @defer (when reportContext()) {
      <fc-report-modal [context]="reportContext()" (closed)="reportContext.set(null)" />
    }
  </fc-page-frame>`,
})
export class AmigosPage extends AccessiblePage {
  readonly pageSize = PAGE_SIZE;
  readonly skeletonSlots = [1, 2, 3];
  readonly moreIcon = ellipsisVertical;
  readonly removeIcon = personRemoveOutline;
  readonly flagIcon = flagOutline;
  readonly banIcon = banOutline;
  readonly searchIcon = searchOutline;
  readonly addIcon = personAddOutline;
  readonly checkIcon = checkmarkCircleOutline;
  readonly timeIcon = timeOutline;

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly searchReturn = inject(SearchReturn);
  private readonly frame = viewChild.required(PageFrame);
  readonly session = inject(Session);
  private readonly api = inject(IdentityApi);
  private readonly friendsApi = inject(FriendsApi);
  private readonly blocksApi = inject(BlocksApi);
  private readonly ui = inject(UiService);
  private readonly cdr = inject(ChangeDetectorRef);

  private openingProfile = false;
  private restoreScroll: number | undefined;
  private searchVersion = 0;
  private friendsVersion = 0;
  private requestsVersion = 0;
  private query = '';
  scrollTop = 0;

  private readonly params = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });
  readonly activeTab = computed<AmigosReturnTab>(() => parseTab(this.params().get('vista')));
  readonly activeDirection = computed<AmigosReturnDirection>(() =>
    parseDirection(this.params().get('tipo')),
  );
  readonly currentPage = computed(() => parsePage(this.params().get('pagina')));
  readonly detailId = computed(() => this.params().get('detalle'));

  readonly friends = signal<FriendItem[]>([]);
  readonly friendsTotal = signal(0);
  readonly friendsLoading = signal(false);
  readonly friendsError = signal('');

  readonly requests = signal<FriendRequestItem[]>([]);
  readonly receivedTotal = signal(0);
  readonly sentTotal = signal(0);
  readonly requestsTotal = computed(() =>
    this.activeDirection() === 'recibidas' ? this.receivedTotal() : this.sentTotal(),
  );
  readonly requestsLoading = signal(false);
  readonly requestsError = signal('');

  readonly busyId = signal('');
  readonly openMenuId = signal('');
  readonly reportContext = signal<ReportContext | null>(null);

  readonly busy = signal(false);
  readonly error = signal('');
  readonly searched = signal(false);
  readonly items = signal<NumericPublicProfile[]>([]);
  readonly cursor = signal<string | null>(null);
  readonly model = signal({ search: '' });
  readonly fields = form(this.model, (p) => {
    disabled(p, () => this.busy());
    validate(p.search, ({ value }) =>
      /^[A-Za-z0-9_]{2,30}$/.test(value().trim())
        ? undefined
        : {
            kind: 'search',
            message: 'Usa 2–30 letras, números o _.',
          },
    );
  });

  private readonly activeView = signal(false);

  constructor() {
    super();
    effect(() => {
      if (!this.activeView()) return;
      const tab = this.activeTab();
      const direction = this.activeDirection();
      const page = this.currentPage();
      this.session.revision();
      untracked(() => {
        this.openMenuId.set('');
        if (tab === 'mis-amigos') {
          void this.loadFriends(page);
          void this.refreshRequestCounts();
        } else if (tab === 'solicitudes') {
          void this.loadRequests(direction, page);
        }
      });
    });
  }

  @HostListener('document:click', ['$event'])
  closeMenusOnOutsideClick(event: Event): void {
    if (!this.openMenuId()) return;
    if (event.target instanceof Element && event.target.closest('.row-menu-wrap')) return;
    this.openMenuId.set('');
  }

  @HostListener('document:keydown.escape')
  closeMenusOnEscape(): void {
    if (this.openMenuId()) this.openMenuId.set('');
  }

  formatDate(iso: string): string {
    return formatLocalDate(iso);
  }

  formatCooldown(iso: string | null | undefined): string {
    return formatCooldownLabel(iso);
  }

  isSelf(user: NumericPublicProfile): boolean {
    return (
      user.relationship?.status === 'self' ||
      user.publicNumber === this.session.profile()?.profile?.publicNumber
    );
  }

  relationshipKind(
    user: NumericPublicProfile,
  ): 'self' | 'friends' | 'outgoing_request' | 'incoming_request' | 'cooldown' | 'none' {
    if (this.isSelf(user)) return 'self';
    const rel = user.relationship;
    if (!rel) return 'none';
    if (rel.status === 'none' && !rel.canSendRequest) return 'cooldown';
    return rel.status;
  }

  selectTab(value: string | number | undefined): void {
    const tab = parseTab(typeof value === 'string' ? value : null);
    if (tab === this.activeTab() && !this.detailId()) return;
    this.openMenuId.set('');
    const queryParams: Record<string, string> = {};
    if (tab !== 'mis-amigos') queryParams['vista'] = tab;
    const tree = this.router.createUrlTree(['/amigos'], { queryParams });
    void this.router.navigateByUrl(tree, { replaceUrl: true });
  }

  selectDirection(value: string | number | undefined): void {
    const dir = parseDirection(typeof value === 'string' ? value : null);
    if (dir === this.activeDirection() && this.currentPage() === 1) return;
    const queryParams: Record<string, string> = { vista: 'solicitudes' };
    if (dir === 'enviadas') queryParams['tipo'] = 'enviadas';
    const tree = this.router.createUrlTree(['/amigos'], { queryParams });
    void this.router.navigateByUrl(tree, { replaceUrl: true });
  }

  goToPage(page: number): void {
    const tab = this.activeTab();
    const queryParams: Record<string, string> = {};
    if (tab !== 'mis-amigos') queryParams['vista'] = tab;
    if (tab === 'solicitudes' && this.activeDirection() === 'enviadas') {
      queryParams['tipo'] = 'enviadas';
    }
    if (page > 1) queryParams['pagina'] = String(page);
    const tree = this.router.createUrlTree(['/amigos'], { queryParams });
    void this.router.navigateByUrl(tree, { replaceUrl: true });
    void this.frame().scrollTo(0);
  }

  toggleMenu(event: Event, publicNumber: string): void {
    event.stopPropagation();
    this.openMenuId.update((current) => (current === publicNumber ? '' : publicNumber));
  }

  async loadFriends(page = this.currentPage()): Promise<void> {
    const version = ++this.friendsVersion;
    const revision = this.session.revision();
    this.friendsLoading.set(true);
    this.friendsError.set('');
    try {
      const res = await this.friendsApi.listFriends(page, PAGE_SIZE);
      if (version !== this.friendsVersion || revision !== this.session.revision()) return;
      if (!res.items.length && page > 1 && res.total > 0) {
        const lastPage = Math.max(1, Math.ceil(res.total / PAGE_SIZE));
        this.goToPage(lastPage);
        return;
      }
      this.friends.set(res.items);
      this.friendsTotal.set(res.total);
    } catch (err) {
      if (version !== this.friendsVersion || revision !== this.session.revision()) return;
      this.friendsError.set(socialErrorMessage(err));
    } finally {
      if (version === this.friendsVersion) this.friendsLoading.set(false);
    }
  }

  async refreshRequestCounts(): Promise<void> {
    const revision = this.session.revision();
    try {
      const [received, sent] = await Promise.all([
        this.friendsApi.listRequests('received', 'pending', 1, 1),
        this.friendsApi.listRequests('sent', 'pending', 1, 1),
      ]);
      if (revision !== this.session.revision()) return;
      this.receivedTotal.set(received.total);
      this.sentTotal.set(sent.total);
    } catch {
      // Secondary counter refresh must not overwrite primary list errors.
    }
  }

  async loadRequests(direction = this.activeDirection(), page = this.currentPage()): Promise<void> {
    const version = ++this.requestsVersion;
    const revision = this.session.revision();
    this.requestsLoading.set(true);
    this.requestsError.set('');
    const apiDirection = direction === 'enviadas' ? 'sent' : 'received';
    const otherDirection = direction === 'enviadas' ? 'received' : 'sent';
    try {
      const [primary, secondary] = await Promise.all([
        this.friendsApi.listRequests(apiDirection, 'pending', page, PAGE_SIZE),
        this.friendsApi.listRequests(otherDirection, 'pending', 1, 1).catch(() => null),
      ]);
      if (version !== this.requestsVersion || revision !== this.session.revision()) return;
      if (apiDirection === 'received') {
        this.receivedTotal.set(primary.total);
        if (secondary) this.sentTotal.set(secondary.total);
      } else {
        this.sentTotal.set(primary.total);
        if (secondary) this.receivedTotal.set(secondary.total);
      }
      if (!primary.items.length && page > 1 && primary.total > 0) {
        const lastPage = Math.max(1, Math.ceil(primary.total / PAGE_SIZE));
        this.goToPage(lastPage);
        return;
      }
      this.requests.set(primary.items);
    } catch (err) {
      if (version !== this.requestsVersion || revision !== this.session.revision()) return;
      this.requestsError.set(socialErrorMessage(err));
    } finally {
      if (version === this.requestsVersion) this.requestsLoading.set(false);
    }
  }

  async removeFriend(item: FriendItem): Promise<void> {
    this.openMenuId.set('');
    const confirmed = await this.ui.confirm(removeFriendConfirm(item.user.username));
    if (!confirmed) return;
    this.busyId.set(item.user.publicNumber);
    const revision = this.session.revision();
    try {
      await this.friendsApi.removeFriend(item.user.publicNumber);
      if (revision !== this.session.revision()) return;
      void this.ui.notify(`Eliminaste a @${item.user.username} de Mis amigos.`);
      await this.loadFriends();
    } catch (err) {
      if (revision !== this.session.revision()) return;
      void this.ui.notify(socialErrorMessage(err), 'danger');
    } finally {
      this.busyId.set('');
    }
  }

  reportFriend(item: FriendItem): void {
    this.openMenuId.set('');
    this.reportContext.set(
      buildUserReportContext({
        publicId: item.user.publicId,
        publicNumber: item.user.publicNumber,
        username: item.user.username,
        hasAvatar: !!item.user.avatar?.url && !item.user.avatarSuppressed,
      }),
    );
  }

  async blockFriend(item: FriendItem): Promise<void> {
    this.openMenuId.set('');
    const confirmed = await this.ui.confirm(blockUserConfirm(item.user.username));
    if (!confirmed) return;
    this.busyId.set(item.user.publicNumber);
    const revision = this.session.revision();
    try {
      await this.blocksApi.block(item.user.publicNumber);
      if (revision !== this.session.revision()) return;
      void this.ui.notify(`Bloqueaste a @${item.user.username}.`);
      await Promise.all([this.loadFriends(), this.refreshRequestCounts()]);
    } catch (err) {
      if (revision !== this.session.revision()) return;
      void this.ui.notify(socialErrorMessage(err), 'danger');
    } finally {
      this.busyId.set('');
    }
  }

  async acceptRequest(req: FriendRequestItem): Promise<void> {
    if (this.busyId()) return;
    this.busyId.set(req.id);
    const revision = this.session.revision();
    try {
      await this.friendsApi.acceptRequest(req.id);
      if (revision !== this.session.revision()) return;
      void this.ui.notify(`Ahora eres amigo de @${req.counterpart.username}.`, 'success');
      await this.loadRequests();
    } catch (err) {
      if (revision !== this.session.revision()) return;
      void this.ui.notify(socialErrorMessage(err), 'danger');
    } finally {
      this.busyId.set('');
    }
  }

  async rejectRequest(req: FriendRequestItem): Promise<void> {
    if (this.busyId()) return;
    const confirmed = await this.ui.confirm(rejectRequestConfirm(req.counterpart.username));
    if (!confirmed) return;
    this.busyId.set(req.id);
    const revision = this.session.revision();
    try {
      await this.friendsApi.rejectRequest(req.id);
      if (revision !== this.session.revision()) return;
      void this.ui.notify('Solicitud rechazada.');
      await this.loadRequests();
    } catch (err) {
      if (revision !== this.session.revision()) return;
      void this.ui.notify(socialErrorMessage(err), 'danger');
    } finally {
      this.busyId.set('');
    }
  }

  async cancelRequest(req: FriendRequestItem): Promise<void> {
    if (this.busyId()) return;
    const confirmed = await this.ui.confirm(cancelRequestConfirm(req.counterpart.username));
    if (!confirmed) return;
    this.busyId.set(req.id);
    const revision = this.session.revision();
    try {
      await this.friendsApi.cancelRequest(req.id);
      if (revision !== this.session.revision()) return;
      void this.ui.notify('Solicitud cancelada.');
      await this.loadRequests();
    } catch (err) {
      if (revision !== this.session.revision()) return;
      void this.ui.notify(socialErrorMessage(err), 'danger');
    } finally {
      this.busyId.set('');
    }
  }

  openRequestDetail(requestId: string | null): void {
    if (!requestId) return;
    const queryParams: Record<string, string> = {};
    const tab = this.activeTab();
    if (tab !== 'mis-amigos') queryParams['vista'] = tab;
    if (tab === 'solicitudes' && this.activeDirection() === 'enviadas') {
      queryParams['tipo'] = 'enviadas';
    }
    if (this.currentPage() > 1) queryParams['pagina'] = String(this.currentPage());
    queryParams['detalle'] = requestId;
    const tree = this.router.createUrlTree(['/amigos'], { queryParams });
    void this.router.navigateByUrl(tree, { replaceUrl: true });
  }

  closeRequestModal(): void {
    if (!this.detailId()) return;
    const queryParams: Record<string, string> = {};
    const tab = this.activeTab();
    if (tab !== 'mis-amigos') queryParams['vista'] = tab;
    if (tab === 'solicitudes' && this.activeDirection() === 'enviadas') {
      queryParams['tipo'] = 'enviadas';
    }
    if (this.currentPage() > 1) queryParams['pagina'] = String(this.currentPage());
    const tree = this.router.createUrlTree(['/amigos'], { queryParams });
    void this.router.navigateByUrl(tree, { replaceUrl: true });
  }

  onRequestModalUpdated(updated: FriendRequestItem): void {
    if (this.activeTab() === 'mis-amigos') {
      void this.loadFriends();
      void this.refreshRequestCounts();
    } else if (this.activeTab() === 'solicitudes') {
      void this.loadRequests();
    } else {
      const nextStatus: ViewerRelationship['status'] =
        updated.status === 'accepted' ? 'friends' : 'none';
      this.updateSearchRelationship(updated.counterpart.publicNumber, {
        status: nextStatus,
        requestId: null,
        canSendRequest: nextStatus === 'none',
        cooldownUntil: null,
      });
      void this.refreshRequestCounts();
    }
  }

  search(event: Event): void {
    event.preventDefault();
    if (this.busy()) return;
    this.fields().markAsTouched();
    void submit(this.fields, async () => {
      this.query = this.model().search.trim();
      this.items.set([]);
      this.cursor.set(null);
      await this.loadSearch(false);
    });
  }

  private async loadSearch(more: boolean): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    const requestVersion = ++this.searchVersion;
    const revision = this.session.revision();
    try {
      if (!this.session.profile()) {
        const own = await this.api.own();
        if (revision !== this.session.revision() || requestVersion !== this.searchVersion) return;
        this.session.profile.set(own);
      }
      const page = await this.api.search(
        this.query,
        more ? (this.cursor() ?? undefined) : undefined,
        PAGE_SIZE,
      );
      if (requestVersion !== this.searchVersion || revision !== this.session.revision()) return;
      this.items.update((items) =>
        more
          ? [
              ...items,
              ...page.items.filter(
                (item) => !items.some((p) => p.publicNumber === item.publicNumber),
              ),
            ]
          : page.items,
      );
      this.cursor.set(page.nextCursor);
      this.searched.set(true);
    } catch (error) {
      if (requestVersion === this.searchVersion && revision === this.session.revision()) {
        this.error.set(socialErrorMessage(error));
      }
    } finally {
      if (requestVersion === this.searchVersion) this.busy.set(false);
    }
  }

  more(): void {
    if (this.cursor()) void this.loadSearch(true);
  }

  async sendFriendRequest(user: NumericPublicProfile): Promise<void> {
    if (this.busyId()) return;
    this.busyId.set(user.publicNumber);
    const revision = this.session.revision();
    try {
      const created = await this.friendsApi.sendRequest(user.publicNumber);
      if (revision !== this.session.revision()) return;
      this.updateSearchRelationship(user.publicNumber, {
        status: 'outgoing_request',
        requestId: created.id,
        canSendRequest: false,
        cooldownUntil: null,
      });
      void this.ui.notify(`Solicitud enviada a @${user.username}.`, 'success');
      void this.refreshRequestCounts();
    } catch (err) {
      if (revision !== this.session.revision()) return;
      void this.ui.notify(socialErrorMessage(err), 'danger');
    } finally {
      this.busyId.set('');
    }
  }

  async cancelSearchRequest(user: NumericPublicProfile): Promise<void> {
    const requestId = user.relationship?.requestId;
    if (!requestId || this.busyId()) return;
    const confirmed = await this.ui.confirm(cancelRequestConfirm(user.username));
    if (!confirmed) return;
    this.busyId.set(user.publicNumber);
    const revision = this.session.revision();
    try {
      await this.friendsApi.cancelRequest(requestId);
      if (revision !== this.session.revision()) return;
      this.updateSearchRelationship(user.publicNumber, {
        status: 'none',
        requestId: null,
        canSendRequest: false,
        cooldownUntil: null,
      });
      void this.ui.notify('Solicitud cancelada.');
      void this.refreshRequestCounts();
    } catch (err) {
      if (revision !== this.session.revision()) return;
      void this.ui.notify(socialErrorMessage(err), 'danger');
    } finally {
      this.busyId.set('');
    }
  }

  private updateSearchRelationship(publicNumber: string, relationship: ViewerRelationship): void {
    this.items.update((list) =>
      list.map((item) => (item.publicNumber === publicNumber ? { ...item, relationship } : item)),
    );
  }

  rememberProfile(event: MouseEvent, target: string): void {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      return;
    }
    this.openingProfile = true;
    this.searchReturn.save({
      target,
      vista: this.activeTab(),
      tipo: this.activeDirection(),
      page: this.currentPage(),
      query: this.query,
      input: this.model().search,
      items: this.items(),
      cursor: this.cursor(),
      searched: this.searched(),
      scrollTop: this.scrollTop,
    });
  }

  ionViewWillEnter(): void {
    this.activeView.set(true);
    const snapshot = this.searchReturn.read();
    if (snapshot) {
      if (snapshot.vista === 'buscar' || !snapshot.vista) {
        this.query = snapshot.query;
        this.model.set({ search: snapshot.input });
        this.items.set(snapshot.items);
        this.cursor.set(snapshot.cursor);
        this.searched.set(snapshot.searched);
      }
      this.restoreScroll = snapshot.scrollTop;
      this.searchReturn.clear();
    }
  }

  override ionViewDidEnter(): void {
    super.ionViewDidEnter();
    if (this.restoreScroll !== undefined) {
      void this.frame().scrollTo(this.restoreScroll);
      this.restoreScroll = undefined;
    }
  }

  ionViewWillLeave(): void {
    this.activeView.set(false);
    ++this.searchVersion;
    ++this.friendsVersion;
    ++this.requestsVersion;
    this.busy.set(false);
    this.friendsLoading.set(false);
    this.requestsLoading.set(false);
    this.openMenuId.set('');
    this.reportContext.set(null);
    if (!this.openingProfile) this.searchReturn.clear();
    this.openingProfile = false;
    this.friends.set([]);
    this.requests.set([]);
    this.items.set([]);
    this.cursor.set(null);
    this.model.set({ search: '' });
    this.searched.set(false);
    this.error.set('');
    this.friendsError.set('');
    this.requestsError.set('');
    this.cdr.detectChanges();
  }
}
