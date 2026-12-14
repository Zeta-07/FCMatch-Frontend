# R4 — Cierre del refinamiento UI/UX y dictamen de preparación (14/12/2026)

## 1. Dictamen

**Preparado para revisión y publicación local con autorización expresa del propietario, con advertencias conocidas y sin bloqueo funcional detectado en lo modificado.** R4 cierra exclusivamente el refinamiento R1–R3.1: conciliación documental, corrección de la prueba móvil obsoleta, carga diferida de diálogo/toast, formato canónico LF, revisiones focalizadas y demo operativa. Los commits son exclusivamente locales; no hubo push, merge, staging, migraciones, seed ni cambios de datos. No se afirma validación nativa Android/iOS, certificación WCAG global ni auditoría de seguridad exhaustiva.

## 2. Cambios realizados

### Frontend

- `mobile/src/app/app.{ts,html}` y `web/src/app/app.{ts,html}`: `ConfirmDialog` diferido con `@defer (when ui.dialog())`. El primer uso abre el componente bajo demanda y conserva cancelar, reabrir y confirmar.
- `mobile/src/app/core/proto/ui.ts` y copia Web: `ToastController` se importa dinámicamente dentro de `notify()`, conservando la misma instancia mediante el inyector y el mismo comportamiento visual.
- `client-tooling/notifications.spec.ts` y copias distribuidas: la prueba móvil valida las cuatro pestañas reales (Torneos, Avisos, Perfil, Ajustes) con enlace y objetivos de 44 px; conserva teclado, reflow, contador y refresco; añade visita a `/buscar` y retorno al historial usando el rol nativo `searchbox`. Web conserva la rama no móvil.
- `client-tooling/r4-lazy-ui-checks.ts`, distribución y registro en ambas suites v2: dos casos por cliente (oscuro/claro) que abren por primera vez el diálogo diferido, cancelan sin iniciar, reabren, confirman y verifican el toast «Torneo iniciado». Transporte sintético, sin escrituras en demo.
- Prettier: `.gitattributes` de Frontend con LF para texto y exclusiones de contratos generados, locks, DERCAS/AGENTS; `.prettierrc` raíz, `web/` y `mobile/` con LF explícito. Normalización aplicada a fuentes canónicas, clientes, scripts y backend/Admin según corresponda, sin cambios de contenido funcional.
- `scripts/sync-tournaments.mjs` distribuye el nuevo harness; `scripts/sync-design.mjs` y demás scripts solo reciben normalización de formato y distribución canónica. El sistema visual compartido y `DESIGN.md` quedan sincronizados también en AdminWeb, sin funciones administrativas nuevas.

### Documentación y AdminWeb

- DERCAS de Backend, Frontend, AdminWeb y `Contexto/`, cuatro `AGENTS.md`, plan del workspace, `DESIGN.md` de Frontend/AdminWeb y `docs/decisiones.md` del workspace y tres repositorios conciliados. Detalle documental en `docs/r4-documentacion-2026-12-14.md`.
- AdminWeb no incorpora pantallas, rutas, permisos ni operaciones. Su unión al sistema visual compartido añade únicamente el componente reutilizable `brand-header.ts` y las reglas ya aprobadas de `arena.scss`; build, lint y 12/12 pruebas con API simulada correctos.

### Backend

Sin cambios de producto, contrato, migraciones ni datos. Solo documentación conciliada. `npm run typecheck`, `lint`, `api:lint`, `format:check`, build y `npm audit` (0 vulnerabilidades) correctos. Las migraciones `.cjs` no tienen diferencias de contenido: la deriva de Prettier era de finales de línea del checkout y se normaliza sin modificarlas.

## 3. Compilación y presupuestos

| Cliente  | Inicial antes | Inicial después | Transferencia antes → después | Presupuesto inicial                    |
| -------- | ------------: | --------------: | ----------------------------- | -------------------------------------- |
| Web      |     729,84 kB |   **630,46 kB** | 171,48 → 154,32 kB            | aviso >500 kB, error 1 MB no alcanzado |
| Móvil    |     730,43 kB |   **630,53 kB** | 171,88 → 154,64 kB            | aviso >500 kB, error 1 MB no alcanzado |
| AdminWeb |             — |       451,00 kB | 116,92 kB                     | sin aviso                              |

