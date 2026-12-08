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

| Área                                    | Controles                                                      | Resultado                                                                   |
| --------------------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Backend unitario                        | 267 pruebas                                                    | **267/267**                                                                 |
| Backend integración real (PG, S3, SMTP) | 246 pruebas, 37 archivos                                       | **246/246**                                                                 |
| Backend calidad                         | lint, formato, typecheck, build, skills, API lint, audit       | **Verde**                                                                   |
| OpenAPI y tipos                         | generación + paridad en los cuatro proyectos                   | **Idénticos**                                                               |
| Web Cliente                             | `npm run check`: lint, formato, build y Playwright             | **202 pasan, 9 omitidas**                                                   |
| App móvil                               | `npm run check`: lint, formato, build y Playwright             | **195 pasan, 9 omitidas**                                                   |
| AdminWeb                                | `npm run check` con API simulada                               | **12/12**                                                                   |
| Notificaciones reales                   | Web y móvil, API/PG reales                                     | **2/2 y 2/2**                                                               |
| Identidad real                          | API/PG/SMTP/S3 reales                                          | **2/3**; el tercero se bloquea por el límite correcto de 30 intentos/15 min |
| Sincronización                          | `sync-design`, `sync-identity`, `sync-tournaments`, `sync-api` | **Verde**                                                                   |
| Dependencias                            | `npm audit --audit-level=low` en los cuatro proyectos          | **0 vulnerabilidades**                                                      |

La integración real de Backend cubre Liga, Grupos y Eliminación directa;
permisos y conflictos de interés; reportes, ediciones, confirmaciones,
disputas y resoluciones; retiros, expulsiones y descalificaciones; W.O. y byes;
notificaciones y privacidad; y evidencias S3 privadas con URL firmadas.

## Pruebas reales de navegador

- **Notificaciones:** se ejecutaron Web y móvil contra API/PostgreSQL reales.
  Se corrigió una expectativa obsoleta: una solicitud de amistad no navega a un
  partido; la app informa que el módulo aún no está disponible. Resultado:
  2/2 Web y 2/2 móvil.
- **Identidad:** 2 de 3 escenarios reales pasan. El escenario completo
  registro → correo → sesiones → contraseña supera el límite intencional de 30
  intentos de autenticación en 15 minutos y recibe `429`; no es un fallo del
  producto ni se relajó el límite. Queda pendiente ajustar el escenario para
  repartir inicios de sesión o probar el límite por separado.
- **Torneos:** la suite real `tournaments-real` apuntaba a la UI F4 anterior
  (encabezados «Tu próxima competición», «Administración del torneo», enlaces
  antiguos). No es válida para la UI v2 aprobada en B3/B4. Se conserva como
  `tournaments-real.legacy.ts`; la aceptación real de la vista v2 queda para una
  tarea posterior. El job `tournaments-real` de GitHub Actions se retiró porque
  no podía pasar.

## Pruebas heredadas retiradas

Se renombraron, sin borrar su contenido, a `*.legacy.ts`:

- `web/e2e/competition.spec.ts` → `competition.legacy.ts`
- `web/e2e/tournaments.spec.ts` → `tournaments.legacy.ts`
- `web/e2e/tournaments-real.spec.ts` → `tournaments-real.legacy.ts`

Las dos primeras también apuntaban a las páginas F4 retiradas. La cobertura
actual de la vista v2 está en `tournament-v2.spec.ts` (Web) y
`integrated-tournament.spec.ts` (móvil), ambas verdes.

## CI y contratos

- Se eliminó el job `tournaments-real` de `FCMatch-Frontend/.github/workflows/ci.yml`:
  su matriz incluía móvil sin un spec móvil y el spec web era de la UI anterior.
- `sync-notifications` no se ejecuta en CI: los specs móviles difieren a
  propósito en selectores (`app-integrated-match-page`), por lo que forzar su
  copia rompería la suite móvil. Se documenta, no se cambia.
- La paridad de `types.gen.ts` entre Backend y los tres clientes se comprobó
  manualmente y es idéntica; no existe aún un script de CI que la vigile.
- Los workflows usan Node 26.14.0. Las fixtures reales de notificaciones exigen
  Node 26 de forma explícita; la máquina tiene Node 24 por defecto, por lo que
  las ejecuciones se hicieron con el Node 26 del workspace.
- AdminWeb no ejecuta `sync-design --target` en su CI; la comprobación se hizo
  manualmente y coincide con Web/móvil.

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
  de consulta de bajas. Sin cambios de producto.
- Frontend: cuarentena de suites heredadas, retirada del job obsoleto,
  corrección de la expectativa de solicitud de amistad en notificaciones reales.
- AdminWeb: solo formato de `docs/decisiones.md`.
- No se modificó código de aplicación, base demo ni base personal.

## Datos demo

Comprobado al cierre: 9 usuarios, 22 torneos, 212 partidos y 14 evidencias
activas. Los servicios demo siguen operativos.

## Pendiente

- Ajustar el escenario real de identidad para no agotar el límite de login.
- Reescribir una aceptación real de torneos para la UI v2.
- Decidir la retirada del código y las suites heredadas.
- Revisión y aprobación del propietario. Sin publicar, sin fusionar y sin
  avanzar a B6.
