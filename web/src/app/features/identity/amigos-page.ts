import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { disabled, form, FormField, submit, validate } from '@angular/forms/signals';
import { map } from 'rxjs';
import { IonButton } from '@ionic/angular/ion-button';
import { IonList } from '@ionic/angular/ion-list';
import { IonItem } from '@ionic/angular/ion-item';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonSegment } from '@ionic/angular/ion-segment';
import { IonSegmentButton } from '@ionic/angular/ion-segment-button';
import { PageFrame } from '../../shared/identity/page-frame';
import { AccessiblePage } from '../../shared/identity/accessible-page';
import { TextField } from '../../shared/identity/text-field';
import { Feedback } from '../../shared/identity/feedback';
import { IdentityApi, identityError } from '../../core/api/identity-api';
import { Session } from '../../core/session/session';
import type { NumericPublicProfile } from '../../core/api/types.gen';
import { SearchReturn } from '../../shared/identity/search-return';

type AmigosTab = 'mis-amigos' | 'solicitudes' | 'buscar';

function parseTab(value: string | null): AmigosTab {
  if (value === 'solicitudes' || value === 'buscar' || value === 'mis-amigos') return value;
  return 'mis-amigos';
}

@Component({
  imports: [
    PageFrame,
    TextField,
    Feedback,
    FormField,
    IonButton,
    IonList,
    IonItem,
    IonLabel,
    IonSegment,
    IonSegmentButton,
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
        <ion-label>Solicitudes</ion-label>
      </ion-segment-button>
      <ion-segment-button value="buscar">
        <ion-label>Buscar</ion-label>
      </ion-segment-button>
    </ion-segment>

    @if (activeTab() === 'buscar') {
      <section class="identity-card search-card">
        <form class="search-form" (submit)="search($event)" novalidate>
          <fc-text-field
            label="Usuario o ID público"
            type="search"
            helper="Desde 2 caracteres."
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
        <ion-list class="search-results" aria-label="Usuarios">
          @for (user of items(); track user.publicNumber) {
            <ion-item lines="full">
              <ion-label class="social-copy">
                <h2>
                  {{ user.username }}
                  @if (user.publicNumber === session.profile()?.profile?.publicNumber) {
                    <span class="muted">· Tú</span>
                  }
                </h2>
                <p class="search-public-id">ID {{ user.publicNumber }}</p>
                @if (user.leagueName) {
                  <p>{{ user.leagueName }}</p>
                }
              </ion-label>
              <ion-button
                slot="end"
                fill="outline"
                [routerLink]="['/usuarios', user.publicNumber]"
                routerDirection="forward"
                (click)="remember($event, user.publicNumber)"
                [attr.aria-label]="'Ver perfil de ' + user.username"
                >Ver perfil</ion-button
              >
            </ion-item>
          }
        </ion-list>
      }
      @if (cursor()) {
        <ion-button fill="outline" (click)="more()" [disabled]="busy()">Cargar más</ion-button>
      }
    } @else if (activeTab() === 'solicitudes') {
      <section class="identity-card empty-state" role="status">
        <h2>Solicitudes de amistad</h2>
        @if (detailId()) {
          <p class="muted">
            El aviso abrió la sección de solicitudes recibidas. La gestión interactiva de
            solicitudes se habilitará en la siguiente etapa.
          </p>
        } @else {
          <p class="muted">
            Aquí verás tus solicitudes recibidas y enviadas cuando se habilite la vista social
            completa.
          </p>
        }
        <ion-button fill="outline" (click)="selectTab('buscar')">Buscar jugadores</ion-button>
      </section>
    } @else {
      <section class="identity-card empty-state" role="status">
        <h2>Mis amigos</h2>
        @if (detailId()) {
          <p class="muted">
            Tu solicitud fue aceptada. La lista completa de amistades y acciones sociales se
            habilitará en la siguiente etapa.
          </p>
        } @else {
          <p class="muted">
            Tu listado de amigos se habilitará en la siguiente etapa. Mientras tanto puedes buscar
            jugadores por usuario o ID público.
          </p>
        }
        <ion-button fill="outline" (click)="selectTab('buscar')">Buscar jugadores</ion-button>
      </section>
    }
  </fc-page-frame>`,
})
export class AmigosPage extends AccessiblePage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly searchReturn = inject(SearchReturn);
  private readonly frame = viewChild.required(PageFrame);
  private openingProfile = false;
  private restoreScroll: number | undefined;
  private requestVersion = 0;
  scrollTop = 0;
  readonly session = inject(Session);
  private readonly api = inject(IdentityApi);
  private query = '';

  private readonly params = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });
  readonly activeTab = computed<AmigosTab>(() => parseTab(this.params().get('vista')));
  readonly detailId = toSignal(
    this.route.queryParamMap.pipe(map((mapParams) => mapParams.get('detalle'))),
    { initialValue: this.route.snapshot.queryParamMap.get('detalle') },
  );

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

  selectTab(value: string | number | undefined) {
    const tab = parseTab(typeof value === 'string' ? value : null);
    if (tab === this.activeTab() && !this.detailId()) return;
    const tree = this.router.createUrlTree(['/amigos'], {
      queryParams: tab === 'mis-amigos' ? {} : { vista: tab },
    });
    void this.router.navigateByUrl(tree, { replaceUrl: true });
  }

  search(event: Event) {
    event.preventDefault();
    if (this.busy()) return;
    this.fields().markAsTouched();
    void submit(this.fields, async () => {
      this.query = this.model().search.trim();
      this.items.set([]);
      this.cursor.set(null);
      await this.load(false);
    });
  }

  private async load(more: boolean) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    const requestVersion = ++this.requestVersion;
    try {
      if (!this.session.profile()) {
        const revision = this.session.revision();
        const own = await this.api.own();
        if (revision !== this.session.revision() || requestVersion !== this.requestVersion) return;
        this.session.profile.set(own);
      }
      const page = await this.api.search(
        this.query,
        more ? (this.cursor() ?? undefined) : undefined,
      );
      if (requestVersion !== this.requestVersion) return;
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
      if (requestVersion === this.requestVersion) this.error.set(identityError(error));
    } finally {
      if (requestVersion === this.requestVersion) this.busy.set(false);
    }
  }

  more() {
    if (this.cursor()) void this.load(true);
  }

  remember(event: MouseEvent, target: string) {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
      return;
    this.openingProfile = true;
    this.searchReturn.save({
      target,
      query: this.query,
      input: this.model().search,
      items: this.items(),
      cursor: this.cursor(),
      searched: this.searched(),
      scrollTop: this.scrollTop,
    });
  }

  ionViewWillEnter() {
    const snapshot = this.searchReturn.read();
    if (!snapshot) return;
    this.query = snapshot.query;
    this.model.set({ search: snapshot.input });
    this.items.set(snapshot.items);
    this.cursor.set(snapshot.cursor);
    this.searched.set(snapshot.searched);
    this.restoreScroll = snapshot.scrollTop;
    this.searchReturn.clear();
  }

  override ionViewDidEnter() {
    super.ionViewDidEnter();
    if (this.restoreScroll !== undefined) {
      void this.frame().scrollTo(this.restoreScroll);
      this.restoreScroll = undefined;
    }
  }

  ionViewDidLeave() {
    ++this.requestVersion;
    this.busy.set(false);
    if (!this.openingProfile) this.searchReturn.clear();
    this.openingProfile = false;
    this.items.set([]);
    this.cursor.set(null);
    this.model.set({ search: '' });
    this.searched.set(false);
    this.error.set('');
  }
}
