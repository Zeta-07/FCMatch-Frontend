import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { IonIcon } from '@ionic/angular/ion-icon';
import { arrowForwardOutline, footballOutline, trophyOutline } from 'ionicons/icons';
import { Match, Tie } from '../../../core/proto/models';
import type { TournamentVM } from '../../../core/tournaments/tournaments-store';
import { championOf } from '../../../core/proto/selectors';
import { BracketTie } from './bracket-tie';

@Component({
  selector: 'fc-bracket-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonIcon, BracketTie],
  template: `
    @if (rounds().length) {
      <div class="round-tabs" role="tablist" aria-label="Rondas del cuadro">
        @for (round of rounds(); track round; let index = $index) {
          <button
            type="button"
            class="round-chip"
            role="tab"
            [class.is-active]="activeRound() === round"
            [attr.aria-selected]="activeRound() === round"
            [attr.aria-controls]="'bracket-round-' + index"
            (click)="jump(round, index)"
          >
            {{ round }}
          </button>
        }
      </div>

      <div class="bracket-scroll" #scroller (scroll)="onScroll()">
        @for (round of rounds(); track round; let roundIndex = $index) {
          <section
            class="bracket-column"
            [id]="'bracket-round-' + roundIndex"
            [attr.aria-label]="'Ronda ' + round"
          >
            <header class="bracket-column__head">
              <h3 class="bracket-column__title">{{ round }}</h3>
              <span class="bracket-column__count">{{ countLabel(round) }}</span>
            </header>
            <div class="stack">
              @for (tie of tiesFor(round); track tie.id) {
                <fc-bracket-tie
                  [tournament]="tournament()"
                  [tie]="tie"
                  [nextRound]="nextRound(round)"
                  (open)="openMatch.emit($event)"
                />
              }
            </div>
          </section>
        }
      </div>

      <p class="bracket-legend">
        <ion-icon [icon]="arrow" aria-hidden="true" />
        Los marcadores son el global de la serie. Toca un cruce para ver el detalle.
      </p>

      @if (champion(); as winner) {
        <div class="champion-slot">
          <ion-icon [icon]="trophy" aria-hidden="true" />
          <div>
            <strong>{{ winner.username }}</strong>
            <span>Campeón del torneo</span>
          </div>
        </div>
      }
    } @else {
      <div class="match-empty">
        <ion-icon [icon]="ball" aria-hidden="true" />
        Los cruces aparecerán al iniciar el torneo.
      </div>
    }
  `,
})
export class BracketSection {
  readonly tournament = input.required<TournamentVM>();
  readonly openMatch = output<Match>();
  readonly active = signal('');
  readonly scroller = viewChild<ElementRef<HTMLElement>>('scroller');
  readonly arrow = arrowForwardOutline;
  readonly trophy = trophyOutline;
  readonly ball = footballOutline;
  private releaseScrollSync = 0;

  readonly rounds = computed(() => {
    const t = this.tournament();
    if (t.rounds.length) return t.rounds;
    return [...new Set(t.ties.map((tie) => tie.round))];
  });

  readonly activeRound = computed(() => this.active() || this.rounds()[0] || '');

  readonly champion = computed(() => championOf(this.tournament()));

  tiesFor(round: string): Tie[] {
    return this.tournament()
      .ties.filter((tie) => tie.round === round)
      .sort((a, b) => a.order - b.order);
  }

  countLabel(round: string): string {
    const count = this.tiesFor(round).length;
    return count === 1 ? '1 cruce' : `${count} cruces`;
  }

  nextRound(round: string): string | null {
    const index = this.rounds().indexOf(round);
    return index >= 0 && index < this.rounds().length - 1 ? this.rounds()[index + 1] : null;
  }

  jump(round: string, index: number): void {
    this.active.set(round);
    const scroller = this.scroller()?.nativeElement;
    const column = scroller?.querySelectorAll<HTMLElement>('.bracket-column')[index];
    if (!scroller || !column) return;
    this.releaseScrollSync = Date.now() + 650;
    const scrollerLeft = scroller.getBoundingClientRect().left;
    const left = column.getBoundingClientRect().left - scrollerLeft + scroller.scrollLeft;
    scroller.scrollTo({ left: Math.max(0, left - 4), behavior: 'smooth' });
  }

  onScroll(): void {
    if (Date.now() < this.releaseScrollSync) return;
    const scroller = this.scroller()?.nativeElement;
    if (!scroller) return;
    const columns = Array.from(scroller.querySelectorAll<HTMLElement>('.bracket-column'));
    if (!columns.length) return;
    const box = scroller.getBoundingClientRect();
    const threshold = box.left + Math.min(box.width * 0.4, 140);
    let index = 0;
    columns.forEach((column, position) => {
      if (column.getBoundingClientRect().left <= threshold) index = position;
    });
    const round = this.rounds()[index];
    if (round && round !== this.active()) this.active.set(round);
  }
}
