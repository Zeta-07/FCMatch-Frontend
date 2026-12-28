import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpContext, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import {
  PROTECTED,
  extractAccountModeration,
  extractApiCode,
  formatAccountModerationMessage,
  identityError,
} from '../api/identity-api';
import type {
  Bracket,
  MatchAuditPage,
  MatchDetail,
  MatchEvidence,
  MatchStatus,
  MatchesPage,
} from '../api/types.gen';

export type MatchQuery = {
  page?: number;
  limit?: number;
  participant?: string;
  round?: number;
  status?: MatchStatus;
  phase?: 'regular' | 'knockout';
  group?: string;
};

export type ReportResult = {
  id: string;
  status: 'reported';
  version: number;
  autoConfirmAt: string;
};

export type ConfirmedResult = { id: string; status: 'confirmed' };

export type DelegationResult = { disputeId: string; publicId: string };

/**
 * Reglas de presentación del resultado de una llamada de partidos. El servidor
 * decide permisos, estados y marcadores; aquí solo se traduce el fallo a texto.
 */
export function matchError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const moderation = extractAccountModeration(error);
    if (moderation) return formatAccountModerationMessage(moderation);
    if (extractApiCode(error) === 'TARGET_USER_RESTRICTED') {
      return 'Este usuario tiene una restricción temporal y no puede ser designado como tercero de confianza ahora.';
    }
    const failure = serverFailure(error);
    if (failure?.code === 'MATCH_BLOCKED') {
      return (
        failure.message ||
        'El partido todavía está bloqueado por los resultados previos. Se habilitará cuando el Backend lo indique.'
      );
    }
    if (failure?.code === 'MATCH_STATE_CONFLICT') {
      if (!failure.message || failure.message === 'El estado o la versión del partido ha cambiado.')
        return 'El partido no admite esa acción en su estado actual: puede estar bloqueado, ya reportado o confirmado. Actualiza para ver el estado vigente.';
      return failure.message;
    }
    if (failure?.message) return failure.message;
    switch (error.status) {
      case 400:
        return 'La solicitud no es válida. Revisa el marcador y vuelve a intentarlo.';
      case 403:
        return 'No tienes permiso para esta acción sobre el partido.';
      case 404:
        return 'No se encontró el partido o ya no está disponible.';
      case 409:
        return 'El partido cambió de estado. Actualiza para comprobar la versión vigente.';
      case 413:
        return 'La imagen supera el límite de 5 MiB.';
      case 415:
        return 'El formato del archivo no es compatible. Usa una imagen PNG, JPG o WebP.';
      case 422:
        return 'Revisa los datos enviados. No se pudieron aceptar.';
      case 429:
        return 'Demasiadas solicitudes seguidas. Espera unos minutos e inténtalo de nuevo.';
      case 503:
        return unavailableMatchError(error);
    }
  }
  return identityError(error);
}

/**
 * Distingue la indisponibilidad explícita del almacenamiento de evidencias de
 * otros fallos 503 del servicio o de la puerta de enlace sin exponer texto no
 * confiable.
 */
function unavailableMatchError(error: HttpErrorResponse): string {
  const code = errorCode(error);
  if (code === 'STORAGE_UNAVAILABLE') {
    return 'El almacenamiento de evidencias no está disponible. Inténtalo más tarde.';
  }
  if (code === 'UPLOAD_BUSY') {
    return 'Hay demasiadas cargas de evidencias en curso. Inténtalo más tarde.';
  }
  return 'El servicio no está disponible en este momento. Inténtalo más tarde.';
}

function errorCode(error: HttpErrorResponse): string {
  const body: unknown = error.error;
  if (!body || typeof body !== 'object' || !('error' in body)) return '';
  const failure = (body as { error?: { code?: unknown } }).error;
  return typeof failure?.code === 'string' ? failure.code.trim() : '';
}

/**
 * Mensaje y código de negocio ya redactados por la API (por ejemplo, si el
 * partido no admite la acción en su estado actual). Nunca se muestran trazas.
 */
function serverFailure(error: HttpErrorResponse): { code: string; message: string } | null {
  if (![403, 409, 422].includes(error.status)) return null;
  const body: unknown = error.error;
  if (!body || typeof body !== 'object' || !('error' in body)) return null;
  const failure = (body as { error?: { code?: unknown; message?: unknown } }).error;
  const code = typeof failure?.code === 'string' ? failure.code : '';
  const detail = typeof failure?.message === 'string' ? failure.message : '';
  const clean = detail.trim().replace(/\s+/g, ' ');
  if (!clean || clean.length > 240) return null;
  return { code, message: clean };
}

