import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import type { TournamentJoinPreview } from '../../core/api/types.gen';
import { PageFrame } from '../../shared/identity/page-frame';
import { Feedback } from '../../shared/identity/feedback';
import { TournamentPageBase } from './tournament-page-base';
import { formatLabel, statusLabel, validTournamentCode } from './tournament-labels';

@Component({
  selector: 'app-join-tournament-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageFrame, Feedback, IonButton, RouterLink, DatePipe],
  styleUrl: './tournaments-page.scss',
  template: `@if (visible()) {
    <fc-page-frame [publicView]="true" back="/torneos"
      ><header class="tournament-heading">
        <h1 class="arena-display">
          {{ spectator ? 'Desde la grada.' : 'Una nueva competición.' }}
        </h1>
      </header>
      <section class="arena-panel">
        <fc-feedback [busy]="busy()" [error]="error()" [message]="message()" />
        @if (error()) {
          <ion-button fill="outline" (click)="load()" [disabled]="busy()">Reintentar</ion-button>
        }
        @if (tournament(); as item) {
          <h2>{{ item.name || 'Torneo sin nombre' }}</h2>
          <p>{{ item.description }}</p>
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
              <dd>{{ item.participantCount }} / {{ item.maxParticipants ?? 'sin definir' }}</dd>
            </div>
            @if (item.startDate) {
              <div>
                <dt>Inicio informativo, hora local</dt>
                <dd>{{ item.startDate | date: 'dd/MM/y, HH:mm' }}</dd>
              </div>
            }
          </dl>
          <p class="notice">Inicio competitivo pendiente de siguiente fase.</p>
          @if (!spectator && item.canJoin) {
            <p>
              Confirma para inscribirte como participante. Consultar este enlace no te inscribe.
            </p>
            <div class="actions">
              @if (session.authenticated()) {
                <ion-button (click)="join()" [disabled]="busy()">Confirmar inscripción</ion-button>
              } @else {
                <ion-button routerLink="/iniciar-sesion" [queryParams]="{ volver: returnUrl }"
                  >Iniciar sesión para unirme</ion-button
                ><ion-button
                  fill="outline"
                  routerLink="/registro"
                  [queryParams]="{ volver: returnUrl }"
                  >Crear cuenta</ion-button
                >
              }
            </div>
          }
          @if (!item.canJoin || spectator) {
            <p>
              Vista de espectador, solo lectura. La inscripción no está disponible desde esta vista.
            </p>
          }
          @if (!spectator) {
            <ion-button fill="clear" [routerLink]="['/espectador', code]"
              >Ver como espectador</ion-button
            >
          }
        }
      </section></fc-page-frame
    >
  }`,
})
export class JoinTournamentPage extends TournamentPageBase {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly tournament = signal<TournamentJoinPreview | undefined>(undefined);
  readonly status = statusLabel;
  readonly format = formatLabel;
  get spectator() {
    return this.route.snapshot.data['spectator'] === true;
  }
  get code() {
    return this.route.snapshot.paramMap.get('code') ?? '';
  }
  get returnUrl() {
    return `/join/${this.code}`;
  }
  protected reset() {
    this.tournament.set(undefined);
  }
  async load() {
    if (!validTournamentCode(this.code)) {
      this.error.set('El código del enlace no es válido.');
      return;
    }
    await this.run(async (valid) => {
      const result = this.spectator
        ? await this.api.spectate(this.code)
        : await this.api.preview(this.code);
      if (valid()) this.tournament.set(result);
    });
  }
  async join() {
    const item = this.tournament();
    if (!item || this.spectator || !item.canJoin || !this.session.authenticated()) return;
    await this.run(async (valid) => {
      const result = await this.api.join(item.id, this.code);
      if (!valid()) return;
      if (result.outcome === 'joined')
        await this.router.navigate(['/torneos', result.tournament.id]);
      else {
        this.tournament.set({ ...result.tournament, access: 'spectator', canJoin: false });
        this.message.set(
          'No se realizó la inscripción. Puedes consultar el torneo como espectador.',
        );
      }
    });
  }
}
