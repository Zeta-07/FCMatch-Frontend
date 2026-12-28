import { HttpErrorResponse } from '@angular/common/http';
import { extractAccountModeration, formatAccountModerationMessage } from '../api/identity-api';

export interface ParsedApiError {
  status: number;
  code: string;
  message: string;
}

export function extractApiError(error: unknown): ParsedApiError {
  if (!(error instanceof HttpErrorResponse)) {
    return { status: 0, code: '', message: '' };
  }
  const body = error.error as { error?: { code?: unknown; message?: unknown } } | null | undefined;
  const code = typeof body?.error?.code === 'string' ? body.error.code : '';
  const message = typeof body?.error?.message === 'string' ? body.error.message.trim() : '';
  return { status: error.status, code, message };
}

export function isProfileUnavailableError(error: unknown): boolean {
  const { status, code } = extractApiError(error);
  return (
    code === 'PROFILE_UNAVAILABLE' ||
    (status === 403 &&
      code !== 'CSRF_INVALID' &&
      code !== 'ORIGIN_NOT_ALLOWED' &&
      code !== 'ACCOUNT_RESTRICTED' &&
      code !== 'ACCOUNT_SUSPENDED') ||
    status === 404
  );
}

export function socialErrorMessage(error: unknown, fallback?: string): string {
  if (!(error instanceof HttpErrorResponse)) {
    if (error instanceof Error && error.message === 'SESSION_CHANGED') {
      return 'Tu sesión cambió. Vuelve a intentarlo.';
    }
    return fallback ?? 'Inicia sesión para continuar.';
  }
  const moderation = extractAccountModeration(error);
  if (moderation) return formatAccountModerationMessage(moderation);
  const { status, code, message } = extractApiError(error);
  if (status === 0) return 'No se pudo conectar. Comprueba tu conexión.';
  if (status === 401) return 'Tu sesión venció. Inicia sesión para continuar.';
  if (code === 'PROFILE_UNAVAILABLE') return 'Este perfil no está disponible.';
  if (code === 'TARGET_USER_RESTRICTED') {
    return (
      message ||
      'Este usuario tiene una restricción temporal y no puede participar en esta acción ahora.'
    );
  }
  if (code === 'REPORT_ALREADY_SUBMITTED') {
    return 'Ya denunciaste este contenido. Tu denuncia ya fue registrada.';
  }
  if (code === 'CONTENT_VERSION_CHANGED') {
    return 'El contenido cambió antes de enviar la denuncia. Actualiza y vuelve a intentarlo.';
  }
  if (code === 'INCOMING_FRIEND_REQUEST_EXISTS') {
    return 'Este jugador ya te envió una solicitud. Revísala en Solicitudes para responder.';
  }
  if (code === 'ALREADY_FRIENDS') return 'Ya son amigos.';
  if (code === 'FRIEND_REQUEST_PENDING') return 'Ya existe una solicitud pendiente.';
  if (code === 'BLOCKED_RELATIONSHIP') {
    return 'No es posible completar esta acción con este usuario.';
  }
  if (code === 'COOLDOWN_ACTIVE') {
    return message || 'Debes esperar antes de volver a enviar una invitación o solicitud.';
  }
  if (code === 'TOURNAMENT_FULL') {
    return (
      message || 'El torneo está lleno. La invitación sigue pendiente por si se libera un cupo.'
    );
  }
  if (code === 'INVITATION_TOURNAMENT_CLOSED') {
    return message || 'Las inscripciones del torneo ya no están abiertas.';
  }
  if (code === 'INVITATION_UNAVAILABLE') {
    return message || 'Esta invitación ya no está disponible.';
  }
  if (status === 429) {
    return message || 'Alcanzaste el límite temporal. Inténtalo más tarde.';
  }
  if (status === 404) return message || 'El recurso ya no está disponible.';
  if (status === 409) return message || 'El estado cambió. Actualiza la vista.';
  if (status === 422 || status === 400) return message || 'Revisa los datos e inténtalo de nuevo.';
  if (status === 403) return message || 'No tienes permiso para realizar esta acción.';
  return fallback ?? 'El servicio no está disponible. Inténtalo más tarde.';
}

export function formatCooldownLabel(cooldownUntil: string | null | undefined): string {
  if (!cooldownUntil) return 'Espera activa';
  const parsed = Date.parse(cooldownUntil);
  if (Number.isNaN(parsed)) return 'Espera activa';
  const date = new Date(parsed);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  const formatted = sameDay
    ? new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit' }).format(date)
    : new Intl.DateTimeFormat('es', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }).format(date);
  return sameDay ? `Disponible a las ${formatted}` : `Disponible el ${formatted}`;
}

export function formatLocalDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return '';
  return new Intl.DateTimeFormat('es', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(parsed));
}
