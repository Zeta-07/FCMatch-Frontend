# Fase 4 — Bloque B Web y móvil

## Autorización y alcance — 01/12/2026

Backend F4 aprobado; se autoriza implementar Web/móvil y navegación de Torneos, preservar Arena Elite y datos persistentes, respaldar antes de migrar y dejar servidores activos para revisión del propietario. Solo commits locales por etapa; máximo dos subagentes simultáneos. Sin push/PR/fusiones, Stitch, maquetas, RF-09 o inicio competitivo. Fase 4 no se declara íntegramente cerrada mientras RF-09 siga pendiente.

## Contrato y herramientas

Modelos copiados desde `FCMatch-Backend/src/shared/api/types.gen.ts` del candidato aprobado `99c5d78`, idénticos en Web, móvil y AdminWeb. El contrato conserva las 13 operaciones de torneos, con `startTournament` reservado/planned; el cliente no lo invoca ni simula una competición. El respaldo y la resolución de bloqueos de dependencias se documentan en `FCMatch-Backend/docs/fase-4-bloque-b-operacion.md`; no se conecta la revisión personal antes de validar esa puerta.

Node local 26.14.0 LTS y npm 12.2.3. Web/móvil presentan auditoría inicial sin vulnerabilidades; TS 7.0.2 no satisface los peers existentes y permanece 6.0.3. Capacitor 8.6.3 conserva sus cuatro paquetes alineados: el registro ya ofrece 9 estable, pero una migración mayor nativa requiere alcance/validación propios, no se ejecutan `cap sync`, migraciones ni builds nativos en este bloque. AdminWeb recibe mantenimiento compatible por aviso crítico de dependencia, sin UI deportiva. Las seis advertencias OpenAPI se investigan, no se suprimen ni se inventa una respuesta 2xx para el inicio pendiente.

## Implementación

- Lista privada de torneos, paginación, vacío, carga, error/reintento, consulta de código y creación/edición de configuración/borradores.
- Vista general única con resumen, miembros, permisos visuales recibidos del Backend y administración según rol. Participación y moderación independientes; confirmación para operaciones sensibles.
- Unirse por enlace con confirmación explícita, retorno desde login limitado a `/join/:code` y espectador público de solo lectura. Ni GET ni login inscriben automáticamente.
- Navegación superior Web y pestaña móvil Torneos. Se conservan Buscar, Perfil, Ajustes y Notificaciones; no se inventa Amigos. El inicio por marca apunta a Torneos; el login normal conserva su destino de Perfil y los flujos de seguridad anteriores.
- El móvil comparte enlaces al origen Web configurable `PUBLIC_WEB_BASE_URL`; en revisión local se usa `http://localhost:4200`. Valor público, sin credenciales. Las fechas se envían UTC y se muestran en hora local.
- Fuentes canónicas Web distribuidas por `sync-tournaments.mjs`, identidades y estilos mediante scripts existentes. Sin imports de fuentes entre aplicaciones/repositorios, sin tokens ni colores nuevos.

## Corrección global de selectores emergentes — 02/12/2026

La revisión visual detectó que la corrección anterior no resolvía los diálogos abiertos. **Causa raíz:** el tema solo definía parte de la escala interna `--ion-color-step-*` de Ionic. Los overlays (alert del selector, action sheet, popover) componen fondo, títulos, etiquetas de opción, radios, separadores y estados pulsados con esa escala; al faltar pasos, Ionic aplicaba grises de tema claro sobre el fondo oscuro (etiquetas de opción con `step-850`, mensajes con `step-550`, hover con `step-100`), dejándolos casi invisibles. No era un problema del formulario.

Corrección en estilos compartidos, sin parches por pantalla:

