import type { TournamentView } from '../../core/api/types.gen';
export const validTournamentCode = (code: string) => /^[A-Za-z0-9_-]{32}$/.test(code);
export const statusLabel = (status: TournamentView['status']) =>
  ({
    draft: 'Borrador',
    open: 'Abierto',
    in_progress: 'En curso',
    finished: 'Finalizado',
    cancelled: 'Cancelado',
  })[status];
export const formatLabel = (format: TournamentView['format']) =>
  format
    ? { league: 'Liga', knockout: 'Eliminación directa', groups: 'Grupos + eliminación' }[format]
    : 'Formato pendiente';
