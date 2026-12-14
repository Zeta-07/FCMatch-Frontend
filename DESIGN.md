# Arena Elite — sistema visual FCMatch

**Estado:** ocho referencias y su implementación Arena Elite aprobadas por el propietario tras revisión personal el 28/11/2026. Los ajustes finales de acceso y rendimiento no autorizan rediseñar tipografía, campos ni navegación. Fuente visual local: `exports/renovacion-local-20261126/arena-elite/` del workspace. Sin proyecto ni consultas Stitch. Este documento aplica la metodología semántica de `design-md` a los HTML/PNG locales, no al antiguo sistema Stitch inconsistente. DERCAS, contrato y decisiones vigentes prevalecen.

## 1. Atmósfera e identidad

Competición digital premium: composición asimétrica, superficies profundas pero contenidas, geometría de campo decorativa, curvas generosas y tipografía atlética. La intensidad se concentra en el titular y en la identidad; los formularios siguen siendo claros y tranquilos. No es un tablero genérico de tarjetas iguales. Sin fotografías de fútbol real, fuentes remotas, efectos sobre los logos ni animación ambiental.

Los PNG oficiales se muestran completos, proporcionales y sin filtros: `Logo.png` para el tema claro y `Logo-modo-oscuro.png` para el tema oscuro, con favicons incluidos. Los originales permanecen intactos, sin recortes, filtros ni redibujado. La cabecera combina escudo y nombre FCMatch; en acceso móvil solo hay un escudo. El hero Web puede conservar el logo oscuro sobre una superficie profunda también en tema claro. Esa excepción visual no cambia la preferencia del usuario ni el logo de cabecera/favicon.

## 2. Paleta y roles

Los valores viven exclusivamente en `src/styles/themes.scss`, idéntico en Web, móvil y AdminWeb. La fuente canónica es Web; distribución mediante `scripts/sync-design.mjs`, sin imports entre repositorios. **Unificación tri-cliente (07/12/2026):** la paleta oscura suavizada, los tokens derivados y las tipografías Manrope Variable y Barlow Condensed del prototipo aprobado se comparten ya en las tres aplicaciones; el control verifica también las dependencias y hojas de fuente.

| Rol                | Oscuro    | Claro     | Uso                                            |
| ------------------ | --------- | --------- | ---------------------------------------------- |
| Azul noche / fondo | `#18212D` | `#F3F4F6` | Lienzo principal                               |
| Superficie         | `#253141` | `#FFFFFF` | Formularios y grupos de contenido              |
| Superficie elevada | `#2C3A4D` | `#FFFFFF` | Tarjetas y capas                               |
| Verde deportivo    | `#00FF87` | `#059669` | Identidad y grandes acentos                    |
| Acción accesible   | `#00FF87` | `#047857` | Botón principal, enlace importante y selección |
| Azul eléctrico     | `#3B82F6` | `#2563EB` | Profundidad geométrica y foco claro            |
| Texto principal    | `#F1F5F9` | `#111827` | Títulos y contenido                            |
| Texto secundario   | `#B8C5D4` | `#475569` | Ayuda, metadatos y etiquetas                   |
| Borde de controles | `#8299B1` | `#64748B` | Contraste de controles y separadores           |

El verde principal claro sobre blanco ofrece aproximadamente 3,77:1: no se usa como texto pequeño. El tono de acción sobre blanco ofrece 5,48:1. Estados conservan success/warning/danger/locked; no se reasigna el significado del color por estética. Los degradados y sombras derivan de los tokens mediante `color-mix`, nunca de literales en componentes.

## 3. Tipografía, forma y profundidad

- Familia local **Manrope Variable** para cuerpo e interfaz y **Barlow Condensed** para titulares, cifras y navegación deportiva, distribuidas con `@fontsource` y declaradas en `angular.json` de los tres clientes. Titular deportivo en cursiva y tracking compacto; solo en hero, títulos de pantalla y énfasis breve, nunca párrafos ni campos.
- Cuerpo de 16 px y secundario de 13–14 px; reflow y zoom prevalecen sobre cualquier altura de referencia. Números públicos con cifras tabulares, siempre ocho dígitos, no UUID visible.
- Controles de radio 16 px; paneles de 24 px; avatar circular. Altura táctil mínima de producto 44 px, acción principal 56 px. No bloquear tamaño de fuente del navegador.
- Oscuro: planos noche/azul carbón, borde tenue y halo verde/azul muy sutil. Claro: planos blancos/gris frío, sombra difusa y acentos esmeralda; el hero Web retiene profundidad en vez de invertirlo mecánicamente.
- Patrón de campo SVG decorativo con `currentColor`, oculto a tecnologías de asistencia. No contiene resultados ni representa un módulo de torneos implementado.

## 4. Componentes comunes

