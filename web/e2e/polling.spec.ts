import '@angular/compiler';
import { expect, test } from '@playwright/test';
import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { PollingSession, pollErrorOutcome } from '../src/app/core/sync/polling';

// Comportamiento del sondeo reutilizable: un único temporizador, sin
// solapamientos, con espera progresiva y parada ante errores de sesión.
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

test.describe('PollingSession', () => {
  test('rechaza intervalos por debajo de un segundo', () => {
    expect(() => new PollingSession({ intervalMs: 999, task: async () => {} })).toThrow();
  });

  test('traduce errores HTTP a espera progresiva o parada', () => {
    expect(pollErrorOutcome(new HttpErrorResponse({ status: 401 }))).toEqual({
      ok: false,
      fatal: true,
    });
    expect(pollErrorOutcome(new HttpErrorResponse({ status: 404 }))).toEqual({
      ok: false,
      fatal: true,
    });
    expect(pollErrorOutcome(new HttpErrorResponse({ status: 500 }))).toEqual({ ok: false });
    expect(pollErrorOutcome(new Error('red'))).toEqual({ ok: false });
    expect(
      pollErrorOutcome(
        new HttpErrorResponse({
          status: 429,
          headers: new HttpHeaders({ 'Retry-After': '2' }),
        }),
      ),
    ).toEqual({ ok: false, retryAfterMs: 2000 });
  });

  test('ejecuta un ciclo por intervalo y se detiene sin dejar temporizadores', async () => {
    let calls = 0;
    const session = new PollingSession({
      intervalMs: 1000,
      task: async () => {
        calls += 1;
      },
    });
    session.start();
    await sleep(1500);
    expect(calls).toBeGreaterThanOrEqual(1);
    await sleep(1200);
    expect(calls).toBeGreaterThanOrEqual(2);
    session.stop();
    const atStop = calls;
    await sleep(1300);
    expect(calls).toBe(atStop);
  });

  test('no solapa peticiones aunque la tarea tarde más que el intervalo', async () => {
    let calls = 0;
    let running = 0;
    let maximum = 0;
    const session = new PollingSession({
      intervalMs: 1000,
      task: async () => {
        calls += 1;
        running += 1;
        maximum = Math.max(maximum, running);
        await sleep(1500);
        running -= 1;
      },
    });
    session.start();
    await sleep(3400);
    session.stop();
    expect(maximum).toBe(1);
    expect(calls).toBe(1);
  });

  test('aplica espera progresiva ante un fallo de conexión', async () => {
    let calls = 0;
    const session = new PollingSession({
      intervalMs: 1000,
      task: async () => {
        calls += 1;
        return { ok: false };
      },
    });
    session.start();
    await sleep(2400);
    expect(calls).toBe(1);
    await sleep(1300);
    expect(calls).toBe(2);
    session.stop();
  });

  test('refreshNow adelanta el ciclo inmediatamente', async () => {
    let calls = 0;
    const session = new PollingSession({
      intervalMs: 5000,
      task: async () => {
        calls += 1;
      },
    });
    session.start();
    await sleep(200);
    expect(calls).toBe(0);
    session.refreshNow();
    await expect.poll(() => calls, { timeout: 1500 }).toBe(1);
    session.stop();
  });
});