- `themes.scss` (idéntico en los tres clientes): escala completa de pasos derivada de `--text-primary`, `--text-secondary`, `--border-color` y superficies del tema mediante `color-mix`, más `--ion-overlay-background-color: var(--bg-surface)`. Sirve a ambos temas y a cualquier componente Ionic.
- `design-system/styles/arena.scss` (compartido Web/móvil/Admin): fondo, texto, tipografía y estados de `ion-alert`, `ion-popover` y `ion-action-sheet` con tokens Arena Elite; botones, hover/foco y opción seleccionada usan `--arena-action`/`--bg-subtle`.
- El módulo de torneos deja de duplicar pasos y conserva solo superficie, borde, color y placeholder de sus controles.

Se elimina la duplicación local anterior. Los radios de la caja emergente pertenecen al contenedor interno de Ionic (4 px MD/13 px iOS) y no exponen variable pública; no se fuerzan estilos sobre el shadow DOM. Bordes, separadores, tipografía, fondos y estados sí quedan alineados.

Verificación: capturas reales del selector abierto en ambos clientes, temas y modos (`select-visual-web2`, `select-visual-mobile`), inspeccionadas; `tournaments.spec` **8/8** Web y **8/8** móvil; lint, formato, sincronización y builds correctos; AdminWeb **12/12** tras recibir los mismos estilos compartidos. Sin cambios de formularios, dependencias ni Backend.

## Correcciones de revisión personal — 02/12/2026

El propietario revisó la entrega local y señaló seis ajustes. Se corrigen solo Web/móvil con el sistema Arena Elite y sin dependencias nuevas ni cambios de Backend:

1. **Contraste de selectores.** Diagnóstico: Ionic resuelve el chevron y los textos auxiliares del `ion-select` con `--ion-color-step-500/650/700`, y el borde con `-300`; el tema solo mapeaba `50/150/600`, así que usaba grises fijos (p. ej. `#595959` en iOS oscuro, ratio ≈ 3,0 sobre la superficie de entrada). El módulo de torneos mapea esos pasos a `--text-secondary`/`--border-color` y fija `--color`/`--placeholder-color`; la prueba mide contraste real del icono en modo iOS y MD, oscuro y claro, y exige ≥ 3:1.
2. **Botones del selector.** `CANCEL`/`OK` provenían de las propiedades `cancelText`/`okText` de `ion-select` (no de `interfaceOptions`). Se fijan `Cancelar` y `Aceptar` en Insignia, Formato y Modalidad; la prueba verifica ambos textos y la ausencia de `OK`.
3. **Controles internos del torneo.** Los enlaces Resumen/Participantes/Administración usaban `href="#…"`, que no desplaza el contenedor propio de `ion-content`. Ahora previenen la navegación y desplazan la sección dentro de la página, moviendo el foco a su encabezado; la prueba verifica el foco tras cada control. El contenido sigue limitado al alcance de Fase 4 (sin partidos, cuadros ni inicio competitivo).
4. **Regreso del perfil público.** Se reutiliza el patrón de Buscar con un snapshot en memoria y por sesión: al abrir un miembro desde el torneo se recuerda el origen y el perfil muestra Volver al torneo; el snapshot se descarta al volver. Buscar conserva su comportamiento.
5. **Errores separados.** El código inválido de «Unirse por código» tiene su propio estado y alerta en esa sección; el listado «Mis torneos» mantiene su error y reintento independientes. La prueba comprueba que el fallo de código no aparece en Mis torneos.
6. **Concordancia.** El total de miembros usa singular (`1 miembro`) y plural (`N miembros`); pruebas cubren ambos.

Verificación ejecutada solo sobre lo afectado: `tournaments.spec.ts` **8/8** en Web y **8/8** en móvil; aceptación real `tournaments-real.spec.ts` **4/4** en cada cliente (PostgreSQL `_test` aislado, detenido después); lint, formato, sincronización y builds correctos. Evidencias `.local/fase4b-*`. Los servidores de revisión se reinician con `config.json` hacia API personal `3004`. No se repiten las suites intactas ni se presentan como ejecución única. Sigue sin publicarse ni iniciarse Fase 5.

## Verificación y entrega local para revisión

### Finalización local tras el apagado