Fuente: `design-system/components/` y `design-system/styles/arena.scss`; copias versionadas por aplicación, sin imports de fuentes entre repositorios. Tokens de radio, acción, superficies, hero y sombras en `themes.scss`.

- **BrandLogo:** cambio automático por tema; variante explícita oscura solo para el hero profundo, con alternativa vacía si es decorativo.
- **ThemeToggle:** `ion-button` e `ion-icon` con sol para activar claro y luna para activar oscuro, etiqueta accesible que expresa la acción. Conserva `data-theme`, persistencia, favicon y aplicación anterior al render.
- **ArenaHero:** titular deportivo, mensaje FC Mobile, escudo decorativo solo en Web y geometría de campo. No añade funcionalidades.
- **TextField:** `ion-input` y botón de visibilidad existente; valor, selección, foco, estado y validaciones se conservan. `clearOnEdit=false` en password y supresión acotada de `::-ms-reveal` son invariantes, no se reimplementan por diseño.
- **Panel y acciones:** fondo elevado, borde suave, encabezado semántico, acciones agrupadas; primario inequívoco, acciones sensibles mantienen advertencia y confirmación.
- **Perfil:** avatar circular, identidad/ID real y acciones Editar/Ajustes claras. La foto se reemplaza mediante un editor previo: recorte cuadrado 1:1 con previsualización circular, arrastre con ratón o puntero táctil, zoom con control o pellizco y respeto a la orientación EXIF de la fotografía. «Cancelar» no envía nada y conserva el avatar vigente; «Guardar foto» muestra el procesamiento, el error o la confirmación, y la imagen anterior permanece si la carga falla. Se envían la imagen original y la región elegida en píxeles ya orientados, según el contrato; el cliente no guarda ni retransmite la foto original. Estadísticas e historial siguen en su estado disponible real; nunca copiar Vega, liga, torneos, métricas o historial sintéticos de las maquetas.
- **Feedback:** conservar `role=status/alert`, mensajes, errores, estado ocupado y botón de reintento. El acabado no sustituye su comportamiento.

## 5. Composición y adaptación

Web: cabecera de marca/navegación/tema; acceso asimétrico con hero amplio y formulario contenido. Recuperación, registro y acciones de cuenta extienden esa jerarquía sin duplicar lógica. Perfil con identidad protagonista y zonas reales de contenido. Pantallas estrechas reordenan, no recortan ni ocultan contenido para simular ajuste.

Móvil: componentes y scroll nativos Ionic, cabecera compacta, un solo logo en login, contenido lineal y acciones alcanzables. La navegación actual verificada tiene cuatro pestañas inferiores en este orden: **Torneos, Avisos, Perfil y Ajustes**. La ruta `/buscar` existe en móvil, pero no hay pestaña Buscar ni acceso visible desde Perfil en el código revisado; no documentar ese acceso como implementado. No se simulan Amigos ni funciones pendientes. No copiar el número de pestañas de una maqueta como autorización funcional. Espacios de teclado y safe areas no se validan como nativos con una captura de navegador.

AdminWeb: identidad común y shell técnico propio; únicamente estructura existente y conectividad. Sin cuentas administrativas nuevas, paneles estadísticos, CRUD, permisos o funciones de Fase 10. No reutiliza navegación del cliente.

### Evolución de la navegación por fases — decisión confirmada

La navegación actual de Fase 1 es transitoria: conforme se implementen y autoricen las fases correspondientes, **Ajustes se integrará dentro de Perfil** y **Buscar dentro de Amigos**. Esta decisión describe la evolución futura; no crea ahora Amigos, no reordena pestañas, cabeceras o rutas y no oculta destinos existentes. Web y móvil conservan por ahora su navegación funcional. Al ejecutar la fase correspondiente se actualizarán rutas, accesibilidad y regresiones, manteniendo Arena Elite y la independencia de AdminWeb.

### Acceso y verificación de correo

El inicio de sesión Web/móvil no contiene un enlace independiente «Verificar correo». El registro conserva la verificación obligatoria y el acceso desde el enlace recibido. El aviso y reenvío contextual aparecen **solo** ante HTTP401 con código `EMAIL_VERIFICATION_REQUIRED`: el Backend lo emite únicamente después de comprobar contraseña válida, usuario vigente y ausencia de bloqueo, cuando el correo sigue pendiente. Contraseña incorrecta y cuenta inexistente conservan el mismo error genérico `UNAUTHENTICATED`, sin aviso ni reenvío. Cambiar correo o contraseña, iniciar otro intento o abandonar la pantalla invalida la confirmación contextual; volver al valor anterior no recupera un aviso obsoleto. No se concede sesión ni tokens antes de verificar. La acción conserva el endpoint de reenvío, CSRF, límites y componentes/estilos actuales, sin modificar tipografía o campos.

