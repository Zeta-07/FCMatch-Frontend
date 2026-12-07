import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IonBackButton } from '@ionic/angular/ion-back-button';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonContent } from '@ionic/angular/ion-content';
import { IonFooter } from '@ionic/angular/ion-footer';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonInput } from '@ionic/angular/ion-input';
import { IonSelect } from '@ionic/angular/ion-select';
import { IonSelectOption } from '@ionic/angular/ion-select-option';
import { IonTextarea } from '@ionic/angular/ion-textarea';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { alertCircleOutline, chevronDownOutline, remove, add } from 'ionicons/icons';
import {
  BADGE_LABELS,
  FORMAT_LABELS,
  FORMAT_LIMITS,
  TournamentBadge,
  TournamentFormat,
} from '../../../core/proto/models';
import {
  PrototypeStore,
  TournamentConfiguration,
} from '../../../core/tournaments/tournaments-store';
import { Emblem } from '../../../shared/proto/emblem';
import { ThemeToggle } from '../../../shared/design/theme-toggle';
import { UiService } from '../../../core/proto/ui';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-tournament-form-page',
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
    IonInput,
    IonSelect,
    IonSelectOption,
    IonTextarea,
    ThemeToggle,
    Emblem,
  ],
  host: { class: 'app-page' },
  template: `<ion-header class="app-header">
      <ion-toolbar class="app-toolbar">
        <ion-buttons slot="start">
          <ion-back-button [defaultHref]="backHref()" text="" aria-label="Volver" />
        </ion-buttons>
        <ion-title>{{ isEdit() ? 'Editar torneo' : 'Nuevo torneo' }}</ion-title>
        <fc-theme-toggle slot="end" />
      </ion-toolbar>
    </ion-header>

    <ion-content>
      @if (gateMessage(); as gate) {
        <div class="page-body">
          <div class="gate-panel">
            <span class="gate-panel__icon" aria-hidden="true">
              <ion-icon [icon]="alert" />
            </span>
            <h2>No disponible</h2>
            <p>{{ gate }}</p>
            <ion-button class="outline-action" (click)="back()">Volver</ion-button>
          </div>
        </div>
      } @else {
        <div class="page-body page-body--footer">
          <header class="page-head">
            <div>
              <h1 class="page-title page-title--small">
                {{ isEdit() ? 'Ajusta tu torneo' : 'Tu torneo' }}
              </h1>
              <p class="meta">
                {{ isEdit() ? 'Cambia solo lo que necesites.' : 'Solo el nombre es obligatorio.' }}
              </p>
            </div>
          </header>

          <form class="form-stack" (submit)="savePrimary($event)">
            <div class="name-field">
              <h2 class="field-label">Nombre del torneo *</h2>
              <ion-input
                id="tournament-name"
                fill="outline"
                autocomplete="off"
                placeholder="Ej. Copa Nocturna"
                aria-label="Nombre del torneo"
                [required]="true"
                [value]="name()"
                [class.field-invalid]="nameError()"
                [attr.aria-invalid]="nameError()"
                [attr.aria-describedby]="nameError() ? 'tournament-name-error' : null"
                (ionInput)="onNameInput($event)"
                (ionBlur)="nameTouched.set(true)"
              />
              @if (nameError()) {
                <p id="tournament-name-error" class="field-error" role="alert">
                  <ion-icon [icon]="alert" aria-hidden="true" />Escribe un nombre para continuar.
                </p>
              }
            </div>

            <section aria-labelledby="badge-heading">
              <h2 id="badge-heading" class="field-label">Insignia</h2>
              <div class="badge-grid" role="radiogroup" aria-labelledby="badge-heading">
                @for (option of badges; track option) {
                  <button
                    type="button"
                    class="badge-option"
                    role="radio"
                    [attr.aria-checked]="badge() === option"
                    [class.is-selected]="badge() === option"
                    (click)="badge.set(option)"
                  >
                    <fc-emblem [badge]="option" size="sm" />
                    {{ badgeLabels[option] }}
                  </button>
                }
              </div>
            </section>

            <div>
              <h2 class="field-label">Formato</h2>
              <ion-select
                fill="outline"
                interface="popover"
                [value]="format()"
                (ionChange)="changeFormat($event)"
                aria-label="Formato del torneo"
              >
                <ion-select-option value="knockout">Eliminación directa</ion-select-option>
                <ion-select-option value="league">Liga</ion-select-option>
                <ion-select-option value="groups">Grupos + eliminación</ion-select-option>
              </ion-select>
            </div>

            <section aria-labelledby="max-heading">
              <h2 id="max-heading" class="field-label">Máximo de jugadores</h2>
              <div class="stepper" [class.is-invalid]="maxError()">
                <ion-button
                  fill="clear"
                  (click)="decrease()"
                  [disabled]="maximum() <= minPlayers"
                  aria-label="Quitar un jugador al máximo"
                >
                  <ion-icon slot="icon-only" [icon]="minus" aria-hidden="true" />
                </ion-button>
                <ion-input
                  class="stepper__input"
                  type="text"
                  inputmode="numeric"
                  pattern="[0-9]*"
                  aria-label="Máximo de jugadores"
                  [value]="maxText()"
                  [attr.aria-invalid]="maxError()"
                  [attr.aria-describedby]="
                    maxError() ? 'max-players-error max-players-help' : 'max-players-help'
                  "
                  (ionInput)="onMaximumInput($event)"
                  (ionBlur)="maxTouched.set(true)"
                />
                <ion-button
                  fill="clear"
                  (click)="increase()"
                  [disabled]="maximum() >= maxLimit()"
                  aria-label="Añadir un jugador al máximo"
                >
                  <ion-icon slot="icon-only" [icon]="plus" aria-hidden="true" />
                </ion-button>
              </div>
              <p id="max-players-help" class="field-help">
                Entre {{ minPlayers }} y {{ maxLimit() }} jugadores según el formato.
              </p>
              @if (maxError()) {
                <p id="max-players-error" class="field-error" role="alert">
                  <ion-icon [icon]="alert" aria-hidden="true" />{{ maxErrorMessage() }}
                </p>
              }
            </section>

            @if (format() !== 'knockout') {
              <div>
                <h2 class="field-label">Modalidad de avance</h2>
                <ion-select
                  fill="outline"
                  interface="popover"
                  [value]="advance()"
                  (ionChange)="changeAdvance($event)"
                  aria-label="Modalidad de avance"
                >
                  <ion-select-option value="free">Ritmo libre</ion-select-option>
                  <ion-select-option value="rounds">Por jornadas</ion-select-option>
                </ion-select>
              </div>
            }

            <section>
              <button
                type="button"
                class="optional-toggle"
                [class.is-open]="optionalOpen()"
                [attr.aria-expanded]="optionalOpen()"
                (click)="optionalOpen.set(!optionalOpen())"
              >
                Descripción (opcional)
                <ion-icon [icon]="chevronDown" aria-hidden="true" />
              </button>
              @if (optionalOpen()) {
                <div class="optional-body">
                  <ion-textarea
                    fill="outline"
                    placeholder="Añade una descripción breve"
                    aria-label="Descripción del torneo"
                    [autoGrow]="true"
                    [value]="description()"
                    (ionInput)="onDescriptionInput($event)"
                  />
                </div>
              }
            </section>
          </form>
        </div>
      }
    </ion-content>

    @if (!gateMessage()) {
      <ion-footer class="form-footer">
        <div class="form-footer__actions">
          <ion-button class="action form-footer__primary" (click)="savePrimary($event)">
            {{ primaryLabel() }}
          </ion-button>
          @if (showDraftAction()) {
            <ion-button
              fill="clear"
              class="quiet-action form-footer__secondary"
              (click)="saveDraft($event)"
            >
              Guardar borrador
            </ion-button>
          }
          <ion-button fill="clear" class="quiet-action form-footer__secondary" (click)="back()">
            Cancelar
          </ion-button>
        </div>
      </ion-footer>
    }`,
})
export class TournamentFormPage {
  private readonly store = inject(PrototypeStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly ui = inject(UiService);

  readonly id = this.route.snapshot.paramMap.get('id') ?? '';
  private readonly loaded = signal(false);
  readonly tournament = computed(() => this.store.byId(this.id));

  readonly isEdit = computed(() => this.id !== '');
  readonly name = signal(this.tournament()?.name ?? '');
  readonly description = signal(this.tournament()?.description ?? '');
  readonly badge = signal<TournamentBadge>(this.tournament()?.badge ?? 'generic');
  readonly format = signal<TournamentFormat>(this.tournament()?.format ?? 'knockout');
  readonly advance = signal<'free' | 'rounds'>(this.tournament()?.advanceMode ?? 'free');
  readonly maximum = signal(this.tournament()?.maxParticipants ?? 8);
  readonly maxText = signal(String(this.tournament()?.maxParticipants ?? 8));
  readonly optionalOpen = signal(Boolean(this.tournament()?.description));
  readonly nameTouched = signal(false);
  readonly maxTouched = signal(false);

  readonly badges: TournamentBadge[] = ['generic', 'shield', 'trophy'];
  readonly badgeLabels = BADGE_LABELS;
  readonly minPlayers = 8;
  readonly maxLimit = computed(() => FORMAT_LIMITS[this.format()].max);
  readonly nameError = computed(() => this.nameTouched() && this.name().trim() === '');
  readonly maxError = computed(() => {
    if (!this.maxTouched()) return false;
    const raw = this.maxText().trim();
    const value = Number(raw);
    return (
      raw === '' || !Number.isInteger(value) || value < this.minPlayers || value > this.maxLimit()
    );
  });
  readonly maxErrorMessage = computed(() => {
    const raw = this.maxText().trim();
    const value = Number(raw);
    const format = FORMAT_LABELS[this.format()].toLowerCase();
    if (raw === '' || !Number.isFinite(value)) {
      return `Escribe un número entre ${this.minPlayers} y ${this.maxLimit()} jugadores.`;
    }
    if (!Number.isInteger(value) || value < this.minPlayers) {
      return `El mínimo para ${format} es ${this.minPlayers} jugadores.`;
    }
    return `El máximo para ${format} es ${this.maxLimit()} jugadores.`;
  });
  readonly isDraft = computed(() => this.tournament()?.status === 'draft');
  readonly primaryLabel = computed(() => {
    if (!this.isEdit() || this.isDraft()) return 'Publicar torneo';
    return 'Guardar cambios';
  });
  readonly showDraftAction = computed(() => !this.isEdit() || this.isDraft());
  readonly backHref = computed(() => (this.id ? `/torneos/${this.id}` : '/torneos'));

  readonly alert = alertCircleOutline;
  readonly chevronDown = chevronDownOutline;
  readonly minus = remove;
  readonly plus = add;

  ionViewWillEnter(): void {
    void this.initialize();
  }

  private async initialize(): Promise<void> {
    if (!this.id || this.loaded()) return;
    await this.store.ensureProfile();
    await this.store.loadTournament(this.id);
    const tournament = this.tournament();
    if (!tournament) return;
    this.name.set(tournament.name ?? '');
    this.description.set(tournament.description ?? '');
    this.badge.set(tournament.badge);
    this.format.set(tournament.format);
    this.advance.set(tournament.advanceMode);
    this.maximum.set(tournament.maxParticipants);
    this.maxText.set(String(tournament.maxParticipants));
    this.optionalOpen.set(Boolean(tournament.description));
    this.loaded.set(true);
  }

  gateMessage(): string | null {
    if (!this.id) return null;
    if (!this.loaded() && this.store.loading()) return null;
    const tournament = this.tournament();
    if (!tournament) return this.store.error() || 'No encontramos este torneo.';
    if (!this.store.canEdit(tournament)) {
      return 'Solo el organizador puede editar la configuración en este estado.';
    }
    return null;
  }

  onNameInput(event: CustomEvent<{ value?: string | null }>): void {
    const value = event.detail?.value ?? '';
    this.name.set(value);
    if (value.trim()) this.nameTouched.set(false);
  }

  onDescriptionInput(event: CustomEvent<{ value?: string | null }>): void {
    this.description.set(event.detail?.value ?? '');
  }

  onMaximumInput(event: CustomEvent<{ value?: string | null }>): void {
    const raw = (event.detail?.value ?? '').replace(/[^\d]/g, '');
    this.maxText.set(raw);
    const value = Number(raw);
    if (
      raw !== '' &&
      Number.isInteger(value) &&
      value >= this.minPlayers &&
      value <= this.maxLimit()
    ) {
      this.maximum.set(value);
    }
  }

  changeFormat(event: CustomEvent<{ value?: string | null }>): void {
    const value = event.detail?.value;
    if (value === 'league' || value === 'knockout' || value === 'groups') {
      this.format.set(value);
      const limit = FORMAT_LIMITS[value].max;
      const next = Math.min(Math.max(this.maximum(), this.minPlayers), limit);
      this.maximum.set(next);
      this.maxText.set(String(next));
      this.maxTouched.set(false);
      if (value === 'knockout') this.advance.set('free');
    }
  }

  changeAdvance(event: CustomEvent<{ value?: string | null }>): void {
    const value = event.detail?.value;
    if (value === 'free' || value === 'rounds') this.advance.set(value);
  }

  decrease(): void {
    this.applyMaximum(this.maximum() - 1);
  }

  increase(): void {
    this.applyMaximum(this.maximum() + 1);
  }

  private applyMaximum(value: number): void {
    const next = Math.min(this.maxLimit(), Math.max(this.minPlayers, value));
    this.maximum.set(next);
    this.maxText.set(String(next));
    this.maxTouched.set(false);
  }

  savePrimary(event: Event): void {
    const publication = this.isEdit() && !this.isDraft() ? undefined : 'open';
    void this.save(event, publication);
  }

  saveDraft(event: Event): void {
    void this.save(event, 'draft');
  }

  private async save(event: Event, publication?: 'draft' | 'open'): Promise<void> {
    event.preventDefault();
    this.nameTouched.set(true);
    this.maxTouched.set(true);
    if (!this.name().trim()) return;
    const maximum = Number(this.maxText().trim());
    if (!Number.isInteger(maximum) || maximum < this.minPlayers || maximum > this.maxLimit()) {
      return;
    }
    this.maximum.set(maximum);
    const configuration: TournamentConfiguration = {
      name: this.name().trim(),
      description: this.description(),
      badge: this.badge(),
      format: this.format(),
      maxParticipants: maximum,
      advanceMode: this.format() === 'knockout' ? 'free' : this.advance(),
    };
    const success =
      publication === 'draft'
        ? 'Borrador guardado'
        : publication === 'open'
          ? 'Torneo publicado'
          : 'Cambios guardados';
    try {
      if (this.id) {
        await this.store.updateConfiguration(this.id, configuration, publication);
        void this.ui.notify(success, 'success');
        void this.router.navigate(['/torneos', this.id]);
        return;
      }
      const newId = await this.store.create(configuration, publication ?? 'open');
      void this.ui.notify(success, 'success');
      void this.router.navigate(['/torneos', newId]);
    } catch (error) {
      this.store.notifyError(error, 'No se pudo guardar el torneo.');
    }
  }

  back(): void {
    void this.router.navigateByUrl(this.backHref());
  }
}
