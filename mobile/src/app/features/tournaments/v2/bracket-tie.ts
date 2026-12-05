import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { IonIcon } from '@ionic/angular/ion-icon';
import { checkmarkCircleOutline } from 'ionicons/icons';
import { Match, Tie } from '../../../core/proto/models';
import type { TournamentVM } from '../../../core/tournaments/tournaments-store';
import { playerById, playerFlag, playerFlagTone } from '../../../core/proto/selectors';
import { Avatar } from '../../../shared/proto/avatar';
import { StatusPill } from '../../../shared/proto/status-pill';

@Component({
  selector: 'fc-bracket-tie',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, IonIcon, Avatar, StatusPill],
  template: `<ng-template #content>
      <div class="tie-card__headline">
        @if (tie().bye) {
          <span></span>
          <span class="bye-label"><ion-icon [icon]="check" aria-hidden="true" />Pase directo</span>
        } @else {
          <span class="meta meta--tight">Global</span>
          <fc-status [tone]="tone()" [label]="statusLabel()" />
        }
      </div>
      <div
        class="tie-team"
        [class.is-winner]="!!tie().homeId && view().winnerId === tie().homeId && !tie().bye"
      >
        <div class="tie-team__identity">
          @if (homePlayer(); as player) {
            <fc-avatar [player]="player" size="sm" />
            <span class="tie-team__name">{{ player.username }}</span>
            @if (homeFlag(); as flagLabel) {
              <span [class]="'player-flag tone-' + homeFlagTone()">{{ flagLabel }}</span>
            }
          } @else {
            <span class="tie-team__name tie-team__name--muted">Por definir</span>
          }
        </div>
        @if (view().homeGoals !== null) {
          <span class="tie-score">{{ view().homeGoals }}</span>
        }
      </div>
      @if (!tie().bye) {
        <div
          class="tie-team"
          [class.is-winner]="!!tie().awayId && view().winnerId === tie().awayId"
        >
          <div class="tie-team__identity">
            @if (awayPlayer(); as player) {
              <fc-avatar [player]="player" size="sm" />
              <span class="tie-team__name">{{ player.username }}</span>
              @if (awayFlag(); as flagLabel) {
                <span [class]="'player-flag tone-' + awayFlagTone()">{{ flagLabel }}</span>
              }
            } @else {
              <span class="tie-team__name tie-team__name--muted">Por definir</span>
            }
          </div>
          @if (view().awayGoals !== null) {
            <span class="tie-score">{{ view().awayGoals }}</span>
          }
        </div>
        <div class="tie-card__foot">
          <span class="tie-legs">{{ legsLabel() }}</span>
          @if (view().hasAdditional && view().status !== 'confirmed') {
            <span class="bye-label">Adicional</span>
          }
        </div>
      }
    </ng-template>

    @if (match(); as openMatch) {
      <button
        type="button"
        class="tie-card"
        (click)="open.emit(openMatch)"
        [attr.aria-label]="ariaLabel()"
      >
        <ng-container [ngTemplateOutlet]="content" />
      </button>
    } @else {
      <div class="tie-card tie-card--static">
        <ng-container [ngTemplateOutlet]="content" />
      </div>
    }`,
})
export class BracketTie {
  readonly tournament = input.required<TournamentVM>();
  readonly tie = input.required<Tie>();
  readonly nextRound = input<string | null>(null);
  readonly open = output<Match>();
  readonly check = checkmarkCircleOutline;

  readonly view = computed(
    () =>
      this.tournament().tieViews[this.tie().id] ?? {
        homeGoals: null,
        awayGoals: null,
        legs: [],
        status: 'waiting' as const,
        winnerId: null,
        hasAdditional: false,
        provisional: false,
      },
  );
  readonly homePlayer = computed(() => playerById(this.tournament(), this.tie().homeId));
  readonly awayPlayer = computed(() => playerById(this.tournament(), this.tie().awayId));
  readonly homeFlag = computed(() => playerFlag(this.tournament(), this.tie().homeId));
  readonly awayFlag = computed(() => playerFlag(this.tournament(), this.tie().awayId));
  readonly homeFlagTone = computed(() => playerFlagTone(this.tournament(), this.tie().homeId));
  readonly awayFlagTone = computed(() => playerFlagTone(this.tournament(), this.tie().awayId));
  readonly tone = computed(() => {
    if (this.tie().bye) return 'info' as const;
    return this.view().status === 'confirmed'
      ? ('success' as const)
      : this.view().status === 'disputed'
        ? ('danger' as const)
        : this.view().status === 'reported' || this.view().status === 'pending'
          ? ('warning' as const)
          : ('locked' as const);
  });
  readonly statusLabel = computed(() => {
    if (this.tie().bye) return 'Pase directo';
    switch (this.view().status) {
      case 'disputed':
        return 'En disputa';
      case 'reported':
        return 'Reportado';
      case 'pending':
        return 'Pendiente';
      case 'confirmed':
        return 'Confirmado';
      default:
        return 'Por jugar';
    }
  });
  readonly match = computed<Match | null>(() => {
    const legs = this.view().legs;
    if (!legs.length) return null;
    const all = legs.map((leg) => ({
      ...leg,
      status: leg.status,
    }));
    const priority = ['disputed', 'reported', 'pending', 'confirmed'];
    for (const status of priority) {
      const found = all.find((leg) => leg.status === status);
      if (found) {
        return this.tournament().matches.find((m) => m.id === found.id) ?? null;
      }
    }
    return this.tournament().matches.find((m) => m.id === legs[0].id) ?? null;
  });
  readonly legsLabel = computed(() => {
    const tieHome = this.tie().homeId;
    const parts = this.view()
      .legs.filter((leg) => leg.homeGoals !== null && leg.awayGoals !== null)
      .map((leg) => {
        const home = leg.homeId === tieHome ? leg.homeGoals : leg.awayGoals;
        const away = leg.homeId === tieHome ? leg.awayGoals : leg.homeGoals;
        return `${leg.label} ${home}–${away}`;
      });
    return parts.join(' · ');
  });
  readonly ariaLabel = computed(() => {
    const home = this.homePlayer()?.username ?? 'Por definir';
    const away = this.awayPlayer()?.username ?? 'Por definir';
    return `Abrir ${this.tie().round}: ${home} contra ${away}. ${this.statusLabel()}`;
  });
}