Se conservan las verificaciones satisfactorias siguientes: no se repiten suites, builds, auditorías ni se implementan funcionalidades nuevas. Se revisan los cambios pendientes y se registran localmente: `e7bc8d8` (objetivo táctil de Volver) y `5f2eda9` (pruebas, copias sincronizadas y CI manual). Implementación principal: `580b0d3`. Backend termina en `6fb440e`; AdminWeb en `dbb015d`, sin pantallas deportivas.

Se reanudan exclusivamente PostgreSQL personal existente `5550`, almacenamiento persistente `31333/31888`, correo local `1026/8026` y API `3004`; no se inicializan bases, restauran dumps, aplican migraciones ni crean fixtures. Lectura de PostgreSQL: ocho migraciones y tablas existentes accesibles; bucket personal accesible. No se arrancan los clústeres archivado, dañado o de pruebas. Los perfiles y datos persistentes se conservan; el respaldo anterior permanece intacto.

Los lanzadores locales regeneran `public/config.json` desde los perfiles de cada cliente, con API `http://localhost:3004/api/v1`; móvil comparte hacia `http://localhost:4200`. Revisión: Web `http://localhost:4200`, móvil en navegador `http://localhost:8100`. La disponibilidad HTTP se comprueba al entregar, no se garantiza tras cerrar el equipo/harness. Pendientes: revisión funcional/visual del propietario, RF-09/Fase 3, R2 real y validación nativa; sin publicación, fusiones ni Fase 5.

Comprobación efectiva de recuperación: API/visor de correo HTTP **200**; páginas y `config.json` Web/móvil HTTP **200**, ambas hacia API personal y móvil hacia Web 4200. Listeners verificados: API 3004, PostgreSQL 5550, S3/filer 31333/31888, correo 1026/8026, Web 4200 y móvil 8100. El primer intento HTTP Web ocurrió antes de terminar su compilación de arranque y devolvió conexión rechazada; tras completarse el arranque, la comprobación final anterior pasa sin modificar código.

### Resultado posterior al checkpoint

- **Aceptación real: 4/4 Web y 4/4 móvil**, ambos temas, viewports 1440×1000 y 390×844. Navegador → Express/JWT → PostgreSQL aislado; sin interceptar respuestas de negocio. Crea/edita borrador, abre configuración válida, inscribe con confirmación, asigna/retira colaborador, transfiere, cancela con advertencia, comprueba cupo/espectador, expulsión/descalificación/retiro y retorno público desde login. La fixture verifica cleanup al terminar. Logs `.local/fase4-{web,mobile}-real-isolated.log`, aproximadamente un minuto por aplicación.
- Los **cuatro casos interceptados fallidos por aplicación se repiten y pasan**, sin repetir los cuatro ya correctos. Matrices oscuro/claro 320/390/768/1440 e iOS/MD, navegación/respuesta obsoleta/logout y retorno público. El arnés usa roles accesibles reales (`routerLink` como enlace, submit «Entrar»). Única corrección adicional de presentación: «Volver» mide al menos 44 px dentro del módulo. Evidencias Web `fase4-web-matrices-target44-*.log` y focales; móvil `.local/fase4-mobile-failed-only-corrected.log` **4/4**, 41,8 s. No se presenta como una única ejecución completa posterior.
- Regresión previa Web: se ejecutan únicamente nueve casos pendientes/fallidos tras el corte externo; ocho de notificaciones pasan y el restante esperaba Perfil al pulsar Inicio. Se adapta solo esa expectativa al destino Torneos aprobado y el focal pasa (9,8 s), sin modificar producción ni relajar otros controles. No se afirma una ejecución única `167/167` ni CI remota. Móvil añade **8/8** de composición/identidad/navegación en ambos temas y cuatro anchos (28,8 s), además de **4/4** de accesibilidad de notificaciones.
- La primera aceptación móvil fallida cargó selectores anteriores y sufrió una sobrescritura de `public/config.json` por otra comprobación del mismo checkout. Se conserva el fallo, se repite con el arnés corregido y configuración estable por aplicación y pasa. No ejecutar en paralelo dos configuradores de una misma aplicación con API distintas. Las configuraciones públicas se restauran a la API personal `3004` antes de revisión.
- Capturas reales inspeccionadas: `.local/real-visual-web-isolated/web-{dark,light}.png` y `.local/real-visual-mobile-isolated/mobile-{dark,light}.png`; identidad Arena Elite, logos completos, contraste y reflow coherentes. Capturas con cuentas sintéticas aisladas, locales e ignoradas; no son maquetas ni aprobación visual del propietario.

