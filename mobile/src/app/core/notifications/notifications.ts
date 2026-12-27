import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { Session } from '../session/session';
import { InvitationsApi } from '../social/invitations-api';
import { NotificationsApi, type NotificationFilter } from './notifications-api';
import type { Notification } from '../api/types.gen';
import { PollingSession } from '../sync/polling';

export function notificationLabel(type: Notification['type']): string {
  const labels: Record<Notification['type'], string> = {
    match_created: 'Tienes un nuevo partido',
    result_reported: 'Hay un resultado reportado',
    result_confirmed: 'Se confirmó un resultado',
    match_disputed: 'Un partido requiere revisión',
    round_started: 'Comenzó una nueva jornada',
    phase_started: 'Comenzó una nueva fase',
    participation_ended: 'Cambió la participación en un torneo',
    participation_expelled: 'Expulsión en un torneo',
    participation_withdrawn: 'Retirada de un participante',
    participation_disqualified: 'Descalificación en un torneo',
    friend_request: 'Tienes una solicitud de amistad',
    friend_request_accepted: 'Aceptaron tu solicitud de amistad',
    tournament_invitation: 'Tienes una invitación a un torneo',
    tournament_invitation_accepted: 'Aceptaron tu invitación a un torneo',
    account_restricted: 'Restricción temporal en tu cuenta',
    account_restriction_lifted: 'Se levantó una restricción en tu cuenta',
    content_moderated: 'Moderación aplicada en un contenido',
  };
  return labels[type] ?? 'Nueva notificación';
}

export function isRemovalNotification(type: Notification['type']): boolean {
  return (
    type === 'participation_ended' ||
    type === 'participation_expelled' ||
    type === 'participation_withdrawn' ||
    type === 'participation_disqualified'
  );
}

function notificationError(error: unknown) {
  if (!(error instanceof HttpErrorResponse))
    return 'Inicia sesión para consultar tus notificaciones.';
  if (error.status === 0)
    return 'No se pudo conectar. Comprueba tu conexión y vuelve a intentarlo.';
  if (error.status === 401) return 'Tu sesión ha terminado. Inicia sesión de nuevo.';
  if (error.status === 404) return 'La notificación ya no está disponible. Actualiza la bandeja.';
  if (error.status === 429) return 'Demasiadas solicitudes. Inténtalo más tarde.';
  if (error.status === 400 || error.status === 422)
    return 'La página ha caducado. Actualiza la bandeja para continuar.';
  return 'No se pudieron actualizar las notificaciones. Vuelve a intentarlo.';
}

@Injectable({ providedIn: 'root' })
export class Notifications {
  private readonly api = inject(NotificationsApi);
  private readonly invitationsApi = inject(InvitationsApi);
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly epoch = signal(-1);
  private generation = 0;
  private readonly rows = signal<Notification[]>([]);
  private readonly countValue = signal(0);
  private readonly countKnown = signal(false);
  private readonly readAvailable = signal(false);
  private countFlight: Promise<void> | undefined;
  private countSequence = 0;
  private pagesLoaded = 0;
  private readonly countPoller = new PollingSession({
    intervalMs: 30_000,
    task: async () => {
      if (!this.session.authenticated()) return;
      await this.refreshCount();
    },
  });
  private readonly current = computed(
    () => this.session.authenticated() && this.epoch() === this.session.revision(),
  );
  readonly items = computed(() => (this.current() ? this.rows() : []));
  readonly unreadCount = computed(() => (this.current() ? this.countValue() : 0));
  readonly countReady = computed(() => this.current() && this.countKnown());
  readonly canDeleteRead = computed(() => this.current() && this.readAvailable());
  readonly countLabel = computed(() =>
    this.countReady()
      ? `Avisos, ${this.unreadCount()} no leídos`
      : 'Avisos, contador no disponible',
  );
  readonly loading = signal(false);
  readonly loadingMore = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly message = signal('');
  readonly filter = signal<NotificationFilter>('all');
  readonly nextCursor = signal<string | null>(null);

  constructor() {
    effect(() => {
      this.session.revision();
      const authenticated = this.session.authenticated();
      untracked(() => {
        this.synchronize();
        if (authenticated) {
          this.countPoller.start();
          void this.refreshCount();
        } else {
          this.countPoller.stop();
        }
      });
    });
  }

