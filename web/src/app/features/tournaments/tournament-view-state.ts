import { Injectable } from '@angular/core';
import type { MatchStatus } from '../../core/api/types.gen';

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