Permanecen RF-09/Fase 3, validación de R2 real para producción y funcionalidades competitivas de fases posteriores. No se inicia Fase 5 ni se declara íntegramente cerrada Fase 4. Presupuesto inicial mantiene sus advertencias, sin elevar umbrales; validación nativa Capacitor no realizada.

### Checkpoint por cuota — 01/12/2026

El propietario solicita priorizar las verificaciones pendientes, preservar commits/Engram y dejar revisión activa sin repetir componentes intactos. El Backend termina su puerta operativa: respaldo restaurado, integración **93/93**, dependencia oficial `cross-spawn@7.1.2` sin adaptador, auditorías cero, migración personal **7 → 8** con identidad/datos/secuencias conservados. API personal `3004` activa; fixtures exclusivamente en `.env.test.phase4`, PostgreSQL `5546`, nunca en `5550`. Evidencias completas en el informe operativo del Backend.

Web/móvil: lint, formato del alcance, builds, sincronización y tipos E2E correctos. El primer fallo de foco se corrige esperando una vez `ion-content.getScrollElement()` antes del foco del H1, con guardas de sesión/generación; la instrumentación demuestra que faltaban slots/rectángulos, no ancestros inertes. Sin sleeps, retries ni aserciones debilitadas.

La ejecución posterior de ocho casos interceptados por aplicación obtiene **4 correctos y 4 fallidos en cada una**: matriz/acciones, navegación pendiente y acceso público requieren diagnóstico adicional; no se presentan como aceptación satisfactoria. La regresión Web previa de 167 casos fue interrumpida por el límite externo de 240 s cerca del caso 160; no acredita una suite íntegramente verde. Se conservan logs `.local/fase4-{web,mobile}-focus-final.log` y `.local/fase4-web-existing-regression.log`; los resultados focales posteriores y la aceptación real se registrarán por separado. No se repiten los casos ya correctos por ese límite.

Checkpoint de implementación: `580b0d3` en `feature/fase-4-torneos-frontend`; sincronización inicial `fb61aed`. Backend: respaldo `3dd2f4f`, mantenimiento oficial `fc166b6`, operación/migración `699f6d5`, fixture aislada `6fb440e`. AdminWeb: `8dba018` y `144e514`, check **12/12**, sin interfaz deportiva. Estos commits locales preservan avance y no equivalen a aprobación funcional, ejecución de CI remota ni cierre de Fase 4.

Regresión móvil focal de la navegación compartida: `notifications-accessibility.spec.ts` **4/4**, 19,6 s, oscuro/claro, contraste, foco y mutación demorada. Log `.local/fase4-mobile-navigation-regression.log`. No se repite la suite completa de componentes intactos.

Builds finales Web y móvil correctos, registrados antes del apagado en `.local/fase4-{web,mobile}-final-build.log`; sincronización final correcta. Presupuesto inicial conserva advertencias (aprox. 547,70/552,55 kB frente a advertencia 500 kB), sin elevar umbrales. La aceptación real y de accesibilidad queda acreditada arriba, sin sustituir la revisión visual personal.

CI mantiene los controles previos y añade distribución de torneos/modelos. La aceptación real es portable a PostgreSQL efímero y se ofrece mediante ejecución manual con `backend_ref` explícita ya publicada/aprobada: hasta autorizar publicación del Backend no se afirma que esa ref local exista en GitHub ni que CI remota haya sido ejecutada.
