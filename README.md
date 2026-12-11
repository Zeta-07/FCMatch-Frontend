# FCMatch Frontend

> Estado vigente: Fase 1 cerrada formalmente; Fase 2 añade notificaciones persistentes en Web/móvil en una rama local, sin publicación. [Entrega, verificación y límites de Notificaciones](docs/fase-2-notificaciones.md), [cierre formal de Fase 1](docs/publicacion-fase-1-2026-11-29.md). Catálogo público y carga independiente verificados. Los apartados iniciales siguientes conservan la fotografía histórica de Fase 0/Etapa 1.

## Fase 2 — Notificaciones internas

Campana Web y pestaña móvil → `/notificaciones`: contador global, filtros, páginas con cursor, lectura individual/masiva y eliminación confirmada de leídas. Interfaz Arena Elite en ambos temas; Backend decide autenticación, destinatarios y permisos. Sin correo/push, datos de demostración en producción ni funciones adelantadas de Amigos/Torneos.

```powershell
node scripts/sync-identity.mjs --check
node scripts/sync-notifications.mjs --check
```

Los modelos se copian desde el OpenAPI Backend; no se importan fuentes de otra aplicación en runtime. Para la aceptación real, se indica explícitamente el fixture de pruebas Backend y su BD aislada `_test`; instrucciones y evidencia en el informe de fase. Los destinos de módulos futuros muestran su indisponibilidad, no pantallas ficticias.

## Fase 7 — Integración móvil de Torneos

La app `mobile/` reproduce el prototipo aprobado de Torneos (`prototipo-torneos-movil/`) conectado al Backend de Fase 7: listado, vista general, inicio, formulario, detalle de partido, jugadores, gestión y espectador. Usa los componentes y estilos del prototipo, modo Material de Ionic, Manrope/Barlow Condensed y la paleta oscura aprobada.

```powershell
node scripts/sync-tournaments.mjs --check

npm --prefix mobile run lint
npm --prefix mobile run format:check
npm --prefix mobile run build
npm --prefix mobile test
```

Las rutas de torneo viven dentro de las pestañas para conservar la navegación inferior. El formulario no incluye fecha de inicio; Eliminación directa es el formato predeterminado y la capacidad inicial es 8. La validación de cruces de grupos es temporal hasta que el Backend automaticé esa transición. Web y AdminWeb conservan su interfaz: la sincronización de `themes.scss` y de esta identidad visual entre los tres clientes sigue pendiente en PR separados, por lo que `sync-design --check` informará diferencias mientras dure la divergencia intencional. No se publican credenciales ni entornos demo.

## Fase 1 - Etapa 1 local## Fase 1 - Etapa 1 local

Se reciben los modelos del contrato objetivo de identidad de Backend. No hay pantallas ni autenticación implementadas todavía: las operaciones `planned` no son endpoints disponibles. Usar los tipos de operación (`RegisterUserData['body']`, etc.) para peticiones: el generador separa variantes `Writable` de campos `writeOnly`. Web y móvil en navegador serán la aceptación funcional; Android/iOS y almacenamiento seguro nativo quedan para Fase 11. Políticas y trazabilidad en `FCMatch-Backend/docs/fase-1-identidad.md`, sin imports entre repositorios. Cambios locales pendientes de revisión, sin commits o push.

## Skills OpenCode compartidas

`opencode.json` fija nueve skills revisadas al commit real del catálogo Backend, tanto en `web/` como en `mobile/`. No requiere copiar archivos ni configurar rutas personales. [Guía canónica, procedencia y política de esa revisión](https://github.com/Zeta-07/FCMatch-Backend/blob/4e5a63d65e172558a18370ec6d12d2564fa8523f/docs/skills-opencode.md). Disponibilidad HTTP de los 121 archivos, policy, guía e índice y carga OpenCode independiente verificadas; la publicación Backend precede al consumidor. Estado actual en el [expediente de publicación](docs/publicacion-fase-1-2026-11-29.md). La descarga inicial requiere OpenCode V2 y acceso HTTPS a GitHub.

La evidencia común se mantiene en el [informe versionado del backend](https://github.com/Zeta-07/FCMatch-Backend/blob/feature/fase-0/docs/fase-0-verificacion.md).

Dos aplicaciones Angular + Ionic independientes: `web/` y `mobile/`. Cada una tiene su paquete, lockfile, configuración y pruebas. AdminWeb vive en su propio repositorio.

## Ejecutar

Requiere Node.js 26.13.1 LTS y npm 12.2.3. En el espacio de trabajo original están en `.tools/node-v26.13.1-win-x64` del workspace; no se cambia el PATH global. Inicia previamente la API y PostgreSQL siguiendo el README del backend. `PUBLIC_API_BASE_URL` en el `.env` local de cada aplicación configura su API; la revisión aislada de Fase 2 usa `http://localhost:3002/api/v1`, sin credenciales en la configuración pública.

```powershell
npm --prefix web ci
npm --prefix mobile ci
npm --prefix web start
```

En otra terminal: `npm --prefix mobile start`.

## Diseño compartido

- Fuente de tokens y estilos: `web/src/styles/themes.scss` y `responsive.scss`.
- Fuente de componentes comunes: `design-system/components/` (logo, alternador de tema y estado técnico).
- Fuente de herramientas de cliente: `client-tooling/`.
- Distribución: `node scripts/sync-design.mjs`.
- Comprobación: `node scripts/sync-design.mjs --check`.
- AdminWeb: `node scripts/sync-design.mjs --target ../FCMatch-AdminWeb` desde este repositorio, revisando sus cambios por separado.

La distribución copia fuentes controladas; el código compilado de cada aplicación solo importa sus archivos locales. No existen symlinks, submódulos ni imports entre repositorios. El consumidor AdminWeb puede compilar de forma independiente. Cambiar rutas o pantallas de un cliente no modifica los otros.

Los tipos de API proceden del OpenAPI del backend y se distribuyen con `tooling/sync-api.mjs` del espacio de trabajo. Se mantienen idénticos en `src/app/core/api/types.gen.ts` de los tres clientes.

## Pruebas y CI

Cada cliente ejecuta `npm run check` desde su carpeta. Las pruebas locales usan API y PostgreSQL reales. Cubren conectividad, error y reintento, logo original, ancho móvil y persistencia de ambos temas.

El workflow propio usa una matriz web/móvil. Para no depender de checkout ni credenciales de otro repositorio, **solo en CI** se intercepta `/health` con el contrato esperado (`FCMATCH_E2E_STUB_API=1`). Esto comprueba el cliente, no certifica PostgreSQL; la integración real se prueba en el backend y se ha probado localmente desde cada cliente.

Se han retirado los ejemplos generados por Angular. No hay funcionalidad de fases posteriores. Las dependencias transitivas corregidas y la excepción compatible de TypeScript están documentadas en `docs/decisiones.md`.
