# Sincronización automática controlada — 07/12/2026

## Alcance

Se implementó el refresco automático entre usuarios en Web Cliente y app móvil
reutilizando la arquitectura existente: sin WebSocket, SSE, sondeo global ni
dependencias nuevas. No se modificó el Backend, las reglas competitivas ni el
diseño aprobado.

## Implementación

- `mobile/src/app/core/sync/polling.ts` (canónico; distribuido a Web por
  `scripts/sync-tournaments.mjs`): sesión de sondeo con un único temporizador,
  sin peticiones simultáneas, generaciones para descartar respuestas obsoletas,
  pausa en segundo plano, reanudación con refresco inmediato, `refreshNow()`
  para foco/visibilidad y acciones propias, parada sin listeners y espera
  progresiva con jitter (máximo 5 min). Los errores 401/403/404 detienen el
  sondeo; 429 respeta `Retry-After` cuando el Backend lo envía.
- `core/tournaments/tournaments-store.ts`: vuelos compartidos para lista y
  torneo, modo silencioso (`silent`) y propagación opcional del error para el
  poller (`throwOnError`). El torneo deja de pedir `/schedule`; las vistas
  autenticadas no lo consumían.
- `core/notifications/notifications.ts`: contador cada 30 s y `pollInbox()`
  cada 15 s. La bandeja conserva filtro, páginas ya cargadas y scroll; combina
  por identificador cuando hay más de una página.
- Páginas de Web y móvil: detalle de partido (10 s), torneo (15 s),
  notificaciones (15 s) y lista (30 s) inician y detienen su poller con el
  ciclo de vida de la vista. Al entrar en un partido se actualiza su detalle y
  el torneo cacheado.
- Formularios de reporte, edición y disputa: si el partido cambia mientras se
  edita, se muestra un aviso y se bloquea el envío sin tocar marcador, motivo
  ni captura. Al cerrar el formulario el aviso se limpia.

## Frecuencias definitivas

| Vista | Intervalo | Consultas por ciclo |
|---|---:|---|
| Detalle de partido | 10 s | 1 |
| Detalle de torneo | 15 s | 5 (detalle, miembros, partidos, cuadro, tabla/grupos) |
| Bandeja de notificaciones | 15 s | 3 (lista, contador, comprobación de leídas) |
| Contador de notificaciones | 30 s | 1 |
| Mis torneos | 30 s | 1 página (hasta 10 si hay más de 50) |

## Límites del Backend

- Límite global: 120 peticiones/minuto por IP (`src/app.ts`).
- Mutaciones de reporte: 30 por ventana (`modules/matches/routes/matches.ts`).
- Peor caso de un usuario en el detalle de torneo: ~20 req/min + 2 del
  contador. Bandeja: ~12 + 2. Muy por debajo de 120; con dos vistas abiertas
  sigue siendo holgado. No se recibió ningún HTTP 429 durante las pruebas.

## Verificación real (tres sesiones)

Web: `demo.organizador@fcmatch.demo`. Móvil: `demo.volante@fcmatch.demo` y
`demo.defensa@fcmatch.demo`. Bases y seeds sin reiniciar.

1. **Reporte y conflicto.** El móvil abrió el reporte con 2-2 y captura; la Web
   reportó 1-0. A los 11 s el móvil mostró el aviso de conflicto, conservó 2-2
   y la captura, y bloqueó el envío.
2. **Confirmación.** El móvil recibió «Reportado» sin recargar y confirmó. La
   Web pasó a «Confirmado» sin recargar y el contador del torneo se actualizó
   solo de 13/16 a 14/17 (el cuadro generó la final).
3. **Edición.** El móvil editó el reporte a 3-0; la Web recibió el marcador a
   los 12 s sin recargar.
4. **Disputa y resolución.** `demo.defensa` disputó; la Web recibió «En
   disputa» a los 8 s, resolvió con 3-0 y el móvil recibió «Confirmado» sin
   recargar.
5. **Notificaciones.** Con la bandeja Web abierta, un reporte desde el móvil
   apareció solo a los 13 s y el contador subió de 257 a 258 en el mismo ciclo
   de 30 s. Sin recargar ni enfocar manualmente.
6. **Suspensión.** Con la aplicación marcada como oculta, el detalle de partido
   no hizo peticiones durante 25 s; al volver a visible refrescó de inmediato.
   En 32 s posteriores hizo 3-4 peticiones, sin temporizadores duplicados.

Datos demo afectados por la verificación (no se reiniciaron seeds):
`51f257ac-4144-46c6-819b-b0868c0e3b8b` quedó confirmado 1-0 y generó la final
del torneo «B2 · grupos automático»; `febd2023-3de4-4047-bc9b-1ea5198955e3`
quedó confirmado 3-0 tras la disputa resuelta en «Demo · Grupos sorteo B1».

## Controles ejecutados

- `npx playwright test e2e/polling.spec.ts`: 6/6 en Web y 6/6 en móvil.
- `npm run lint`, `prettier --check`, `tsc --noEmit`, builds de Web y móvil.
- `node scripts/sync-tournaments.mjs --check` y `node scripts/sync-design.mjs`.
- La batería integral de regresión sigue reservada para B5.

## Pendiente

- Revisión del propietario. Sin publicar, sin fusionar ramas y sin avanzar a B5.
- El sondeo se apoya en los endpoints actuales; si el Backend incorpora
  consultas más pequeñas (por ejemplo, solo estado/versión del partido), se
  pueden reducir las 5 peticiones del torneo sin cambiar la interfaz.
