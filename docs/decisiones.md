# Decisiones técnicas — Fase 0

## Fase 5 Bloque B — competición eliminatoria Web/móvil — 02/12/2026

El propietario autoriza exclusivamente el Bloque B sobre el Backend de Fase 5 ya verificado. Se implementa la competición de eliminación directa en Web y móvil con una sola vista general ampliada, sin duplicar reglas, permisos, avance ni resolución de empates: el cuadro, los ganadores, los byes/W.O., el partido adicional y el campeón proceden del Backend. Liga y grupos muestran un aviso de fase pendiente y no generan datos ficticios. [Informe y resultados](fase-5-bloque-b.md).

## Correcciones de revisión visual Fase 5 Bloque B - 02/12/2026

La revisión personal del propietario sobre el demo aislado detectó seis ajustes de presentación. No cambian reglas, permisos ni contrato.

- **Segmentos Ionic.** Ionic 9 declara `--color: initial` en `ion-segment-button`; fuera de una toolbar eso deja el texto no seleccionado en un tono casi negro sobre la superficie oscura. Se crea una capa global reutilizable en `src/styles/arena.scss` (idéntica en Web/móvil) con `--text-secondary` inactivo, `--text-primary` activo, `--arena-action` como indicador y `--color-on-primary` para el indicador iOS. La bandeja de notificaciones deja de duplicar esos tokens. Contraste medido AA en ambos temas y modos: inactivo 12,90:1/6,89:1; activo MD 18,33:1/16,12:1; iOS 14,27:1/5,48:1.
- **Cuadro.** La separación vertical usa 6,8 rem (6,2 móvil; 5,6/5,2 denso). Cada ronda publica `--child-ties`; la línea vertical se dimensiona con `--slots × --slot / --child-ties` y une los centros de los dos cruces de origen. Sin ese valor la altura caía a la del cuadro completo y atravesaba otras tarjetas.
- **Avance.** DERCAS 6.4 exige habilitar la ronda cuando se resuelven **los cruces que la alimentan**. El Backend mantiene el cruce siguiente en `waiting` hasta que ambos orígenes son terminales y solo entonces crea los partidos; mostrar un participante aislado en la siguiente ronda no se implementa para no activar un W.O. ficticio. La ayuda del cuadro explica esta regla.
- **Marcadores.** Ida, vuelta y adicional se normalizan al orden del cruce aunque la vuelta invierta la localía; el total se etiqueta «Global». La serie del detalle muestra local/visitante por partido y un global con nombres.
- **Texto de resultados.** Se elimina el «Confirmado» duplicado del listado y los guiones pendientes se sustituyen por «Sin resultado», también en el cuadro y la serie.
- **Navegación.** En Web, Torneos queda activo con `aria-current="page"` en `/torneos/*` y `/partidos/*`. En móvil el detalle conserva su ruta de pantalla completa y el retorno al torneo; la pestaña Torneos mantiene el estado al volver.

Verificación focalizada `competition`: 18/18 Web, 17/18 + 1 omitida móvil (barra superior exclusiva de Web). Capturas reales en `.local/demo/review/` y contraste calculado; lint, format, `check-colors` y builds correctos.

## Mejoras de usabilidad de Fase 5 Bloque B - 02/12/2026

Segunda revisión personal. Sin cambios de reglas, contrato ni motor competitivo.

- **Paginación común.** Nuevo componente `fc-pagination` y servicio `PaginationState`: cuatro elementos por página, Anterior/Siguiente, página actual y «Mostrando 1–4 de N»; se oculta con cuatro o menos. Se usa en Mis torneos, Partidos, Participantes y Organización manual. Las tres listas de API piden `limit=4` al Backend y conservan su página; la organización manual pagina en cliente sobre el orden global. La página se reinicia al cambiar filtros y se ajusta si el total baja.
- **Estado al volver de un detalle.** `TournamentViewState` guarda por torneo filtros, páginas de partidos/miembros/organización, modo de organización y sección activa. `PaginationState` conserva la página de Mis torneos. Ninguna página se comparte entre torneos.
- **Formulario.** Asteriscos y leyenda de obligatorios; descripción, insignia y fecha marcadas como opcionales; límites por formato; errores junto al campo; botón «Guardar borrador» mientras falten datos. Se retiran referencias a servidor, membresías y fases.
- **Resumen y textos residuales.** «Todo listo para comenzar. Organiza los enfrentamientos e inicia el torneo cuando quieras» solo aparece con torneo abierto, eliminación directa y participantes entre el mínimo de 8 y el máximo configurado; si faltan, se invita a reunir ocho. Se sustituyen los mensajes visibles con «servidor» y la página de conexión deja de mostrar «Fase 0» o «Base técnica».
- **Terminología.** «Sorteo automático» y «Organización manual»; «pases directos a la siguiente ronda» en lugar de «byes»; textos de invitación y administración orientados al usuario.
- **Navegación interna.** Chips con icono, estado activo y `aria-current`; Partidos como acceso directo cuando existe cuadro. La sección activa sigue el desplazamiento y se restaura al volver del detalle.
- **Cuadro.** Encabezados de ronda en flujo, sin `position: sticky`, para que no tapen tarjetas; altura máxima de 85vh en Web y scroll horizontal conservado. No se pagina el cuadro.
- **Verificación.** `tournaments` y `competition` focalizadas: 33/33 Web y 32/32 + 1 omitida móvil. Capturas reales en `.local/demo/review/`. Builds, ESLint, Stylelint, `check-colors` y Prettier correctos.

- **Contrato.** `types.gen.ts` se copia del Backend aprobado (mismo generador Hey API) y se mantiene idéntico en Web/móvil; AdminWeb no consume endpoints deportivos y no requiere sincronización de tipos. El nuevo `MatchesApi` centraliza cuadro, partidos, detalle, reporte multipart, confirmación, disputa, resolución, resultado directo, tercero temporal, evidencias y auditoría.
- **Cuadro.** El componente `fc-bracket` compone la estructura de `GET /bracket` con los marcadores de `GET /matches`; el total por jugador solo suma partidos confirmados y el ganador siempre es `winnerPublicId`. No se calcula clasificación ni desempate en el cliente. Los conectores son CSS con tokens; el panel desplaza en horizontal y las rondas se etiquetan desde el total (máximo 6).
- **Identidad y privacidad.** El bracket solo recibe `publicId`; los nombres se resuelven con el roster completo de miembros (máx. 64). En la vista pública se usa el nombre de los partidos confirmados y «Participante» cuando el contrato aún no lo expone; nunca se muestran UUID. Las evidencias usan URL firmadas y se ocultan tras Finalizado.
- **Acciones.** Visibilidad de reportar/editar/confirmar/disputar/resolver/registrar según rol y estado, siempre con verificación final del Backend. El moderador implicado no confirma ni resuelve; el tercero temporal se elige entre miembros activos ajenos al cruce. Los mensajes de error de negocio del servidor (por ejemplo, siembra desactualizada) se muestran sin trazas.
- **Formularios.** El selector nativo de archivos mostraba textos en inglés del navegador; se sustituye por un botón «Seleccionar imágenes», recuento accesible y ayuda, conservando la validación real de tipo/tamaño. Los campos usan «Goles del local/visitante» con contexto de nombres para no truncar usuarios largos en móvil.
- **Notificaciones.** `match` abre `/partidos/:id` y `tournament.section=matches` abre la sección Competición; amistades/invitaciones siguen informando su fase pendiente. El destino es un identificador tipado, nunca una URL.
- **Tema y estados.** Se conservan tokens y `themes.scss`; no se añaden colores. La disputa usa danger, el campeón success y el marcador confirmado/reportado se distingue con texto. Se elimina la duplicación del campeón en Resumen y los textos de «se confirmará» una vez confirmado.