### Notificaciones internas — Fase 2

Campana Web y pestaña móvil llevan a la misma bandeja: titular deportivo, panel único, filtros Todas/No leídas/Leídas y filas Ionic. Estado de lectura expresado con texto además del acento; fechas en horario local y contador global recibido del Backend, independiente de la página. Un contador no disponible no se sustituye por un cero ficticio. Carga, error con reintento manual, vacío, paginación y confirmación de eliminación global son parte del diseño, no estados omitidos. Los botones sensibles explican que borrar leídas afecta también a otras páginas.

La campana conserva un objetivo nativo de 44 px. Los segmentos Ionic comparten una capa global en `styles/arena.scss`: texto no seleccionado `--text-secondary`, seleccionado `--text-primary`, indicador `--arena-action` y texto iOS `--color-on-primary`. Así se corrige el `--color: initial` de Ionic, que dejaba la opción inactiva casi negra sobre la superficie oscura. Contraste medido AA: no seleccionado 12,90:1 oscuro / 6,89:1 claro; seleccionado MD 18,33/16,12; iOS 14,27/5,48. Al abandonar la bandeja se retira el contenido privado antes de que Ionic cachee/desacople la vista; al entrar se reconstruye y revalida. Las acciones que retiran filas recuperan foco en el encabezado sin afectar otra página o revisión de sesión.

No hay datos sintéticos en la aplicación, creación pública de avisos, correo, push ni enlaces externos extraídos de payloads. Los eventos de negocio y sus destinos protegidos se incorporarán con sus módulos según el plan. Hasta entonces la bandeja real puede estar vacía; una referencia a un destino aún no implementado informa esa limitación sin simular Amigos, torneos o partidos. No se invoca Stitch ni se generan maquetas nuevas.

## 6. Accesibilidad y regresiones

### Torneos — Fase 4, Bloque B

El bloque autorizado añade Torneos a la barra Web y como primera pestaña móvil. En la navegación actual verificada, Web conserva la barra superior (Torneos, Buscar usuarios, Mi perfil, Ajustes), la campana de notificaciones y sus rutas por característica; móvil usa cuatro pestañas inferiores: Torneos, Avisos, Perfil y Ajustes. No hay pestaña Amigos ficticia. El inicio por marca abre Torneos; el login normal conserva Perfil y el acceso desde invitación vuelve únicamente a una ruta local `/join/:code` validada.

Las nuevas vistas extienden Arena Elite con paneles, titulares deportivos, listas y formularios Ionic: lista privada, configuración, vista general única, miembros/administración y confirmación de ingreso/espectador. Estados de carga/error/vacío, reintento y confirmaciones sensibles forman parte de la interfaz. Los roles se muestran con texto; el Backend sigue autorizando cada acción. La Fase 4 no incluía partidos, tablas, cuadros, estadísticas ni inicio competitivo; la Fase 5 añade la competición eliminatoria descrita abajo. El origen público Web configurable permite compartir desde móvil enlaces que abren el Web Cliente.

La limpieza de DOM/datos al abandonar páginas Ionic y las guardas de revisión de sesión/generación se extienden al módulo. La UI de AdminWeb no cambia: solo recibe contrato y configuración compartida sin consumir funciones deportivas. Temas y logos permanecen idénticos, sin nuevos tokens de color ni recursos visuales externos.

### Competición eliminatoria — Fase 5, Bloque B

La vista general única del torneo incorpora **Competición** sin duplicar lógica competitiva: el cuadro, los cruces, el ganador, el avance y el campeón llegan decididos por el Backend. Liga y grupos conservan un aviso honesto de fase pendiente y no generan partidos.

