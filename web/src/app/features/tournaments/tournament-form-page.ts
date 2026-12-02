import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonInput } from '@ionic/angular/ion-input';
import { IonTextarea } from '@ionic/angular/ion-textarea';
import { IonSelect } from '@ionic/angular/ion-select';
import { IonSelectOption } from '@ionic/angular/ion-select-option';
import type { TournamentConfigurationRequest } from '../../core/api/types.gen';
import { IdentityApi } from '../../core/api/identity-api';
import { PageFrame } from '../../shared/identity/page-frame';
import { Feedback } from '../../shared/identity/feedback';
import { TextField } from '../../shared/identity/text-field';
import { TournamentPageBase } from './tournament-page-base';

type FormatRange = { label: string; min: number; max: number };

const ranges: Record<'league' | 'knockout' | 'groups', FormatRange> = {
  league: { label: 'Liga', min: 8, max: 20 },
  knockout: { label: 'Eliminación directa', min: 8, max: 64 },
  groups: { label: 'Grupos + eliminación', min: 8, max: 32 },
};

@Component({
  selector: 'app-tournament-form-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    PageFrame,
    Feedback,
    TextField,
    IonButton,
    IonInput,
    IonTextarea,
    IonSelect,
    IonSelectOption,
  ],
  styleUrl: './tournaments-page.scss',
  template: `@if (visible()) {
    <fc-page-frame [narrow]="true" [back]="id ? '/torneos/' + id : '/torneos'"
      ><header class="tournament-heading">
        <div>
          <h1 class="arena-display">
            {{ id ? 'Da forma a tu torneo.' : 'Tu torneo empieza aquí.' }}
          </h1>
          <p>Completa los datos del torneo. Puedes guardar un borrador y terminarlo más tarde.</p>
        </div>
      </header>
      <section class="arena-panel">
        <fc-feedback [busy]="busy()" [error]="error()" />
        @if (!ready() && error()) {
          <ion-button fill="outline" (click)="load()" [disabled]="busy()">Reintentar</ion-button>
        }
        @if (ready()) {
          <form class="form-grid" (submit)="save($event)">
            <p class="hint form-legend">
              * Campos obligatorios. Los campos sin asterisco son opcionales.
            </p>
            <fc-text-field
              label="Nombre del torneo *"
              [(value)]="name"
              [required]="true"
              [disabled]="busy()"
              helper="Obligatorio para publicar el torneo. Puedes guardar el borrador sin completarlo."
            />
            <ion-textarea
              label="Descripción (opcional)"
              labelPlacement="stacked"
              fill="outline"
              [autoGrow]="true"
              [value]="description()"
              (ionInput)="description.set($event.detail.value ?? '')"
              [disabled]="busy()"
            />
            <ion-select
              label="Insignia (opcional)"
              labelPlacement="stacked"
              fill="outline"
              cancelText="Cancelar"
              okText="Aceptar"
              [value]="badge()"
              (ionChange)="badge.set($event.detail.value)"
              [disabled]="busy()"
              ><ion-select-option value="generic">Genérica</ion-select-option
              ><ion-select-option value="shield">Escudo</ion-select-option
              ><ion-select-option value="trophy">Trofeo</ion-select-option></ion-select
            >
            <ion-select
              label="Formato *"
              labelPlacement="stacked"
              fill="outline"
              cancelText="Cancelar"
              okText="Aceptar"
              [value]="format()"
              (ionChange)="changeFormat($event.detail.value)"
              [disabled]="busy()"
              ><ion-select-option value="">Sin definir</ion-select-option
              ><ion-select-option value="league">Liga</ion-select-option
              ><ion-select-option value="knockout">Eliminación directa</ion-select-option
              ><ion-select-option value="groups"
                >Grupos + eliminación</ion-select-option
              ></ion-select
            >
            <ion-input
              label="Máximo de participantes *"
              labelPlacement="stacked"
              fill="outline"
              type="number"
              inputmode="numeric"
              [class.field-invalid]="maximumTouched() && maximumError()"
              [value]="maximum()"
              (ionInput)="maximum.set('' + ($event.detail.value ?? ''))"
              (ionBlur)="maximumTouched.set(true)"
              [disabled]="busy()"
            />
            <p class="hint">{{ participantRange() }}</p>
            @if (maximumTouched() && maximumError()) {
              <p class="field-error" role="alert">{{ maximumError() }}</p>
            }
            @if (format() === 'league' || format() === 'groups') {
              <ion-select
                label="Modalidad de avance *"
                labelPlacement="stacked"
                fill="outline"
                cancelText="Cancelar"
                okText="Aceptar"
                [value]="advance()"
                (ionChange)="advance.set($event.detail.value)"
                [disabled]="busy()"
                ><ion-select-option value="">Sin definir</ion-select-option
                ><ion-select-option value="free">Ritmo libre</ion-select-option
                ><ion-select-option value="rounds">Por jornadas</ion-select-option></ion-select
              >
              <p class="hint">Obligatoria para Liga y Grupos + eliminación.</p>
            }
            <ion-input
              label="Fecha de inicio (opcional, hora local)"
              labelPlacement="stacked"
              fill="outline"
              type="datetime-local"
              [class.field-invalid]="dateTouched() && dateError()"
              [value]="date()"
              (ionInput)="date.set($event.detail.value ?? '')"
              (ionBlur)="dateTouched.set(true)"
              [disabled]="busy()"
            />
            <p class="hint">Solo es informativa: no impide iniciar el torneo.</p>
            @if (dateTouched() && dateError()) {
              <p class="field-error" role="alert">{{ dateError() }}</p>
            }
            <div class="actions">
              <ion-button type="submit" [disabled]="busy()">{{ saveLabel() }}</ion-button>
            </div>
            <p class="hint">Puedes guardar un borrador y completarlo después.</p>
          </form>
        }
      </section></fc-page-frame
    >
  }`,
})
export class TournamentFormPage extends TournamentPageBase {
  private readonly identity = inject(IdentityApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  get id() {
    return this.route.snapshot.paramMap.get('id') ?? '';
  }
  readonly ready = signal(false);
  readonly name = signal('');
  readonly description = signal('');
  readonly badge = signal<NonNullable<TournamentConfigurationRequest['badge']>>('generic');
  readonly format = signal<NonNullable<TournamentConfigurationRequest['format']> | ''>('');
  readonly advance = signal<NonNullable<TournamentConfigurationRequest['advanceMode']> | ''>('');
  readonly maximum = signal('');
  readonly date = signal('');
  readonly maximumTouched = signal(false);
  readonly dateTouched = signal(false);
  readonly range = computed<FormatRange | null>(() => {
    const format = this.format();
    return format ? ranges[format] : null;
  });
  readonly participantRange = computed(() => {
    const range = this.range();
    return range
      ? `${range.label}: de ${range.min} a ${range.max} participantes.`
      : 'Elige un formato para ver el rango de participantes.';
  });
  readonly maximumError = computed(() => {
    const raw = this.maximum().trim();
    if (!raw) return '';
    if (!/^\d+$/.test(raw) || !Number.isSafeInteger(Number(raw)))
      return 'Escribe un número entero de participantes.';
    const range = this.range();
    const value = Number(raw);
    if (range && (value < range.min || value > range.max))
      return `${range.label} admite entre ${range.min} y ${range.max} participantes.`;
    return '';
  });
  readonly dateError = computed(() => {
    const raw = this.date();
    if (!raw) return '';
    return Number.isNaN(new Date(raw).getTime()) ? 'Elige una fecha válida.' : '';
  });
  readonly saveLabel = computed(() => {
    const format = this.format();
    const complete =
      this.name().trim() !== '' &&
      format !== '' &&
      this.maximum().trim() !== '' &&
      !this.maximumError() &&
      !this.dateError() &&
      (format === 'knockout' || this.advance() !== '');
    if (!complete) return 'Guardar borrador';
    return this.id ? 'Guardar cambios' : 'Guardar torneo';
  });
  changeFormat(value: unknown) {
    this.format.set(value === 'league' || value === 'knockout' || value === 'groups' ? value : '');
    if (this.format() === 'knockout') this.advance.set('');
  }
  protected reset() {
    this.ready.set(false);
    this.name.set('');
    this.description.set('');
    this.badge.set('generic');
    this.format.set('');
    this.advance.set('');
    this.maximum.set('');
    this.date.set('');
    this.maximumTouched.set(false);
    this.dateTouched.set(false);
  }
  async load() {
    if (!this.id) {
      this.ready.set(true);
      return;
    }
    await this.run(async (valid) => {
      const [result, profile] = await Promise.all([
        this.api.get(this.id),
        this.session.profile() ? Promise.resolve(this.session.profile()!) : this.identity.own(),
      ]);
      if (!valid()) return;
      let page = 1;
      let found = false;
      while (valid()) {
        const members = await this.api.members(this.id, page, 50);
        if (!valid()) return;
        const actor = members.items.find((member) => member.publicId === profile.profile.publicId);
        if (actor) {
          found = actor.isOrganizer;
          break;
        }
        if (!members.items.length || page * members.limit >= members.total) break;
        page++;
      }
      if (!found) {
        this.error.set('Solo el organizador puede editar la configuración del torneo.');
        return;
      }
      if (result.status !== 'draft' && result.status !== 'open') {
        this.error.set('La configuración no admite cambios en el estado actual del torneo.');
        return;
      }
      this.name.set(result.name ?? '');
      this.description.set(result.description ?? '');
      this.badge.set(result.badge);
      this.format.set(result.format ?? '');
      this.advance.set(result.advanceMode ?? '');
      this.maximum.set(result.maxParticipants === null ? '' : String(result.maxParticipants));
      if (result.startDate) {
        const date = new Date(result.startDate);
        this.date.set(
          new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16),
        );
      }
      this.ready.set(true);
    });
  }
  async save(event: Event) {
    event.preventDefault();
    if (!this.ready()) return;
    this.maximumTouched.set(true);
    this.dateTouched.set(true);
    if (this.maximumError()) {
      this.error.set('Revisa el máximo de participantes.');
      return;
    }
    if (this.dateError()) {
      this.error.set('Revisa la fecha de inicio.');
      return;
    }
    const maximum = this.maximum().trim();
    const date = this.date() ? new Date(this.date()) : null;
    const body: TournamentConfigurationRequest = {
      name: this.name().trim() || null,
      description: this.description().trim() || null,
      badge: this.badge(),
      format: this.format() || null,
      maxParticipants: maximum ? Number(maximum) : null,
      advanceMode: this.format() === 'knockout' ? null : this.advance() || null,
      startDate: date?.toISOString() ?? null,
    };
    await this.run(async (valid) => {
      const result = this.id ? await this.api.update(this.id, body) : await this.api.create(body);
      if (valid()) await this.router.navigate(['/torneos', result.id], { replaceUrl: true });
    });
  }
}
