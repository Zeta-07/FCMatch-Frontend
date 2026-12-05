import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { IonBackButton } from '@ionic/angular/ion-back-button';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonContent } from '@ionic/angular/ion-content';
import { IonFooter } from '@ionic/angular/ion-footer';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonSegment } from '@ionic/angular/ion-segment';
import { IonSegmentButton } from '@ionic/angular/ion-segment-button';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { arrowForwardOutline, shuffleOutline, swapHorizontalOutline } from 'ionicons/icons';
import { PrototypeStore } from '../../../core/tournaments/tournaments-store';
import { playersLabel } from '../../../core/proto/selectors';
import { UiService } from '../../../core/proto/ui';
import { Emblem } from '../../../shared/proto/emblem';
import { Pager } from '../../../shared/proto/pager';
import { ThemeToggle } from '../../../shared/design/theme-toggle';
import { Avatar } from '../../../shared/proto/avatar';

type Mode = 'random' | 'manual';

interface Pairing {
  index: number;
  homeIndex: number;
  awayIndex: number;
  homeId: string | null;
  awayId: string | null;
  bye: boolean;
}

@Component({
  selector: 'app-tournament-start-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonContent,
    IonFooter,
    IonButton,
    IonIcon,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    NgTemplateOutlet,
    Emblem,
    ThemeToggle,
    Pager,
    Avatar,
  ],
  host: { class: 'app-page' },
  template: `<ion-header class="app-header">
      <ion-toolbar class="app-toolbar">
        <ion-buttons slot="start">
          <ion-back-button [defaultHref]="'/torneos/' + id" text="" aria-label="Volver al torneo" />
        </ion-buttons>
        <ion-title>Iniciar torneo</ion-title>
        <fc-theme-toggle slot="end" />
      </ion-toolbar>
    </ion-header>

    <ion-content>
      @if (gateMessage(); as gate) {
        <div class="page-body">
          <div class="gate-panel">
            <h2>No disponible</h2>
            <p>{{ gate }}</p>
            <ion-button class="outline-action" (click)="back()">Volver al torneo</ion-button>
          </div>
        </div>
      } @else if (tournament(); as t) {
        <div class="page-body page-body--footer">
          <div class="start-summary">
            <fc-emblem [badge]="t.badge" size="sm" />
            <div class="start-summary__copy">
              <p class="start-summary__name">{{ t.name }}</p>
              <span class="meta">{{ playerCount() }} · {{ pairings().length }} cruces</span>
            </div>
          </div>

          <ion-segment
            scrollable
            [value]="mode()"
            (ionChange)="changeMode($event)"
            aria-label="Forma de organizar los cruces"
          >
            <ion-segment-button value="random">
              <ion-label>Sorteo aleatorio</ion-label>
            </ion-segment-button>
            <ion-segment-button value="manual">
              <ion-label>Manual</ion-label>
            </ion-segment-button>
          </ion-segment>

          <ng-template #playerTemplate let-slotIndex>
            @if (playerAt(slotIndex); as member) {
              <fc-avatar [player]="member" size="sm" />
              <span class="pair-player__name">{{ member.username }}</span>
              <span class="pair-player__pos">{{ slotIndex + 1 }}</span>
            }
          </ng-template>

          <section class="draw-panel">
            <header class="draw-head">
              <div>
                <h2>{{ mode() === 'random' ? 'Vista previa' : 'Armar cruces' }}</h2>
                <p class="draw-help">
                  {{
                    mode() === 'random'
                      ? 'Cruces generados al azar.'
                      : 'Toca dos jugadores para intercambiarlos.'
                  }}
                </p>
              </div>
              @if (mode() === 'random') {
                <ion-button fill="clear" class="quiet-action" (click)="shufflePlayers()">
                  <ion-icon slot="start" [icon]="shuffle" aria-hidden="true" />Sortear
                </ion-button>
              }
            </header>

            @if (mode() === 'manual' && selectedSlot() !== null) {
              <p class="selection-hint">
                <ion-icon [icon]="swap" aria-hidden="true" />
                Ahora toca otro jugador para intercambiarlo.
              </p>
            } @else if (mode() === 'manual') {
              <p class="selection-hint">
                <ion-icon [icon]="swap" aria-hidden="true" />
                Elige un jugador y luego su nuevo rival.
              </p>
            }

            <div class="pairings">
              @for (pair of visiblePairings(); track pair.index) {
                <article class="pairing">
                  <p class="pairing__label">Cruce {{ pair.index + 1 }}</p>
                  <div class="pairing__players">
                    @if (pair.homeId) {
                      @if (mode() === 'manual') {
                        <button
                          type="button"
                          class="pair-player"
                          [class.is-selected]="selectedSlot() === pair.homeIndex"
                          (click)="toggleSlot(pair.homeIndex)"
                          [attr.aria-label]="
                            'Mover ' + name(pair.homeId) + ', posición ' + (pair.homeIndex + 1)
                          "
                        >
                          <ng-container
                            [ngTemplateOutlet]="playerTemplate"
                            [ngTemplateOutletContext]="{ $implicit: pair.homeIndex }"
                          />
                        </button>
                      } @else {
                        <div class="pair-player">
                          <ng-container
                            [ngTemplateOutlet]="playerTemplate"
                            [ngTemplateOutletContext]="{ $implicit: pair.homeIndex }"
                          />
                        </div>
                      }
                    } @else {
                      <div class="pair-player pair-player--bye">Pase directo</div>
                    }

                    @if (pair.bye) {
                      <div class="pairing__vs">Pase directo</div>
                    } @else {
                      <div class="pairing__vs">vs</div>
                    }

                    @if (pair.awayId) {
                      @if (mode() === 'manual') {
                        <button
                          type="button"
                          class="pair-player"
                          [class.is-selected]="selectedSlot() === pair.awayIndex"
                          (click)="toggleSlot(pair.awayIndex)"
                          [attr.aria-label]="
                            'Mover ' + name(pair.awayId) + ', posición ' + (pair.awayIndex + 1)
                          "
                        >
                          <ng-container
                            [ngTemplateOutlet]="playerTemplate"
                            [ngTemplateOutletContext]="{ $implicit: pair.awayIndex }"
                          />
                        </button>
                      } @else {
                        <div class="pair-player">
                          <ng-container
                            [ngTemplateOutlet]="playerTemplate"
                            [ngTemplateOutletContext]="{ $implicit: pair.awayIndex }"
                          />
                        </div>
                      }
                    } @else if (!pair.bye) {
                      <div class="pair-player pair-player--bye">Pase directo</div>
                    }
                  </div>
                </article>
              }
            </div>

            <fc-pager
              [page]="page()"
              [total]="pairings().length"
              label="cruces"
              (pageChange)="page.set($event)"
            />
          </section>
        </div>
      }
    </ion-content>

    @if (!gateMessage() && tournament()) {
      <ion-footer class="start-footer">
        <ion-button class="action" expand="block" (click)="start()">
          Comenzar torneo
          <ion-icon slot="end" [icon]="arrow" aria-hidden="true" />
        </ion-button>
      </ion-footer>
    }`,
})
export class TournamentStartPage {
  private readonly store = inject(PrototypeStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly ui = inject(UiService);

  readonly id = this.route.snapshot.paramMap.get('id') ?? '';
  ionViewWillEnter(): void {
    void this.initialize();
  }

  private async initialize(): Promise<void> {
    if (this.initialized()) return;
    await this.store.ensureProfile();
    if (!this.store.byId(this.id)) await this.store.loadTournament(this.id);
    if (this.tournament()) this.slots.set(this.initialSlots());
    this.initialized.set(true);
  }
  readonly tournament = computed(() => this.store.byId(this.id));
  readonly playerCount = computed(() => playersLabel(this.tournament()?.participants.length ?? 0));
  readonly mode = signal<Mode>('random');
  readonly slots = signal<string[]>([]);
  private readonly initialized = signal(false);
  readonly selectedSlot = signal<number | null>(null);
  readonly page = signal(1);
  readonly shuffle = shuffleOutline;
  readonly swap = swapHorizontalOutline;
  readonly arrow = arrowForwardOutline;

  readonly pairings = computed<Pairing[]>(() => {
    const seeds = this.slots();
    if (!seeds.length) return [];
    const size = this.nextPowerOfTwo(seeds.length);
    let ranking = [1, 2];
    for (let width = 4; width <= size; width *= 2) {
      ranking = ranking.flatMap((seed) => [seed, width + 1 - seed]);
    }
    const result: Pairing[] = [];
    for (let index = 0; index < size / 2; index++) {
      const homeIndex = ranking[index * 2]! - 1;
      const awayIndex = ranking[index * 2 + 1]! - 1;
      const homeId = homeIndex < seeds.length ? seeds[homeIndex]! : null;
      const awayId = awayIndex < seeds.length ? seeds[awayIndex]! : null;
      if (!homeId && !awayId) continue;
      result.push({
        index,
        homeIndex,
        awayIndex,
        homeId,
        awayId,
        bye: Boolean(homeId) !== Boolean(awayId),
      });
    }
    return result;
  });

  readonly visiblePairings = computed(() => {
    const start = (this.page() - 1) * 4;
    return this.pairings().slice(start, start + 4);
  });

  private initialSlots(): string[] {
    const t = this.tournament();
    if (!t) return [];
    return this.shuffleArray(t.participants.map((participant) => participant.id));
  }

  private nextPowerOfTwo(value: number): number {
    let size = 2;
    while (size < value) size *= 2;
    return size;
  }

  private shuffleArray<T>(items: T[]): T[] {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  gateMessage(): string | null {
    const t = this.tournament();
    if (!t) return 'No encontramos este torneo.';
    if (this.store.role() !== 'organizer') {
      return 'Solo el organizador puede iniciar el torneo.';
    }
    if (t.status !== 'open') return 'El torneo ya no está abierto para iniciar.';
    if (t.format !== 'knockout') {
      return 'Este inicio con sorteo corresponde a eliminación directa.';
    }
    if (t.participants.length < 8) return 'Necesitas al menos 8 jugadores.';
    return null;
  }

  playerAt(index: number) {
    const id = this.slots()[index] ?? null;
    return id ? (this.tournament()?.participants.find((p) => p.id === id) ?? null) : null;
  }

  name(id: string | null): string {
    return this.tournament()?.participants.find((p) => p.id === id)?.username ?? 'Jugador';
  }

  changeMode(event: CustomEvent<{ value?: string | number | null }>): void {
    const value = event.detail?.value;
    if (value === 'random' || value === 'manual') {
      this.mode.set(value);
      this.selectedSlot.set(null);
      this.page.set(1);
    }
  }

  shufflePlayers(): void {
    this.slots.set(this.shuffleArray(this.slots()));
    this.selectedSlot.set(null);
    this.page.set(1);
  }

  toggleSlot(index: number): void {
    if (this.mode() !== 'manual' || index < 0 || index >= this.slots().length) return;
    const selected = this.selectedSlot();
    if (selected === null) {
      this.selectedSlot.set(index);
      return;
    }
    if (selected === index) {
      this.selectedSlot.set(null);
      return;
    }
    const slots = [...this.slots()];
    [slots[selected], slots[index]] = [slots[index]!, slots[selected]!];
    this.slots.set(slots);
    this.selectedSlot.set(null);
  }

  async start(): Promise<void> {
    const t = this.tournament();
    if (!t || this.gateMessage()) return;
    const byes = this.pairings().filter((pair) => pair.bye).length;
    const confirmed = await this.ui.confirm({
      title: 'Comenzar el torneo',
      message: `Se crearán ${this.pairings().length} cruces a ida y vuelta.`,
      details: [
        'La final también se juega a doble partido.',
        byes
          ? byes === 1
            ? '1 jugador pasa directo a la ronda siguiente.'
            : `${byes} jugadores pasan directo a la ronda siguiente.`
          : 'Todos los cruces se disputan desde la primera ronda.',
        'Las inscripciones se cierran al iniciar.',
      ],
      confirmText: 'Comenzar torneo',
      cancelText: 'Volver',
      icon: this.arrow,
      tone: 'primary',
    });
    if (!confirmed) return;
    try {
      await this.store.startTournament(t.id, this.slots());
      await this.ui.notify('Torneo iniciado', 'success');
      void this.router.navigate(['/torneos', t.id], {
        queryParams: { ver: 'competicion' },
      });
    } catch (error) {
      this.store.notifyError(error, 'No se pudo iniciar el torneo.');
    }
  }

  back(): void {
    void this.router.navigate(['/torneos', this.id]);
  }
}
