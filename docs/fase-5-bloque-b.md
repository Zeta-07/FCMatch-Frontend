# Fase 5 — Bloque B: competición eliminatoria Web y móvil

Autorización del propietario: 02/12/2026. Alcance exclusivo: Frontend Web (`web/`) y móvil (`mobile/`) de `FCMatch-Frontend` sobre el Backend de Fase 5 ya verificado. Sin publicación, Pull Request, fusiones, Fase 6, Liga, Grupos, RF-09, R2 real, Stitch ni rediseño de fases anteriores. Commits locales por etapa.

## Precondiciones comprobadas

**OpenAPI.** `npx redocly lint docs/openapi.yaml` del Backend finaliza con el contrato válido y **8 advertencias** de `no-ambiguous-paths`, todas por la coexistencia sintáctica de `/tournaments/join/{code}` con rutas `/tournaments/{id}/...` de tercer segmento literal: `members`, `join`, `transfer`, `cancel`, `start`, `bracket`, `matches` y `seeding`. Express resuelve por segmentos literales y el orden de rutas, por lo que no hay colisión en ejecución; no se desactivan reglas ni se inventan respuestas.

**Respaldo y restauración verificada.** Antes de migrar el entorno personal se generó un volcado custom coherente de PostgreSQL personal `5550/fcmatch` en `.local/backups/phase5-personal-20261201-182209/fcmatch.dump` (58 648 bytes, 104 entradas de catálogo). La restauración se verificó en un clúster PostgreSQL aislado temporal (trust local, puerto temporal, sin tocar el personal): 8 migraciones, 1 usuario, 1 torneo, 1 miembro, 76 sesiones, 8 tablas y coincidencia exacta del número de columnas por tabla; después se detuvo y eliminó el clúster de comprobación. No se restauró nada sobre el entorno personal.

**Migración personal.** `npm run db:migrate:development` aplicó únicamente las migraciones aditivas de Fase 5 (`1796140800000_competition` y `1796140801000_competition_integrity`): 8 → 10 migraciones y 8 → 19 tablas, conservando exactamente 1 usuario, 1 torneo, 1 miembro y 76 sesiones. La API personal `3004` se reinició con el código de Fase 5; salud correcta. Los datos personales, el almacenamiento `31333/31888` y el correo no se modificaron.

**Contrato de clientes.** Los modelos se copiaron literalmente de `FCMatch-Backend/src/shared/api/types.gen.ts` y son idénticos en Web y móvil. AdminWeb no consume endpoints deportivos y conserva su contrato de identidad; no se le añaden pantallas ni funciones.

## Implementación

- **Vista general única.** La página del torneo incorpora la sección Competición para eliminación directa: preparación e inicio, cuadro, filtros de partidos, campeón y administración según rol. Liga/Grupos mantienen un aviso honesto de fase pendiente.
- **Siembra e inicio.** Siembra aleatoria o manual con orden, posición, usuario e ID público; controles Subir/Bajar de 44 px; guardado explícito; inicio con confirmación que explica byes, ida y vuelta incluidas en la final, marcador global y partido adicional. El mínimo de 8 y el máximo del torneo se muestran desde el Backend; la siembra manual sin guardar bloquea el inicio y el error de inscripción cambiada se presenta tal como lo redacta el servidor.
- **Cuadro eliminatorio.** Componente reutilizable `fc-bracket` con columnas por ronda (Final, Semifinal, Cuartos, Octavos, Ronda de 32/64), conectores CSS con tokens, cabeceras de ronda fijas, scroll interno horizontal, marcador global de partidos confirmados, detalle de ida/vuelta/adicionales, estados textuales, ganador con check y nombre en success, byes y W.O. sin marcadores inventados. En móvil se ocultan avatares para ganar espacio al nombre; el contenedor conserva 44 px de foco/teclado. Se validó con 64 participantes (63 cruces y 6 rondas) sin desbordar la página.
- **Detalle de partido.** Ruta `/partidos/:id` en ambos clientes. Marcador confirmado o reportado con nota de pendiente; «Sin resultado» cuando no hay marcador. Serie de la eliminatoria con local/visitante, «Sin resultado» en partidos pendientes y global explícito en el orden del cruce. Reporte multipart con 1-2 imágenes, edición versionada, confirmación/disputa del rival, resolución de moderación, registro directo, tercero temporal, evidencias privadas firmadas y auditoría paginada traducida.
- **Selector de archivos.** Se sustituye el control nativo en inglés por «Seleccionar imágenes», recuento accesible y ayuda en español, conservando la validación de tipo/tamaño y la vista previa. Los campos usan «Goles del local/visitante» y una línea con los nombres para evitar truncamientos en móvil.
- **Privacidad y estados finales.** Las evidencias se ocultan con aviso de borrado automático al finalizar; el reporte y el motivo de disputa dejan de mostrarse como futuros una vez confirmado. La disputa usa el token danger; el campeón se muestra una sola vez en Competición con panel success.
- **Notificaciones.** Los avisos de partido abren el detalle; las nuevas jornadas/fases abren la sección Competición. Amistades e invitaciones continúan informando su fase pendiente sin navegar a rutas ficticias.
- **Estados.** Carga, error con reintento, vacío, confirmaciones sensibles, mensajes en español y limpieza de datos/overlays al salir se mantienen con las guardas de sesión/generación existentes.