## Fase 4 Bloque B — integración deportiva sin competición — 01/12/2026

El propietario aprueba el Backend y autoriza Web/móvil con Torneos, respaldo coherente verificable antes de migrar desarrollo y revisión local posterior con servidores activos. Se conservan RF-09/Fase 3 pendientes, inicio competitivo y Fases 5–7 sin implementar. Solo commits locales, máximo dos subagentes, sin publicación ni cierre íntegro de Fase 4. [Informe y resultados](fase-4-bloque-b.md); operación correlativa en `FCMatch-Backend/docs/fase-4-bloque-b-operacion.md`.

Se mantienen Arena Elite, temas/tokens/logo y navegación existente, añadiendo Torneos; Buscar no se mueve a Amigos inexistente. `PUBLIC_WEB_BASE_URL` permite compartir desde móvil enlaces al Web Cliente. El retorno de login se restringe a rutas locales `/join/:code` válidas, nunca URLs arbitrarias. Los roles solo controlan presentación, se descubren incluso fuera de la primera página de miembros y el Backend verifica toda mutación. No se trasladan reglas, cálculos o permisos definitivos a los clientes.

Las vistas nuevas renderizan su contenido condicionado durante la entrada Ionic. La instrumentación detecta el H1 conectado pero sin rectángulos porque `ion-content` aún no había creado sus slots. `TournamentPageBase` conserva el render explícito y espera una vez el método público `getScrollElement()` antes del foco, comprobando generación, sesión y actividad al resolver. No se cambia `AccessiblePage` global ni se introducen sleeps/retries. El caso focal canónico pasa; esto no sustituye las verificaciones funcionales pendientes registradas en el informe.

## Selectores emergentes Ionic — 02/12/2026

Los diálogos de selección se veían con fondos claros y opciones ilegibles en modo oscuro. La causa no estaba en las pantallas: el tema mapeaba solo tres pasos de `--ion-color-step-*`, y los overlays de Ionic usan el resto de la escala (etiqueta de opción, mensaje, borde del radio, hover y separadores) con fallbacks de tema claro. Se define la escala completa en `themes.scss` a partir de los tokens del tema con `color-mix` (sin colores fijos nuevos) y se añade `--ion-overlay-background-color`. En `arena.scss` se asignan fondo, texto, tipografía y estados de alert, action sheet y popover a tokens Arena Elite. Alcance global y compartido por los tres clientes; los formularios no cambian. Ionic no expone variable para el radio interno de la caja (4 px MD/13 px iOS), por lo que ese valor permanece nativo y no se interviene el shadow DOM. Contraste verificado con capturas reales del selector abierto en Web/móvil, ambos temas y modos, además de la prueba automática del icono. Evidencia en `fase-4-bloque-b.md`.

## Correcciones de la revisión del propietario — 02/12/2026

Se ajustan seis puntos sin rediseño ni dependencias: contraste de los selectores Ionic (pasos `--ion-color-step-300/500/650/700/750` mapeados a tokens del tema), textos de botones del selector (`cancelText`/`okText` de `ion-select`), navegación interna real dentro de `ion-content` con foco al encabezado, retorno al torneo desde el perfil público mediante el patrón de snapshot de Buscar, error de código separado del listado y concordancia singular/plural de miembros. Solo se ejecutan las pruebas del módulo y la aceptación real; resultados en `fase-4-bloque-b.md`. Sin cambios de Backend, publicación ni Fase 5.

## Foco de notificaciones: completar entrada antes de teclado — 30/11/2026

El propietario autoriza resolver el bloqueo CI y completar el cierre. Se corrige exclusivamente la precondición del arnés: esperar el foco H1 de `ionViewDidEnter`, disponibilidad tras filtrar y foco real antes de Enter; cuatro aserciones adicionales, sin retirar/modificar las anteriores ni añadir reintentos. La sonda controlada demuestra Enter en H1, cero PATCH y dos filas con el orden anterior; con entrada sincronizada hay un PATCH, una fila y foco H2. Los CI originales no conservaron artefactos y la instrumentación Linux pasó: se documenta esta limitación, no una traza histórica inexistente. [Evidencia, límites y corrección](correccion-foco-notificaciones-ci-2026-11-30.md). Producción, Arena Elite y dataset persistente intactos; continuar fusiones solo con CI satisfactorio, sin Fase 3.

## Eliminar leídas: disponibilidad global confirmada — 30/11/2026

Tras la aprobación funcional/visual de Fase 2, la única corrección solicitada deshabilita «Eliminar leídas» si no hay leídas eliminables, sin depender del filtro ni de la página visible. Se consulta el endpoint existente con `filter=read&limit=1` al actualizar y después de mutaciones; no se deduce del contador de no leídas ni se añade contrato/backend. Estado desconocido o consulta fallida mantiene la acción deshabilitada; las respuestas tardías siguen sujetas a las guardas de sesión/generación existentes. Se conservan confirmación, autoridad del Backend, estilos Arena Elite y datos persistentes. Pruebas específicas en ambos temas abarcan vacío, solo no leídas, leídas fuera de página/filtro, eliminación, lectura posterior y error de consulta. El propietario autoriza publicar/crear PR/fusionar a develop y main exclusivamente con todos los controles CI satisfactorios; no autoriza Fase 3.

## Continuidad de cuentas entre fases — 30/11/2026

El propietario autoriza recuperar los datos originales mediante una copia aislada y coherente, no cuentas nuevas ni restablecimientos. Web y móvil cambian únicamente sus `.env` ignorados y `public/config.json` generado a `http://localhost:3004/api/v1`; ambos recursos servidos se verifican por HTTP. No cambia autenticación, interfaz, contrato ni almacenamiento de tokens. Recarga completa antes del login personal para descartar la configuración anterior en memoria. La API usa el dataset persistente `5550/fcmatch` y almacenamiento independiente `31333`; no recrearlo por fase ni conectarlo a fixtures. Pruebas automatizadas permanecen en `5544/fcmatch_phase2_test` y S3 `28333`. Original y revisión anterior `3002` conservados. Procedimiento de arranque, backup previo a migraciones y recuperación sin sobrescritura: `FCMatch-Backend/docs/continuidad-datos-desarrollo.md` (repositorio independiente), con decisión correlativa en su `docs/decisiones.md`. La evidencia acredita preservación de los datos, no sustituye la prueba personal de contraseña.

## Fase 2: bandeja persistente, aislamiento y navegación progresiva — 29/11/2026

Tras confirmar el cierre formal de Fase 1, el propietario autoriza completar Notificaciones con commits locales, sin push, PR, fusiones, Stitch ni funcionalidades de Fase 3. La Web añade campana y el móvil una pestaña funcional; se conservan las rutas existentes de Perfil, Buscar y Ajustes. No se crean pestañas ficticias de Amigos/Torneos ni pantallas de destino futuras. Arena Elite se extiende con los componentes y tokens existentes, sin alterar logos, temas ni bibliotecas de interfaz.

