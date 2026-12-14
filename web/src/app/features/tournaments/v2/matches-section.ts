import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  inject,
  output,
  signal,
  untracked,
} from '@angular/core';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonButton } from '@ionic/angular/ion-button';
import { IonModal } from '@ionic/angular/ion-modal';
import { IonSelect } from '@ionic/angular/ion-select';
import { IonSelectOption } from '@ionic/angular/ion-select-option';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonSegment } from '@ionic/angular/ion-segment';
import { IonSegmentButton } from '@ionic/angular/ion-segment-button';
import { chevronForwardOutline, footballOutline, optionsOutline } from 'ionicons/icons';
import { MATCH_STATUS_LABELS, Match, MatchStatus } from '../../../core/proto/models';
import type { TournamentVM } from '../../../core/tournaments/tournaments-store';
import {
  matchTone,
  playerById,
  playerFlag,
  playerFlagTone,
  playerName,
} from '../../../core/proto/selectors';
import { Avatar } from '../../../shared/proto/avatar';
import { Pager } from '../../../shared/proto/pager';
import { StatusPill } from '../../../shared/proto/status-pill';
import type { MatchQuery } from '../../../core/matches/matches-api';
import { TournamentViewState } from '../tournament-view-state';

type Filter = 'all' | 'pending' | 'reported' | 'disputed' | 'confirmed';

const priority: Record<MatchStatus, number> = {
  disputed: 0,
  reported: 1,
  pending: 2,
  blocked: 3,
  confirmed: 4,
  cancelled: 5,
  wo: 5,
};

