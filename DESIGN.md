# Arena Elite — sistema visual FCMatch

**Estado:** ocho referencias y su implementación Arena Elite aprobadas por el propietario tras revisión personal el 28/11/2026. Los ajustes finales de acceso y rendimiento no autorizan rediseñar tipografía, campos ni navegación. Fuente visual local: `exports/renovacion-local-20261126/arena-elite/` del workspace. Sin proyecto ni consultas Stitch. Este documento aplica la metodología semántica de `design-md` a los HTML/PNG locales, no al antiguo sistema Stitch inconsistente. DERCAS, contrato y decisiones vigentes prevalecen.

## 1. Atmósfera e identidad

Competición digital premium: composición asimétrica, superficies profundas pero contenidas, geometría de campo decorativa, curvas generosas y tipografía atlética. La intensidad se concentra en el titular y en la identidad; los formularios siguen siendo claros y tranquilos. No es un tablero genérico de tarjetas iguales. Sin fotografías de fútbol real, fuentes remotas, efectos sobre los logos ni animación ambiental.

Los PNG oficiales se muestran completos, proporcionales y sin filtros. La cabecera combina escudo y nombre FCMatch; en acceso móvil solo hay un escudo. El hero Web puede conservar el logo oscuro sobre una superficie profunda también en tema claro. Esa excepción visual no cambia la preferencia del usuario ni el logo de cabecera/favicon.

## 2. Paleta y roles

Los valores viven exclusivamente en `src/styles/themes.scss`, idéntico en Web, móvil y AdminWeb. La fuente canónica es Web; distribución mediante `scripts/sync-design.mjs`, sin imports entre repositorios. **Excepción temporal autorizada (05/12/2026):** la app móvil adoptó la paleta, tipografías y tokens del prototipo aprobado de Torneos; Web y AdminWeb conservan la versión anterior hasta su sincronización tri-cliente (§7).

| Rol                | Oscuro    | Claro     | Uso                                            |
| ------------------ | --------- | --------- | ---------------------------------------------- |
| Azul noche / fondo | `#0B0F19` | `#F3F4F6` | Lienzo principal                               |
| Superficie         | `#1E2430` | `#FFFFFF` | Formularios y grupos de contenido              |
| Verde deportivo    | `#00FF87` | `#059669` | Identidad y grandes acentos                    |
| Acción accesible   | `#00FF87` | `#047857` | Botón principal, enlace importante y selección |
| Azul eléctrico     | `#3B82F6` | `#2563EB` | Profundidad geométrica y foco claro            |
| Texto principal    | `#F9FAFB` | `#111827` | Títulos y contenido                            |
| Texto secundario   | `#CBD5E1` | `#475569` | Ayuda, metadatos y etiquetas                   |

El verde principal claro sobre blanco ofrece aproximadamente 3,77:1: no se usa como texto pequeño. El tono de acción sobre blanco ofrece 5,48:1. Estados conservan success/warning/danger/locked; no se reasigna el significado del color por estética. Los degradados y sombras derivan de los tokens mediante `color-mix`, nunca de literales en componentes.

## 3. Tipografía, forma y profundidad

- Familia local `system-ui, sans-serif`, sin descargas. Titular deportivo de peso 900, cursiva y tracking compacto; solo en hero y énfasis breve, nunca párrafos ni campos.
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

Móvil: componentes y scroll nativos Ionic, cabecera compacta, un solo logo en login, contenido lineal y acciones alcanzables. Fase 2 incorpora la pestaña funcional Notificaciones con contador, conservando Perfil, Buscar y Ajustes hasta las fases autorizadas de su reorganización. No se simulan Torneos ni Amigos pendientes. No copiar el número de pestañas de una maqueta como autorización funcional. Espacios de teclado y safe areas no se validan como nativos con una captura de navegador.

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

El bloque autorizado añade Torneos a la barra Web y como primera pestaña móvil, conservando Buscar, Perfil, Ajustes y Notificaciones hasta sus fases de reorganización. No hay pestaña Amigos ficticia. El inicio por marca abre Torneos; el login normal conserva Perfil y el acceso desde invitación vuelve únicamente a una ruta local `/join/:code` validada.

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


## 7. Integración móvil del prototipo de Torneos (05/12/2026)

El propietario aprobó definitivamente el prototipo `prototipo-torneos-movil/` para la app móvil. La integración se limita a `mobile/` y a los contratos/tipos compartidos; Web y AdminWeb no se rediseñan en este bloque. El Backend sigue siendo la única fuente de verdad de permisos, estados, clasificaciones, cuadros y resultados.