La API única del Backend sigue siendo la autoridad. La bandeja usa los cinco endpoints del contrato aditivo; el contador global no se deduce de la página, los cursores se tratan como opacos y las mutaciones se releen desde persistencia. Un fallo del contador muestra indisponibilidad, no un cero inventado. No se almacena bandeja, tokens ni payload privado en localStorage. Se descartan respuestas de otra revisión de sesión, se vacía el estado al cambiar de cuenta y las confirmaciones se vinculan a la cuenta que las abrió. Un error HTTP tardío de una cuenta anterior no puede invalidar la sesión nueva. Los errores y títulos se presentan mediante texto controlado, no HTML o URLs procedentes del aviso.

La actualización es por entrada/reentrada, foco de la campana/pestaña y acción explícita; no añade polling periódico, WebSocket, push ni correo. Los productores y destinos de Amigos, invitaciones y partidos se conectarán al entregar esos módulos, como establece el plan. Hasta entonces la bandeja puede estar vacía y Abrir informa honestamente si el destino aún no existe, sin simular una implementación ni redirigir silenciosamente a Perfil. Los datos sintéticos de aceptación se limitan a la BD `_test` aislada; no se siembran notificaciones en desarrollo o producción.

La aceptación real detectó que Ionic puede conservar DOM de una página ya desacoplada de detección de cambios, aunque el store haya purgado sus signals. La vista retira su contenido privado en `ionViewWillLeave` con detección explícita antes de ese desacoplamiento; lo reconstruye y revalida al entrar. La prueba mantiene la comprobación de cero filas también en páginas ocultas tras logout, sin sustituirla por una comprobación solo de visibilidad. La campana nativa se dimensiona a 44 px y el indicador de selección usa el token de acción; el texto seleccionado iOS emplea su contraste correspondiente. Se conservan todos los umbrales de accesibilidad.

Las fuentes comunes se distribuyen mediante `scripts/sync-notifications.mjs`, igual que las de identidad, sin imports de aplicaciones entre repositorios. Los modelos se copian del contrato Backend a los tres clientes; AdminWeb solo recibe tipos, sin funciones o navegación nuevas. El informe de fase registra comprobaciones, commits, servidores y límites reales.

### Versiones estables compatibles

La comprobación del 29/11 detectó nuevas versiones estables. Se actualizan locks de Web/móvil y herramientas locales a Node 26.13.1 LTS y npm 12.2.3; las dependencias van en un commit separado de la funcionalidad. Angular 22.3.0 declara oficialmente TypeScript `>=6.0 <6.1`: TypeScript 7.0.2, aunque estable, es incompatible con ese peer; se conserva 6.0.3, sin downgrade silencioso. No se añaden dependencias o UI alternativas, se elevan presupuestos ni se ejecuta `cap sync`/build nativo. Las comprobaciones de navegador no certifican Android/iOS ni almacenamiento seguro nativo desplegado.

## S7-D-002 en CI: separar validación y comparación de foco — 29/11/2026

Diagnóstico instrumental en Ubuntu confirma que el baseline de la prueba podía adelantarse al feedback de blur: Correo añadía 24 px al card, desplazando el botón 24 px en móvil y 12 px en Web por su centrado. Se corrige exclusivamente la precondición del test: esperar mensajes visibles y `aria-invalid` de los tres campos antes del baseline, sin cambiar la comparación exacta de geometría ni ninguna aserción original, tolerancia, estilo o funcionalidad. Se retira la instrumentación temporal del archivo final y se conserva su commit/logs como evidencia. [Causa, medidas Linux y verificación](correccion-s7-d-002-ci-2026-11-29.md). La integración continúa solo con CI verde, respetando Backend antes de clientes y Fase 2 aislada.

## Arnés real: unir capturas antes de navegar — 29/11/2026

Por autorización específica del propietario se corrige solo la reserva de verificación del cierre local: los listeners asíncronos de Playwright no son una barrera de navegación. El arnés registra las solicitudes reales de login/refresh desde `request`, conserva sus promesas únicamente en memoria y espera su captura antes de `goto`/`reload`/`goBack`, del consumo del token y al finalizar. Los errores se relanzan; no se intercepta el transporte, no se reintenta ni se cambia producción, cuotas, aserciones de escenarios o evidencias de seguridad. El canónico se distribuye idéntico a ambas aplicaciones. Causa, sonda determinista, resultados y límites en [el informe específico](correccion-captura-respuesta-2026-11-29.md). Se conserva el historial de commits y el aislamiento de Fase 2; publicar sigue requiriendo autorización nueva y catálogo Backend antes que consumidores.

## Corrección del reenvío contextual confirmado por Backend — 28/11/2026

El propietario corrige explícitamente el criterio anterior: no basta cualquier HTTP401 para mostrar verificación. El Backend añade el código `EMAIL_VERIFICATION_REQUIRED` únicamente tras validar contraseña y hash vigentes, usuario existente sin bloqueo y correo pendiente, sin crear sesión o tokens. Contraseña errónea, cuenta inexistente, credenciales cambiadas concurrentemente y bloqueo mantienen el mismo `UNAUTHENTICATED`. El estado HTTP sigue siendo 401; el contrato conserva estructura/modelos y documenta la distinción autorizada. No se modifica el endpoint de reenvío ni su protección CSRF/límites.

Web/móvil muestran el aviso y reenvío solo con esa confirmación explícita. La confirmación se invalida al editar correo o contraseña, iniciar otro intento o salir; no reaparece al restaurar valores anteriores ni aplica una respuesta tardía a un formulario cambiado. La contraseña se limpia y no se conserva como prueba local. Esta decisión sustituye el criterio de reenvío neutro ante cualquier rechazo documentado en los ajustes finales previos; no altera estética, tipografía, campos ni navegación. Pruebas e informe: `docs/correccion-reenvio-verificacion-2026-11-28.md`.

## Ajustes finales tras aprobación personal de Arena Elite — 28/11/2026

El propietario aprueba la implementación tras revisión personal. Autoriza retirar el enlace independiente «Verificar correo» del login Web/móvil, mantener verificación tras registro y ofrecer reenvío al intentar acceder sin verificar. Se conserva el HTTP401 indistinguible del Backend para evitar enumeración: la acción contextual aparece tras un acceso rechazado, con mensaje neutro y sin afirmar que el correo exista o que la contraseña sea correcta. Usa el endpoint de reenvío existente, CSRF y límites intactos; sin contrato nuevo ni sesiones para usuarios no verificados. No se modifican tipografía, campos, temas ni estilos aprobados.

Se documenta en `DESIGN.md`, sin ejecutarlo aún, que **Ajustes se integrará dentro de Perfil** y **Buscar dentro de Amigos** al autorizar e implementar las fases correspondientes. No se reorganiza navegación, crean rutas o adelantan Amigos/notificaciones.

