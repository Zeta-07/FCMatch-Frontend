# B5 — Validación integral de las fases 5, 6 y 7 (08/12/2026)

## Alcance y entornos

Validación de cierre de Backend, Web Cliente, app móvil y AdminWeb sin añadir
funcionalidades ni rediseñar pantallas. La base demo y la base personal no se
modificaron. Las pruebas destructivas usaron entornos aislados:

- PostgreSQL de pruebas `127.0.0.1:5546/fcmatch_phase4_test` para integración de
  Backend y aceptación de torneos.
- PostgreSQL `127.0.0.1:5544/fcmatch_phase2_test` para notificaciones reales.
- PostgreSQL `127.0.0.1:5433/fcmatch_test` para identidad real.
- SeaweedFS de pruebas `127.0.0.1:8333` con `fcmatch-test-avatars`.
- Los clústeres y el almacenamiento de pruebas se detuvieron al terminar.

## Resultados

| Área                                    | Controles                                                      | Resultado                 |
| --------------------------------------- | -------------------------------------------------------------- | ------------------------- |
| Backend unitario                        | 267 pruebas                                                    | **267/267**               |
| Backend integración real (PG, S3, SMTP) | 246 pruebas, 37 archivos                                       | **246/246**               |
| Backend calidad                         | lint, formato, typecheck, build, skills, API lint, audit       | **Verde**                 |
| OpenAPI y tipos                         | generación + paridad en los cuatro proyectos                   | **Idénticos**             |
| Web Cliente                             | `npm run check`: lint, formato, build y Playwright             | **202 pasan, 9 omitidas** |
| App móvil                               | `npm run check`: lint, formato, build y Playwright             | **195 pasan, 9 omitidas** |
| AdminWeb                                | `npm run check` con API simulada                               | **12/12**                 |
| Notificaciones reales                   | Web y móvil, API/PG reales                                     | **2/2 y 2/2**             |
| Identidad real                          | API/PG/SMTP/S3 reales                                          | **4/4 Web y 4/4 móvil**   |
| Torneos reales v2                       | API/PG reales, Web y móvil                                     | **1/1 y 1/1**             |
| Sincronización                          | `sync-design`, `sync-identity`, `sync-tournaments`, `sync-api` | **Verde**                 |
| Dependencias                            | `npm audit --audit-level=low` en los cuatro proyectos          | **0 vulnerabilidades**    |

La integración real de Backend cubre Liga, Grupos y Eliminación directa;
permisos y conflictos de interés; reportes, ediciones, confirmaciones,
disputas y resoluciones; retiros, expulsiones y descalificaciones; W.O. y byes;
notificaciones y privacidad; y evidencias S3 privadas con URL firmadas.

## Pruebas reales de navegador

- **Notificaciones:** se ejecutaron Web y móvil contra API/PostgreSQL reales.
  Se corrigió una expectativa obsoleta: una solicitud de amistad no navega a un
  partido; la app informa que el módulo aún no está disponible. Resultado:
  2/2 Web y 2/2 móvil.
- **Identidad:** **4/4 en Web y 4/4 en móvil**. El escenario largo se dividió en
  dos pruebas con fixture/proceso nuevos por escenario: registro → verificación →
  perfil → correo, y sesiones/contraseña después del cambio de correo. El segundo
  prepara un usuario ya verificado directamente en la base `_test` (hash Argon2id)
  y no repite el registro. No se modificaron ni debilitaron los límites del
  Backend; el `429` anterior era del arnés, no del producto.
- **Torneos v2:** `tournaments-v2-real.spec.ts` reutiliza el fixture real y los
  selectores v2. Liga de 8 con organizador participante: lista, publicación,
  inscripción por API, inicio desde la interfaz con confirmación, tabla, ambos
  temas y espectador. Resultado: **1/1 Web y 1/1 móvil**. La suite F4 anterior se
  conserva como `tournaments-real.legacy.ts` y no se ejecuta.

### Ajustes del arnés de aceptación

El fixture de torneos ahora compone también `MatchesService` y
`MatchesRepository` (sin almacenamiento de evidencias), necesario para que la UI
v2 lea partidos y cuadro. Al iniciar un torneo se generan filas inmutables de
auditoría y estado de liga; la limpieza del fixture las retira junto con
partidos, cruces, rondas y etapas en una sola transacción, desactivando los
triggers de inmutabilidad solo dentro de esa transacción sobre la base `_test`
aislada y restaurándolos antes del `COMMIT`. El escenario inscribe al organizador
como participante (8 en total) porque los endpoints de competición exigen
membresía activa.

## Pruebas heredadas retiradas

