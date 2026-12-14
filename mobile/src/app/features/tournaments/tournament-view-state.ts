import { Injectable, effect, inject } from '@angular/core';
import type { MatchStatus } from '../../core/api/types.gen';
import type { MatchQuery } from '../../core/matches/matches-api';
import { Session } from '../../core/session/session';

export type TournamentViewStateValue = {
  round: number;
  participant: string;
  status: '' | MatchStatus;
  matchPage: number;
  memberPage: number;
  seedingPage: number;
  seedingMode: 'random' | 'manual';
  section: string;
};

const initial = (): TournamentViewStateValue => ({
  round: 0,
  participant: '',
  status: '',
  matchPage: 1,
  memberPage: 1,
  seedingPage: 1,
  seedingMode: 'random',
  section: 'tournament-summary',
});

/** Filtros y páginas de un torneo, independientes de cada lista. */
@Injectable({ providedIn: 'root' })
export class TournamentViewState {
  private readonly session = inject(Session);
  private readonly matches = new Map<string, MatchQuery>();
  private readonly scroll = new Map<string, number>();
  constructor() {
    effect(() => {
      this.session.revision();
      this.matches.clear();
      this.scroll.clear();
      this.values.clear();
    });
  }
  getMatches(id: string): MatchQuery {
    return { ...(this.matches.get(id) ?? { page: 1 }) };
  }
  saveMatches(id: string, query: MatchQuery): void {
    this.matches.set(id, { ...query });
  }
  rememberScroll(id: string, section: string, top: number): void {
    this.scroll.set(`${id}:${section}`, top);
  }
  scrollTop(id: string, section: string): number {
    return this.scroll.get(`${id}:${section}`) ?? 0;
  }
  private readonly values = new Map<string, TournamentViewStateValue>();
  has(id: string) {
    return this.values.has(id);
  }
  get(id: string) {
    return { ...(this.values.get(id) ?? initial()) };
  }
  save(id: string, value: TournamentViewStateValue) {
    this.values.set(id, { ...value });
  }
}