- **Formulario.** Nombre, formato y máximo de participantes se marcan con asterisco y una leyenda general; descripción, insignia y fecha se identifican como opcionales. Los límites se muestran según el formato elegido y los errores aparecen junto al campo. Se puede guardar un borrador incompleto y el botón indica «Guardar borrador» hasta completar lo necesario.
- **Inicio y organización de enfrentamientos.** El organizador elige entre «Sorteo automático» (opción recomendada y predeterminada) y «Organización manual» (alternativa avanzada). La manual muestra cuatro participantes por página, posición global, usuario e ID público y controles Subir/Bajar de 44 px que permiten mover entre páginas sin duplicar ni perder el orden. El inicio se habilita al guardar la organización manual; el sorteo automático se aplica al iniciar si no se guarda. Los pases directos a la siguiente ronda sustituyen el término técnico «byes». El Resumen anuncia «Todo listo para comenzar…» solo cuando el torneo está abierto, es eliminación directa y reúne entre el mínimo y el máximo de participantes; si faltan, invita a completar el mínimo.
- **Cuadro.** Columnas horizontales por ronda con etiquetas Final, Semifinal, Cuartos, Octavos, Ronda de 32/64; conectores CSS con tokens entre cruces y separación vertical calculada por `--slot`/`--child-ties`, sin líneas que atraviesen otras tarjetas. Los encabezados de ronda permanecen en el flujo y no se superponen a las tarjetas; el panel usa hasta el 85 % de la altura de la ventana y conserva el desplazamiento horizontal. Cada cruce muestra participantes (avatar solo cuando la identidad se conoce), marcador global de los partidos confirmados, detalle de ida/vuelta/adicionales normalizado al orden del cruce, estado con texto y ganador con check más nombre en color success. Los marcadores se leen siempre primera fila–segunda fila y el global se etiqueta explícitamente. Los pases directos y el W.O. se identifican sin inventar marcadores. Un ganador pasa a la ronda siguiente cuando se resuelven los dos cruces que la alimentan, conforme al DERCAS; no se adelanta un avance ni se crea un W.O. ficticio. 320/390 px ocultan avatares para dar más espacio al nombre. Los controles mantienen objetivos táctiles de 44 px y lectura por teclado.
- **Partidos y paginación.** Las listas de Mis torneos, Partidos, Participantes y Organización manual comparten `fc-pagination`: cuatro elementos por página, Anterior/Siguiente, página actual e indicador «Mostrando 1–4 de N»; los controles se ocultan con cuatro elementos o menos. Cada lista conserva su página y filtros al volver de un detalle, se reinicia al cambiar filtros y se ajusta si se eliminan elementos. En el detalle, el marcador grande usa el resultado confirmado o el reportado (con la nota «Marcador reportado, pendiente de confirmación»); sin marcador se muestra «Sin resultado» y nunca tres guiones. La serie lista sus partidos con local/visitante, usa «Sin resultado» en los pendientes y añade el global en el orden del cruce. En Web, la barra superior mantiene Torneos activo al abrir `/partidos/:id`; la app móvil conserva su navegación de pestañas y el retorno al torneo.
- **Navegación interna.** Resumen, Competición, Partidos, Participantes y Administración son botones tipo chip con icono, estado activo y `aria-current`; no usan enlaces subrayados. Partidos aparece cuando el cuadro ya existe. La sección activa se actualiza con el desplazamiento y se conserva al volver de un detalle, junto con las restricciones de rol y estado.
- **Reportes y evidencias.** Formulario propio del jugador con goles del local/visitante, contexto de nombres y **una única evidencia** PNG, JPG o WebP de hasta 5 MiB, con textos en singular. La imagen se previsualiza completa con `object-fit: contain` —nunca se recorta— y puede sustituirse o quitarse antes de enviar; la edición exige una imagen nueva y reinicia el plazo de 24 h. El listado y el detalle conservan la lectura de **dos evidencias históricas** y los MIME anteriores; las evidencias privadas se consultan bajo demanda con URL firmadas y caducidad visible, y al finalizar se sustituyen por el aviso de borrado automático. Confirmación/disputa del rival, resolución y registro directo de moderación conservan sus confirmaciones. La auditoría paginada se conserva y traduce las acciones al español.
- **Permisos y tercero.** La UI solo ofrece acciones que el Backend autoriza; un moderador implicado no confirma ni resuelve su partido. El organizador designa tercero temporal entre miembros activos ajenos al cruce. Espectadores ven cuadro y resultados confirmados por enlace, sin acciones ni evidencias.
- **Cancelación y retirada en curso.** «Cancelar torneo» aparece al organizador en borrador, abierto y en curso, con confirmación que explica que la competición se detiene, que los partidos sin confirmar se cancelan y que se conservan resultados confirmados, historial, auditoría y evidencias mientras siga cancelado. «Retirarme del torneo» aparece al participante activo en torneos abiertos o en curso; la confirmación explica la liberación de cupo o el avance del rival por W.O. con los resultados confirmados intactos. Si quien se retira es organizador o colaborador, conserva su rol de moderación. Ambas acciones usan botones de peligro con icono, diálogo con etiqueta específica («Cancelar torneo», «Retirarme») y objetivos táctiles de 44 px; tras ejecutarse desaparecen y la competición cancelada deja de ofrecer acciones pendientes.
- **Notificaciones.** Un aviso de partido abre `/partidos/:id`; una nueva jornada o fase abre la sección Competición del torneo. Ningún destino se convierte en URL arbitraria.
- **Estados.** Carga, error con reintento, vacío, confirmaciones sensibles y mensajes en español forman parte de cada panel. Los estados de partido mantienen success/warning/danger/locked; la disputa usa danger, no el verde de acción. El campeón se presenta una sola vez, con panel success y trofeo, sin duplicarlo en Resumen.

