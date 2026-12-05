import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import {
  alertCircleOutline,
  arrowForwardOutline,
  footballOutline,
  shieldCheckmarkOutline,
  trophyOutline,
} from 'ionicons/icons';
import { MATCH_STATUS_LABELS, Match, PrototypeRole, Tournament } from '../../../core/proto/models';
import {
  bestDefense,
  championOf,
  matchTone,
  nextMatch,
  openDisputes,
  playerName,
  runnerUpOf,
  topScorer,
} from '../../../core/proto/selectors';
import { UiService } from '../../../core/proto/ui';
import { Avatar } from '../../../shared/proto/avatar';
import { StatusPill } from '../../../shared/proto/status-pill';

export type TournamentSection =
  'resumen' | 'competicion' | 'eliminatorias' | 'partidos' | 'jugadores' | 'admin';

@Component({
  selector: 'fc-tournament-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonButton, IonIcon, Avatar, StatusPill],
  template: `
    @if (tournament().status === 'cancelled') {
      <div class="cancel-banner">
        <ion-icon [icon]="alert" aria-hidden="true" />
        <p>{{ tournament().cancelReason ?? 'Torneo cancelado por la organización.' }}</p>
      </div>
    }

    @if (tournament().status === 'finished' && champion(); as winner) {
      <div class="champion-banner">
        <ion-icon [icon]="trophy" aria-hidden="true" />
        <div class="champion-banner__copy">
          <strong>Campeón · {{ winner.username }}</strong>
          @if (runnerUp(); as second) {
            <span>Subcampeón · {{ second.username }}</span>
          }
        </div>
        <ion-button fill="clear" class="quiet-action" (click)="share()">Compartir</ion-button>
      </div>
    }

    @if (tournament().status === 'draft') {
      <div class="cta-panel">
        <div>
          <p class="cta-panel__title">Completa la configuración</p>
          <p class="meta">
            {{ tournament().participants.length }} de {{ tournament().maxParticipants }} jugadores
          </p>
        </div>
        @if (role() === 'organizer') {
          <ion-button class="action" (click)="edit.emit()">Editar torneo</ion-button>
        }
      </div>
    }

    @if (tournament().status === 'open') {
      <div class="cta-panel">
        <div>
          <p class="cta-panel__title">
            {{
              tournament().participants.length >= 8
                ? 'Todo listo para comenzar'
                : 'Faltan jugadores'
            }}
          </p>
          <p class="meta">
            {{ tournament().participants.length }} de {{ tournament().maxParticipants }} jugadores
          </p>
        </div>
        @if (role() === 'organizer') {
          @if (canStart()) {
            <ion-button class="action" (click)="start.emit()">
              {{
                tournament().format === 'knockout' ? 'Organizar enfrentamientos' : 'Comenzar torneo'
              }}
            </ion-button>
          } @else {
            <ion-button class="outline-action" (click)="goSection.emit('admin')">
              Gestionar torneo
            </ion-button>
          }
        }
      </div>
    }

    @if (tournament().status === 'in_progress') {
      @if (next(); as match) {
        <div class="spotlight">
          <div class="spotlight__top">
            <p class="spotlight__label">{{ isPersonal() ? 'Tu partido' : 'Partido en foco' }}</p>
            <fc-status [tone]="tone(match)" [label]="statusLabel(match)" />
          </div>
          <div class="spotlight__teams">
            <div class="spotlight__team">
              @if (homePlayer(); as home) {
                <fc-avatar [player]="home" size="sm" />
              }
              <span>{{ playerName(tournament(), match.homeId) }}</span>
            </div>
            <span class="spotlight__score">{{ scoreLabel(match) }}</span>
            <div class="spotlight__team spotlight__team--away">
              <span>{{ playerName(tournament(), match.awayId) }}</span>
              @if (awaPlayer(); as away) {
                <fc-avatar [player]="away" size="sm" />
              }
            </div>
          </div>
          <div class="spotlight__footer">
            <span class="meta meta--tight">{{ roundLabel(match) }}</span>
            <ion-button fill="clear" class="quiet-action" (click)="openMatch.emit(match)">
              Ver partido
              <ion-icon slot="end" [icon]="arrow" aria-hidden="true" />
            </ion-button>
          </div>
        </div>
      } @else {
        <div class="match-empty">
          <ion-icon [icon]="footballOutlineIcon" aria-hidden="true" />
          Todavía no hay partidos.
        </div>
      }

      @if (disputes().length && next()?.status !== 'disputed') {
        <div class="dispute-banner">
          <ion-icon [icon]="alert" aria-hidden="true" />
          <div>
            <strong>{{ disputes().length }} disputa abierta</strong>
            <span>Requiere revisión de la organización.</span>
          </div>
          <ion-button fill="clear" class="quiet-action" (click)="goSection.emit('partidos')">
            Revisar
          </ion-button>
        </div>
      }

      @if (facts().length) {
        <div class="quick-facts">
          @for (fact of facts(); track fact.label) {
            <div class="quick-fact">
              <ion-icon [icon]="fact.icon" aria-hidden="true" />
              <div>
                <strong>{{ fact.name }}</strong>
                <span>{{ fact.label }}</span>
              </div>
            </div>
          }
        </div>
      }
    }

    @if (tournament().status === 'finished') {
      @if (facts().length) {
        <div class="quick-facts">
          @for (fact of facts(); track fact.label) {
            <div class="quick-fact">
              <ion-icon [icon]="fact.icon" aria-hidden="true" />
              <div>
                <strong>{{ fact.name }}</strong>
                <span>{{ fact.label }}</span>
              </div>
            </div>
          }
        </div>
      }
    }
  `,
})
export class TournamentSummary {
  readonly tournament = input.required<Tournament>();
  readonly role = input.required<PrototypeRole>();
  readonly sessionPlayerId = input<string | null>(null);
  readonly openMatch = output<Match>();
  readonly goSection = output<TournamentSection>();
  readonly start = output<void>();
  readonly edit = output<void>();