La optimización de bundles se limita a cambios técnicamente demostrados y compatibles, sin elevar presupuestos ni instalar dependencias. Las versiones posteriores detectadas con `npm outdated` no se instalan por prohibición expresa del propietario. El diagnóstico de infraestructura Fase 2 es de solo lectura y propone reparación aislada; no habilita intervenir en los servicios ni alterar el worktree. Resultados y evidencia: `docs/arena-elite-ajustes-finales-2026-11-28.md`.

Se aplican exports públicos granulares de Ionic 9, comprobados como reexports de las mismas clases que el barrel raíz: `/ion-*`, `/provide` y `/alert-controller`. No se cambian providers, módulos de formularios, estilos ni rutas. El inicial final queda en 531,77 kB Web, 534,23 kB móvil y 437,45 kB AdminWeb. Se elimina la advertencia AdminWeb y se mantienen explícitos los excesos residuales Web/móvil; no se retiran Modal/Popover del provider para forzar el presupuesto. Los componentes canónicos y copias permanecen sincronizados.

Para detectar el HTTP401 del login se utiliza `HttpErrorResponse`: implementa la interfaz Error, pero no satisface `instanceof Error`. La condición histórica basada en este último no detectaba el rechazo; la nueva regresión lo puso de manifiesto. Esto solo reconoce el estado HTTP, no distingue credenciales válidas ni traslada permisos al cliente. Las comprobaciones completas de identidad y contraseñas pasan.

## Arena Elite — implementación autorizada, 28/11/2026

El propietario aprueba definitivamente las ocho maquetas claras/oscuras y autoriza implementar Arena Elite en las interfaces existentes de Fase 1. `DESIGN.md` es la especificación visual local derivada de esas referencias mediante `design-md`, sin Stitch. Conserva DERCAS/contrato como autoridad funcional. No se crean módulos de torneos, amigos, estadísticas o notificaciones; los estados vacíos existentes permanecen reales. La estructura actual de AdminWeb se adapta sin adelantar Fase 10.

Fuente común: `design-system/components/`, `design-system/styles/arena.scss` y `web/src/styles/themes.scss`; distribución versionada mediante `sync-design.mjs` a Web, móvil y AdminWeb. Temas idénticos, sin imports de aplicación entre repositorios. La identidad funcional y su shell se mantienen canónicos en Web y se distribuyen mediante `sync-identity.mjs`, incluidos `identity.scss` y `arena-shell.scss`. Web/móvil conservan rutas, plataforma y navegación independientes; no se simulan destinos todavía no implementados.

El selector compartido usa sol/luna con etiquetas «Activar tema claro/oscuro» y mantiene persistencia, favicon y primer render. La cabecera cambia el PNG por tema; únicamente el hero profundo Web usa explícitamente el PNG oscuro decorativo en ambos temas. Los originales no se recortan ni alteran. Los nuevos tokens de superficies, radios, sombras y hero viven solo en `themes.scss`: hero noche `#0B0F19`/`#111827`, tinta `#F9FAFB`/`#FFFFFF`, secundario `#CBD5E1`/`#DBE0E7`, sombras neutras `#0000001A`/`#1118270D`. Acciones claras usan el tono corporativo accesible existente `#047857` (5,48:1 sobre blanco); no se usa el esmeralda primario para texto pequeño sobre blanco. El contenedor responsivo permite reflow con zoom/texto ampliado, sin alturas de maqueta impuestas al contenido funcional.

Se preservan las correcciones de contraseña: `clearOnEdit=false`, reveal Edge acotado, selección/foco/dirty/touched y validaciones; solo se adaptan sus radios y superficies. La antigua prohibición de la frase «Tu competición» en tests de copy se ajusta exclusivamente al hero ahora aprobado; no se eliminan aserciones funcionales ni se relajan umbrales. La limitación de tipos E2E se resuelve localmente con `scripts/check-e2e-types.mjs` y una ruta explícita a tipos Node ya instalados, sin nueva dependencia ni import de ejecución. Presupuestos y workflows no cambian. Evidencia y límites de aceptación en `docs/arena-elite-implementacion-2026-11-28.md`; no se declara cierre de fases ni publicación.

La regresión conserva el umbral de contraste 4,5:1 y decodifica los colores calculados con canvas sRGB: `color-mix()` puede devolver `color(srgb ...)`, que el parser histórico interpretaba erróneamente como canales 0–255. La aserción de radio se actualiza de 12 a los 16 px aprobados. Se corrigen en producción el contenedor proporcional del logo (`height:auto`, sin modificar PNG), el ancho útil del editor móvil y el margen de desplazamiento del control nativo Ionic para que el foco permanezca completamente visible al ampliar al 200 %. Las pruebas específicas mantienen todas sus aserciones de proporción, ancho, contraste y visibilidad.

El margen de desplazamiento se limita a los controles del editor de cuenta. La regresión de foco conserva la igualdad exacta de geometría y estilos, pero compara coordenadas de contenido (rectángulo más scroll del contenedor Ionic), no coordenadas del viewport: al navegar con Tab por un registro alto, el desplazamiento nativo para revelar el botón es legítimo y no representa un cambio de layout por el contorno. Se conserva la comprobación independiente de foco visible, contraste y presencia en viewport.

La aceptación real detectó un segundo problema del arnés, no del diseño: la API de pruebas singleton compartía cuota entre tres escenarios. La evidencia sanitizada confirmó `POST /auth/refresh` con HTTP429, cuota restante 0 y 18 segundos de ventana pendiente tras el guardado correcto. `identity-real.spec.ts` inicia y limpia el proceso real de aceptación por escenario mediante `beforeEach/afterEach`; mantiene una única API y todos los usuarios, contextos y solicitudes concurrentes dentro de cada escenario. No altera el fixture Backend, sus límites ni las aserciones, no añade esperas/reintentos/suplantación de IP y solo utiliza la base aislada. El diagnóstico de fallo conserva exclusivamente rutas sanitizadas, estados HTTP, tiempos y cuotas, nunca cuerpos, cookies o tokens.

La prueba real deja de exigir bytes distintos entre dos access JWT consecutivos: `AccessTokenService` usa claims equivalentes e `iat` con precisión de segundos, por lo que login y refresh dentro del mismo segundo pueden emitir el mismo JWT válido. En su lugar exige respuesta de refresh HTTP200, coincidencia del access recibido con el observado en memoria, cambio del secreto de refresh mediante comparación de hashes en memoria y la generación consumida en PostgreSQL ya comprobada. No se imprime ningún secreto, se mantienen los controles de cookie HttpOnly/SameSite/path y no se introduce una espera para forzar otro segundo.

## Corrección funcional autorizada y límite de Stitch — 26/11/2026

El propietario aprueba la revisión del 25/11 y autoriza corregir contraseñas ahora, sin esperar al rediseño: `clearOnEdit` explícito, un único control accesible y preservación de valor/foco/selección/validación/estado en Web y móvil, con regresiones. Informe técnico y límites: `docs/correccion-contrasenas-2026-11-26.md`. No se añaden campos AdminWeb, dependencias, locks, workflows o rediseño.