Foco visible en la parte nativa habilitada de Ionic, nombres accesibles, etiquetas persistentes, contraste objetivo AA sobre fondos reales y movimiento reducido. Validar oscuro/claro, teclado, 320/390/768/1440 px y reflow/zoom. No usar overflow oculto para esconder pérdida de contenido. Datos largos y errores pueden aumentar altura y deben poder desplazarse.

Las capturas de referencia sirven para composición/materialidad, no para imponer datos falsos ni una altura fija. Comparación visual por inspección de la aplicación, no regeneración de maquetas. Reutilizar las suites existentes, incluyendo contraseñas/S7-B-001/S7-D-002; no bajar umbrales, relajar presupuestos o modificar workflows para obtener verde. Registrar advertencias de presupuesto y límites reales del chequeo de tipos E2E. Esta documentación no certifica WCAG global ni Android/iOS nativo.

## 7. Integración móvil del prototipo de Torneos (corregida el 05/12/2026)

El propietario aprobó el prototipo `prototipo-torneos-movil/` como referencia visual y de interacción **obligatoria**. La app móvil se corrigió para reproducir sus plantillas, componentes y estilos, sustituyendo las vistas intermedias anteriores por una adaptación directa conectada al Backend de Fase 7. B3 reutiliza esa base en Web y B4 unifica el sistema visual en los tres clientes.

### 7.1 Estrategia de integración

- Se copiaron al móvil los componentes y pantallas del prototipo (`fc-emblem`, `fc-avatar`, `fc-status`, `fc-pager`, confirmación modal, listado, vista general, inicio, formulario y detalle de partido) y se reutiliza su hoja `prototype.scss` completa, sin inventar una segunda interpretación visual.
- La app móvil pasa a **modo Material (`md`)** de Ionic, igual que el prototipo, para que cabeceras, campos, popovers, segmentos y botones coincidan.
- Los datos ficticios, el simulador de roles, el matraz de revisión, el reinicio de datos y los resultados simulados **no se trasladaron**. La UI consume la API real y el Backend decide permisos, estados, clasificación y avance.
- Los tipos y el cliente API se sincronizan desde el contrato de Fase 7. `sync-tournaments.mjs` distribuye desde móvil a Web los módulos de datos, los componentes de sección y los estilos de torneo; las páginas contenedoras y la navegación de cada cliente siguen independientes.

### 7.2 Identidad y tema

- Manrope Variable para cuerpo y Barlow Condensed para titulares, cifras y navegación deportiva, con paquetes locales `@fontsource`.
- Paleta oscura del prototipo: `#18212D` lienzo, `#253141` superficie, `#2C3A4D` elevada, `#00FF87` acción, `#F1F5F9` texto. El tema claro conserva la equivalencia esmeralda.
- **Sincronizado en los tres clientes (07/12/2026):** `themes.scss`, `responsive.scss`, `arena.scss`, los componentes de `design-system/components`, los logos y las tipografías se distribuyen con `sync-design.mjs`. El control verifica además que Web, móvil y AdminWeb declaren las dependencias de `@fontsource` y las hojas de Manrope/Barlow en `angular.json`.
- El borde de controles del tema oscuro se mantiene en `#8299B1` para conservar el objetivo AA de 3:1 sobre la superficie.

### 7.3 Pantallas portadas

- **Listado:** tarjetas del prototipo, filtros por segmento, paginación de cuatro y progreso solo en torneos en curso. El progreso y el campeón de las tarjetas visibles se cargan de forma diferida para no saturar la API. La cabecera muestra solo el logo oficial, ampliado, y el botón verde «+ Crear torneo» vive junto al título.
- **Vista general:** banda de identidad, tres cifras, secciones Resumen / Tabla-Grupos-Cuadro / Eliminatorias / Partidos / Jugadores / Gestión, con la pestaña Eliminatorias conservada si existen cruces. Los jugadores retirados o expulsados conservan su nombre y una etiqueta de condición en partidos, cuadro y resultados, derivada de `participationStatus`.
- **Inicio:** pantalla independiente con vista previa de cruces, sorteo aleatorio y edición manual tocando jugadores. La vista previa usa el mismo sembrado espejo que el Backend (`1 vs último`, `2 vs penúltimo`), por lo que coincide con el cuadro que se genera; el orden se envía como siembra manual y el Backend valida.
- **Formulario:** nombre obligatorio, Eliminación directa por defecto, capacidad inicial de 8 con controles −/+, insignias visuales, descripción plegable y sin fecha de inicio. «Publicar torneo» envía `publication: "open"`; «Guardar borrador» envía `publication: "draft"` y conserva el torneo completo sin abrir inscripciones. Un borrador se publica después desde Resumen o Gestión.
- **Detalle de partido:** marcador, plazo de 24 h, evidencia real con URL firmada, reporte/edición, confirmación, disputa, resolución, registro directo, tercero de confianza, historial desplegable y serie con global.
- **Grupos:** tablas por grupo, sorteo y edición manual con intercambio de jugadores. Al cerrarse la fase regular, el Backend crea el cuadro automáticamente; la app no ofrece validar ni aprobar cruces. Un estado legado `awaiting_validation` se muestra como aviso informativo con opción de actualizar. En distribución manual se oculta el sorteo, se conserva el borrador al cambiar de modo y las instrucciones solo aparecen al editar.
- **Gestión:** tarjetas independientes de invitación, competición, organización y cancelación; en finalizado/cancelado queda en solo lectura y sin acciones.
- **Espectador:** vista pública reconstruida con la identidad del prototipo (banda, cifras, tablas, cuadro, calendario y resultados) usando solo endpoints `spectate`; mantiene solo lectura y oculta evidencias privadas y acciones de gestión.