Se renombraron, sin borrar su contenido, a `*.legacy.ts`:

- `web/e2e/competition.spec.ts` → `competition.legacy.ts`
- `web/e2e/tournaments.spec.ts` → `tournaments.legacy.ts`
- `web/e2e/tournaments-real.spec.ts` → `tournaments-real.legacy.ts`

Las dos primeras también apuntaban a las páginas F4 retiradas. La cobertura
actual de la vista v2 está en `tournament-v2.spec.ts` (Web) y
`integrated-tournament.spec.ts` (móvil), ambas verdes, más la aceptación real
`tournaments-v2-real.spec.ts` en ambos clientes.

## CI y contratos

- Se restauró el job opt-in `tournaments-real` de
  `FCMatch-Frontend/.github/workflows/ci.yml` apuntando al spec v2, con matriz
  Web/móvil, PostgreSQL efímero y `.env.e2e` generado desde `.env.example` con
  `DATABASE_URL`/`TEST_DATABASE_URL` portables. Solo se ejecuta con
  `workflow_dispatch` y un `backend_ref` publicado; no sustituye por mocks.
- `sync-notifications` no se ejecuta en CI: los specs móviles difieren a
  propósito en selectores (`app-integrated-match-page`), por lo que forzar su
  copia rompería la suite móvil. Se documenta, no se cambia.
- `sync-tournaments.mjs` distribuye y verifica `tournaments-v2-real.spec.ts` en
  Web y móvil desde `client-tooling`; `sync-identity.mjs` mantiene la paridad del
  spec de identidad. Las suites heredadas no se distribuyen ni se ejecutan.
- La paridad de `types.gen.ts` entre Backend y los tres clientes se comprobó
  manualmente y es idéntica; no existe aún un script de CI que la vigile.
- Los workflows usan Node 26.14.0. Las fixtures reales de notificaciones exigen
  Node 26 de forma explícita; la máquina tiene Node 24 por defecto, por lo que
  las ejecuciones se hicieron con el Node 26 del workspace.
- AdminWeb no ejecuta `sync-design --target` en su CI; la comprobación se hizo
  manualmente y coincide con Web/móvil.

## Pruebas reales que permanecen omitidas

- `identity-real`, `notifications-real` y `tournaments-v2-real` son **opt-in**:
  exigen PostgreSQL, SMTP/S3 locales o el fixture real del Backend. Sin sus
  variables se omiten y `npm run check` no las sustituye por mocks.
- La aceptación de identidad no está en CI porque necesita SMTP y almacenamiento
  S3 compatibles; el job de CI restaurado cubre torneos v2, que solo requiere
  PostgreSQL.
- `competition.legacy.ts`, `tournaments.legacy.ts` y `tournaments-real.legacy.ts`
  se conservan como referencia de la UI F4 retirada y no se ejecutan.
- No hay omisiones nuevas ni se relajó ningún límite de seguridad.

## Código obsoleto identificado (sin eliminar)

Inalcanzables desde `main.ts`/rutas y sin imports activos:

- Web y móvil: `features/tournaments/tournament-page.ts`,
  `tournament-form-page.ts`, `tournaments-page.ts`, `match-page.ts`,
  `tournament-view-state.ts`; `shared/design/pagination.ts` y
  `pagination-state.ts`.
- Web: `shared/proto/brand-mark.ts` (móvil sí lo usa).
- AdminWeb: `shared/design/arena-hero.ts`.
- Especificaciones heredadas indicadas arriba.

No se eliminaron ni refactorizaron en B5: no tienen dependencias activas y su
retirada requiere una tarea específica con revisión de selectores y cobertura.

## Cambios realizados

- Backend: expectativa de operaciones del contrato actualizada con las dos rutas
  de consulta de bajas. Fixture de aceptación de torneos ampliado con
  `MatchesService`/`MatchesRepository` y limpieza del árbol de competición. Sin
  cambios de producto ni de límites.
- Frontend: cuarentena de suites heredadas, corrección de la expectativa de
  solicitud de amistad en notificaciones reales, escenario de identidad dividido
  con usuario verificado sembrado, nueva aceptación real v2 de torneos y job
  opt-in de CI restaurado para esa aceptación.
- AdminWeb: solo formato de `docs/decisiones.md`.
- No se modificó código de aplicación, base demo ni base personal.

## Datos demo

Comprobado al cierre: 9 usuarios, 22 torneos, 212 partidos y 14 evidencias
activas. Los servicios demo siguen operativos.

## Pendiente

- Decidir la retirada del código y las suites heredadas.
- Revisión y aprobación del propietario. Sin publicar, sin fusionar y sin
  avanzar a B6.
