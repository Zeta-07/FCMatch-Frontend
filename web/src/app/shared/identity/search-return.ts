import { Injectable, effect, inject, signal } from '@angular/core';
import { Session } from '../../core/session/session';
import type { NumericPublicProfile } from '../../core/api/types.gen';

export type AmigosReturnTab = 'mis-amigos' | 'solicitudes' | 'buscar';
export type AmigosReturnDirection = 'recibidas' | 'enviadas';

export interface SearchSnapshot {
  target: string;
  vista?: AmigosReturnTab;
  tipo?: AmigosReturnDirection;
  page?: number;
  query: string;
  input: string;
  items: NumericPublicProfile[];
  cursor: string | null;
  searched: boolean;
  scrollTop: number;
}

interface TournamentSnapshot {
  target: string;
  origin: string;
}

export function buildAmigosReturnUrl(snapshot: SearchSnapshot): string {
  const vista = snapshot.vista ?? 'buscar';
  const params = new URLSearchParams();
  if (vista !== 'mis-amigos') params.set('vista', vista);
  if (vista === 'solicitudes' && snapshot.tipo === 'enviadas') params.set('tipo', 'enviadas');
  if (vista !== 'buscar' && snapshot.page && snapshot.page > 1) {
    params.set('pagina', String(snapshot.page));
  }
  const qs = params.toString();
  return qs ? `/amigos?${qs}` : '/amigos';
}

// One navigation snapshot, in memory only. Never restore another session's state.
@Injectable({ providedIn: 'root' })
export class SearchReturn {
  private readonly session = inject(Session);
  private readonly snapshot = signal<(SearchSnapshot & { revision: number }) | undefined>(
    undefined,
  );
  constructor() {
    effect(() => {
      if (!this.session.authenticated()) this.clear();
    });
  }
  save(value: SearchSnapshot) {
    this.snapshot.set({ ...value, revision: this.session.revision() });
  }
  read() {
    const value = this.snapshot();
    return this.session.authenticated() && value?.revision === this.session.revision()
      ? value
      : undefined;
  }
  clear() {
    this.snapshot.set(undefined);
  }
}

// Same in-memory, session-scoped pattern for a public profile opened from a tournament.
@Injectable({ providedIn: 'root' })
export class TournamentProfileReturn {
  private readonly session = inject(Session);
  private readonly snapshot = signal<(TournamentSnapshot & { revision: number }) | undefined>(
    undefined,
  );
  constructor() {
    effect(() => {
      if (!this.session.authenticated()) this.clear();
    });
  }
  save(target: string, origin: string) {
    this.snapshot.set({ target, origin, revision: this.session.revision() });
  }
  origin(target: string) {
    const value = this.snapshot();
    return this.session.authenticated() &&
      value?.revision === this.session.revision() &&
      value.target === target
      ? value.origin
      : '';
  }
  clear() {
    this.snapshot.set(undefined);
  }
}