## Verificación ejecutada

| Control                     | Resultado                                                                                                                                                                                                                                                             |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pruebas interceptadas Web   | **54/54** (`competition`, `tournaments`, `notifications`, `notifications-accessibility`), ambos temas y anchos 1440/390/320.                                                                                                                                          |
| Pruebas interceptadas móvil | **54/54** con las mismas suites y copias sincronizadas.                                                                                                                                                                                                               |
| Aceptación real             | API Express + PostgreSQL `_test` aislado (5546) + S3 de pruebas (28333). 9 cuentas sintéticas, torneo de 8, 3 rondas, 8 partidos iniciales, 7 eliminatorias con ida/vuelta y adicionales, W.O. por retirada, disputa con resolución, evidencias firmadas y auditoría. |
| Recorrido completo          | Campeón y subcampeón declarados automáticamente; serie con 3 partidos por empate global; `audit` con `reported/disputed/resolved`; evidencias vacías tras Finalizado; notificaciones reales con destinos de partido y torneo.                                         |
| Contraste y geometría       | Capturas reales en ambos clientes y temas; sin desbordamiento de página, objetivos táctiles ≥44 px en acciones, foco visible y scroll interno del cuadro.                                                                                                             |
| Estáticos                   | TypeScript, ESLint, Stylelint, `check-colors`, Prettier, builds Web/móvil y sincronización `--check` correctos. Presupuesto inicial conserva sus advertencias (~551,58 kB Web / 556,53 kB móvil); no se elevan umbrales.                                              |
| Tipos E2E                   | 9 archivos por aplicación sin errores con Node del proyecto.                                                                                                                                                                                                          |

Evidencias privadas ignoradas: `.local/phase5-acceptance-flow.mjs`, `.local/phase5-acceptance-<fecha>.json`, `.local/phase5-acceptance-state.json`, `.local/phase5-visual/`, `.local/phase5-visual-review/`, `.local/phase5-*.log`. Las capturas usan cuentas sintéticas del perfil de pruebas; no son maquetas ni datos personales.

## Inspección visual y correcciones aplicadas

Se inspeccionaron capturas reales de inicio/siembra, cuadro de 8 y de 64, reporte pendiente, disputa, partido confirmado y campeón, en Web y móvil, oscuro y claro. Correcciones derivadas:

1. El marcador sin resultado mostraba tres guiones gigantes; ahora muestra «Sin resultado» y, si hay reporte, el marcador reportado con nota.
2. El bracket usaba iniciales «PD» para participantes por definir; se omiten los avatares hasta conocer la identidad y se conserva el nombre completo en `title` y en la etiqueta accesible.
3. El campeón aparecía duplicado y con poco énfasis; se conserva un único panel success con trofeo y se retira de Resumen.
4. El selector nativo de archivos aparecía en inglés; se reemplazó por el control español descrito.
5. El reporte y el motivo de disputa se mostraban como pendientes después de confirmar; ahora se ocultan.
6. Las evidencias se ofrecían tras finalizar aunque ya no existen; ahora se informa el borrado automático y se conserva la auditoría.
7. Nombres largos: se ocultan avatares en móvil y se usan etiquetas «local/visitante» con contexto de nombres.
8. El texto «Sin marcador» de la serie se distingue con token secundario y peso menor.

