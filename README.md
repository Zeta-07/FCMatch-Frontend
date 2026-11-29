# FCMatch Frontend — Fase 0

> Estado vigente: Fase 1 aprobada funcional y visualmente; publicación e integración autorizadas con CI satisfactorio. [Expediente de cierre formal](docs/publicacion-fase-1-2026-11-29.md), [historia y límites](docs/cierre-fase-1-2026-11-28.md). Catálogo público y carga independiente verificados. Los apartados iniciales siguientes conservan la fotografía histórica de Fase 0/Etapa 1.

## Fase 1 — Etapa 1 local

Se reciben los modelos del contrato objetivo de identidad de Backend. No hay pantallas ni autenticación implementadas todavía: las operaciones `planned` no son endpoints disponibles. Usar los tipos de operación (`RegisterUserData['body']`, etc.) para peticiones: el generador separa variantes `Writable` de campos `writeOnly`. Web y móvil en navegador serán la aceptación funcional; Android/iOS y almacenamiento seguro nativo quedan para Fase 11. Políticas y trazabilidad en `FCMatch-Backend/docs/fase-1-identidad.md`, sin imports entre repositorios. Cambios locales pendientes de revisión, sin commits o push.

## Skills OpenCode compartidas

`opencode.json` fija nueve skills revisadas al commit real del catálogo Backend, tanto en `web/` como en `mobile/`. No requiere copiar archivos ni configurar rutas personales. [Guía canónica, procedencia y política de esa revisión](https://github.com/Zeta-07/FCMatch-Backend/blob/4e5a63d65e172558a18370ec6d12d2564fa8523f/docs/skills-opencode.md). Disponibilidad HTTP de los 121 archivos, policy, guía e índice y carga OpenCode independiente verificadas; la publicación Backend precede al consumidor. Estado actual en el [expediente de publicación](docs/publicacion-fase-1-2026-11-29.md). La descarga inicial requiere OpenCode V2 y acceso HTTPS a GitHub.

La evidencia común se mantiene en el [informe versionado del backend](https://github.com/Zeta-07/FCMatch-Backend/blob/feature/fase-0/docs/fase-0-verificacion.md).

Dos aplicaciones Angular + Ionic independientes: `web/` y `mobile/`. Cada una tiene su paquete, lockfile, configuración y pruebas. AdminWeb vive en su propio repositorio.

## Ejecutar

Requiere Node.js 26.13.0 LTS y npm 12.2.2. En el espacio de trabajo original, activa herramientas con `. ../tooling/activate.ps1`. Inicia previamente la API y PostgreSQL siguiendo el README del backend.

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
