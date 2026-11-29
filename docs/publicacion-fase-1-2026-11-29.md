# Publicación y cierre formal de Fase 1 — Web y móvil

## Seguimiento S7-D-002 de Linux CI

El bloqueo de geometría se reproduce e identifica mediante mediciones en Ubuntu: el baseline podía tomarse antes del feedback de blur de Correo (+24 px de contenido, +12/+24 en el botón según layout). La [corrección autorizada](correccion-s7-d-002-ci-2026-11-29.md) solo espera el render semántico accesible antes de comparar, preservando todas las aserciones exactas y el diseño. Los runs previos fallidos se conservan; los checks del nuevo head del PR #6 deben ser satisfactorios antes de reanudar las fusiones. No se sustituye CI por resultados locales ni se inicia Fase 2.

El propietario autoriza publicación, PR e integración a `develop` y posteriormente `main`, condicionadas a controles satisfactorios. La aprobación previa incluye funcionalidad/diseño y la reparación exclusiva del arnés. No se introducen funciones ni cambios estéticos o de dependencias en esta publicación.

## Dependencias verificadas

Backend publica primero el catálogo **`4e5a63d65e172558a18370ec6d12d2564fa8523f`**: nueve skills, **121/121 originales** más índice/policy/guía (**124 HTTP200**), bytes/versiones/hashes iguales al objeto Git. El consumidor mantiene ese SHA exacto en catálogo, policy y guía.

Carga independiente correcta en **OpenCode 2.2.6**, con perfil/caché nuevos y sin fuentes privadas/ancestras. URL tomada directamente del `opencode.json` consumidor; nueve activaciones reales con `resume:false`, cuerpos comprobados y **121/121 hashes de caché iguales a Git**. Sin LLM/MCP/plugins externos ni intervención del servicio principal. Evidencia definitiva: `independent/loader-2ae814-verified-result.json`; sondas preliminares preservadas como diagnóstico y no usadas como sustituto de esta URL exacta.

El API/contrato Backend se integra antes de activar los clientes dependientes. La [entrega Backend #6](https://github.com/Zeta-07/FCMatch-Backend/pull/6) y su promoción a `main` preceden a la integración de este consumidor. Las ramas consumidoras se publican únicamente después de verificar el catálogo; su CI puede ejecutarse en paralelo sin activar un despliegue.

## Controles e integración

Los PR se asignan a `Zeta-07`; GitHub no registra una solicitud de revisión al propio autor, por lo que no se simula aprobación. Existe autorización expresa del propietario para integrar solo con checks satisfactorios. Se conserva la configuración remota existente de protecciones/rulesets, sin bypass. Cada merge comprueba head exacto y CI, usa merge commit y no usa squash/rebase/force push/auto-merge ni elimina ramas.

Primero PR de entrega a `develop`; después [PR de promoción develop → main](https://github.com/Zeta-07/FCMatch-Frontend/pulls?q=is%3Apr+base%3Amain+head%3Adevelop), con CI del head y comprobación del commit final en `main`. Los PR, commits y runs de GitHub son el registro efectivo y verificable del cierre formal; esta nota documenta sus condiciones y no sustituye un check pendiente. Finalmente, las ramas locales `develop`/`main` deben coincidir con sus remotas, sin reescribir historial.

## Evidencia conservada

- Navegador final **376/376**: 175 Web, 171 móvil, 24 Admin y 3+3 reales; cero fallos/omitidos/flaky/reintentos. Escenario afectado del arnés **1/1**.
- Web/móvil: lint, Stylelint, colores, Prettier, tipos de aplicación/E2E y builds correctos; `main`/`styles` byteidénticos durante la reparación. No se repiten estos controles locales sobre los mismos candidatos.
- Auditorías npm completas previas: cero vulnerabilidades informadas y revisión de credenciales sin secretos confirmados o pendientes. CI de publicación vuelve a comprobar sus controles requeridos sobre los heads remotos.
- Producción/dependencias/workflows/branding/presupuestos no cambian durante este cierre. Backend Fase 2 continúa intacto en su worktree/rama, HEAD `7a398132f1462e4a9d78e810413c11ba8b68f274`, sin publicación ni implementación adicional.

Warnings Web 531.77 kB/móvil 534.23 kB sobre 500 kB y `NG0913` conservados. Validación nativa/IME/gestores reales/zoom, certificación WCAG global, HTTPS/cookies/almacenamiento seguro desplegados y R2 real permanecen pendientes. La fase móvil aquí se verifica en navegador, no en dispositivos nativos.

Referencias: [cierre local](cierre-fase-1-2026-11-28.md), [reserva resuelta](correccion-captura-respuesta-2026-11-29.md), `FCMatch-Backend/docs/publicacion-fase-1-2026-11-29.md` y `FCMatch-AdminWeb/docs/publicacion-fase-1-2026-11-29.md`. Evidencias ignoradas: `.local/reports/publicacion-fase1-20261129/`; informe final de PR/commits/CI/sincronización en GitHub y Engram.