@Component({
  selector: 'fc-matches-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonButton,
    IonModal,
    IonSelect,
    IonSelectOption,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    IonIcon,
    Avatar,
    StatusPill,
    Pager,
  ],
  template: `
    <ion-segment
      class="filter-segment"
      [value]="filter()"
      (ionChange)="changeFilter($event)"
      aria-label="Filtrar partidos"
    >
      <ion-segment-button value="all"><ion-label>Todos</ion-label></ion-segment-button>
      <ion-segment-button value="pending"><ion-label>Por jugar</ion-label></ion-segment-button>
      <ion-segment-button value="reported"><ion-label>Reportados</ion-label></ion-segment-button>
      <ion-segment-button value="disputed"><ion-label>Disputas</ion-label></ion-segment-button>
      <ion-segment-button value="confirmed"><ion-label>Finalizados</ion-label></ion-segment-button>
    </ion-segment>

    <div class="match-filter-bar">
      <ion-button
        fill="outline"
        class="outline-action"
        (click)="openFilters()"
        [attr.aria-label]="
          'Filtros' + (activeCriteria() ? ', ' + activeCriteria() + ' criterios activos' : '')
        "
      >
        <ion-icon slot="start" [icon]="options" aria-hidden="true" />
        Filtros
        @if (activeCriteria()) {
          <span class="match-filter-count">{{ activeCriteria() }}</span>
        }
      </ion-button>
      @if (activeCriteria()) {
        <span class="meta" role="status">{{ criteriaLabel() }}</span>
      }
    </div>

    <ion-modal
      class="match-filters-modal"
      [isOpen]="filtersOpen()"
      (didDismiss)="filtersOpen.set(false)"
      aria-label="Filtros de partidos"
    >
      <ng-template>
        <section class="match-filters-panel">
          <h2>Filtros de partidos</h2>
          <ion-select
            label="Jugador"
            labelPlacement="stacked"
            fill="outline"
            interface="popover"
            [interfaceOptions]="filterSelectOptions"
            [value]="draftPlayer()"
            (ionChange)="draftPlayer.set($event.detail.value)"
          >
            <ion-select-option value="">Todos los jugadores</ion-select-option>
            @for (player of filterPlayers(); track player.id) {
              <ion-select-option [value]="player.id">{{ player.username }}</ion-select-option>
            }
          </ion-select>
          <ion-select
            label="Jornada o ronda"
            labelPlacement="stacked"
            fill="outline"
            interface="popover"
            [interfaceOptions]="filterSelectOptions"
            [value]="draftRound()"
            (ionChange)="draftRound.set($event.detail.value)"
          >
            <ion-select-option value="">Todas las jornadas</ion-select-option>
            @for (round of filterRounds(); track round.key) {
              <ion-select-option [value]="round.key">{{ round.label }}</ion-select-option>
            }
          </ion-select>
          <p class="meta">Los cambios se guardan al aplicar. El estado seleccionado se conserva.</p>
          <div class="match-filter-actions">
            <ion-button
              fill="clear"
              class="quiet-action"
              (click)="draftPlayer.set(''); draftRound.set('')"
              >Limpiar</ion-button
            >
            <ion-button fill="outline" class="outline-action" (click)="filtersOpen.set(false)"
              >Cancelar</ion-button
            >
            <ion-button class="primary-action" (click)="applyFilters()">Aplicar</ion-button>
          </div>
        </section>
      </ng-template>
    </ion-modal>

    <ul class="match-list">
      @for (match of visible(); track match.id) {
        <li>
          <button
            type="button"
            class="match-row"
            (click)="openMatch.emit(match)"
            [attr.aria-label]="ariaLabel(match)"
          >
            <span class="match-row__body">
              <span class="match-row__top">
                <span class="match-row__round">{{ roundLabel(match) }}</span>
              </span>
              <span class="match-teams">
                <span
                  class="match-team"
                  [class.is-winner]="isWinner(match, 'home')"
                  [class.is-loser]="isLoser(match, 'home')"
                >
                  @if (player(match.homeId); as home) {
                    <fc-avatar [player]="home" size="sm" />
                  }
                  <span class="match-team__name">{{ name(match.homeId) }}</span>
                  @if (flag(match.homeId); as flagLabel) {
                    <span [class]="'player-flag tone-' + flagTone(match.homeId)">
                      {{ flagLabel }}
                    </span>
                  }
                  @if (match.homeGoals !== null) {
                    <span class="match-team__score">{{ match.homeGoals }}</span>
                  }
                </span>
                <span
                  class="match-team"
                  [class.is-winner]="isWinner(match, 'away')"
                  [class.is-loser]="isLoser(match, 'away')"
                >
                  @if (player(match.awayId); as away) {
                    <fc-avatar [player]="away" size="sm" />
                  }
                  <span class="match-team__name">{{ name(match.awayId) }}</span>
                  @if (flag(match.awayId); as flagLabel) {
                    <span [class]="'player-flag tone-' + flagTone(match.awayId)">
                      {{ flagLabel }}
                    </span>
                  }
                  @if (match.awayGoals !== null) {
                    <span class="match-team__score">{{ match.awayGoals }}</span>
                  }
                </span>
              </span>
            </span>
            <span class="match-row__side">
              <fc-status [tone]="tone(match)" [label]="label(match)" />
              <ion-icon [icon]="chevron" aria-hidden="true" />
            </span>
          </button>
        </li>
      } @empty {
        <li>
          <div class="match-empty">
            <ion-icon [icon]="ball" aria-hidden="true" />
            No hay partidos con este filtro.
          </div>
        </li>
      }
    </ul>

    <fc-pager
      [page]="page()"
      [total]="filtered().length"
      label="partidos"
      (pageChange)="changePage($event)"
    />
  `,
})
export class MatchesSection {
  readonly filterSelectOptions = { cssClass: 'match-filter-options' };
  readonly tournament = input.required<TournamentVM>();
  private readonly tournamentId = computed(() => this.tournament().id);
  readonly focus = input<Filter>('all');
  readonly openMatch = output<Match>();
  private readonly viewState = inject(TournamentViewState);
  readonly query = signal<MatchQuery>({});
  readonly page = signal(1);
  readonly chevron = chevronForwardOutline;
  readonly ball = footballOutline;
  readonly options = optionsOutline;
  readonly filtersOpen = signal(false);
  readonly draftPlayer = signal('');
  readonly draftRound = signal('');
  readonly selectedPlayer = computed(() => this.query().participant ?? '');
  readonly selectedRound = computed(() =>
    this.query().round ? `${this.query().phase}:${this.query().round}` : '',
  );
  readonly activeCriteria = computed(
    () => Number(!!this.selectedPlayer()) + Number(!!this.selectedRound()),
  );
  readonly filterPlayers = computed(() => {
    const ids = new Set(this.tournament().matches.flatMap((match) => [match.homeId, match.awayId]));
    return [...ids]
      .map((id) => ({ id, username: this.name(id) }))
      .sort((a, b) => a.username.localeCompare(b.username, 'es'));
  });
  readonly filterRounds = computed(() => {
    const t = this.tournament();
    const rounds = new Map<string, string>();
    const labels = new Map(t.matches.map((match) => [match.id, match.round]));
    for (const match of t.backend.matches) {
      const key = `${match.stage}:${match.round}`;
      const label = labels.get(match.id) ?? `Jornada ${match.round}`;
      rounds.set(key, (match.stage === 'regular' ? 'Fase regular · ' : 'Eliminatorias · ') + label);
    }
    return [...rounds].map(([key, label]) => ({ key, label }));
  });
  readonly criteriaLabel = computed(() =>
    [
      this.selectedPlayer() ? this.name(this.selectedPlayer()) : '',
      this.filterRounds().find((round) => round.key === this.selectedRound())?.label,
    ]
      .filter(Boolean)
      .join(' · '),
  );