  private synchronize() {
    const revision = this.session.revision();
    if (this.epoch() === revision) return;
    this.epoch.set(revision);
    this.generation++;
    this.countSequence++;
    this.countFlight = undefined;
    this.rows.set([]);
    this.countValue.set(0);
    this.countKnown.set(false);
    this.readAvailable.set(false);
    this.nextCursor.set(null);
    this.filter.set('all');
    this.pagesLoaded = 0;
    this.error.set('');
    this.message.set('');
    this.loading.set(false);
    this.loadingMore.set(false);
    this.busy.set(false);
  }

  private valid(revision: number, generation = this.generation) {
    return (
      this.session.authenticated() &&
      revision === this.session.revision() &&
      generation === this.generation
    );
  }

  async refreshCount() {
    this.synchronize();
    if (!this.session.authenticated()) return;
    if (this.countFlight) return this.countFlight;
    const revision = this.session.revision();
    const sequence = ++this.countSequence;
    this.countFlight = this.api
      .count()
      .then((result) => {
        if (this.valid(revision) && sequence === this.countSequence) {
          this.countValue.set(result.unreadCount);
          this.countKnown.set(true);
        }
      })
      .catch(() => {
        if (this.valid(revision) && sequence === this.countSequence) this.countKnown.set(false);
      })
      .finally(() => {
        if (sequence === this.countSequence) this.countFlight = undefined;
      });
    return this.countFlight;
  }

  async refresh() {
    this.synchronize();
    if (!this.session.authenticated() || this.busy()) return;
    const revision = this.session.revision();
    const generation = ++this.generation;
    this.loading.set(true);
    this.loadingMore.set(false);
    this.error.set('');
    this.nextCursor.set(null);
    this.readAvailable.set(false);
    try {
      const [page, , readPage] = await Promise.all([
        this.api.list(this.filter()),
        this.refreshCount(),
        this.api.list('read', undefined, 1).catch(() => null),
      ]);
      if (!this.valid(revision, generation)) return;
      this.rows.set(page.items);
      this.nextCursor.set(page.nextCursor);
      this.readAvailable.set(Boolean(readPage?.items.length));
      this.pagesLoaded = 1;
    } catch (error) {
      if (this.valid(revision, generation)) this.error.set(notificationError(error));
    } finally {
      if (this.valid(revision, generation)) this.loading.set(false);
    }
  }

  async setFilter(filter: NotificationFilter) {
    if (!['all', 'unread', 'read'].includes(filter) || this.busy()) return;
    this.filter.set(filter);
    this.rows.set([]);
    this.message.set('');
    await this.refresh();
  }

  /**
   * Refresco silencioso de la bandeja visible: conserva filtro, páginas ya
   * cargadas y scroll. Solo la primera página se sustituye cuando el usuario
   * no ha paginado; con más páginas se combinan por identificador.
   */
  async pollInbox(): Promise<void> {
    this.synchronize();
    if (!this.session.authenticated() || this.busy() || this.loading() || this.loadingMore())
      return;
    const revision = this.session.revision();
    const generation = this.generation;
    const [page, , readPage] = await Promise.all([
      this.api.list(this.filter()),
      this.refreshCount(),
      this.api.list('read', undefined, 1).catch(() => null),
    ]);
    if (!this.valid(revision, generation)) return;
    const existing = this.rows();
    if (this.pagesLoaded <= 1) {
      this.rows.set(page.items);
      this.nextCursor.set(page.nextCursor);
      if (page.items.length) this.pagesLoaded = 1;
    } else {
      const fresh = new Map(page.items.map((item) => [item.id, item]));
      const existingIds = new Set(existing.map((item) => item.id));
      const merged = existing.map((item) => fresh.get(item.id) ?? item);
      const added = page.items.filter((item) => !existingIds.has(item.id));
      this.rows.set([...added, ...merged]);
    }
    this.readAvailable.set(Boolean(readPage?.items.length));
  }

