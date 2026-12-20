import {
  banOutline,
  closeCircleOutline,
  lockOpenOutline,
  personRemoveOutline,
} from 'ionicons/icons';
import type { ConfirmOptions } from '../proto/ui';

export function cancelRequestConfirm(username: string): ConfirmOptions {
  return {
    title: '¿Cancelar solicitud?',
    message: `Se cancelará tu solicitud a @${username}.`,
    confirmText: 'Cancelar solicitud',
    cancelText: 'Mantener',
    icon: closeCircleOutline,
    tone: 'warning',
  };
}

export function rejectRequestConfirm(username: string): ConfirmOptions {
  return {
    title: '¿Rechazar solicitud?',
    message: `Se cerrará la solicitud de @${username}.`,
    details: ['No se enviará aviso al remitente.'],
    confirmText: 'Rechazar',
    cancelText: 'Volver',
    icon: closeCircleOutline,
    tone: 'danger',
  };
}

export function removeFriendConfirm(username: string): ConfirmOptions {
  return {
    title: '¿Eliminar amistad?',
    message: `@${username} saldrá de Mis amigos. Las invitaciones y torneos no se modifican.`,
    details: ['No se enviará aviso al usuario.'],
    confirmText: 'Eliminar',
    cancelText: 'Volver',
    icon: personRemoveOutline,
    tone: 'danger',
  };
}

export function blockUserConfirm(username: string): ConfirmOptions {
  return {
    title: `¿Bloquear a @${username}?`,
    message:
      'No podrán verse ni encontrarse en búsquedas. Se elimina la amistad y las solicitudes o invitaciones pendientes.',
    details: ['Partidos y resultados existentes se conservan.', 'No se notificará al usuario.'],
    confirmText: 'Bloquear',
    cancelText: 'Volver',
    icon: banOutline,
    tone: 'danger',
  };
}

export function unblockUserConfirm(username: string): ConfirmOptions {
  return {
    title: `¿Desbloquear a @${username}?`,
    message: 'Saldrá de tu lista de bloqueados. No se restauran relaciones anteriores.',
    confirmText: 'Desbloquear',
    cancelText: 'Volver',
    icon: lockOpenOutline,
    tone: 'warning',
  };
}

export function rejectInvitationConfirm(tournamentName: string): ConfirmOptions {
  return {
    title: '¿Rechazar invitación?',
    message: `Se cerrará la invitación a «${tournamentName}».`,
    details: ['No se enviará aviso a la organización.'],
    confirmText: 'Rechazar',
    cancelText: 'Volver',
    icon: closeCircleOutline,
    tone: 'danger',
  };
}

export function revokeInvitationConfirm(username: string): ConfirmOptions {
  return {
    title: '¿Revocar invitación?',
    message: `La invitación pendiente de @${username} dejará de ser válida.`,
    details: ['No se enviará aviso al usuario.'],
    confirmText: 'Revocar invitación',
    cancelText: 'Volver',
    icon: closeCircleOutline,
    tone: 'danger',
  };
}
