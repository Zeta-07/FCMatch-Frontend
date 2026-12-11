import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonSegment } from '@ionic/angular/ion-segment';
import { IonSegmentButton } from '@ionic/angular/ion-segment-button';
import { chevronForwardOutline, footballOutline } from 'ionicons/icons';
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
  imports: [IonSegment, IonSegmentButton, IonLabel, IonIcon, Avatar, StatusPill, Pager],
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
      (pageChange)="page.set($event)"
    />
  `,
})
export class MatchesSection {
  readonly tournament = input.required<TournamentVM>();
  readonly focus = input<Filter>('all');
  readonly openMatch = output<Match>();
  readonly chosen = signal<Filter | null>(null);
  readonly page = signal(1);
  readonly chevron = chevronForwardOutline;
  readonly ball = footballOutline;

  readonly filter = computed(() => this.chosen() ?? this.focus());

  readonly filtered = computed(() => {
    const t = this.tournament();
    const list = [...t.matches].sort((a, b) => priority[a.status] - priority[b.status]);
    const current = this.filter();
    return current === 'all' ? list : list.filter((m) => m.status === current);
  });

  readonly visible = computed(() => {
    const start = (this.page() - 1) * 4;
    return this.filtered().slice(start, start + 4);
  });

  constructor() {
    effect(() => {
      this.focus();
      this.chosen.set(null);
      this.page.set(1);
    });
    effect(() => {
      const max = Math.max(1, Math.ceil(this.filtered().length / 4));
      if (this.page() > max) this.page.set(max);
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
      this.chosen.set(value);
      this.page.set(1);
    }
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
    const group = match.group ? `Grupo ${match.group} · ` : '';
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