### 7.4 Decisiones de adaptación

- La fecha de inicio desaparece del formulario; no se envía `startDate`. El historial existente se conserva.
- El formulario separa «Publicar torneo», «Guardar borrador» y «Cancelar». El borrador es completo y persistente; publicar usa `PATCH` con `publication: "open"` y no inicia la competición. No se permite volver de abierto a borrador.
- Los textos que mencionaban «siembra» se sustituyen por «cruces» y la competición no ofrece inicio con menos jugadores de los exigidos.
- La transición de grupos a eliminatorias la ejecuta el Backend de forma atómica al completarse la fase regular. La app elimina los botones y llamadas de validación manual; solo refresca los datos.
- Las estadísticas de goleador y mejor defensa y el botón «Compartir» se retiran del Resumen hasta que Fase 8 entregue `/stats` y `/summary` desde el Backend. El campeón y subcampeón siguen siendo los reales del cuadro.
- La expulsión exige explicación de 1–500 caracteres y confirmación explícita. El Backend audita la baja con responsable, afectado, categoría, explicación y consecuencias, y envía un aviso privado genérico `participation_ended`; la app no reconstruye esa información ni muestra el motivo en la notificación.
- Los partidos `blocked` se muestran como «Bloqueado», sin reportar ni registrar, hasta que se confirmen los partidos previos que los alimentan. El código `MATCH_BLOCKED` se traduce con el mensaje del Backend y no se confunde con `MATCH_STATE_CONFLICT`.
- La sección Jugadores usa `participationStatus` del contrato: activos, retirados, expulsados, descalificados y el pasado legado `unknown` conservan nombre e identidad. Solo `active` cuenta para cupos, inicio, estadísticas y acciones. Un organizador o colaborador retirado conserva su rol, permisos y la sección Gestión aunque no tenga partidos. `unknown` se muestra como «Sin historial», sin inventar un retiro. Las nuevas asignaciones de colaborador solo ofrecen jugadores activos.
- Los avisos de error y confirmación son contextuales y se limpian al navegar; las operaciones recargan los datos del torneo sin exigir refresco manual.

### 7.5 Verificación

- Comparación visual directa con el prototipo en 320 y 393 px, en ambos temas, para listado, formulario, resumen, inicio, tabla/grupos, cuadro, partidos, detalle, jugadores, gestión, espectador y estados finalizados/cancelados.
- Playwright móvil con API interceptada cubre listado y paginación, identidad de expulsados, expulsión con explicación, retiro de organizador/colaborador sin partidos, borrador y publicación, `MATCH_BLOCKED`, aviso de baja, transición automática de grupos, grupos manuales, resumen sin estadísticas incompletas, cabecera, reporte con evidencia, confirmación, resolución, registro directo, espectador, 320 px y ambos temas.
- `lint`, `format`, `build`, tipos E2E, auditoría, `sync-design --check`, `sync-identity --check` y `sync-tournaments --check` en verde. La suite completa de identidad/notificaciones no se repite en esta revisión focalizada.
- Límites: autenticación nativa y almacenamiento seguro de Capacitor, builds Android/iOS y R2 productivo siguen fuera de este bloque. Las capturas de navegador no certifican comportamiento nativo.

### 7.6 Web Cliente B3 y unificación visual B4

