import { Injectable, inject } from '@angular/core';
import {
  HttpClient,
  HttpContext,
  HttpContextToken,
  HttpErrorResponse,
  HttpInterceptorFn,
} from '@angular/common/http';
import { catchError, firstValueFrom, from, map, switchMap, throwError } from 'rxjs';
import { API_BASE_URL } from './api-base-url';
import { Session } from '../session/session';
import type {
  AcceptedRequest,
  Avatar,
  ActionTokenRequestWritable,
  ChangePasswordRequestWritable,
  EmailChangeRequestWritable,
  EmailRequest,
  NumericOwnProfile,
  NumericPublicProfile,
  RegisterRequestWritable,
  ResetPasswordRequestWritable,
  UpdateProfileRequest,
  NumericUsersPage,
} from './types.gen';

export const PROTECTED = new HttpContextToken(() => false);
export const OPTIONAL_AUTH = new HttpContextToken(() => false);
export const identityInterceptor: HttpInterceptorFn = (req, next) => {
  const base = inject(API_BASE_URL);
  if (!(req.url === base || req.url.startsWith(`${base}/`))) return next(req);
  const session = inject(Session);
  const revision = session.revision();
  return from(
    (async () => {
      let token = '';
      if (req.context.get(PROTECTED)) {
        token = await session.token();
      } else if (req.context.get(OPTIONAL_AUTH)) {
        try {
          token = await session.token();
        } catch {
          token = '';
        }
      }
      const csrf = ['GET', 'HEAD', 'OPTIONS'].includes(req.method) ? '' : await session.proof();
      const effectiveRevision =
        !token && req.context.get(OPTIONAL_AUTH) ? session.revision() : revision;
      if (effectiveRevision !== session.revision()) throw new Error('SESSION_CHANGED');
      return {
        request: req.clone({
          withCredentials: true,
          setHeaders: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
          },
        }),
        revision: effectiveRevision,
      };
    })(),
  ).pipe(
    switchMap(({ request, revision }) =>
      next(request).pipe(
        map((event) => {
          if (req.context.get(PROTECTED) && revision !== session.revision())
            throw new Error('SESSION_CHANGED');
          return event;
        }),
      ),
    ),
    catchError((error: unknown) => {
      // An old request must not invalidate a newly authenticated account.
      if (revision === session.revision()) {
        if (error instanceof HttpErrorResponse && error.status === 403) {
          const code = extractApiCode(error);
          if (code === 'CSRF_INVALID' || code === 'ORIGIN_NOT_ALLOWED') {
            session.forgetProof();
          } else if (code === 'ACCOUNT_SUSPENDED') {
            const moderation = extractAccountModeration(error);
            session.suspended(
              moderation
                ? formatAccountModerationMessage(moderation)
                : 'Tu cuenta está suspendida temporalmente.',
            );
            return throwError(() => error);
          }
        }
        if (req.context.get(PROTECTED)) session.failed(error);
      }
      return throwError(() => error);
    }),
  );
};

export interface AccountModerationDetails {
  code: 'ACCOUNT_RESTRICTED' | 'ACCOUNT_SUSPENDED';
  expiresAt: string | null;
  supportContact: string | null;
  message: string;
}

export function extractApiCode(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) return '';
  const body = error.error as { error?: { code?: unknown } } | null | undefined;
  return typeof body?.error?.code === 'string' ? body.error.code.trim() : '';
}

export function extractAccountModeration(error: unknown): AccountModerationDetails | null {
  if (!(error instanceof HttpErrorResponse)) return null;
  const body = error.error as
    | {
        error?: { code?: unknown; message?: unknown; details?: unknown };
      }
    | null
    | undefined;
  const code = typeof body?.error?.code === 'string' ? body.error.code.trim() : '';
  if (code !== 'ACCOUNT_RESTRICTED' && code !== 'ACCOUNT_SUSPENDED') return null;
  const message = typeof body?.error?.message === 'string' ? body.error.message.trim() : '';
  const details = Array.isArray(body?.error?.details) ? body.error.details : [];
  let expiresAt: string | null = null;
  let supportContact: string | null = null;
  for (const entry of details) {
    if (entry && typeof entry === 'object') {
      const rec = entry as Record<string, unknown>;
      if (typeof rec['expiresAt'] === 'string' && rec['expiresAt'].trim()) {
        expiresAt = rec['expiresAt'].trim();
      }
      if (typeof rec['supportContact'] === 'string' && rec['supportContact'].trim()) {
        supportContact = rec['supportContact'].trim();
      }
    }
  }
  return { code, expiresAt, supportContact, message };
}

export function formatModerationUntil(iso: string | null | undefined): string {
  if (!iso) return '';
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return '';
  return new Intl.DateTimeFormat('es', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(parsed));
}