- Se redujo el bundle inicial aproximadamente 99 kB por cliente con capacidades oficiales de Angular (`@defer` e importación dinámica), sin retirar funcionalidades ni tocar umbrales.
- **Advertencias restantes, explícitamente aceptadas y no ocultadas:** en Web y móvil persiste el aviso de bundle inicial >500 kB (630 kB, por debajo del error de 1 MB) y los estilos heredados `tournaments-page.scss` (5,39 kB) y `competition.scss` (4,67 kB) superan el aviso de 4 kB y quedan por debajo del error de 8 kB. No se dividieron estilos ni se eliminaron páginas heredadas para forzar verde; reducir más el inicial exigiría una revisión de arquitectura de carga fuera del alcance de R4.
- La advertencia Angular NG0913 sobre los PNG oficiales de gran resolución se mantiene: los originales no se recortan ni sustituyen.

## 4. Formato Prettier

`npm run format:check` verde en `mobile`, `web`, `Backend` y `AdminWeb`. `npx prettier --check` sobre fuentes canónicas, scripts y documentación de Frontend verde. Los archivos con cambios meramente EOL quedan sin diff de contenido; no se excluyeron archivos adicionales para ocultar deriva.

## 5. Pruebas y regresiones focalizadas

| Verificación                                                                                                  |           Resultado | Evidencia                                             |
| ------------------------------------------------------------------------------------------------------------- | ------------------: | ----------------------------------------------------- |
| Notificaciones móvil: reflow/teclado/4 pestañas/`/buscar`/historial                                           |                 8/8 | `.local/r4-notifications-mobile-final.log`            |
| Notificaciones Web: reflow/teclado                                                                            |                 8/8 | `.local/r4-notifications-web-final.log`               |
| Diálogo diferido + toast: primer uso, cancelar, reabrir, confirmar, ambos temas                               | 2/2 Web y 2/2 móvil | `.local/r4-lazy-web.log`, `.local/r4-lazy-mobile.log` |
| R2 cabeceras/logo móvil                                                                                       |                 4/4 | `.local/r4-regress-mobile-headers.log`                |
| R2 volver del perfil conservando búsqueda/página/scroll móvil                                                 |                 2/2 | `.local/r4-regress-mobile-identity.log`               |
| R1 bajas/organizador y R2 retornos y R3/R3.1 filtros/listas y R4 móvil (selección focalizada 390/ambos temas) |                 8/8 | `.local/r4-regress-mobile-integrated.log`             |
| R2 Web layout/cabeceras                                                                                       |                 8/8 | `.local/r4-regress-web-headers.log`                   |
| R1/R2/R3/R4 Web focalizado                                                                                    |                 5/5 | `.local/r4-regress-web-integrated.log`                |
| AdminWeb lint/build + Playwright con `FCMATCH_E2E_STUB_API=1`                                                 |               12/12 | `.local/r4-admin-tests-stub.log`                      |

- Evidencia previa reutilizada sin repetir matrices completas: R3 16/16 por cliente; R3.1 listas extensas 4/4 y regresión 2/2 por cliente; R2 Web 8/8; R1/R1.1 y B5 cubiertos por informes y Engram. Las suites con API real opt-in y las suites legacy F4 no se ejecutan en R4.
- Lint Web/móvil/Backend/Admin correcto; builds de producción de los tres clientes correctos; TypeScript estricto de app/specs y harness R4 correcto; `npm audit` con 0 vulnerabilidades en los cuatro paquetes.

## 6. Seguridad, contratos y alcance