Se conserva el adaptador Ionic mínimo existente: el toggle nativo de Ionic 9.0.11 no ofrece localización pública de sus etiquetas ni desactiva clearOnEdit. Se suprime únicamente `::-ms-reveal` dentro del input generado por Ionic mediante selector acotado, sin ocultar autofill/gestores. Puntero conserva foco y selección sin touch artificial; Tab/Space/Enter mantienen semántica nativa y no envían el formulario. Restauración de selección/dirección posterior al render con guardias contra estado obsoleto, sin reescribir valor ni emitir cambios. La regresión permanente cubre los 16 contextos y ambos temas/motores disponibles. Esta adaptación no introduce otra biblioteca UI.

**S7-D-001 queda cerrado por retirada oficial**, no por parche o actualización: `FCMatch-Backend/docs/cierre-s7-d-001-2026-11-26.md`. Las menciones previas a abierto/alta y auditorías fallidas permanecen históricas; la excepción anterior no se renueva. No se cierra Fase 1 ni se completa Fase 2.

Stitch se detiene únicamente en su puerta de seguridad, **0/36 pilotos**: proyecto anterior público con acceso general ANYONE/READER; no se pudo verificar creación privada efectiva sin costes adicionales. No se crea proyecto ni se suben/generan diseños. Evidencia y requisitos para reanudar: `docs/exploracion-stitch-2026-11-26.md`. La dirección visual sigue sin elegir. Sin commits, push, PR o fusiones.

## Diagnóstico y renovación visual en preparación — 25/11/2026

El propietario aprueba instalar solo `frontend-design`, `heuristic-evaluation` y `design-md` en el catálogo canónico de Backend, con revisiones fijadas, licencias y hashes. Se verifica disponibilidad local desde Web y móvil sin copiar skills a este repositorio ni cambiar el SHA remoto publicado. Un clon independiente conservará el catálogo anterior hasta que se autorice publicar la ampliación. Referencia: `FCMatch-Backend/docs/skills-design-installation-2026-11-25.md`.

La evaluación experta actual se registra en `docs/auditoria-visual-2026-11-25.md`; las tres direcciones, estrategia reutilizable, tratamiento de notificaciones futuras y checkpoints de Stitch en `docs/plan-renovacion-visual-2026-11-25.md`. Son propuestas, **ninguna dirección queda elegida ni implementada**. Se conserva Angular/Ionic/Capacitor, identidad, logos, temas, navegación por producto y funcionalidad; las correcciones de contraseñas requieren revisión separada del diagnóstico de `docs/diagnostico-contrasenas-2026-11-25.md`.

Las auditorías nuevas de los cuatro paquetes de Fase 1 y Backend Fase 2 no devuelven avisos (26/11 UTC, 25/11 local), sin alterar dependencias/locks. S7-D-001 permanece **abierto/alta**, pendiente de aprobación de cierre por retirada upstream, sin nueva excepción. No se borran ni reinterpretan los resultados históricos siguientes. No se generan/suben diseños a Stitch ni se cierra Fase 1/Fase 2; sin commits, publicación o integración. Referencias cruzadas: decisiones de Backend y AdminWeb de esta fecha.

**Aceptación del propietario — 21/11/2026:** las verificaciones locales de los Bloques A–E quedan aceptadas en sus respectivos alcances, incluida la corrección mínima LF/OpenAPI. S7-D-001 continúa abierto, con severidad alta; las auditorías completas permanecen fallidas. La revisión de la excepción está prevista para el 24/11/2026, sin renovación automática. No existe conformidad técnica completa ni se autoriza publicación, integración o cierre definitivo de la Fase 1. Los estados y resultados anteriores se conservan como historial. La autorización posterior se limita a las notas documentales y los ocho commits locales en `feature/etapa-7-validacion`, sin push, PR, fusiones ni modificaciones de `main` o `develop`.

## Validación final local de Bloque D tras aceptar S7-D-002 (17/11/2026)

El propietario aprueba la corrección local S7-D-002 y autoriza terminar únicamente D. Se ejecutan los siete casos pendientes (tres Web/cuatro móvil) con Tab y foco efectivo, viewport completo al200% CSS y estilos calculados, no solo selectores. El test de zoom se refuerza sin cambiar producción. Se añaden solo las repeticiones justificadas por el arreglo de foco; S7-B-001 y sus regresiones se conservan. Resultados, diferencias de finales de línea de checkout, limitaciones y evidencia: Backend `docs/fase-1-etapa-7-bloque-d.md`, apartado10. La aceptación no resuelve S7-D-001 ni sus auditorías completas fallidas; revisión24/11/2026 sin renovación automática. Se espera revisión consolidada; no E, commits, push, fusiones o Fase1 completa.

## DT-018 — Foco nativo de Ionic, corrección exclusiva S7-D-002

El propietario autoriza corregir solo S7-D-002 y verificar sus regresiones, sin reanudar los siete casos pendientes de accesibilidad de D. Ionic Core/Angular instalados:9.0.11. `--focus-color` es un token del proyecto, no una propiedad consumida por ion-button. La capa de foco existente coincide con el fondo normal y el selector global no cruza el shadow DOM; por eso no hay indicador distinguible al llegar por Tab a Crear cuenta.

Se añade únicamente `ion-button::part(native):enabled:focus-visible` con outline sólido de2px, separación de3px y `var(--focus-color)` al estilo de identidad canónico Web, distribuido a móvil por sync-identity. Se usa la parte pública native de Ionic, no clases/elementos internos privados ni dependencias nuevas. No se cambian tokens, fondos normales, tipografías, tamaños, layouts o lógica. Los botones deshabilitados quedan excluidos por el estado nativo enabled y conservan la semántica de Ionic. AdminWeb no importa identity.scss y queda sin cambios productivos por esta corrección.

Pruebas nuevas separadas con prefijo S7-D-002 cubren Tab hasta el botón real, outline y contraste con la superficie, geometría/apariencia normal, foco de ratón y deshabilitación/rehabilitación durante una solicitud interceptada. Las pruebas S7-D final existentes quedan intactas y no se ejecutan en esta tarea. S7-B-001 se conserva. Informe y resultados: Backend `docs/fase-1-etapa-7-bloque-d.md`, apartado de corrección autorizada de S7-D-002. S7-D-001 sigue abierto/alta con su excepción temporal; no commits, push, fusiones, Bloque E ni aprobación completa de Fase1.

## Excepción temporal S7-D-001 — validación funcional local (17/11/2026)

El propietario autoriza completar solo Bloque D sin cambiar producción, dependencias o lockfiles. S7-D-001 (GHSA-fc5q-39xc-vjpf/CVE-2026-112366, `picomatch@4.0.7`) permanece **abierto, severidad alta** y las auditorías completas siguen fallidas. No se suprimen avisos ni se cambian umbrales/CI. No autoriza despliegue, publicación, integración, main, Bloque E, Fase2 o aprobación completa de Fase1.

Aprobación:17/11/2026; revisión inicial:24/11/2026, sin renovación tácita para nuevo trabajo. Suspender si cambia exposición/grafo, aparecen entradas no confiables o ejecución productiva afectada, fallan controles o surge otro bloqueante. Responsable: Zeta-07. No downgrades, overrides, forks, parches Git o actualizaciones generales. S7-B-001 y sus regresiones se conservan. Medidas y evidencia real, incluidas limitaciones: FCMatch-Backend `docs/fase-1-etapa-7-bloque-d.md`. Decisión equivalente registrada en Backend y AdminWeb `docs/decisiones.md`. No se declara vulnerabilidad resuelta por esta aceptación.

