# Bloques B3 y B4 — Web Cliente y unificación visual

Fecha: 07/12/2026. Rama: `feature/fase-7-integracion-movil`. Base móvil aprobada: `98c24a8`. Backend: `feature/fase-7-backend`, `437d935`. Sin publicar ni fusionar.

## B3 — Adaptación Web

- La Web reutiliza desde móvil el contrato generado, `PrototypeStore`, clientes de torneos/partidos/notificaciones, `core/proto` y los componentes `fc-avatar`, `fc-emblem`, `fc-status`, `fc-pager`, `fc-confirm-dialog` y `fc-brand`.
- Se reutilizan las secciones aprobadas de Resumen, Tabla/Grupos, Cuadro, Partidos, Jugadores y Gestión, además del detalle de partido, el inicio de eliminatorias, la vista de espectador y el formulario.
- Las páginas contenedoras usan `fc-page-frame`, conservando la cabecera, navegación superior, campana, tema, guardas y rutas propias de Web. `PageFrame` admite un pie proyectado para el formulario y el detalle de partido.
- Se integraron los tres formatos, borradores y publicación, invitación, inicio, reporte con evidencia, confirmación, disputa, resolución, registro directo, evidencias, auditoría, jugadores, bajas, colaboradores, notificaciones y espectador. No se reintrodujo la validación manual de grupos ni funciones de Fase 8.
- Distribución de escritorio: 82 rem máximo, tarjetas de torneo en dos columnas, identidad extendida, navegación de secciones en una fila, tablas y cuadro a ancho completo, grupos en dos columnas, Gestión en dos columnas y formularios centrados a 54 rem con acciones alineadas. En 1024 px y 390 px la composición refluye sin desbordamiento.

## B4 — Unificación visual

- `themes.scss`, `responsive.scss`, `arena.scss`, los componentes de `design-system/components`, los logos y las hojas Manrope/Barlow se distribuyen a Web, móvil y AdminWeb.
- Paleta oscura suavizada compartida: `#18212D` fondo, `#253141` superficie, `#2C3A4D` elevada, `#00FF87` acción, `#F1F5F9` texto y `#8299B1` borde de controles.
- Tipografías locales: Manrope Variable para cuerpo/UI y Barlow Condensed para titulares, cifras y navegación deportiva, mediante `@fontsource`.
- AdminWeb solo recibe el sistema visual; no se añadieron funciones administrativas, rutas ni permisos.
- Login, perfil, ajustes y demás identidad conservan su composición y solo adoptan tokens, tipografía y acabados compartidos.

## Controles de sincronización

- `sync-design.mjs --check`: tema, arena, responsive, componentes, logos, `DESIGN.md` de AdminWeb y dependencias/hojas tipográficas.
- `sync-identity.mjs --check`: identidad compartida Web/móvil.
- `sync-tournaments.mjs --check`: 22 módulos y 2 estilos de torneos desde móvil hacia Web; las páginas contenedoras y la navegación siguen independientes.
- Los tres controles quedan en verde.

## Verificación

| Control                                                 | Resultado          |
| ------------------------------------------------------- | ------------------ |
| Playwright Web focalizado (`e2e/tournament-v2.spec.ts`) | 25/25              |
| Lint / Stylelint / colores                              | Verde              |
| Prettier                                                | Verde              |
| Tipos E2E                                               | Verde              |
| Build Web / móvil / AdminWeb                            | Verde              |
| `sync-design`, `sync-identity`, `sync-tournaments`      | Verde              |
| `npm audit`                                             | 0 vulnerabilidades |

Recorridos reales con Backend `437d935`:

- Liga finalizada «Demo · Liga Apertura»: tabla, campeón y subcampeón reales.
- Eliminación directa finalizada «Demo · Eliminación Apertura»: Cuartos, Semifinal y Final.
- Grupos «B2 · grupos automático»: tablas congeladas, Eliminatorias y cuadro automático.
- Borrador «B2 · borrador móvil»: panel de publicación y formulario de edición.
- Partido real de semifinal: marcador, serie, historial y modal de reporte con evidencia.
- Evidencia privada real cargada desde SeaweedFS con URL firmada en el detalle de partido.
- Espectador real: solo lectura, sin gestión ni evidencias privadas.
- Navegación: la flecha desde Partidos conserva sección y filtro/página; desde el cuadro conserva Competición/Cuadro; desde un partido directo vuelve al torneo en Partidos. El botón Atrás del navegador conserva el estado. Un identificador inválido muestra un error de consulta, nunca el de guardado.
- AdminWeb: conectividad con API/PostgreSQL y tema unificado.

Capturas: `docs/revision-b3/` (Web, escritorio/tablet/móvil, ambos temas) y `docs/revision-b4/` (AdminWeb).

## Commits locales

FCMatch-Frontend:

- `b4a12d2` feat(web): reutilizar el núcleo móvil de torneos
- `e5a36b5` feat(web): adaptar torneos al shell de escritorio
- `67049ff` test(web): cubrir torneos B3 y layout responsive
- `2659b15` feat(design): unificar tema, tipografías y controles tri-cliente
- `d2b565f` docs: documentar B3/B4 y capturas de revisión
- `27cec5a` test(identity): alinear expectativa del listado Web/móvil
- `79d0f41` fix: calcular el récord de jugadores desde partidos confirmados
- `1b9d11a` fix: volver al torneo sin codificar la consulta
- `15687e2` test(web): cubrir navegación y errores de consulta

FCMatch-AdminWeb:

- `3d98b5d` chore: sincronizar sistema visual B4

## Pendientes reales

- La batería integral de regresión queda reservada para B5.
- Autenticación nativa, almacenamiento seguro, builds Android/iOS y R2 productivo siguen fuera de este bloque.
- No se publicó, no se fusionaron ramas y no se inició Fase 8.