- **Base reutilizada.** Web importa desde móvil los tipos generados, el cliente de torneos y partidos, `PrototypeStore`, los componentes `fc-avatar`, `fc-emblem`, `fc-status`, `fc-pager`, `fc-confirm-dialog`, `fc-brand` y las secciones Resumen, Tabla/Grupos, Cuadro, Partidos, Jugadores y Gestión. No se creó un segundo backend ni se duplicaron reglas competitivas.
- **Shell Web.** Las páginas contenedoras usan `fc-page-frame` (cabecera de marca, navegación superior, campana y tema) y conservan rutas, guardas y autenticación propias de Web. `PageFrame` admite un pie proyectado para formularios y detalle de partido.
- **Escritorio.** El contenido se limita a 82 rem con dos columnas para tarjetas de torneo, cabecera de identidad extendida, navegación de secciones en una fila y tablas/cuadro a ancho completo. En grupos, las tablas se distribuyen en dos columnas; en Gestión, las tarjetas usan dos columnas y la cancelación ocupa la fila completa. Los formularios se centran a 54 rem y sus acciones quedan alineadas a la derecha. Los modales conservan el ancho contenido del diseño móvil.
- **Alcance funcional.** Eliminación directa, Liga y Grupos + eliminación; borradores y publicación; invitación y código; inicio; reporte con evidencia; confirmación, disputa y resolución; registro directo; evidencias privadas; auditoría; jugadores, bajas y colaboradores; notificaciones; espectador; A1–A4 y `MATCH_BLOCKED`. No se reintroduce la validación manual de cruces ni se añaden funciones de Fase 8.
- **Unificación.** `themes.scss`, `responsive.scss`, `arena.scss`, los cuatro componentes compartidos de `design-system/components`, los logos y las hojas Manrope/Barlow son idénticos en Web, móvil y AdminWeb. AdminWeb solo recibe el sistema visual; no incorpora funciones administrativas nuevas. Login, perfil, ajustes y demás módulos de identidad conservan su composición y solo adoptan tipografía, tokens y acabados compartidos.
- **Controles.** `sync-design.mjs` verifica tema, arena, componentes, logos, `DESIGN.md` de AdminWeb y dependencias/hojas tipográficas; `sync-tournaments.mjs` verifica los módulos y estilos compartidos de torneos desde móvil hacia Web; `sync-identity.mjs` mantiene la identidad compartida.

## 8. Refinamiento R2 — cabecera Web y notificaciones (12/12/2026)

- **Cabecera compacta.** `fc-page-frame` mantiene la marca, navegación, campana y tema. Altura principal 4.75rem y de detalle 4rem, con logo proporcional (7.5rem/6.25rem). En ≤40rem marca y acciones comparten fila y la navegación se convierte en una tira de iconos con etiqueta accesible, `aria-current` y 44px; destinos y orden no cambian. En 48–64rem las etiquetas permanecen en una fila propia. Alturas medidas: 106.6px en 320/390 (antes 241/189), 132.9px en 768 y 77px en 1440 (antes 101).
- **Coherencia.** Principal y detalle comparten paddings, marca y densidad; el detalle es algo más bajo sin igualar todas las alturas. No se alteran hero, login, perfil ni la identidad aprobada.
- **Notificaciones.** Una sola cabecera visible («Tu actividad, al día.») con subtítulo y contador; se elimina el título duplicado de la bandeja y el título visible recupera el foco tras las mutaciones. Acciones secundarias agrupadas en una barra compacta con `ion-button`; filas densas con acciones en línea, sin botones de ancho completo en pantallas estrechas. Se conservan estados, confirmaciones, segmentos y los avisos de R1.1.
- **Escritorio.** Acciones principales contenidas: 24rem dentro del contenido y 26rem en el pie, manteniendo `expand="block"` de Ionic dentro de su contenedor.
- **Base técnica.** Solo variables y propiedades de Ionic/Angular, componentes compartidos y tokens de Arena Elite; sin colores, dependencias ni estilos propios nuevos. La página de notificaciones es la misma para Web y móvil; cada cliente conserva su cabecera.

## 9. R2 móvil — cabeceras principales unificadas (13/12/2026)

- **Componente único.** `fc-brand-header` reúne la cabecera de Torneos, Perfil, Avisos y Ajustes: `ion-header`/`ion-toolbar` de Ionic, logo por tema con contenedor de 8.5rem y compensación CSS de los 864px transparentes por lado del PNG (cresta visible ≈51×56 px pegada al inicio del bloque y a 8px del nombre), nombre «FCMatch» (1.25rem/800), altura 4.75rem, padding 1rem/0.5rem, borde inferior sutil y sin sombra. El botón de tema (44px) ocupa el extremo derecho en todas. La vuelta se declara con sus entradas `back`/`historyBack` y se dibuja dentro del componente (botón de historial o enlace fijo), sin proyectar el control a través de bloques de control; las acciones públicas se proyectan con `ngProjectAs`.
- **Torneos, Perfil y Avisos** comparten así marca, tamaño, alineación, altura, texto, sombra y control de tema. Se eliminaron la cabecera propia de Torneos y las reglas móviles de `identity-header` que quedaron sin uso.
- **Títulos principales.** En móvil, «Tus torneos», «Mi perfil», «Avisos» y «Ajustes» usan Barlow Condensed itálica, peso 700, `clamp(2rem, 8.5vw, 2.6rem)`, línea 0.95 y tracking compacto, igual que el titular deportivo aprobado. Web conserva su escala.
- **Avisos.** En móvil, Actualizar ocupa su propia fila y Marcar todas / Eliminar leídas comparten una cuadrícula de dos columnas con 44px; Web mantiene su distribución actual. La página se apoya en componentes Ionic y en los tokens existentes.
- **Límites.** Cambios exclusivamente de presentación; sin tocar rutas, permisos, datos ni lógica. Validado por comparación de métricas y capturas en ambos temas a 320/390px; no sustituye la validación nativa.