## DT-017 — Corrección acotada S7-B-001: inicialización segura del formulario

El propietario autoriza únicamente corregir y verificar S7-B-001, no reanudar el resto de Bloque B ni publicar. El formulario compartido de cuenta se habilita después de cargar y preparar su modelo, nunca solo por disponer de un perfil en caché de sesión. Campos, guardado y mutaciones de avatar usan el mismo estado de disponibilidad; el manejador valida ese estado antes y después de la validación asíncrona. Un fallo de carga mantiene las mutaciones bloqueadas y conserva Reintentar.

La carga inicial se permite una vez por visita; load/entradas duplicadas no reemplazan un borrador editable. Cada carga/acción queda ligada a la versión de visita y revisión de sesión; al empezar a salir se invalida y limpia el estado. Respuestas abandonadas no actualizan modelo, sesión, mensajes ni estado de una visita nueva. El éxito del PATCH de perfil exige que la respuesta confirme username y liga normalizada enviados y que el borrador siga correspondiendo a esa edición. No se interpreta un HTTP200 divergente como éxito. Una nueva entrada borra la confirmación anterior.

No cambian layouts, tokens, temas, contratos, permisos ni reglas del backend. Se distribuye la misma protección a Web/móvil con sync-identity. La disponibilidad inicial también protege las otras variantes existentes del mismo formulario sin añadir funcionalidades; se comprueban sus regresiones visuales básicas. Evidencias: Backend docs/fase-1-etapa-7-bloque-b.md, apartado de corrección autorizada. No commits/push, CI remoto nuevo, main, Bloque C o Fase 2.

## DT-016 — Completar retroceso desde perfiles buscados en Web Cliente

El propietario aclara que el retroceso de DT-015 también corresponde a Web Cliente. La causa era una restricción de plataforma en la captura/restauración de búsqueda y visibilidad de la flecha. Se retira esa restricción en las fuentes compartidas; Web usa la misma instantánea en memoria y el mismo ion-back-button/icono de Editar perfil ya verificados en móvil, sin nueva navegación ni estilos. Se conserva consulta enviada, borrador, resultados acumulados, cursor y scroll al volver; Mi perfil y accesos directos siguen sin retroceso añadido. El comportamiento móvil permanece equivalente. No cambian temas, formularios, API, Backend, AdminWeb ni dependencias; se conservan las excepciones aprobadas de Angular/TypeScript.

Verificación local dirigida: regreso por cabecera y navegador en ambos temas a 320/768/1280px en Web y 390px en móvil; páginas/cursor, ausencia de refetch, scroll con tolerancia de 5px y Mi perfil sin flecha. Además regresiones de búsqueda, contraste, perfil público y cabecera, lint/formato/build/audit de ambos clientes. No se repite aceptación real ni baterías completas locales de módulos intactos. CI existente sin modificaciones; PR #5 abiertos sin merge ni Etapa 7.

## DT-015 — Regreso desde búsqueda y ancho de Editar perfil móvil

El propietario aprueba el resto de Etapa 6 y solicita únicamente dos remates móviles, sin cierre definitivo ni Etapa 7. El perfil público abierto desde Buscar muestra retroceso Ionic con el mismo icono de Editar perfil. Se usa ion-back-button para volver en la pila de Ionic, con /buscar como destino de respaldo. No se añade retroceso a Mi perfil ni a perfiles abiertos directamente sin procedencia de búsqueda.

La búsqueda guarda una única instantánea de navegación en memoria (consulta enviada y texto editado, resultados acumulados, cursor, estado de búsqueda y scrollTop); nunca localStorage, URL con datos ni nuevas llamadas automáticas. Está vinculada a la revisión de sesión y se limpia al cerrar sesión o abandonar la búsqueda hacia otro destino. Se restaura al regresar, incluso si Ionic recrea la página; scroll después de la transición. Las respuestas tardías de búsquedas abandonadas no sobrescriben el estado restaurado. No cambia API, semántica, límites, permisos o paginación.

Editar perfil utiliza una clase exclusivamente móvil y de modo profile: hasta 48rem aprovecha el ancho completo, con padding horizontal 0.75rem en marco y tarjeta, y margen vertical 0.5rem en tarjeta. No cambia campos, controles, validaciones, botones, temas, colores, tarjetas de Estadísticas/Historial ni otros formularios; Web mantiene su composición. Fuentes canónicas distribuidas por sync-identity a las dos aplicaciones, nunca imports cruzados. Sin cambios de Backend/AdminWeb.

Se mantienen las excepciones aprobadas Angular 22.2.4/TypeScript 6.0.3. El inventario detectó mantenimiento estable de Playwright 1.65.1 y ESLint 10.15.0; se actualizan herramientas dev en commit separado, sin añadir dependencias ni cambiar UI.

## DT-014 — Ajustes finales aprobados: búsqueda manual única y perfil

El propietario aprueba eliminar el selector Usuario/ID y usar un campo Usuario o ID público; solo submit por Buscar/Enter consulta. Cargar más utiliza una copia de la última consulta enviada, no el valor editado. query se resuelve y pagina íntegramente en Backend DT-016, con compatibilidad de search/publicNumber y cursor anterior. La etiqueta Tú compara publicNumber con el perfil propio disponible en memoria; si falta, se obtiene al enviar, sin búsqueda automática y sin alterar permisos. Los resultados incluyen al titular. Únicamente se elimina Ajustes dentro de Mi perfil; Editar perfil y Ajustes en navegación principal continúan. Las tarjetas Estadísticas e Historial y sus estilos quedan expresamente aprobados e intactos, sin cambios de tamaño/distribución. Pruebas/aceptación y contraste ambos temas antes de publicar. No nuevas pantallas, paleta, dependencias de UI, Etapa 7 ni merge. Modelos actualizados desde OpenAPI; AdminWeb solo sincroniza contrato (DT-013).

## DT-013 — Correcciones REV4 y número público de Etapa 6

Plan aprobado por el propietario, pendiente nueva aprobación visual definitiva. Cabecera compacta, navegación actual con aria-current, botón de acción luna/sol con nombre dinámico y descripción del estado, único en cabecera; se retira Apariencia de Ajustes. Formularios con jerarquía y controles consistentes, recuperación junto a contraseña, acciones secundarias agrupadas; perfil con avatar/identidad y fila compacta para ID/copia, cuenta en filas Ionic y sesiones con cierre global diferenciado/cancelable. Sin eslóganes, sellos ficticios, estadísticas inventadas ni cambios de logo. Web conserva navegación superior y móvil sus pestañas temporales de identidad: no se anticipan módulos.

Tokens nuevos (oscuro/claro): bg-subtle #141B27/#F1F5F9, border-subtle #3C4656/#CBD5E1 (separadores decorativos, no borde único de controles), nav-active #00FF87/#047857, action-danger #FF8585/#B91C1C; bg-transparent transparente. Solo themes.scss define colores, idéntico en los tres clientes. Los controles conservan border-color con contraste comprobable; el texto principal/secundario y foco conservan los tokens existentes. Fuentes canónicas: design-system/components, web/src/app para identidad, client-tooling para tests; se distribuyen por copia versionada, nunca imports entre aplicaciones.