## Operación y pendientes

- Entorno personal migrado (10 migraciones) y API `3004` con Fase 5. Backups y verificación en el directorio indicado. El respaldo anterior de Fase 4 permanece intacto.
- Servidores de revisión Web `4200` y móvil `8100` apuntan a la API personal `3004`; el móvil comparte enlaces al Web `4200`. Los servidores de aceptación `4300/4301` y la API aislada `3052` se detienen al entregar.
- No se publica, no se abren Pull Requests, no se fusionan ramas y no se inicia Fase 6. RF-09/Fase 3, Liga, Grupos, estadísticas/resumen completo (Fase 8), R2 real y validación nativa Capacitor siguen pendientes.
- La consulta pública del cuadro solo dispone de identificadores; los nombres se resuelven con los partidos confirmados y se usa «Participante» cuando el contrato aún no los expone. Es una limitación del contrato actual, no un dato simulado.

## Revisión de seguridad focal

Alcance limitado a las superficies nuevas de este bloque, no una auditoría global ni una garantía de ausencia de vulnerabilidades. Se comprobó: sin `innerHTML` ni `bypassSecurityTrust`; interpolación Angular para nombres, motivos y mensajes del servidor; destinos de notificación tipados (`match`/`tournament`) sin URLs arbitrarias; solo se aceptan IDs hacia rutas del router; ningún acceso a evidencias sin URL firmada del Backend; validación de tipo/tamaño en cliente con autoridad final del servidor; `localStorage` sigue limitado a `fcmatch-theme`; no se añaden tokens a logs, URLs ni almacenamiento; los errores de negocio se recortan a 240 caracteres y se muestran como texto; sin secretos ni dependencias nuevas. El análisis de los archivos modificados no sustituye una revisión de seguridad integral del producto.

## Correcciones de la revisión personal del propietario (02/12/2026)

Revisión funcional y visual sobre el entorno demo aislado. No se modificó la lógica de negocio ni el contrato del Backend.

1. **Segmentos Ionic.** Causa: Ionic 9 deja `--color: initial` en `ion-segment-button`; en tema oscuro el texto no seleccionado resolvía a un tono casi negro sobre la superficie. Se añadió una capa global reutilizable en `web/src/styles/arena.scss` y su copia móvil: `--color: --text-secondary`, `--color-checked: --text-primary`, indicador `--arena-action` y `--color-on-primary` para el indicador iOS. Se retiraron los duplicados de la bandeja de notificaciones. Contraste medido: no seleccionado 12,90:1 (oscuro) y 6,89:1 (claro); seleccionado MD 18,33:1 / 16,12:1; iOS 14,27:1 / 5,48:1. Verificado en MD e iOS con `?ionic:mode=`.
2. **Cuadro.** La separación vertical pasó de 5,4 rem a 6,8 rem (6,2 rem en móvil; denso 5,6/5,2). Los conectores ahora reciben `--child-ties` desde la ronda, por lo que la línea vertical une exactamente los centros de los dos cruces de origen; antes la variable faltaba y la altura caía al total del cuadro, cruzando otras tarjetas. Se ocultan avatares en modo denso y se conserva el scroll interno.
3. **Avance de ganadores.** Se comprobó el DERCAS 6.4: una ronda se habilita cuando se resuelven los cruces que la alimentan. El Backend mantiene el cruce siguiente en `waiting` hasta que ambos cruces de origen son terminales (resuelto, bye, W.O. o vacío) y solo entonces crea los partidos; adelantar un participante con el rival desconocido activaría por error un W.O. La UI lo explica en la ayuda del cuadro. No se alteró ninguna regla competitiva.
4. **Marcadores inequívocos.** Ida, vuelta y partido adicional se normalizan al orden del cruce (primera fila–segunda fila), aunque la vuelta invierta la localía. El total global se etiqueta como «Global» y se muestra una sola vez por cruce. En el detalle, la serie muestra local/visitante por partido y una línea «Global: participante A x–y participante B».
5. **Listado de partidos.** Se eliminó el segundo «Confirmado» y los guiones pendientes pasan a «Sin resultado» en el listado y en el detalle del cuadro/serie.
6. **Navegación.** En Web, la barra superior calcula la sección activa por ruta: `/torneos/*` y `/partidos/*` mantienen Torneos con `aria-current="page"`. En móvil, el detalle sigue siendo una ruta a pantalla completa con retorno al torneo; la pestaña Torneos conserva su estado al volver a la bandeja.

