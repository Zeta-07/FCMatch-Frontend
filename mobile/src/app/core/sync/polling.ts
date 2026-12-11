import { HttpErrorResponse } from '@angular/common/http';

export interface PollOutcome {
  ok: boolean;
  retryAfterMs?: number;
  fatal?: boolean;
}

export type PollTask = (isCurrent: () => boolean) => Promise<PollOutcome | void>;

export interface PollingOptions {
  intervalMs: number;
  task: PollTask;
  immediate?: boolean;
  maxBackoffMs?: number;
}

function retryAfter(error: HttpErrorResponse): number | undefined {
  const header = Number(error.headers?.get('Retry-After'));
  if (Number.isFinite(header) && header > 0) return header * 1000;
  const body = error.error;
  if (!body || typeof body !== 'object') return undefined;
  const details = (body as { error?: { details?: unknown } }).error?.details;
  if (!Array.isArray(details)) return undefined;
  for (const detail of details) {
    if (!detail || typeof detail !== 'object') continue;
    const value = Number((detail as { retryAfter?: unknown }).retryAfter);
    if (Number.isFinite(value) && value > 0) return value * 1000;
  }
  return undefined;
}

/** Traduce un fallo HTTP del sondeo a un outcome con backoff o parada. */
export function pollErrorOutcome(error: unknown): PollOutcome {
  if (!(error instanceof HttpErrorResponse)) return { ok: false };
  if (error.status === 401 || error.status === 403 || error.status === 404)
    return { ok: false, fatal: true };
  if (error.status === 429) return { ok: false, retryAfterMs: retryAfter(error) };
  return { ok: false };
}

/**
 * Temporizador único para refrescos silenciosos. No usa dependencias:
 * - evita solapamientos y respuestas de una generación anterior;
 * - suspende en segundo plano y reanuda con refresco inmediato;
 * - aplica backoff progresivo ante errores y 429;
 * - se detiene de forma definitiva y retira sus listeners.
 */
export class PollingSession {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private active = false;
  private paused = false;
  private running = false;
  private failures = 0;
  private generation = 0;

  constructor(private readonly options: PollingOptions) {
    if (!Number.isFinite(options.intervalMs) || options.intervalMs < 1000)
      throw new Error('El intervalo de sondeo debe ser de al menos 1000 ms.');
  }

  start(): void {
    if (this.active) return;
    this.active = true;
    // Si la aplicación arranca en segundo plano, no se programa ningún ciclo
    // hasta que vuelva a ser visible.
    this.paused = typeof document !== 'undefined' && document.visibilityState === 'hidden';
    this.failures = 0;
    this.generation += 1;
    this.attach();
    if (this.paused) return;
    if (this.options.immediate) this.refreshNow();
    else this.schedule(this.options.intervalMs);
  }

  stop(): void {
    if (!this.active) return;
    this.active = false;
    this.paused = false;
    this.generation += 1;
    this.clear();
    this.detach();
  }

  /** Refresco inmediato, usado al recuperar foco/visibilidad o tras una acción. */
  refreshNow(): void {
    if (!this.active || this.paused || this.running) return;
    this.generation += 1;
    this.clear();
    void this.tick(this.generation);
  }

  get isActive(): boolean {
    return this.active && !this.paused;
  }

  private schedule(delayMs: number): void {
    this.clear();
    if (!this.active || this.paused) return;
    const delay = Math.max(1000, delayMs);
    const generation = this.generation;
    this.timer = setTimeout(() => {
      if (generation === this.generation) void this.tick(generation);
    }, delay);
  }

  private clear(): void {
    if (this.timer !== undefined) {
      clearTimeout(this.timer);
      this.timer = undefined;
    }
  }

  private async tick(generation: number): Promise<void> {
    if (!this.active || this.paused || this.running) return;
    this.running = true;
    let outcome: PollOutcome | void;
    try {
      outcome = await this.options.task(
        () => this.active && !this.paused && generation === this.generation,
      );
    } catch (error) {
      outcome = pollErrorOutcome(error);
    } finally {
      this.running = false;
    }
    if (!this.active || this.paused || generation !== this.generation) return;
    if (outcome && outcome.ok === false) {
      if (outcome.fatal) {
        this.stop();
        return;
      }
      this.failures += 1;
      const base = Math.min(
        this.options.maxBackoffMs ?? 300_000,
        this.options.intervalMs * 2 ** Math.min(this.failures, 5),
      );
      const retry = outcome.retryAfterMs ?? 0;
      const jitter = Math.round(Math.max(base, retry) * Math.random() * 0.1);
      this.schedule(Math.max(base, retry) + jitter);
      return;
    }
    this.failures = 0;
    this.schedule(this.options.intervalMs);
  }

  private readonly onVisibility = (): void => {
    if (typeof document === 'undefined') return;
    if (document.visibilityState === 'hidden') this.suspend();
    else this.resume();
  };

  private readonly onFocus = (): void => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    this.refreshNow();
  };

  private attach(): void {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('focus', this.onFocus);
    window.addEventListener('pageshow', this.onFocus);
  }

  private detach(): void {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('focus', this.onFocus);
    window.removeEventListener('pageshow', this.onFocus);
  }

  private suspend(): void {
    if (!this.active || this.paused) return;
    this.paused = true;
    this.generation += 1;
    this.clear();
  }

  private resume(): void {
    if (!this.active || !this.paused) return;
    this.paused = false;
    this.refreshNow();
  }
}
