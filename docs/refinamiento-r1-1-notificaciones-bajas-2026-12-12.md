# R1.1 — Avisos de bajas (12/12/2026)

Complemento cerrado del refinamiento R1. Corrige el defecto diagnosticado tras la revisión del propietario: un organizador que se retiraba voluntariamente conservando su rol recibía «Retirada de un participante» con una advertencia de privacidad, un botón «Ver torneo como espectador» y un diálogo de altura fija.

## Decisión autorizada

- Una retirada voluntaria ejecutada por el propio jugador **no genera aviso para ese actor**. La auditoría y los avisos a los demás destinatarios afectados se mantienen en la misma transacción; expulsión y descalificación conservan los suyos. Los avisos históricos no se borran.
- Precisión añadida al DERCAS de Backend, Frontend y AdminWeb, y al original del workspace; registrada también en las decisiones de los tres repositorios.
- El aviso consulta el **evento auditado exacto** vinculado a esa notificación, no la última baja propia del lector. Un rival notificado recibe categoría y fecha, nunca la explicación privada; el afectado y la organización actualmente autorizada sí pueden verla.
- «Ver torneo» conserva `/torneos/:id` y los permisos vigentes. No se añadió lógica competitiva ni funciones de R2.

## Cambios técnicos

**Backend**

- `removalView()` reconoce la baja por `participation_status` (`withdrawn`/`expelled`/`disqualified`), no por el estado administrativo de la membresía. Un organizador o colaborador retirado puede consultar su baja; una participación activa o desconocida no se convierte en baja.
- `remove()` excluye al actor solo cuando el motivo es `withdrawn`. Consecuencias competitivas, auditoría y resto de destinatarios no cambian.
- Nuevo endpoint aditivo `GET /tournaments/{id}/removal-notices/{notificationId}`: valida destinatario, aviso vigente, torneo y clave de evento; devuelve `reason`, `audience` (`self`/`organization`/`opponent`), `explanation` y `createdAt`. Sin identidades, evidencias ni claves internas; 404 opaco para avisos ajenos, borrados, de otro torneo o sin auditoría válida. Los endpoints anteriores siguen disponibles.
- Dependencia unidireccional Torneos → servicio Notificaciones; cada repositorio consulta sus propias tablas. Sin migraciones.

**Web y móvil**

- La bandeja consulta el aviso por su identificador. La categoría se conserva durante la carga y los errores.
- Errores diferenciados: sin conexión, sesión, permiso, aviso no disponible, límite y servidor. Un fallo de red o servidor ya no se presenta como restricción de privacidad.
- Explicación y nota de privacidad solo cuando existe texto autorizado. El diálogo distingue retirada, expulsión y descalificación.
- Altura por contenido con máximo de ventana y scroll, incluidas las acciones, al 200 % de texto y 320 px de altura.
- Respuestas tardías se descartan al cerrar, salir de la página o cambiar de sesión.

## Verificación

- Backend: 34/34 unitario/contrato, 30/30 integraciones reales en PostgreSQL aislado (`fcmatch_phase4_test`, fixture con rollback) y 1/1 HTTP con sesión real. Revalidación 5/5 de roles al reforzar las aserciones. Incluye organizador, colaborador y jugador retirados, expulsión, descalificación, reingreso, rival sin explicación, organización con permiso actual y revocación de ese permiso.
- Web y móvil: 22/22 focalizadas por cliente —matriz de cinco roles en ambos temas y 320/390/768/1440, ocho errores y respuestas tardías— más 8/8 visuales por cliente.
- AdminWeb: 8/8 de infraestructura; sin funciones nuevas.
- Lint, typecheck, tipos E2E con `@types/node` existente, `sync-tournaments`, `sync-identity`, `sync-design`, `sync-notifications`, builds y auditorías sin vulnerabilidades.
- Tipos generados idénticos en Backend, Web, móvil y AdminWeb (`SHA-256 d44b858e09bd3434d4619c9027b454e594cc21f84d23553e73ef81a645696370`).
- Capturas estabilizadas en `.local/r1-bajas-review/web` y `.local/r1-bajas-review/mobile`: retirada sin bloques privados y compacta; expulsión con explicación y nota solo al existir; sin transparencias de transición.

## Límites

- Persisten los avisos de presupuesto ya conocidos (inicial ≈727 kB; estilos heredados de 4,67 y 5,39 kB). No se relajaron umbrales.
- El checkout Windows muestra avisos CRLF en archivos preexistentes; no se normalizó el repositorio ni se alteró contenido.
- No hay validación nativa Android/iOS, regresión B5 completa ni certificación WCAG global.
- La demo local usa una composición de los mismos servicios sin las tareas automáticas de competición, para no alterar reportes históricos al arrancar. `src/server.ts` y los jobs productivos no cambian.

## Demo

API `http://localhost:3052/api/v1`, Web `http://localhost:4200`, móvil `http://localhost:8100` y AdminWeb `http://localhost:4201`, con PostgreSQL en 5550 y almacenamiento en 34333. La base demo `fcmatch_integration_demo_20261205` coincide antes y después por filas y hash en todas sus tablas. El caso real de DemoArquero en Copa Ecuador es consultable como baja propia sin explicación, con membresía administrativa `active` y participación `withdrawn`.

## Estado

Commits exclusivamente locales en los tres repositorios. Sin push, merge ni R2. Publicación pendiente de autorización.
