import { ChangeDetectionStrategy, Component } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonSegment } from '@ionic/angular/ion-segment';
import { IonSegmentButton } from '@ionic/angular/ion-segment-button';
import { IonTextarea } from '@ionic/angular/ion-textarea';
import {
  chevronForwardOutline,
  footballOutline,
  peopleOutline,
  shieldOutline,
  trophyOutline,
} from 'ionicons/icons';
import { Feedback } from '../../shared/identity/feedback';
import { PageFrame } from '../../shared/identity/page-frame';
import { TournamentFormPage } from './tournament-form-page';

@Component({
  selector: 'app-integrated-tournament-form-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    PageFrame,
    Feedback,
    IonButton,
    IonIcon,
    IonTextarea,
    IonSegment,
    IonSegmentButton,
  ],
  template: `@if (visible()) {
    <fc-page-frame [back]="id ? '/torneos/' + id : '/torneos'">
      <div class="tf-page">
        <header class="tf-head">
          <h1 class="tf-title">{{ id ? 'Da forma a tu torneo.' : 'Tu torneo empieza aquí.' }}</h1>
          <p class="tf-lead">
            Define identidad, formato y participantes. Puedes guardar un borrador y completarlo
            después.
          </p>
        </header>

        <fc-feedback [busy]="busy()" [error]="error()" />
        @if (!ready() && error()) {
          <ion-button fill="outline" (click)="load()" [disabled]="busy()">Reintentar</ion-button>
        }

        @if (ready()) {
          <form class="tf-form" (submit)="save($event)">
            <section class="tf-card" aria-labelledby="tf-identity-title">
              <div class="tf-card__head">
                <h2 id="tf-identity-title" class="tf-card__title">Identidad</h2>
                <span class="tf-step">01</span>
              </div>
              <div class="tf-field">
                <label class="tf-label" for="tf-name">Nombre del torneo *</label>
                <input
                  id="tf-name"
                  class="tf-input"
                  type="text"
                  autocomplete="off"
                  maxlength="80"
                  [value]="name()"
                  [disabled]="busy()"
                  (input)="name.set(inputValue($event))"
                />
                <span class="tf-help"
                  >Obligatorio para publicar. Puedes guardarlo como borrador.</span
                >
              </div>
              <div class="tf-field">
                <label class="tf-label" for="tf-description">Descripción</label>
                <ion-textarea
                  id="tf-description"
                  fill="outline"
                  labelPlacement="stacked"
                  placeholder="Reglas, premio simbólico o contexto del torneo"
                  [autoGrow]="true"
                  [value]="description()"
                  [disabled]="busy()"
                  (ionInput)="description.set($event.detail.value ?? '')"
                />
              </div>
              <fieldset class="tf-badges">
                <legend class="tf-label">Insignia</legend>
                <div class="tf-badge-list">
                  @for (option of badges; track option.id) {
                    <button
                      type="button"
                      class="tf-badge"
                      [class.is-active]="badge() === option.id"
                      [attr.aria-pressed]="badge() === option.id"
                      [disabled]="busy()"
                      (click)="badge.set(option.id)"
                    >
                      <ion-icon [icon]="option.icon" aria-hidden="true" />
                      <span>{{ option.label }}</span>
                    </button>
                  }
                </div>
              </fieldset>
            </section>

            <section class="tf-card" aria-labelledby="tf-format-title">
              <div class="tf-card__head">
                <h2 id="tf-format-title" class="tf-card__title">Formato</h2>
                <span class="tf-step">02</span>
              </div>
              <div class="tf-formats" role="radiogroup" aria-label="Formato del torneo">
                @for (option of formats; track option.id) {
                  <button
                    type="button"
                    class="tf-format"
                    role="radio"
                    [class.is-active]="format() === option.id"
                    [attr.aria-checked]="format() === option.id"
                    [disabled]="busy()"
                    (click)="changeFormat(option.id)"
                  >
                    <span class="tf-format__icon">
                      <ion-icon [icon]="option.icon" aria-hidden="true" />
                    </span>
                    <span class="tf-format__copy">
                      <strong>{{ option.label }}</strong>
                      <span>{{ option.hint }}</span>
                    </span>
                    <ion-icon class="tf-format__chevron" [icon]="chevron" aria-hidden="true" />
                  </button>
                }
              </div>
              <p class="tf-help">{{ participantRange() }}</p>
            </section>

            <section class="tf-card" aria-labelledby="tf-rules-title">
              <div class="tf-card__head">
                <h2 id="tf-rules-title" class="tf-card__title">Participantes y reglas</h2>
                <span class="tf-step">03</span>
              </div>
              <div class="tf-field">
                <label class="tf-label" for="tf-maximum">Máximo de participantes *</label>
                <input
                  id="tf-maximum"
                  class="tf-input"
                  type="number"
                  inputmode="numeric"
                  min="2"
                  max="64"
                  [value]="maximum()"
                  [disabled]="busy()"
                  [attr.aria-invalid]="maximumTouched() && maximumError() ? 'true' : null"
                  (input)="maximum.set(inputValue($event))"
                  (blur)="maximumTouched.set(true)"
                />
                @if (maximumTouched() && maximumError()) {
                  <p class="tf-error" role="alert">{{ maximumError() }}</p>
                }
              </div>

              @if (format() === 'league' || format() === 'groups') {
                <div class="tf-field">
                  <span class="tf-label">Modalidad de avance *</span>
                  <ion-segment
                    [value]="advance()"
                    (ionChange)="advance.set(segmentValue($event))"
                    [disabled]="busy()"
                  >
                    <ion-segment-button value="free">Ritmo libre</ion-segment-button>
                    <ion-segment-button value="rounds">Por jornadas</ion-segment-button>
                  </ion-segment>
                  <span class="tf-help">
                    Ritmo libre habilita el siguiente partido al confirmarse el anterior; por
                    jornadas espera a cerrar la jornada completa.
                  </span>
                </div>
              }

              <div class="tf-field">
                <label class="tf-label" for="tf-date">Fecha de inicio (opcional)</label>
                <input
                  id="tf-date"
                  class="tf-input"
                  type="datetime-local"
                  [value]="date()"
                  [disabled]="busy()"
                  [attr.aria-invalid]="dateTouched() && dateError() ? 'true' : null"
                  (input)="date.set(inputValue($event))"
                  (blur)="dateTouched.set(true)"
                />
                <span class="tf-help">Es informativa: no impide iniciar el torneo.</span>
                @if (dateTouched() && dateError()) {
                  <p class="tf-error" role="alert">{{ dateError() }}</p>
                }
              </div>
            </section>

            <div class="tf-actions">
              <ion-button expand="block" type="submit" class="tf-primary" [disabled]="busy()">
                {{ saveLabel() }}
              </ion-button>
              <p class="tf-help">Sin formato o participantes completos se guarda como borrador.</p>
            </div>
          </form>
        }
      </div>
    </fc-page-frame>
  }`,
})
export class IntegratedTournamentFormPage extends TournamentFormPage {
  readonly chevron = chevronForwardOutline;
  readonly badges = [
    { id: 'generic' as const, label: 'Genérica', icon: footballOutline },
    { id: 'shield' as const, label: 'Escudo', icon: shieldOutline },
    { id: 'trophy' as const, label: 'Trofeo', icon: trophyOutline },
  ];
  readonly formats = [
    {
      id: 'league' as const,
      label: 'Liga',
      hint: 'Todos contra todos y eliminatorias finales.',
      icon: peopleOutline,
    },
    {
      id: 'knockout' as const,
      label: 'Eliminación directa',
      hint: 'Cuadro directo con pases y siembra.',
      icon: trophyOutline,
    },
    {
      id: 'groups' as const,
      label: 'Grupos + eliminación',
      hint: 'Fase de grupos y cruces validados.',
      icon: shieldOutline,
    },
  ];

  inputValue(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  segmentValue(event: CustomEvent<{ value?: string | number | null }>): '' | 'free' | 'rounds' {
    const value = event.detail?.value;
    return value === 'free' || value === 'rounds' ? value : '';
  }
}