  async loadMore() {
    const cursor = this.nextCursor();
    if (!cursor || this.loading() || this.loadingMore() || this.busy()) return;
    const revision = this.session.revision();
    const generation = this.generation;
    this.loadingMore.set(true);
    this.error.set('');
    try {
      const page = await this.api.list(this.filter(), cursor);
      if (!this.valid(revision, generation)) return;
      const ids = new Set(this.rows().map((item) => item.id));
      this.rows.update((rows) => [...rows, ...page.items.filter((item) => !ids.has(item.id))]);
      this.nextCursor.set(page.nextCursor);
      this.pagesLoaded += 1;
    } catch (error) {
      if (this.valid(revision, generation)) this.error.set(notificationError(error));
    } finally {
      if (this.valid(revision, generation)) this.loadingMore.set(false);
    }
  }

  private async mutate(work: () => Promise<unknown>, success: string) {
    if (!this.session.authenticated() || this.busy() || this.loading() || this.loadingMore())
      return false;
    const revision = this.session.revision();
    const generation = ++this.generation;
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    try {
      await work();
      if (!this.valid(revision, generation)) return false;
      // Read back persisted state; do not infer global counters from a partial page.
      this.countSequence++;
      this.countFlight = undefined;
      this.rows.set([]);
      this.nextCursor.set(null);
      this.readAvailable.set(false);
      const [page, , readPage] = await Promise.all([
        this.api.list(this.filter()),
        this.refreshCount(),
        this.api.list('read', undefined, 1).catch(() => null),
      ]);
      if (!this.valid(revision, generation)) return false;
      this.rows.set(page.items);
      this.nextCursor.set(page.nextCursor);
      this.readAvailable.set(Boolean(readPage?.items.length));
      this.pagesLoaded = 1;
      this.message.set(success);
      return true;
    } catch (error) {
      if (this.valid(revision, generation)) this.error.set(notificationError(error));
      return false;
    } finally {
      if (this.valid(revision, generation)) this.busy.set(false);
    }
  }

  async markRead(item: Notification) {
    await this.mutate(() => this.api.markRead(item.id), 'Notificación marcada como leída.');
  }
  async markAllRead() {
    await this.mutate(
      () => this.api.markAllRead(),
      'Se marcaron como leídas las notificaciones disponibles.',
    );
  }
  async deleteRead() {
    if (!this.canDeleteRead()) return;
    await this.mutate(() => this.api.deleteRead(), 'Se eliminaron las notificaciones leídas.');
  }
  async open(item: Notification): Promise<'removal' | undefined> {
    const revision = this.session.revision();
    if (!item.readAt && !(await this.mutate(() => this.api.markRead(item.id), ''))) return;
    if (!this.valid(revision)) return;
    if (isRemovalNotification(item.type)) return 'removal';
    // El destino es un identificador tipado, nunca una URL: el recurso protege
    // sus permisos al abrirse.
    const target = item.target;
    if (target.kind === 'match') {
      await this.router.navigate(['/partidos', target.id]);
      return;
    }
    if (target.kind === 'tournament') {
      await this.router.navigate(['/torneos', target.id], {
        queryParams: target.section === 'matches' ? { seccion: 'partidos' } : {},
      });
      return;
    }
    if (target.kind === 'friend_request') {
      await this.router.navigate(['/amigos'], {
        queryParams:
          item.type === 'friend_request_accepted'
            ? { vista: 'mis-amigos', detalle: target.id }
            : { vista: 'solicitudes', tipo: 'recibidas', detalle: target.id },
      });
      return;
    }
    if (target.kind === 'tournament_invitation') {
      if (item.type === 'tournament_invitation_accepted') {
        try {
          const invitation = await this.invitationsApi.getMyInvitation(target.id);
          if (!this.valid(revision)) return;
          if (invitation.tournamentId) {
            await this.router.navigate(['/torneos', invitation.tournamentId], {
              queryParams: { ver: 'jugadores' },
            });
            return;
          }
        } catch {
          if (!this.valid(revision)) return;
        }
      }
      await this.router.navigate(['/torneos'], {
        queryParams: { vista: 'invitaciones', detalle: target.id },
      });
      return;
    }
    if (target.kind === 'account') {
      await this.router.navigate(['/perfil']);
      return;
    }
    return undefined;
  }
}