Accept application/vnd.fcmatch.identity.v2+json solicita la representación nueva de perfiles. La interfaz solo muestra/copia publicNumber y enlaza /usuarios/<número>; no se usa el UUID público anterior como fallback visible. Backend conserva los dos UUID, respuesta JSON anterior, cursores y permisos; búsqueda Usuario o ID explícita para no confundir usernames numéricos. Referencias: Backend DT-015, AdminWeb DT-012. Solo mantenimiento de modelos/tema/componentes en AdminWeb, nunca pantallas cliente. Sin dependencias nuevas; Angular 22.2.4/TS 6.0.3 conservan excepciones aprobadas.

## DT-012 — Contrato de Etapa 5 sin interfaces

Etapas 3–4 aprobadas y Etapa 5 autorizada en la API única: perfiles/búsqueda/cambio de correo y avatares. Este repositorio recibe solo los modelos regenerados idénticos del contrato, cuya descripción de Avatar aclara S3 local real (HTTP solo 127.0.0.1) y R2 HTTPS previsto para producción con integración real pendiente. El propietario sustituyó R2 de desarrollo para evitar tarjeta; no hay configuración S3 o secretos en los clientes. No se añaden pantallas, rutas, servicios de autenticación ni lógica de negocio. Tema/logos y Angular 22.2.4/TypeScript 6.0.3 conservados. Publicación autorizada tras verificaciones, PR #5 abierto y sin merge; Etapa 6 requiere aprobación. Referencias: Backend DT-014 e informe Etapa 5, AdminWeb DT-011. Los apartados anteriores son históricos.

## DT-011 — Publicación de etapas aprobadas

El propietario aprueba los resultados de Etapas 1 y 2 y autoriza sus commits/push en `feature/fase-1-identidad`, con mantenimiento separado de contrato/modelos. En adelante se pueden publicar etapas aprobadas con pruebas satisfactorias; Etapa 3 tiene autorización expresa de publicación al finalizar sus verificaciones. No se autorizan fusiones, force push, secretos o avanzar a Etapa 4. La Etapa 3 de registro/verificación corresponde a Backend; este cliente solo recibirá mantenimiento de modelos si el contrato lo requiere. Referencias: DT-011 de Backend, DT-010 de AdminWeb.

## DT-010 — Excepción Angular aprobada

El propietario aprueba el 11/11/2026 los resultados de Etapa 1 y conservar temporalmente Angular 22.2.4. Esto resuelve el pendiente histórico de DT-009, sin forzar 22.2.5, hacer downgrade ni modificar dependencias incompatibles. El contrato y los resultados de Etapa 1 se mantienen. Etapa 2 se limita a persistencia en Backend; no añade interfaces ni autenticación en estos clientes. Referencias: DT-010 de Backend y DT-009 de AdminWeb. No commits, push o fusiones autorizados.

## DT-009 — Fase 1, Etapa 1 y mantenimiento compatible

El propietario autoriza cambios locales de RF-01 a RF-06 y revisión al terminar cada etapa, sin commits/push/fusiones. Etapa 1 solo incorpora modelos generados desde el contrato objetivo del Backend; no hay pantallas, guards o autenticación implementados. SMTP local aprobado; avatares requieren R2 real de desarrollo, todavía pendiente; móvil se acepta en navegador y no acredita validación nativa/almacenamiento seguro de Fase 11. Políticas en `FCMatch-Backend/docs/fase-1-identidad.md` (DT-008/009), sin importar fuentes entre repositorios. Mantenimiento: Ionic 9.0.11, Playwright 1.65.0, Prettier 3.10.0, typescript-eslint 8.72.2 y npm 12.2.2; TS 6.0.3 conserva la excepción de peers. Angular sigue en 22.2.4: los intentos hacia 22.2.5 fallaron con ERESOLVE; una actualización global también falló por Babel no publicado. Sin downgrade, force, legacy-peer-deps, permisos de scripts ni override nuevo. La excepción temporal de Angular está pendiente de aprobación; no se declara mantenimiento completo. No cambia temas, logos o rutas. Referencia: DT-008 de AdminWeb.

## DT-008 — Skills OpenCode compartidas y portables

Se consume el catálogo HTTP de seis skills revisadas alojado en `FCMatch-Backend`, fijado a un SHA completo en `opencode.json`, junto con su política de uso. No se copian skills, lockfiles ni guías completas a este repositorio y no se usan rutas absolutas locales ni imports de aplicación entre repositorios. Tanto `web/` como `mobile/` heredan la configuración del repositorio. La configuración se puede usar desde un clon independiente con OpenCode V2 y acceso HTTPS a GitHub, sin credenciales personales para descargar el catálogo público. No cambia aplicaciones, dependencias, MCP ni permisos. Referencias: DT-007 de Backend y `docs/skills-opencode.md`; DT-007 de AdminWeb. Publicación aprobada por el propietario, Fase 1 no iniciada.

## DT-007 — Logo oficial por tema

Por petición del propietario, `Logo.png` se conserva para modo claro y `Logo-modo-oscuro.png` se usa en oscuro. Ambos originales de 2752 × 1536 se copian sin transformación ni compresión a los tres clientes. El componente compartido muestra solo la imagen del tema mediante `data-theme`, sin esperar a Angular ni depender del tema del sistema; conserva el ancho de presentación y altura automática. El favicon también se actualiza al alternar y antes del primer render al recargar. `scripts/sync-design.mjs` distribuye y comprueba ambos PNG. No se generan iconos nativos ni se avanza a Fase 1. Referencia cruzada: DT-006 de `FCMatch-AdminWeb/docs/decisiones.md`.

## DT-001 — Stack unificado autorizado

El propietario sustituye la biblioteca web anterior por Angular + Ionic en Web Cliente, móvil y AdminWeb; Capacitor solo se utiliza en móvil. Mantiene tres aplicaciones con sus propias rutas, navegación y responsabilidades. Se refleja también en `FCMatch-Backend/docs/decisiones.md` y `FCMatch-AdminWeb/docs/decisiones.md`.

## DT-002 — Diseño distribuido, repositorios independientes

El frontend conserva la fuente del sistema de diseño en `web/src/styles/` y `design-system/components/`. `scripts/sync-design.mjs` distribuye copias idénticas a cada cliente y permite comprobar diferencias con `--check`. La configuración común de herramientas vive en `client-tooling/`. AdminWeb recibe copias versionadas y nunca importa fuentes de otro repositorio. Se evita introducir un cuarto repositorio o un registro de paquetes antes de necesitarlo.

## DT-003 — Versiones y compatibilidad

Angular 22.2, Ionic 9.0.10 y Capacitor 8.6.0 estables. Ionic 9 importa standalone desde `@ionic/angular` y admite Angular 22 zoneless; estado asíncrono mediante signals. No se carga Zone.js. Angular compiler-cli exige TypeScript `>=6.0 <6.1`; typescript-eslint también excluye 7.0. Se utiliza TypeScript 6.0.3 en vez de la estable 7.0.2 incompatible. Los lockfiles fijan versiones resueltas.

