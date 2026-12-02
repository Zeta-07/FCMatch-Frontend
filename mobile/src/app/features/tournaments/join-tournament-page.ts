import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonItem } from '@ionic/angular/ion-item';
import { IonList } from '@ionic/angular/ion-list';
import type { Bracket, MatchView, TournamentJoinPreview } from '../../core/api/types.gen';
import { MatchesApi } from '../../core/matches/matches-api';
import { PageFrame } from '../../shared/identity/page-frame';
import { Feedback } from '../../shared/identity/feedback';
import { TournamentPageBase } from './tournament-page-base';
import { BracketBoard } from './bracket-board';
import { formatLabel, statusLabel, validTournamentCode } from './tournament-labels';
import { legLabel, matchStatusLabel, matchStatusTone } from './competition-labels';

@Component({
  selector: 'app-join-tournament-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageFrame, Feedback, IonButton, IonItem, IonList, BracketBoard, RouterLink, DatePipe],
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
          @if (item.status === 'open' && item.format === 'knockout') {
            <p class="notice">
              El organizador todavía no inició el cuadro. Los resultados confirmados aparecerán
              aquí.
            </p>
          }
          @if (item.status === 'draft') {
            <p class="notice">El torneo aún se está configurando.</p>
          }
          @if (item.format !== 'knockout' && item.status !== 'draft') {
            <p class="notice">
              La competición de {{ format(item.format) }} se habilitará en su fase correspondiente.
            </p>
          }
          @if (spectator && championName()) {
            <div class="competition-summary" role="status">
              <p><strong>Campeón:</strong> {{ championName() }}</p>
              @if (runnerUpName()) {
                <p><strong>Subcampeón:</strong> {{ runnerUpName() }}</p>
              }
            </div>
          }
          @if (spectator && bracket(); as board) {
            <h3>Cuadro eliminatorio</h3>
            <fc-bracket [rounds]="board.rounds" [matches]="allMatches()" [names]="names()" />
          }
          @if (spectator && confirmedRows().length) {
            <h3>Resultados confirmados</h3>
            <ion-list aria-label="Resultados confirmados del torneo">
              @for (match of confirmedRows(); track match.id) {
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
                  </div>
                </ion-item>
              }
            </ion-list>
            @if (confirmedRows().length < matchesTotal()) {
              <div class="actions">
                <ion-button fill="outline" (click)="moreResults()" [disabled]="busy()"
                  >Cargar más resultados</ion-button
                >
              </div>
            }
          } @else if (spectator && item.status !== 'draft') {
            <p role="status" class="empty-state">
              Todavía no hay resultados confirmados que mostrar.
            </p>
          }
        }
      </section></fc-page-frame
    >
  }`,
})
export class JoinTournamentPage extends TournamentPageBase {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly matchesApi = inject(MatchesApi);
  readonly tournament = signal<TournamentJoinPreview | undefined>(undefined);
  readonly bracket = signal<Bracket | undefined>(undefined);
  readonly matchRows = signal<MatchView[]>([]);
  readonly matchesTotal = signal(0);
  readonly status = statusLabel;
  readonly format = formatLabel;
  readonly leg = legLabel;
  readonly matchStatus = matchStatusLabel;
  readonly tone = matchStatusTone;
  private matchPage = 0;
  readonly confirmedRows = computed(() => this.matchRows());
  readonly names = computed(
    () =>
      new Map(
        this.matchRows().flatMap((match) => [
          [match.homePublicId, match.homeUsername] as const,
          [match.awayPublicId, match.awayUsername] as const,
        ]),
      ),
  );
  readonly allMatches = computed(() => this.matchRows());
  readonly championName = computed(() => this.nameOf(this.bracket()?.championPublicId ?? null));
  readonly runnerUpName = computed(() => this.nameOf(this.bracket()?.runnerUpPublicId ?? null));
  get spectator() {
    return this.route.snapshot.data['spectator'] === true;
  }
  get code() {
    return this.route.snapshot.paramMap.get('code') ?? '';
  }
  get returnUrl() {
    return `/join/${this.code}`;
  }
  private nameOf(publicId: string | null) {
    return publicId ? (this.names().get(publicId) ?? 'Participante') : '';
  }
  score(match: MatchView) {
    if (match.homeScore === null || match.awayScore === null) return 'Sin resultado';
    return `${match.homeScore}–${match.awayScore}`;
  }
  protected reset() {
    this.tournament.set(undefined);
    this.bracket.set(undefined);
    this.matchRows.set([]);
    this.matchesTotal.set(0);
    this.matchPage = 0;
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
      if (!valid()) return;
      this.tournament.set(result);
      if (
        this.spectator &&
        result.format === 'knockout' &&
        result.status !== 'draft' &&
        result.status !== 'open'
      )
        await this.loadCompetition(valid);
    });
  }
  private async loadCompetition(valid: () => boolean) {
    // La vista pública solo recibe partidos confirmados; el cuadro mantiene la
    // estructura y el ganador decididos por el Backend.
    const [board, page] = await Promise.all([
      this.matchesApi.spectatorBracket(this.code),
      this.matchesApi.spectatorMatches(this.code, { page: 1, limit: 50 }),
    ]);
    if (!valid()) return;
    this.bracket.set(board);
    this.matchRows.set(page.items);
    this.matchesTotal.set(page.total);
    this.matchPage = page.page;
  }
  async moreResults() {
    if (!this.spectator) return;
    await this.run(async (valid) => {
      const page = await this.matchesApi.spectatorMatches(this.code, {
        page: this.matchPage + 1,
        limit: 50,
      });
      if (!valid()) return;
      const ids = new Set(this.matchRows().map((match) => match.id));
      this.matchRows.update((rows) => [...rows, ...page.items.filter((row) => !ids.has(row.id))]);
      this.matchesTotal.set(page.total);
      this.matchPage = page.page;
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
