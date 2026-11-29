# Corrección de sincronización del arnés real — 29/11/2026

## Alcance autorizado

El propietario autoriza exclusivamente resolver la reserva de verificación del cierre local de Fase 1: confirmar la causa, corregir la sincronización si pertenece al arnés, ejecutar el escenario afectado y toda la regresión de navegador, actualizar informes/Engram y crear un commit local independiente si los controles son satisfactorios. No autoriza push, PR ni fusiones; no se modifican funciones de producción ni estética.

## Causa confirmada

En el candidato anterior, `watch(page)` usaba `page.on('response', async …)` para obtener en memoria el access token de login/refresh. Playwright no une esa promesa al flujo de prueba: `page.goto('/buscar')` podía iniciar una navegación completa mientras `response.json()` seguía pendiente. Chromium descartaba el cuerpo del documento anterior y devolvía `Network.getResponseBody: No resource with given identifier found` en la antigua línea 92. El posterior `locator.fill: Test ended` era consecuencia de ese fallo asíncrono, no un resultado de la búsqueda ni del backend.

Se confirma con el log original y una sonda determinista de los helpers originales/finales: se retiene deliberadamente la lectura, el helper anterior permite navegar antes y falla; el corregido espera tanto cabeceras como cuerpo y solo después navega. Si la captura falla, la barrera propaga el error e impide navegar. Esta sonda usa objetos sintéticos y **no** se confunde con aceptación API real.

## Cambio acotado

- Se registran las capturas desde el evento `request` para incluir solicitudes cuyas cabeceras todavía no llegaron. No se interceptan ni reemplazan respuestas: las peticiones siguen usando la API real y el transporte del navegador.
- Las navegaciones completas (`goto`, `reload`, `goBack`) esperan las capturas observadas. El login y la consulta privada de comprobación también esperan antes de consumir el token. Se conserva la selección explícita de tokens antiguos al comprobar revocación.
- Las promesas guardan su resultado únicamente en memoria; los fallos se relanzan en la barrera o en el teardown. No hay reintentos, esperas temporizadas nuevas, supresión de errores ni logs de tokens/cuerpos. El drenaje procesa cada petición observada una vez.
- El teardown comprueba las capturas restantes. Se mantiene la limpieza real de fixtures y contextos.
- El canónico `client-tooling/identity-real.spec.ts` se distribuye idéntico a `web/e2e/` y `mobile/e2e/`. Ningún archivo productivo, dependencia, lock, workflow, paleta, logo o presupuesto cambia.

La comparación AST de los tres escenarios conserva íntegramente y en orden las expresiones de aserción anteriores (214/38/16 entradas, incluyendo expresiones anidadas). Solo se añaden comprobaciones del token en el helper; no se debilitan las de estado HTTP, cuotas, cookies, rotación, persistencia, revocación o interfaz.

## Verificación

Escenario afectado: **1/1**, cero omitidos, fallos, flaky o reintentos. Regresión completa sobre los candidatos finales: **376/376**, cero fallos, omitidos, flaky o reintentos en todos los proyectos:

| Grupo                                   | Resultado |
| --------------------------------------- | --------- |
| Web UI (Chromium/Edge)                  | 175/175   |
| Móvil en navegador (Chromium/Edge)      | 171/171   |
| Admin (Chromium/Edge)                   | 24/24     |
| Web con API/PostgreSQL/SMTP/S3 reales   | 3/3       |
| Móvil con API/PostgreSQL/SMTP/S3 reales | 3/3       |

Web y móvil: ESLint, Stylelint, colores, Prettier, tipos de aplicación/E2E y build correctos. Los bundles `main` y `styles` son byteidénticos a los del cierre anterior; presupuestos y advertencias no cambian. Sincronización canónica verificada. La API original y PostgreSQL/SMTP/S3 local se restablecen después del reinicio del servidor del entorno; salud de API/BD y conexión de infraestructura comprobadas. No se inicia el worktree de Fase 2.

Evidencia ignorada en `.local/reports/response-capture-fix-20261129/`: sonda determinista, hashes de preservación, logs y JSON de cada ejecución. El primer filtro `^registro` seleccionó cero pruebas (`No tests found`); no es un escenario ejecutado ni una aceptación fallida, y se conserva el informe. Se corrige únicamente el filtro por el título real del escenario, sin habilitar reintentos. No se repiten auditorías npm ni pruebas unitarias/integración Backend: no cambian sus fuentes ni ningún lock; se conservan los resultados completos del cierre previo, sin presentarlos como nuevas ejecuciones.

## Preservación y publicación

Se conservan los 21 commits de cierre anteriores y los ocho preexistentes; Fase 2 sigue en su worktree/rama independientes, HEAD `7a398132f1462e4a9d78e810413c11ba8b68f274`. El catálogo permanece en `4e5a63d65e172558a18370ec6d12d2564fa8523f` y sus consumidores siguen fijados a ese objeto exacto. Tras autorización de publicación: catálogo Backend primero, comprobación HTTP real de índice/121 archivos/policy/guía y carga independiente, luego consumidores. La API/contrato precede a activar clientes dependientes. No se adelanta esa publicación en esta tarea.

La reserva concreta de sincronización queda **resuelta y verificada**; el fallo 375/376 del 28/11 se conserva como historia. Las advertencias y validaciones aplazadas del [cierre inicial](cierre-fase-1-2026-11-28.md) permanecen: bundles Web/móvil sobre 500 kB, `NG0913` en desarrollo por logos oficiales sin modificar; nativo/IME/gestores reales/zoom, certificación WCAG global, despliegue HTTPS/cookies/almacenamiento seguro y R2 real pendientes. El resultado favorable no autoriza publicar.
