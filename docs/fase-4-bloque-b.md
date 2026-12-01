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

## Verificación en curso

### Checkpoint por cuota — 01/12/2026

El propietario solicita priorizar las verificaciones pendientes, preservar commits/Engram y dejar revisión activa sin repetir componentes intactos. El Backend termina su puerta operativa: respaldo restaurado, integración **93/93**, dependencia oficial `cross-spawn@7.1.2` sin adaptador, auditorías cero, migración personal **7 → 8** con identidad/datos/secuencias conservados. API personal `3004` activa; fixtures exclusivamente en `.env.test.phase4`, PostgreSQL `5546`, nunca en `5550`. Evidencias completas en el informe operativo del Backend.

Web/móvil: lint, formato del alcance, builds, sincronización y tipos E2E correctos. El primer fallo de foco se corrige esperando una vez `ion-content.getScrollElement()` antes del foco del H1, con guardas de sesión/generación; la instrumentación demuestra que faltaban slots/rectángulos, no ancestros inertes. Sin sleeps, retries ni aserciones debilitadas.

La ejecución posterior de ocho casos interceptados por aplicación obtiene **4 correctos y 4 fallidos en cada una**: matriz/acciones, navegación pendiente y acceso público requieren diagnóstico adicional; no se presentan como aceptación satisfactoria. La regresión Web previa de 167 casos fue interrumpida por el límite externo de 240 s cerca del caso 160; no acredita una suite íntegramente verde. Se conservan logs `.local/fase4-{web,mobile}-focus-final.log` y `.local/fase4-web-existing-regression.log`; los resultados focales posteriores y la aceptación real se registrarán por separado. No se repiten los casos ya correctos por ese límite.

Checkpoint de implementación: `580b0d3` en `feature/fase-4-torneos-frontend`; sincronización inicial `fb61aed`. Backend: respaldo `3dd2f4f`, mantenimiento oficial `fc166b6`, operación/migración `699f6d5`, fixture aislada `6fb440e`. AdminWeb: `8dba018` y `144e514`, check **12/12**, sin interfaz deportiva. Estos commits locales preservan avance y no equivalen a aprobación funcional, ejecución de CI remota ni cierre de Fase 4.

Builds Web y móvil correctos. Presupuesto inicial conserva advertencias (aprox. 547,70/552,55 kB frente a advertencia 500 kB), sin elevar umbrales. La comprobación funcional, real y de accesibilidad se registrará con sus resultados efectivos; un build o prueba de transporte sintético no acredita integración con PostgreSQL ni revisión visual personal.

CI mantiene los controles previos y añade distribución de torneos/modelos. La aceptación real es portable a PostgreSQL efímero y se ofrece mediante ejecución manual con `backend_ref` explícita ya publicada/aprobada: hasta autorizar publicación del Backend no se afirma que esa ref local exista en GitHub ni que CI remota haya sido ejecutada.