  openFilters(): void {
    this.draftPlayer.set(this.selectedPlayer());
    this.draftRound.set(this.selectedRound());
    this.filtersOpen.set(true);
  }

  applyFilters(): void {
    const [phase, round] = this.draftRound().split(':');
    this.query.update((query) => ({
      ...query,
      participant: this.draftPlayer() || undefined,
      phase: phase === 'regular' || phase === 'knockout' ? phase : undefined,
      round: round ? Number(round) : undefined,
    }));
    this.page.set(1);
    this.persist();
    this.filtersOpen.set(false);
  }

  readonly filter = computed(() => this.query().status ?? 'all');

  readonly filtered = computed(() => {
    const t = this.tournament();
    const list = [...t.matches].sort((a, b) => priority[a.status] - priority[b.status]);
    const current = this.filter();
    const raw = new Map(t.backend.matches.map((match) => [match.id, match]));
    return list.filter(
      (m) =>
        (current === 'all' || m.status === current) &&
        (!this.selectedPlayer() ||
          m.homeId === this.selectedPlayer() ||
          m.awayId === this.selectedPlayer()) &&
        (!this.query().round ||
          (raw.get(m.id)?.round === this.query().round &&
            raw.get(m.id)?.stage === this.query().phase)),
    );
  });

  readonly visible = computed(() => {
    const start = (this.page() - 1) * 4;
    return this.filtered().slice(start, start + 4);
  });

  constructor() {
    effect(() => {
      const id = this.tournamentId();
      const focus = this.focus();
      untracked(() => {
        const query = this.viewState.getMatches(id);
        this.query.set(focus === 'disputed' ? { ...query, status: 'disputed' } : query);
        this.page.set(focus === 'disputed' && query.status !== 'disputed' ? 1 : (query.page ?? 1));
        this.persist();
      });
    });
    effect(() => {
      const max = Math.max(1, Math.ceil(this.filtered().length / 4));
      if (this.page() > max) {
        this.page.set(max);
        this.persist();
      }
    });
  }

  changeFilter(event: CustomEvent<{ value?: string | number | null }>): void {
    const value = event.detail?.value;
    if (
      value === 'all' ||
      value === 'pending' ||
      value === 'reported' ||
      value === 'disputed' ||
      value === 'confirmed'
    ) {
      this.query.update((query) => ({ ...query, status: value === 'all' ? undefined : value }));
      this.page.set(1);
      this.persist();
    }
  }

  changePage(page: number): void {
    this.page.set(page);
    this.persist();
  }

  private persist(): void {
    this.viewState.saveMatches(this.tournament().id, { ...this.query(), page: this.page() });
  }

  player(id: string) {
    return playerById(this.tournament(), id);
  }

  name(id: string): string {
    return playerName(this.tournament(), id);
  }

  flag(id: string): string {
    return playerFlag(this.tournament(), id);
  }

  flagTone(id: string): string {
    return playerFlagTone(this.tournament(), id);
  }

  score(value: number | null): string {
    return value === null ? '–' : String(value);
  }

  roundLabel(match: Match): string {
    const group = match.group ? `${match.group} · ` : '';
    return `${group}${match.round}${match.leg ? ' · ' + match.leg : ''}`;
  }

  tone(match: Match) {
    return matchTone(match.status);
  }

  label(match: Match): string {
    return MATCH_STATUS_LABELS[match.status];
  }

  isWinner(match: Match, side: 'home' | 'away'): boolean {
    if (match.status !== 'confirmed' || match.homeGoals === null || match.awayGoals === null) {
      return false;
    }
    return side === 'home' ? match.homeGoals > match.awayGoals : match.awayGoals > match.homeGoals;
  }

  isLoser(match: Match, side: 'home' | 'away'): boolean {
    if (match.status !== 'confirmed' || match.homeGoals === null || match.awayGoals === null) {
      return false;
    }
    return side === 'home' ? match.homeGoals < match.awayGoals : match.awayGoals < match.homeGoals;
  }

  ariaLabel(match: Match): string {
    return `${this.roundLabel(match)}: ${this.name(match.homeId)} ${this.score(
      match.homeGoals,
    )} ${this.name(match.awayId)} ${this.score(match.awayGoals)}. ${this.label(match)}`;
  }
}