Verificación focalizada (suite `competition` sintética, sin repetir la aceptación completa): **18/18 Web** y **17/18 + 1 omitida en móvil** (la prueba de barra superior solo aplica a Web). Se inspeccionaron capturas reales del entorno demo en `.local/demo/review/`: Web y móvil, oscuro y claro, cuadro, detalle de partido, notificaciones y ambos modos Ionic para el segmento. Builds, ESLint, Stylelint, `check-colors` y Prettier en verde; se mantiene la advertencia de presupuesto existente.

## Mejoras de usabilidad de la revisión personal (02/12/2026)

Se aplicaron sin modificar reglas, permisos, contrato ni procesamiento de imágenes/avatares/evidencias.

1. **Textos y formularios.** Se revisaron creación, edición, detalle y competición. El formulario marca obligatorios con asterisco y leyenda, identifica descripción/insignia/fecha como opcionales, muestra el rango de participantes del formato y valida máximo y fecha junto al campo. Se conserva el guardado de borradores; el botón cambia a «Guardar borrador» mientras falten datos. Se retiraron referencias a servidor, membresías, «fases» y el aviso obsoleto de inicio competitivo. El Resumen muestra «Todo listo para comenzar…» solo con torneo abierto, eliminación directa y participantes entre el mínimo y el máximo; si faltan, invita a reunir ocho. También se limpiaron los errores visibles con «servidor» y la página de conexión.
2. **Organización de enfrentamientos.** «Sorteo automático» (predeterminado y recomendado) y «Organización manual» (alternativa avanzada). Se sustituyen «siembra» y «byes» por lenguaje de usuario; los pases directos se describen como «pases directos a la siguiente ronda». La lista manual usa cuatro participantes por página y permite mover entre páginas conservando el orden global y sin duplicados.
3. **Paginación.** Componente reutilizable `fc-pagination` en Mis torneos, Partidos, Participantes y Organización manual. Usa `limit=4` del Backend en las listas API, controles Anterior/Siguiente, página actual y «Mostrando 1–4 de N»; se oculta con cuatro o menos. Los filtros reinician la página, los totales se ajustan al eliminar y cada lista conserva página/filtros al volver de un detalle mediante `TournamentViewState` y `PaginationState`.
4. **Navegación interna.** Resumen, Competición, Partidos, Participantes y Administración son chips con icono, estado activo y `aria-current`; ya no son enlaces de texto. Partidos aparece cuando existe cuadro. La sección activa se sincroniza con el desplazamiento y se restaura al volver.
5. **Cuadro.** Se retiró `position: sticky` de los encabezados para que no cubran las tarjetas; la altura máxima en Web pasa a 85vh y se mantiene el scroll horizontal y la ausencia de paginación del cuadro.

Verificación focalizada: `tournaments` + `competition` con **33/33 Web** y **32/32 + 1 omitida móvil** (la barra superior es exclusiva de Web). Se cubren paginación, ocultación con ≤4, restauración de página al volver, validación/rango/borrador, reorganización manual entre páginas, chips de navegación, foco y desplazamiento del cuadro. Capturas reales en `.local/demo/review/` (`*-form.png`, `*-manual.png`, `*-nav.png`, `*-bracket.png`). Builds, ESLint, Stylelint, `check-colors` y Prettier en verde.
