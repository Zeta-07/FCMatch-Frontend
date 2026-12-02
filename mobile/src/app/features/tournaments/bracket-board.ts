import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { IonIcon } from '@ionic/angular/ion-icon';
import { checkmarkCircle } from 'ionicons/icons';
import type { MatchView } from '../../core/api/types.gen';
import type { BracketRound, TieView } from './competition-labels';
import { roundLabel, tieTop, tieView } from './competition-labels';

type RoundView = {
  number: number;
  label: string;
  first: boolean;
  last: boolean;
  ties: (TieView & { top: number })[];
  childTies: number;
};

@Component({
  selector: 'fc-bracket',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonIcon],
  styleUrl: './bracket.scss',
  template: `@if (view().length) {
    <div class="bracket-frame" [class.dense]="dense()">
      <p class="bracket-hint" id="bracket-hint">
        Desliza el cuadro en horizontal para recorrer las rondas. Los marcadores de ida, vuelta y
        partido adicional se leen siempre en el orden del cruce: primera fila–segunda fila. El
        global se muestra etiquetado dentro de cada cruce. Un ganador pasa a la ronda siguiente
        cuando se resuelven los dos cruces que la alimentan.
      </p>
      <div
        class="bracket-scroll"
        tabindex="0"
        role="group"
        aria-label="Cuadro eliminatorio"
        aria-describedby="bracket-hint"
        [style.--slots]="slots()"
      >
        <div class="bracket">
          @for (round of view(); track round.number) {
            <section
              class="bracket-round"
              [attr.aria-label]="round.label"
              [style.--child-ties]="round.childTies"
            >
              <h3 class="bracket-round-title">{{ round.label }}</h3>
              <div class="bracket-body">
                @for (tie of round.ties; track tie.id) {
                  <article
                    class="bracket-tie tone-{{ tie.tone }}"
                    [class.is-first]="round.first"
                    [class.is-last]="round.last"
                    [class.has-winner]="tie.winner !== null"
                    [style.top.%]="tie.top"
                    [attr.aria-label]="tieLabel(tie)"
                  >
                    @if (!round.first) {
                      <span class="tie-in" aria-hidden="true"></span>
                    }
                    <div class="tie-side" [class.winner]="tie.winner === 'home'">
                      @if (tie.homeKnown) {
                        <span class="tie-avatar" aria-hidden="true">{{
                          initials(tie.homeName)
                        }}</span>
                      }
                      <span
                        class="tie-name"
                        [class.unknown]="!tie.homeKnown"
                        [title]="tie.homeName"
                        >{{ tie.homeName }}</span
                      >
                      @if (tie.winner === 'home') {
                        <ion-icon class="tie-winner" [icon]="winnerIcon" aria-hidden="true" /><span
                          class="visually-hidden"
                          >Ganador</span
                        >
                      }
                    </div>
                    <div class="tie-side" [class.winner]="tie.winner === 'away'">
                      @if (tie.awayKnown) {
                        <span class="tie-avatar" aria-hidden="true">{{
                          initials(tie.awayName)
                        }}</span>
                      }
                      <span
                        class="tie-name"
                        [class.unknown]="!tie.awayKnown"
                        [title]="tie.awayName"
                        >{{ tie.awayName }}</span
                      >
                      @if (tie.winner === 'away') {
                        <ion-icon class="tie-winner" [icon]="winnerIcon" aria-hidden="true" /><span
                          class="visually-hidden"
                          >Ganador</span
                        >
                      }
                    </div>
                    <p class="tie-meta">
                      <span class="tie-state">{{ tie.statusLabel }}</span>
                      @if (tie.legs.length) {
                        @for (leg of tie.legs; track leg.leg) {
                          <span class="tie-leg">
                            {{ leg.label }}
                            @if (leg.homeScore !== null && leg.awayScore !== null) {
                              {{ leg.homeScore }}–{{ leg.awayScore }}
                            } @else {
                              Sin resultado
                            }
                          </span>
                        }
                      } @else if (tie.note) {
                        <span class="tie-note">{{ tie.note }}</span>
                      }
                      @if (tie.homeTotal !== null && tie.awayTotal !== null) {
                        <span class="tie-global"
                          >Global {{ tie.homeTotal }}–{{ tie.awayTotal }}</span
                        >
                      }
                    </p>
                  </article>
                }
              </div>
            </section>
          }
        </div>
      </div>
    </div>
  }`,
})
export class BracketBoard {
  readonly rounds = input.required<BracketRound[]>();
  readonly matches = input<MatchView[]>([]);
  readonly names = input<ReadonlyMap<string, string>>(new Map());
  readonly winnerIcon = checkmarkCircle;
  readonly initials = (name: string) => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
    return `${parts[0]![0]!}${parts[1]![0]!}`.toUpperCase();
  };
  readonly slots = computed(() => this.rounds()[0]?.ties.length ?? 1);
  readonly dense = computed(() => this.slots() > 16);
  readonly view = computed<RoundView[]>(() => {
    const total = this.rounds().length;
    let childTies = 0;
    return this.rounds().map((round, index) => {
      const ties = round.ties
        .slice()
        .sort((a, b) => a.position - b.position)
        .map((tie, position) => ({
          ...tieView(tie, this.matches(), this.names()),
          top: tieTop(position, round.ties.length),
        }));
      const current: RoundView = {
        number: round.number,
        label: roundLabel(total, round.number),
        first: index === 0,
        last: index === total - 1,
        ties,
        childTies: index === 0 ? ties.length : childTies,
      };
      childTies = round.ties.length;
      return current;
    });
  });
  tieLabel(tie: TieView) {
    const winner =
      tie.winner === 'home'
        ? `, gana ${tie.homeName}`
        : tie.winner === 'away'
          ? `, gana ${tie.awayName}`
          : '';
    const global =
      tie.homeTotal !== null && tie.awayTotal !== null
        ? `, global ${tie.homeTotal} a ${tie.awayTotal}`
        : '';
    return `${tie.homeName} contra ${tie.awayName}. ${tie.statusLabel}, marcadores en el orden ${tie.homeName} y ${tie.awayName}${global}${winner}.`;
  }
}