Ionic CLI 7.2.1 fue consultado con `ionic info` y retirado porque incorpora dependencias obsoletas con vulnerabilidades sin solución en su cadena. Angular CLI y Capacitor CLI cubren las operaciones necesarias. El preset SCSS de Stylelint todavía exige 17; se utiliza Stylelint 18 con reglas explícitas, sin downgrade. Override minimatch 11.0.4 corrige la auditoría de las herramientas; se verifica mediante lint y pruebas.

## DT-004 — Temas, contraste y logo

Modo oscuro inicial, atributo `data-theme` y preferencia aplicada mediante `theme-init.js` antes del render. `localStorage` solo guarda `fcmatch-theme`, nunca tokens. `themes.scss` idéntico en los tres clientes y único archivo de cada aplicación con colores fijos.

Tokens derivados: texto secundario `#CBD5E1`/`#475569`, borde `#64748B`, texto sobre acción `#0B0F19`/`#FFFFFF`. Se conserva el archivo original sin recortar ni recolorear. El soporte visual claro del logo se retiró por petición del propietario en DT-006. Angular puede advertir en desarrollo que el original es mayor que su representación; no se altera el recurso para ocultar ese aviso.

La paleta corporativa permanece intacta. Se añade `--button-background` (`#00FF87`/`#047857`) para que las acciones conserven contraste legible también con texto claro en el tema claro. Estilos responsivos con ancho máximo, espacios fluidos y foco visible; no se añade una segunda biblioteca de UI.

## DT-005 — Alcance y pruebas

Las únicas pantallas son comprobaciones de infraestructura: `/estado` en web, `/inicio` en móvil y `/sistema` en AdminWeb. No se anticipan accesos, guards JWT, pestañas de negocio ni CRUD. El componente común `ApiStatus` es técnico y consume la misma API.

Playwright comprueba los clientes contra API/PostgreSQL reales localmente. En CI independiente usa un contrato interceptado explícito; la validación real de base de datos vive en el backend. Android/iOS nativos y tiendas siguen previstos para la fase 11, no se incorporan compilaciones fuera de alcance.

## DT-006 — Transparencia original del logo

Tras la revisión visual del propietario se comprobó que `Logo.png` tiene transparencia real: 2752 × 1536 píxeles, con 3 769 583 píxeles completamente transparentes y 70 884 parcialmente transparentes. El original y sus tres copias son binariamente idénticos. El rectángulo claro procedía de `background: var(--brand-background)` en `.brand-mark`, no del PNG ni de Ionic.

Se retiran esa declaración y el token claro de ambos temas en los tres clientes. El logo se compone sobre el fondo de la página sin filtros, recoloreado, recorte, cambios de tamaño ni archivo derivado. Esta corrección sustituye únicamente la decisión anterior de añadir un soporte claro. Referencia cruzada: DT-005 de `FCMatch-AdminWeb/docs/decisiones.md`.

## Imágenes de Fase 5 — una evidencia y editor de avatar (02/12/2026)

- **Contrato.** Los modelos se copian del Backend y siguen idénticos en Web/móvil. Reportar o editar exige exactamente una evidencia PNG/JPEG/WebP; la lectura histórica admite dos imágenes y MIME anteriores. El avatar envía `file` y `crop` opcional como JSON estricto en píxeles ya orientados.
- **Editor de avatar.** Componente compartido con recorte cuadrado 1:1, previsualización circular, arrastre, zoom por control/pellizco y respeto EXIF. Se envía la imagen original con la región elegida, sin guardarla ni recodificarla en el cliente. Cancelar no realiza peticiones y conserva el avatar; un fallo mantiene la foto anterior y deja reintentar.
- **Evidencia.** La previsualización usa `object-fit: contain` para no recortar; se puede sustituir o quitar antes de enviar. La galería conserva los reportes históricos de dos imágenes.
- **Migración.** La migración aditiva MIME se aplicó tras respaldar personal/demo y verificar la restauración de los `pg_dump` en bases temporales; también se registró un inventario SHA-256 de los objetos S3.

## Cancelación y retirada en curso (02/12/2026)

El Backend ya aplicaba las reglas del DERCAS: cancelar en curso detiene los partidos no confirmados y conserva confirmados, W.O., historial y auditoría; retirarse en curso resuelve el cruce por W.O. y conserva los confirmados. La Web/móvil ocultaban ambas acciones y la descripción OpenAPI seguía redactada para un incremento anterior.

Se exponen «Cancelar torneo» al organizador en borrador, abierto o en curso, y «Retirarme del torneo» al participante activo en abierto o en curso, con confirmaciones que describen las consecuencias y etiquetas de acción específicas. Quien se retira conserva su rol si es organizador o colaborador. No se duplicó lógica deportiva en el cliente ni se añadieron notificaciones no previstas por el DERCAS.

## Corrección integral de la integración móvil de Torneos (05/12/2026)

- **Motivo.** La revisión del propietario rechazó el Bloque B1 por diferencias con el prototipo aprobado. El prototipo es la referencia visual y de interacción obligatoria, no una inspiración.
- **Estrategia.** Se portaron al móvil las plantillas, componentes y estilos del prototipo y se reemplazaron las vistas intermedias anteriores. La app usa `provideIonicAngular({ mode: 'md' })` para coincidir con el prototipo. Se conservan los logos oficiales y los tokens de `themes.scss`.
- **Páginas.** Listado, vista general, inicio, formulario, detalle de partido y jugadores/gestión se reconstruyeron con el marcado y las clases del prototipo. Se eliminó el diseño móvil intermedio (`integrated-*`) y su suite E2E.
- **Datos reales.** Se retiraron el simulador, el matraz, los datos ficticios y la simulación de resultados. Las acciones llaman a la API y recargan el torneo; el Backend sigue decidiendo permisos, estados y resultados.
- **Formulario.** Nombre obligatorio, Eliminación directa por defecto, capacidad inicial 8, −/+ y validaciones contextuales; sin fecha de inicio. El botón secundario queda como «Cancelar» porque el contrato no admite forzar el estado borrador: al completar la configuración el Backend lo abre.
- **Inicio.** Vista previa de cruces con sembrado espejo idéntico al del Backend y envío del orden como siembra manual. Se elimina la lista con botones Subir/Bajar.
- **Grupos.** Se añade sorteo, edición manual por intercambio y validación de cruces. La transición automática está decidida por el propietario pero pendiente de implementación en el Backend; no se simula en Angular.
- **Listado.** El progreso y el campeón de las tarjetas visibles se cargan de forma diferida y secuencial para respetar el rate limit; los datos básicos vienen del listado.
- **Navegación.** Las rutas de torneo viven dentro de las pestañas para conservar la barra inferior del prototipo. Las secciones usan `?ver=`; las notificaciones con `seccion=partidos` se mapean. Desde Jugadores se recuerda torneo, sección, página y desplazamiento al volver del perfil.
- **Pruebas.** Se reescribió `e2e/integrated-tournament.spec.ts` para las nuevas vistas (listado/paginación, tabla, grupos y validación, inicio, reporte con evidencia, confirmación, resolución, registro directo, espectador y 320 px con ambos temas). Se ejecuta lint, formato, tipos E2E, build, auditoría y la suite completa.
- **Límites.** La autenticación nativa, el almacenamiento seguro de Capacitor, las compilaciones Android/iOS y R2 productivo siguen pendientes. La vista de espectador mantiene el diseño público anterior mientras se adapta en un bloque posterior.