export function formatAccountModerationMessage(details: AccountModerationDetails): string {
  const until = formatModerationUntil(details.expiresAt);
  const base =
    details.code === 'ACCOUNT_SUSPENDED'
      ? until
        ? `Tu cuenta está suspendida temporalmente hasta el ${until}.`
        : 'Tu cuenta está suspendida temporalmente.'
      : until
        ? `Tu cuenta tiene restricciones temporales hasta el ${until}. Puedes seguir completando tus torneos y partidos actuales.`
        : 'Tu cuenta tiene restricciones temporales. Puedes seguir completando tus torneos y partidos actuales.';
  return details.supportContact ? `${base} Contacto de soporte: ${details.supportContact}.` : base;
}

export function identityError(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) return 'Inicia sesión para continuar.';
  const moderation = extractAccountModeration(error);
  if (moderation) return formatAccountModerationMessage(moderation);
  if (extractApiCode(error) === 'TARGET_USER_RESTRICTED') {
    return 'Este usuario tiene una restricción temporal y no puede participar en esta acción ahora.';
  }
  if (error.status === 0) return 'No se pudo conectar. Comprueba tu conexión.';
  if (error.status === 429) return 'Demasiados intentos. Inténtalo más tarde.';
  if (error.status === 401) return 'No se pudo autenticar la solicitud.';
  if (error.status === 403) return 'La solicitud no es válida. Vuelve a intentarlo.';
  if (error.status === 413) return 'La foto supera los 5 MiB.';
  if (error.status === 415) return 'Selecciona una imagen JPG, PNG o WebP.';
  if (error.status === 404) return 'No se encontró el perfil.';
  if (error.status === 409) return 'El usuario no está disponible.';
  if (error.status === 400) return 'Enlace vencido o no válido.';
  if (error.status === 422) return 'Revisa los datos del formulario.';
  return 'El servicio no está disponible. Inténtalo más tarde.';
}

export const MAIL_ACCEPTED =
  'Si corresponde, recibirás un correo. La recepción no está garantizada.';

@Injectable({ providedIn: 'root' })
export class IdentityApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);
  private options(protectedRequest = false, optionalAuth = false) {
    return {
      context: new HttpContext().set(PROTECTED, protectedRequest).set(OPTIONAL_AUTH, optionalAuth),
      timeout: 15000,
      cache: 'no-store' as const,
      headers: { Accept: 'application/vnd.fcmatch.identity.v2+json' },
    };
  }
  register(body: RegisterRequestWritable) {
    return firstValueFrom(
      this.http.post<AcceptedRequest>(`${this.base}/auth/register`, body, this.options()),
    );
  }
  resend(body: EmailRequest) {
    return firstValueFrom(
      this.http.post<AcceptedRequest>(
        `${this.base}/auth/resend-verification`,
        body,
        this.options(),
      ),
    );
  }
  forgot(body: EmailRequest) {
    return firstValueFrom(
      this.http.post<AcceptedRequest>(`${this.base}/auth/forgot-password`, body, this.options()),
    );
  }
  verify(body: ActionTokenRequestWritable) {
    return firstValueFrom(
      this.http.post<void>(`${this.base}/auth/verify-email`, body, this.options()),
    );
  }
  reset(body: ResetPasswordRequestWritable) {
    return firstValueFrom(
      this.http.post<void>(`${this.base}/auth/reset-password`, body, this.options()),
    );
  }
  changePassword(body: ChangePasswordRequestWritable) {
    return firstValueFrom(
      this.http.post<void>(`${this.base}/auth/change-password`, body, this.options(true)),
    );
  }
  own() {
    return firstValueFrom(
      this.http.get<NumericOwnProfile>(`${this.base}/users/me`, this.options(true)),
    );
  }
  patch(body: UpdateProfileRequest) {
    return firstValueFrom(
      this.http.patch<NumericOwnProfile>(`${this.base}/users/me`, body, this.options(true)),
    );
  }
  publicProfile(id: string) {
    return firstValueFrom(
      this.http.get<NumericPublicProfile>(
        `${this.base}/users/${encodeURIComponent(id)}`,
        this.options(false, true),
      ),
    );
  }
  search(query: string, cursor?: string, limit?: number) {
    return firstValueFrom(
      this.http.get<NumericUsersPage>(`${this.base}/users`, {
        ...this.options(true),
        params: {
          query,
          ...(cursor ? { cursor } : {}),
          ...(limit ? { limit: String(limit) } : {}),
        },
      }),
    );
  }
  avatar(file: File, crop?: string) {
    const body = new FormData();
    body.append('file', file);
    if (crop) body.append('crop', crop);
    return firstValueFrom(
      this.http.put<Avatar>(`${this.base}/users/me/avatar`, body, this.options(true)),
    );
  }
  removeAvatar() {
    return firstValueFrom(
      this.http.delete<void>(`${this.base}/users/me/avatar`, this.options(true)),
    );
  }
  requestEmail(body: EmailChangeRequestWritable) {
    return firstValueFrom(
      this.http.post<AcceptedRequest>(
        `${this.base}/users/me/email-change`,
        body,
        this.options(true),
      ),
    );
  }
  confirmEmail(body: ActionTokenRequestWritable) {
    return firstValueFrom(
      this.http.post<NumericOwnProfile>(
        `${this.base}/users/me/email-change/confirm`,
        body,
        this.options(true),
      ),
    );
  }
}