### 7.1 Identidad temporal de la app móvil

- Tipografía local con paquetes `@fontsource-variable/manrope` y `@fontsource/barlow-condensed` (500/600/700/800 y 700 itálica), sin fuentes remotas. Cuerpo `Manrope Variable`; titulares y cifras destacadas `Barlow Condensed` en cursiva.
- Paleta oscura del prototipo: lienzo `#18212D`, superficie `#253141`, superficie elevada `#2C3A4D`, acento `#00FF87`, secundario `#3B82F6`, texto `#F1F5F9`, secundario `#B8C5D4`. El tema claro conserva la equivalencia esmeralda.
- `--border-color` oscuro sube a `#8299B1` para que el borde de controles alcance ≥3:1 sobre la superficie (objetivo WCAG AA de componentes). `--border-subtle` permanece tenue para separadores decorativos.
- Tokens derivados nuevos se consumen solo mediante `var(--...)`: `--bg-elevated`, `--bg-subtle`, `--border-subtle`, `--font-body`, `--font-display`, `--arena-action`, `--arena-radius-panel`, `--danger-solid`, `--color-on-danger`.
- **Pendiente:** sincronizar `themes.scss` y esta sección con Web y AdminWeb en sus propios PR. Mientras dure la divergencia, `node scripts/sync-design.mjs --check` falla por diseño y se documenta como pendiente; no se relaja el control de colores.

### 7.2 Estructura de la app móvil

- Navegación inferior de cuatro destinos: **Torneos, Avisos, Perfil y Ajustes**. «Buscar usuarios» pasa al icono de la cabecera; Amigos sigue fuera de alcance (Fase 8). Las etiquetas no se parten a 320 px.
- Vistas nuevas específicas de móvil, sin reemplazar las páginas compartidas de Web: listado integrado, detalle integrado, detalle de partido, formulario integrado y vista pública de espectador/inscripción.
- El listado usa tarjetas con insignia geométrica, estado con texto, filtros por segmento (Todos, En curso, Abiertos, Borrador, Historial), paginación de cuatro y acceso a crear/unirse por código.
- El detalle conserva una única vista general con secciones Resumen, Tabla/Grupos/Cuadro, Eliminatorias (cuando existe), Partidos, Jugadores y Gestión. Las secciones son `ion-segment` desplazable; la fase se resume en tres cifras.
- El cuadro añade chips de ronda sincronizados con el desplazamiento horizontal y conserva la lectura de ida/vuelta/adicional decidida por el Backend.
- El detalle de partido agrupa marcador, plazo automático de 24 h, disputa, reporte/edición, respuesta del rival, resolución, registro directo, tercero autorizado, evidencias privadas e historial en tarjetas; las confirmaciones usan el diálogo propio con consecuencias e irreversibilidad.
- El formulario reagrupa identidad, formato y participantes en tres pasos visuales con insignia, formatos y modalidad como selectores táctiles; conserva validaciones, guardado de borrador y errores del formulario compartido.
- La vista de espectador consume los endpoints públicos de tabla, calendario, grupos y cuadro: muestra campeón, tabla/grupos, cruces, calendario y resultados confirmados sin acciones ni evidencias.

### 7.3 Reglas que no se duplican

- No se trasladan datos ficticios, simulaciones, controles de revisión ni lógica competitiva del prototipo.
- Los permisos, la habilitación de acciones, los estados terminales (finalizado/cancelado), la clasificación y el avance siguen viniendo del Backend. La UI solo oculta acciones que el servidor no autorizaría.
- Los componentes compartidos de Web y los archivos distribuidos por `sync-tournaments.mjs` no se editan para el rediseño móvil. El script deja de distribuir las suites de torneos a móvil: Web mantiene la suite compartida y móvil incorpora `e2e/integrated-tournament.spec.ts`.

### 7.4 Verificación y límites

- Se revisaron recorridos reales de Liga, Grupos y Eliminación (creación, inicio, resultados, validación de cruces, cuadro, disputa, W.O., finalización) contra el Backend de Fase 7 en una base aislada.
- Pruebas móviles: tipos E2E, lint, formato, build y Playwright con API interceptada (incluye 320 px, ambos temas, espectador, evidencias y plazo de 24 h).
- Límites vigentes: autenticación nativa y almacenamiento seguro de Capacitor, compilaciones Android/iOS y R2 productivo quedan fuera de este bloque. Las capturas de navegador no certifican comportamiento nativo.