  private readonly ui = inject(UiService);

  readonly alert = alertCircleOutline;
  readonly trophy = trophyOutline;
  readonly arrow = arrowForwardOutline;
  readonly footballOutlineIcon = footballOutline;

  readonly champion = computed(() => championOf(this.tournament()));
  readonly runnerUp = computed(() => runnerUpOf(this.tournament()));
  readonly disputes = computed(() => openDisputes(this.tournament()));
  readonly next = computed(() => nextMatch(this.tournament(), this.sessionPlayerId()));
  readonly isPersonal = computed(() => {
    const player = this.sessionPlayerId();
    const match = this.next();
    return Boolean(player && match && (match.homeId === player || match.awayId === player));
  });
  readonly homePlayer = computed(
    () => this.tournament().participants.find((p) => p.id === this.next()?.homeId) ?? null,
  );
  readonly awaPlayer = computed(
    () => this.tournament().participants.find((p) => p.id === this.next()?.awayId) ?? null,
  );
  readonly canStart = computed(() => {
    const t = this.tournament();
    return (
      t.status === 'open' &&
      t.participants.length >= 8 &&
      t.participants.length <= t.maxParticipants
    );
  });

  readonly facts = computed(() => {
    const t = this.tournament();
    const scorer = topScorer(t);
    const defense = bestDefense(t);
    const facts: Array<{ label: string; name: string; icon: string }> = [];
    if (scorer?.player) {
      facts.push({
        label: `Goleador · ${scorer.goals} goles`,
        name: scorer.player.username,
        icon: footballOutline,
      });
    }
    if (defense?.player) {
      facts.push({
        label: `Mejor defensa · ${defense.conceded} GC`,
        name: defense.player.username,
        icon: shieldCheckmarkOutline,
      });
    }
    return facts;
  });

  playerName = playerName;
  tone = (match: Match) => matchTone(match.status);
  statusLabel = (match: Match) => MATCH_STATUS_LABELS[match.status];
  roundLabel = (match: Match) => `${match.round}${match.leg ? ' · ' + match.leg : ''}`;
  scoreLabel = (match: Match) =>
    match.homeGoals === null || match.awayGoals === null
      ? 'VS'
      : `${match.homeGoals}–${match.awayGoals}`;

  async share(): Promise<void> {
    const text = `${this.tournament().name} en FCMatch`;
    try {
      if (navigator.share) {
        await navigator.share({ title: text, text, url: window.location.href });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        await this.ui.notify('Enlace copiado', 'success');
      }
    } catch {
      /* El usuario canceló el diálogo. */
    }
  }
}