@Injectable({ providedIn: 'root' })
export class MatchesApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);
  private options() {
    return {
      context: new HttpContext().set(PROTECTED, true),
      timeout: 30000,
      cache: 'no-store' as const,
    };
  }
  private publicOptions() {
    return {
      context: new HttpContext().set(PROTECTED, false),
      timeout: 30000,
      cache: 'no-store' as const,
    };
  }
  private params(query: MatchQuery) {
    return {
      page: query.page ?? 1,
      limit: query.limit ?? 50,
      ...(query.participant ? { participant: query.participant } : {}),
      ...(query.round ? { round: query.round } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.phase ? { phase: query.phase } : {}),
      ...(query.group ? { group: query.group } : {}),
    };
  }
  private path(id: string) {
    return `${this.base}/matches/${encodeURIComponent(id)}`;
  }
  bracket(tournamentId: string) {
    return firstValueFrom(
      this.http.get<Bracket>(
        `${this.base}/tournaments/${encodeURIComponent(tournamentId)}/bracket`,
        this.options(),
      ),
    );
  }
  matches(tournamentId: string, query: MatchQuery = {}) {
    return firstValueFrom(
      this.http.get<MatchesPage>(
        `${this.base}/tournaments/${encodeURIComponent(tournamentId)}/matches`,
        { ...this.options(), params: this.params(query) },
      ),
    );
  }
  spectatorBracket(code: string) {
    return firstValueFrom(
      this.http.get<Bracket>(
        `${this.base}/tournaments/spectate/${encodeURIComponent(code)}/bracket`,
        this.publicOptions(),
      ),
    );
  }
  spectatorMatches(code: string, query: MatchQuery = {}) {
    return firstValueFrom(
      this.http.get<MatchesPage>(
        `${this.base}/tournaments/spectate/${encodeURIComponent(code)}/matches`,
        { ...this.publicOptions(), params: this.params(query) },
      ),
    );
  }
  detail(id: string) {
    return firstValueFrom(this.http.get<MatchDetail>(this.path(id), this.options()));
  }
  evidence(id: string) {
    return firstValueFrom(
      this.http.get<MatchEvidence>(`${this.path(id)}/evidence`, this.options()),
    );
  }
  audit(id: string, page = 1) {
    return firstValueFrom(
      this.http.get<MatchAuditPage>(`${this.path(id)}/audit`, {
        ...this.options(),
        params: { page, limit: 20 },
      }),
    );
  }
  report(id: string, score: { homeScore: number; awayScore: number }, image: File) {
    const body = new FormData();
    body.append('homeScore', String(score.homeScore));
    body.append('awayScore', String(score.awayScore));
    body.append('evidence', image, image.name);
    return firstValueFrom(
      this.http.post<ReportResult>(`${this.path(id)}/report`, body, this.options()),
    );
  }
  updateReport(
    id: string,
    input: { version: number; homeScore: number; awayScore: number },
    image: File,
  ) {
    const body = new FormData();
    body.append('version', String(input.version));
    body.append('homeScore', String(input.homeScore));
    body.append('awayScore', String(input.awayScore));
    body.append('evidence', image, image.name);
    return firstValueFrom(
      this.http.patch<ReportResult>(`${this.path(id)}/report`, body, this.options()),
    );
  }
  confirm(id: string, version: number) {
    return firstValueFrom(
      this.http.post<ConfirmedResult>(`${this.path(id)}/confirm`, { version }, this.options()),
    );
  }
  dispute(id: string, version: number, reason: string) {
    return firstValueFrom(
      this.http.post<{ id: string }>(
        `${this.path(id)}/dispute`,
        { version, reason },
        this.options(),
      ),
    );
  }
  resolve(id: string, homeScore: number, awayScore: number) {
    return firstValueFrom(
      this.http.post<ConfirmedResult>(
        `${this.path(id)}/resolve`,
        { homeScore, awayScore },
        this.options(),
      ),
    );
  }
  result(id: string, homeScore: number, awayScore: number) {
    return firstValueFrom(
      this.http.put<ConfirmedResult>(
        `${this.path(id)}/result`,
        { homeScore, awayScore },
        this.options(),
      ),
    );
  }
  delegate(id: string, publicId: string) {
    return firstValueFrom(
      this.http.post<DelegationResult>(`${this.path(id)}/delegation`, { publicId }, this.options()),
    );
  }
}
