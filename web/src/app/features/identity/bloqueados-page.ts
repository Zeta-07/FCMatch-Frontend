import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonSkeletonText } from '@ionic/angular/ion-skeleton-text';
import { PageFrame } from '../../shared/identity/page-frame';
import { AccessiblePage } from '../../shared/identity/accessible-page';
import { BlocksApi } from '../../core/social/blocks-api';
import { unblockUserConfirm } from '../../core/social/confirm-presets';
import { formatLocalDate, socialErrorMessage } from '../../core/social/social-error';
import { UiService } from '../../core/proto/ui';
import { Session } from '../../core/session/session';
import { Pager } from '../../shared/proto/pager';
import { SocialAvatar } from '../../shared/social/social-avatar';
import type { BlockedUserItem } from '../../core/api/types.gen';

const PAGE_SIZE = 4;

function parsePage(value: string | null): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 ? n : 1;
}

@Component({
  imports: [PageFrame, Pager, SocialAvatar, IonButton, IonSkeletonText, RouterLink],
  selector: 'app-bloqueados-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<fc-page-frame back="/ajustes">
    <header class="page-heading">
      <div>
        <h1>Usuarios bloqueados</h1>
        <p class="muted">Lista privada. Las personas bloqueadas no reciben avisos.</p>
      </div>
    </header>

    @if (error()) {
      <section class="identity-card social-state-card" role="alert">
        <p>{{ error() }}</p>
        <ion-button fill="outline" (click)="load()" [disabled]="loading()">Reintentar</ion-button>
      </section>
    } @else if (loading() && !items().length) {
      <ul class="social-list" aria-label="Cargando usuarios bloqueados" aria-busy="true">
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
    } @else if (!items().length) {
      <section class="identity-card empty-state" role="status">
        <h2>No has bloqueado usuarios</h2>
        <p class="muted">
          Cuando bloquees a alguien aparecerá aquí. Su perfil dejará de estar disponible para ti.
        </p>
        <ion-button fill="outline" routerLink="/ajustes">Volver a Ajustes</ion-button>
      </section>
    } @else {
      <section class="social-section">
        <h2 class="social-section-title">Cuentas bloqueadas ({{ total() }})</h2>
        <ul class="social-list" aria-label="Usuarios bloqueados">
          @for (user of items(); track user.publicNumber) {
            <li class="social-row">
              <div class="social-identity-static">
                <fc-social-avatar [generic]="true" [username]="user.username" />
                <div class="social-copy">
                  <span class="social-name">&#64;{{ user.username }}</span>
                  <span class="search-public-id">ID {{ user.publicNumber }}</span>
                  @if (user.blockedAt) {
                    <span class="social-meta">Bloqueado el {{ formatDate(user.blockedAt) }}</span>
                  }
                </div>
              </div>
              <div class="social-row-actions">
                <ion-button
                  fill="outline"
                  (click)="unblock(user)"
                  [disabled]="busyId() === user.publicNumber"
                >
                  {{ busyId() === user.publicNumber ? 'Procesando…' : 'Desbloquear' }}
                </ion-button>
              </div>
            </li>
          }
        </ul>
        <fc-pager
          [page]="currentPage()"
          [total]="total()"
          [pageSize]="pageSize"
          label="usuarios bloqueados"
          (pageChange)="goToPage($event)"
        />
      </section>
    }
  </fc-page-frame>`,
})
export class BloqueadosPage extends AccessiblePage {
  readonly pageSize = PAGE_SIZE;
  readonly skeletonSlots = [1, 2, 3];

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly frame = viewChild.required(PageFrame);
  private readonly api = inject(BlocksApi);
  private readonly ui = inject(UiService);
  private readonly session = inject(Session);

  private readonly params = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });
  readonly currentPage = computed(() => parsePage(this.params().get('pagina')));

  readonly items = signal<BlockedUserItem[]>([]);
  readonly total = signal(0);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly busyId = signal('');
  private readonly activeView = signal(false);
  private loadVersion = 0;

  constructor() {
    super();
    effect(() => {
      if (!this.activeView()) return;
      const page = this.currentPage();
      this.session.revision();
      untracked(() => {
        void this.load(page);
      });
    });
  }

  formatDate(iso: string): string {
    return formatLocalDate(iso);
  }

  goToPage(page: number): void {
    const queryParams: Record<string, string> = {};
    if (page > 1) queryParams['pagina'] = String(page);
    const tree = this.router.createUrlTree(['/ajustes/bloqueados'], { queryParams });
    void this.router.navigateByUrl(tree, { replaceUrl: true });
    void this.frame().scrollTo(0);
  }

  async load(page = this.currentPage()): Promise<void> {
    const version = ++this.loadVersion;
    const revision = this.session.revision();
    this.loading.set(true);
    this.error.set('');
    try {
      const res = await this.api.listBlocked(page, PAGE_SIZE);
      if (version !== this.loadVersion || revision !== this.session.revision()) return;
      if (!res.items.length && page > 1 && res.total > 0) {
        const lastPage = Math.max(1, Math.ceil(res.total / PAGE_SIZE));
        this.goToPage(lastPage);
        return;
      }
      this.items.set(res.items);
      this.total.set(res.total);
    } catch (err) {
      if (version !== this.loadVersion || revision !== this.session.revision()) return;
      this.error.set(socialErrorMessage(err));
    } finally {
      if (version === this.loadVersion) this.loading.set(false);
    }
  }

  async unblock(user: BlockedUserItem): Promise<void> {
    if (this.busyId()) return;
    const confirmed = await this.ui.confirm(unblockUserConfirm(user.username));
    if (!confirmed) return;
    this.busyId.set(user.publicNumber);
    const revision = this.session.revision();
    try {
      await this.api.unblock(user.publicNumber);
      if (revision !== this.session.revision()) return;
      void this.ui.notify(`Desbloqueaste a @${user.username}.`);
      await this.load();
    } catch (err) {
      if (revision !== this.session.revision()) return;
      void this.ui.notify(socialErrorMessage(err), 'danger');
    } finally {
      this.busyId.set('');
    }
  }

  ionViewWillEnter(): void {
    this.activeView.set(true);
  }

  ionViewWillLeave(): void {
    this.activeView.set(false);
    ++this.loadVersion;
    this.loading.set(false);
    this.items.set([]);
    this.total.set(0);
    this.error.set('');
    this.busyId.set('');
  }
}