## 10. R3 — filtros de Partidos

- Los cinco estados principales permanecen visibles. Un único botón Ionic «Filtros» abre un panel compacto para Jugador y Jornada o ronda; muestra el número de criterios adicionales aplicados y su resumen textual, sin depender únicamente del color.
- Modal Ionic con etiquetas persistentes, geometría y superficies Arena Elite, altura por contenido y scroll en poca altura. «Aplicar» confirma el borrador y vuelve a la primera página; «Limpiar» vacía solo el borrador (requiere aplicar); «Cancelar», Escape o fondo conservan los criterios vigentes. El filtro principal de estado no se borra.
- La misma sección y estilos se distribuyen de móvil a Web. Se reutiliza `MatchQuery` con identificador público del jugador y jornada numérica más fase, sin modificar contratos, datos, carga competitiva ni permisos. Las opciones proceden de los partidos recibidos, incluidas identidades históricas.
- Filtros y página se conservan por torneo en memoria de sesión, también al reconstruir la sección después de consultar un perfil. El desplazamiento se recuerda por torneo y sección mediante `ion-content`; se restaura al volver del detalle después de cargar los datos. Se preservan las cabeceras y mecanismos de retorno aprobados en R2.

## 11. Cierre R4 — conciliación de R1 a R3.1 y calidad (14/12/2026)

- **R1.** En Jugadores, el organizador se presenta una sola vez con la identidad y condición que entrega el Backend, sin introducirlo en el conjunto competitivo cuando no participa ni alterar cupos. «Grupo» no se duplica como prefijo en Partidos. Los diálogos y pies de formulario permiten scroll dentro del alto disponible en poca altura o texto al 200 %, sin ocultar acciones ni reducir tipografía. Los objetivos táctiles mínimos son 44 px sin ampliar los iconos.
- **R1.1.** El diálogo de bajas distingue retirada, expulsión y descalificación, conserva la categoría ante errores y solo muestra explicación y nota de privacidad cuando existe texto autorizado; ofrece «Ver torneo» sin cambiar roles ni navegación. La altura se ajusta al contenido con panel desplazable. La retirada voluntaria propia no genera autoaviso y los avisos históricos no se borran.
- **R3.1.** Los dos `ion-select` de filtros (Jugador y Jornada o ronda) conservan interfaz popover y reciben `interfaceOptions.cssClass` común `match-filter-options`; una regla global acotada fija `--max-height: min(19rem, calc(100dvh - 2rem))`, dejando aproximadamente 5–6 opciones visibles con scroll nativo y sin buscador, paginación ni componentes nuevos.
- **Navegación y evolución.** La navegación móvil actual tiene cuatro pestañas: Torneos, Avisos, Perfil y Ajustes. `/buscar` existe como ruta, pero no hay enlace visible desde Perfil en el código revisado; no debe afirmarse ese acceso como implementado. La decisión futura de integrar Ajustes dentro de Perfil y Buscar dentro de Amigos se mantiene pendiente de su fase autorizada y no justifica reorganizar ahora.
- **R4 completado.** `@defer ConfirmDialog` y `ToastController` dinámico reducen el bundle inicial (~730 → 630 kB) sin cambiar umbrales, diseño o funcionalidad; persisten los avisos de presupuesto inicial y de estilos heredados. Prettier LF queda normalizado y verificado en los cuatro paquetes; la prueba móvil usa cuatro pestañas reales y conserva la cobertura de `/buscar`. El sistema visual compartido se sincroniza también con AdminWeb sin añadir funciones administrativas. Informe final: `docs/r4-informe-final-2026-12-14.md`.
- **Referencias y límites.** Referencias oficiales contrastadas: Angular, Ionic, Playwright y Prettier; política de skills en `FCMatch-Backend/docs/skills-policy.md`. AdminWeb comparte este `DESIGN.md` y el sistema visual, sin funciones administrativas nuevas mientras sigan pendientes de definición. Actualizaciones de dependencias, validación nativa, staging/SSE y tiendas quedan fuera de R4. Sin push ni merge.
