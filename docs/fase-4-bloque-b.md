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

Builds Web y móvil correctos. Presupuesto inicial conserva advertencias (aprox. 547,70/552,55 kB frente a advertencia 500 kB), sin elevar umbrales. La comprobación funcional, real y de accesibilidad se registrará con sus resultados efectivos; un build o prueba de transporte sintético no acredita integración con PostgreSQL ni revisión visual personal.

CI mantiene los controles previos y añade distribución de torneos/modelos. La aceptación real es portable a PostgreSQL efímero y se ofrece mediante ejecución manual con `backend_ref` explícita ya publicada/aprobada: hasta autorizar publicación del Backend no se afirma que esa ref local exista en GitHub ni que CI remota haya sido ejecutada.