- Revisión focalizada del diff R4: los únicos cambios ejecutables son diferir el diálogo global y cargar `ToastController` dinámicamente. No hay entradas de usuario nuevas, sinks, permisos, autenticación, datos ni reglas competitivas modificadas.
- Contratos generados idénticos en Backend, Web, móvil y Admin (SHA-256 `D44B858E…`). Logos `Logo.png` y `Logo-modo-oscuro.png` idénticos a los originales en las tres aplicaciones (`C73EA625…` y `22E5FDCA…`). Temas idénticos en los tres clientes (`453E2431…`).
- `sync-design` con `--check` para Web, móvil y `--target ../FCMatch-AdminWeb`, `sync-identity --check`, `sync-notifications --check` y `sync-tournaments --check`: todos verdes.
- No se añadieron dependencias ni secretos; no se tocaron migraciones aplicadas, bases ni almacenamiento. Actualizaciones disponibles de Angular/Ionic/Playwright/Capacitor y otras se mantienen fuera de R4 por alcance y requieren tarea propia. La revisión de seguridad es acotada al refinamiento; no sustituye auditoría integral de producción.

## 7. Demo y preservación de datos

Demo relanzada sobre procesos existentes sin inicialización ni jobs competitivos:

- Web `http://localhost:4200`, móvil `http://localhost:8100`, AdminWeb `http://localhost:4201`, API `http://localhost:3052/api/v1/health`, PostgreSQL `127.0.0.1:5550`, almacenamiento `34333`.
- Smoke público existente: **16/16**, `blockedWrites=[]`, API/base conectadas y Admin HTTP 200, sin escrituras funcionales.
- Conteos de solo lectura verificados: 9 usuarios, 25 torneos, 130 participaciones, 221 partidos, 40 evidencias, 1438 notificaciones y 255 auditorías. La base recuperó automáticamente su última transacción tras el reinicio; no se ejecutaron migraciones, seed, restauraciones ni limpieza.

## 8. Pendientes y advertencias reales

1. **Presupuestos:** quedan los avisos inicial >500 kB y estilos heredados >4 kB descritos arriba; no impiden compilar ni cambiar límites por decisión de calidad.
2. **Descubribilidad móvil de Buscar:** la ruta `/buscar` funciona y está cubierta, pero no hay enlace visible desde Perfil ni pestaña Buscar; no se añadió en R4 porque la navegación aprobada es de cuatro pestañas y cualquier cambio funcional requiere decisión propia.
3. **Dependencias:** hay versiones estables más recientes; no se actualizaron dentro de R4.
4. **AdminWeb:** sus funciones concretas de administración siguen pendientes de definición en el DERCAS.
5. **Nativo y despliegue:** builds Android/iOS, Capacitor nativo, teclado/safe areas reales, staging, SSE y tiendas no se validan en R4.
6. **Alcance de pruebas:** regresiones focalizadas sobre fixtures sintéticos y demo pública sin escrituras; no se repitió la validación integral B5 ni aceptación real opt-in.
7. **Publicación:** todo queda en commits locales de las ramas de refinamiento; no se publicó ni fusionó.

## 9. Referencias oficiales consultadas

Contrastadas con las versiones instaladas (Angular/CLI 22.3.0, Ionic Angular 9.0.14, Playwright 1.65.1, Prettier 3.10.1, Node 26.14.0, npm 12.2.3):

- Angular: https://angular.dev/guide/templates/defer ; https://angular.dev/guide/routing/loading-strategies ; https://angular.dev/guide/signals ; https://angular.dev/guide/templates/binding
- Ionic: https://ionicframework.com/docs/angular/build-options ; https://ionicframework.com/docs/api/modal ; https://ionicframework.com/docs/api/select ; https://ionicframework.com/docs/api/popover ; https://ionicframework.com/docs/api/content
- Playwright: https://playwright.dev/docs/test-assertions ; https://playwright.dev/docs/test-cli
- Prettier: https://prettier.io/docs/options ; https://prettier.io/docs/options#end-of-line
- Seguridad: `security-review` y límites de `FCMatch-Backend/docs/skills-policy.md`

Skills utilizadas durante el refinamiento: angular-developer, ionic-design, playwright-cli, security-review y las ya aplicadas en R1–R3 (frontend-design, heuristic-evaluation, design-md).
