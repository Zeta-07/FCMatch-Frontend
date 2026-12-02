import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpContext, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import { PROTECTED, identityError } from '../api/identity-api';
import type {
  TournamentConfigurationRequest,
  TournamentDetail,
  TournamentJoinPreview,
  TournamentSpectatorView,
  TournamentMembersPage,
  TournamentsPage,
  TournamentMember,
  JoinTournamentResult,
  TournamentRemovalRequest,
  SeedingRequest,
  SeedingResponse,
} from '../api/types.gen';

export function tournamentError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    switch (error.status) {
      case 400:
        return 'La solicitud o el código no son válidos. Revisa los datos.';
      case 403:
        return 'No tienes permiso para realizar esta acción en el torneo.';
      case 404:
        return 'No se encontró el torneo o el enlace ya no está disponible.';
      case 409:
        return 'El torneo ha cambiado o la acción no está disponible. Actualiza para comprobar su estado.';
      case 413:
        return 'La solicitud es demasiado grande. Reduce el nombre o la descripción.';
      case 415:
        return 'El formato de los datos no es compatible con el servidor.';
      case 422:
        return 'Revisa la configuración. El servidor no pudo aceptar estos datos.';
    }
  }
  return identityError(error);
}

@Injectable({ providedIn: 'root' })
export class TournamentsApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);
  private options(protectedRequest = true) {
    return {
      context: new HttpContext().set(PROTECTED, protectedRequest),
      timeout: 15000,
      cache: 'no-store' as const,
    };
  }
  private path(id: string) {
    return `${this.base}/tournaments/${encodeURIComponent(id)}`;
  }
  list(page = 1, limit = 4) {
    return firstValueFrom(
      this.http.get<TournamentsPage>(`${this.base}/tournaments`, {
        ...this.options(),
        params: { page, limit },
      }),
    );
  }
  get(id: string) {
    return firstValueFrom(this.http.get<TournamentDetail>(this.path(id), this.options()));
  }
  create(body: TournamentConfigurationRequest) {
    return firstValueFrom(
      this.http.post<TournamentDetail>(`${this.base}/tournaments`, body, this.options()),
    );
  }
  update(id: string, body: TournamentConfigurationRequest) {
    return firstValueFrom(this.http.patch<TournamentDetail>(this.path(id), body, this.options()));
  }
  members(id: string, page = 1, limit = 4) {
    return firstValueFrom(
      this.http.get<TournamentMembersPage>(`${this.path(id)}/members`, {
        ...this.options(),
        params: { page, limit },
      }),
    );
  }
  preview(code: string) {
    return firstValueFrom(
      this.http.get<TournamentJoinPreview>(
        `${this.base}/tournaments/join/${encodeURIComponent(code)}`,
        this.options(false),
      ),
    );
  }
  spectate(code: string) {
    return firstValueFrom(
      this.http.get<TournamentSpectatorView>(
        `${this.base}/tournaments/spectate/${encodeURIComponent(code)}`,
        this.options(false),
      ),
    );
  }
  join(id: string, code: string) {
    return firstValueFrom(
      this.http.post<JoinTournamentResult>(`${this.path(id)}/join`, { code }, this.options()),
    );
  }
  collaborator(id: string, memberId: string, enabled: boolean) {
    return firstValueFrom(
      this.http.put<TournamentMember>(
        `${this.path(id)}/members/${encodeURIComponent(memberId)}/collaborator`,
        { enabled },
        this.options(),
      ),
    );
  }
  remove(id: string, memberId: string, reason: TournamentRemovalRequest['reason']) {
    return firstValueFrom(
      this.http.post<TournamentMember>(
        `${this.path(id)}/members/${encodeURIComponent(memberId)}/removal`,
        { reason, confirm: true },
        this.options(),
      ),
    );
  }
  transfer(id: string, memberId: string) {
    return firstValueFrom(
      this.http.post<TournamentDetail>(
        `${this.path(id)}/transfer`,
        { memberId, confirm: true },
        this.options(),
      ),
    );
  }
  cancel(id: string) {
    return firstValueFrom(
      this.http.post<TournamentDetail>(
        `${this.path(id)}/cancel`,
        { confirm: true },
        this.options(),
      ),
    );
  }
  setSeeding(id: string, body: SeedingRequest) {
    return firstValueFrom(
      this.http.put<SeedingResponse>(`${this.path(id)}/seeding`, body, this.options()),
    );
  }
  start(id: string) {
    return firstValueFrom(
      this.http.post<TournamentDetail>(`${this.path(id)}/start`, {}, this.options()),
    );
  }
}
