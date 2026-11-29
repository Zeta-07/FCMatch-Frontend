# Renovación visual FCMatch — tres direcciones para revisión

Fecha: 25/11/2026. **Propuesta, no diseño elegido ni implementación autorizada.**

## 1. Alcance y método

El propietario solicita una renovación de composición y experiencia, no un retoque de colores, sombras o radios. Se cargaron efectivamente `frontend-design`, `heuristic-evaluation` y `design-md` desde las fuentes aprobadas antes de comenzar este bloque. La evaluación experta de lo existente se registra por separado en `auditoria-visual-2026-11-25.md`; los problemas de contraseña se investigan en `diagnostico-contrasenas-2026-11-25.md` y no se corrigen aquí.

Este documento propone alternativas comparables. No se generaron pantallas, imágenes, prototipos, código de aplicación, archivos DESIGN.md definitivos ni subidas a Stitch. No es un estudio con usuarios ni una certificación de accesibilidad.

### Invariantes

- Angular + componentes nativos Ionic; Capacitor solo móvil. Una API y toda regla/permiso en Backend.
- Los dos PNG oficiales permanecen sin transformar, con su proporción y variante de tema. Sin escudos, mascotas, fotografías de fútbol real, patrocinadores ni insignias inventadas.
- Se conserva la paleta corporativa, su semántica y `data-theme="dark|light"`, oscuro inicial y preferencia sin parpadeo. Los tres `themes.scss` siguen siendo la autoridad; no se modifica ninguno.
- Se conserva `system-ui, sans-serif`. La diferenciación propuesta usa escala, peso, ancho de columna y composición; no requiere fuentes alojadas ni dependencias.
- Web Cliente mantiene barra superior/rutas por característica; móvil mantiene navegación nativa y las cuatro pestañas previstas cuando sus módulos se autoricen; AdminWeb tiene navegación propia del propietario.
- Vista general única del torneo. No añadir «Mis partidos», catálogo público, rangos, temporadas, pagos, horarios por partido, correo/push de torneo ni funciones administrativas no definidas.
- Los datos de prototipos futuros serán sintéticos y etiquetados, nunca cifras plausibles presentadas como reales. Las pantallas implementadas usarán el contrato autorizado.

## 2. Tres direcciones realmente distintas

Las alternativas se compararían con **las mismas tareas, contenido y estados**. Oscuro y claro se diseñan juntos; no son dos alternativas visuales adicionales. Ninguna alternativa cambia los colores corporativos ni depende de un fondo decorativo para distinguirse.

### A. Arena Broadcast — competición como protagonista

**Idea:** lenguaje de retransmisión competitiva, con una cabecera de torneo que se lee como una ficha deportiva y una composición asimétrica, no una rejilla de tarjetas iguales.

- **Composición Web:** identidad/título de torneo a ancho amplio; cuerpo principal de partidos, tabla o cuadro y columna contextual de acciones de esa misma vista. Esta columna no es una nueva navegación ni otra sección «Mis partidos».
- **Jerarquía:** un protagonista por pantalla: acceso, identidad del jugador o estado del torneo. Marcadores y nombres tienen pesos distintos; el estado y la acción pertinente aparecen juntos. No llenar el primer pliegue con estadísticas decorativas.
- **Tipografía:** títulos compactos y contundentes, nombres legibles, cifras tabulares para marcadores. Texto de ayuda discreto pero legible; ninguna etiqueta de formulario se convierte en texto ornamental.
- **Formularios:** en escritorio, composición dividida de identidad/contexto y tarea, sin repetir el logo en varios lugares. En móvil, la tarea empieza pronto y conserva labels persistentes, ayudas junto al campo y una sola acción principal.
- **Móvil:** bloques de enfrentamiento verticales, resumen de fase breve y acciones contextuales mediante patrones Ionic. Sin comprimir columnas de escritorio ni convertir el encabezado en un cartel que desplace el formulario.
- **Notificaciones futuras:** filas con indicador de lectura, evento y contexto reconocible; se agrupan visualmente sin cambiar la emisión agrupada que decide Backend. El evento abre el recurso autorizado, no una pantalla ficticia.
- **AdminWeb:** conserva la familia tipográfica y el cuidado de jerarquía, pero usa una cabecera sobria de sistema. No recibe marcadores ni contenidos de jugador.
- **Temas:** superficies sólidas en ambos; el verde señala acción/identidad, el azul navegación o contexto, y los estados siguen sus tokens específicos. La versión clara conserva carácter sin transformarse en un formulario genérico.

**Diferencia estructural:** gran ancla competitiva + cuerpo asimétrico + panel contextual. **Riesgo:** exceso de espectáculo; se controla prohibiendo animación constante, imágenes irrelevantes y héroes altos en móvil.

### B. Club Editorial — identidad del jugador y lectura clara

**Idea:** una publicación digital de competición: títulos expresivos, alineaciones cuidadas, grandes áreas de lectura y listas editoriales abiertas. No es una interfaz de prensa de fútbol real.

- **Composición Web:** páginas abiertas con introducción breve y secciones por jerarquía; identidad y contenido se relacionan por alineación y espacio, no por encerrar cada bloque en una tarjeta.
- **Jerarquía:** nombre de jugador/torneo y propósito de la página primero; metadatos en una línea secundaria. Tablas, historial y resultados usan filas con ritmo de lectura, sin asignar el mismo peso al contenedor y a su contenido.
- **Tipografía:** mayor contraste entre título y cuerpo dentro de la misma familia. El texto tiene anchura de lectura acotada, verbos sencillos y nombres consistentes; no se añaden eslóganes ni etiquetas en mayúsculas para rellenar espacio.
- **Formularios:** tareas como capítulos breves con encabezado alineado, campos agrupados semánticamente y confirmación cerca de la acción. Recuperación y ayuda ocupan posiciones previsibles, no compiten como botones primarios.
- **Móvil:** secuencia lineal cómoda para el pulgar; títulos que reordenan la página sin consumir el primer pliegue. Los perfiles se sienten propios, no como otro formulario de ajustes.
- **Notificaciones futuras:** bandeja legible en filas, estado leído/no leído inequívoco y agrupación de presentación por recencia cuando proceda, sin crear un calendario de partidos. Prioridad a comprender quién debe actuar y por qué.
- **AdminWeb:** presentación de servicio y documentación operativa, solo para funciones aprobadas. La vista actual de sistema se puede componer con la misma claridad editorial sin inventar indicadores.
- **Temas:** contraste de texto y ritmo se mantienen en ambos. Las superficies claras no introducen crema/terracota ni otra paleta; oscuro no se convierte en el único modo cuidado.

**Diferencia estructural:** lienzo abierto + lectura vertical + filas editoriales, sin panel lateral permanente. **Riesgo:** parecer una web de contenido y no una herramienta; se controla haciendo visibles estado y acción pertinente en cada tarea.

### C. Match Control — precisión operativa de competición

**Idea:** un puesto de control de e-sports: orientación contextual, datos alineados y lectura rápida para quien organiza o participa repetidamente, sin estética de terminal ni gráficos ficticios.

- **Composición Web:** encabezado contextual compacto, resumen de estado y zona de trabajo dominante. Dentro de la vista general, filtros y contenido relacionado se presentan juntos; no se añade una navegación lateral global al Web Cliente.
- **Jerarquía:** la tarea activa domina; conteos reales, etiquetas de fase y relaciones entre partidos reciben prioridad por utilidad. La densidad varía entre tabla, formulario y perfil en lugar de aplicar una única tarjeta a todo.
- **Tipografía:** escala contenida, pesos claros, columnas y números alineados. La claridad procede de estructura, no de reducir cuerpo de texto o áreas táctiles.
- **Formularios:** grupos funcionales, errores asociados al campo y resumen de la operación antes de acciones sensibles. Se conserva el estado del borrador al navegar según las reglas existentes; no se hace submit al alternar la contraseña.
- **Móvil:** divulgación progresiva mediante segmentos/filtros y hojas Ionic, sin tablas minúsculas ni doble navegación. Se mantiene una tarea por vista y los destinos dentro del torneo.
- **Notificaciones futuras:** filtros Todas/No leídas/Leídas, contador global no leído independiente de la página, acciones de lectura explícitas y borrado solo de leídas. Densidad eficiente sin acciones destructivas ocultas en gestos como único acceso.
- **AdminWeb:** lenguaje operativo apropiado para el propietario, pero únicamente estructura y estado de sistema actuales. Ningún CRUD, gráfica o permiso nuevo se deduce de esta dirección.
- **Temas:** capas y foco mantienen separación en ambos; no depender de bordes tenues ni de color como único estado. El verde no se usa para aparentar que toda operación está confirmada.

**Diferencia estructural:** zona de trabajo + contexto compacto + densidad por tarea. **Riesgo:** apariencia de panel administrativo genérico; se controla con identidad competitiva en las entidades y relaciones reales, no con efectos decorativos.

### Comparación para elegir

| Eje                   | Arena Broadcast                  | Club Editorial                                | Match Control                 |
| --------------------- | -------------------------------- | --------------------------------------------- | ----------------------------- |
| Centro de atención    | Competición y enfrentamiento     | Identidad y lectura                           | Tarea y estado                |
| Organización Web      | Asimétrica, panel contextual     | Abierta, vertical, editorial                  | Zona de trabajo contextual    |
| Densidad              | Media, contraste de escalas      | Aireada donde se lee; filas donde se consulta | Variable, eficiente por tarea |
| Expresión tipográfica | Contundente, marcador/nombre     | Amplia, narrativa y jerárquica                | Contenida y alineada          |
| Móvil                 | Bloques competitivos y acciones  | Recorrido lineal de lectura                   | Divulgación progresiva        |
| Principal ventaja     | Personalidad deportiva inmediata | Claridad y diferenciación del jugador         | Eficiencia de uso frecuente   |

**Recomendación para explorar primero: Arena Broadcast**, porque responde mejor a la personalidad competitiva solicitada. No se da por elegida: las tres deben compararse con la misma muestra antes de decidir. No combinar fragmentos de las tres sin una dirección dominante.

## 3. Biblioteca reutilizable, no una plantilla universal

### Fundamentos compartidos

Mantener tokens cromáticos existentes y documentar roles de tipografía, espaciado, densidad, foco, interacción y movimiento reducido. Un cambio futuro de tokens se sincroniza en los tres clientes y se revisa en ambos temas; no se copian tokens generados por Stitch sin validación.

La biblioteca debe definir estados además de apariencia: normal, foco, carga, deshabilitado, error, vacío, confirmación y acceso no disponible. Cada patrón se apoya primero en su componente Ionic nativo. El actual foco `::part(native):enabled:focus-visible` y las protecciones de formularios S7-B-001/S7-D-002 son regresiones que preservar, no estilos que borrar para empezar de cero.

### Patrones por responsabilidad

| Patrón                             | Reutilización                             | Límite                                          |
| ---------------------------------- | ----------------------------------------- | ----------------------------------------------- |
| Cabecera de identidad y navegación | Marca, tema y accesibilidad               | Estructuras propias Web/móvil/Admin             |
| Campo seguro de contraseña         | Etiqueta, valor, ayuda, visibilidad, foco | Corrección C requiere aprobación separada       |
| Estado de operación                | Carga/error/vacío/éxito                   | No sustituye autorización Backend               |
| Encabezado de entidad              | Jugador, torneo u operación               | Sin inventar datos ni igualar todas las páginas |
| Fila de evento                     | Bandeja/notificación futura               | Destinos y privacidad del contrato              |
| Resultado, tabla y cruce           | Fases futuras autorizadas                 | Cálculo/confirmación/siembra en Backend         |
| Confirmación sensible              | Cancelación/logout/borrado autorizado     | Sin permitir deshacer resultados inmutables     |

La fuente compartida sigue distribuyéndose por copias versionadas y controles de sincronización existentes. No se añaden imports de código entre repositorios ni una nueva biblioteca UI.

## 4. Notificaciones de Fase 2: contrato y experiencia propuesta

La API está conservada en un worktree Backend separado, HEAD `7a398132f1462e4a9d78e810413c11ba8b68f274`. Se consultó su informe y contrato sin modificarlo. **No hay interfaz de notificaciones implementada en los clientes por esta tarea**, ni se distribuyen modelos nuevos ahora.

- Web: campana con contador y acceso a bandeja; móvil: pestaña Notificaciones prevista por DERCAS. No introducir esas entradas como controles simulados en la aplicación actual.
- Bandeja paginada con filtros Todas/No leídas/Leídas. Contador desde `GET /notifications/unread-count`, no desde la cantidad de elementos cargados.
- Lectura individual, marcar todas y eliminar solo leídas: respetar `PATCH /notifications/:id/read`, `POST /notifications/read-all` y `DELETE /notifications/read`. Mensaje de resultado y error accesible; reintento no debe duplicar la acción.
- Guardar no equivale a abrir un recurso: el destino tipado debe corresponder a una ruta implementada y nuevamente autorizada. Un evento no concede acceso a una evidencia o disputa ajena.
- Describir primero acción y contexto, con texto en español y fecha local. No incluir correo privado, URLs firmadas ni razones de disputas ajenas. Nada de correo/push de torneo.
- Separar vacío inicial, filtro sin coincidencias, carga de más elementos, error recuperable y sesión vencida. Anunciar cambios relevantes sin saturar al lector de pantalla.
- Los productores reales de torneos, partidos, amigos e invitaciones y sus permisos permanecen pendientes; no presentar la bandeja futura como si ya completara RF-19/RF-20.

## 5. Stitch: reconciliar antes de renovar

Consulta **solo lectura** el 25/11/2026 mediante `get_project`: proyecto `projects/12444931324029253224`, «FCMatch — Identidad», 99 instancias, sistema `assets/c37049600b0c49178772d971967a5a3b`. El resultado actual indica **PUBLIC**, no PRIVATE. Se informa al propietario; no se modificó visibilidad ni permisos.

El `designTheme` actual mezcla el documento histórico de identidad con colores automáticos de superficie/primario que no son los corporativos y reglas antiguas de búsqueda/identificador público. Su propio alcance histórico excluye notificaciones y AdminWeb. No se puede reutilizar sin reconciliación como especificación actual de las tres aplicaciones. Esto es deriva del recurso de diseño, no prueba de que la aplicación use esos colores.

El futuro uso de `design-md` debe extraer el lenguaje aprobado y cotejarlo con DERCAS, decisiones vigentes, tokens y contrato. No importar el YAML generado ni considerar la captura de una pantalla como especificación de todas las demás.

### Secuencia futura, pendiente de aprobación

1. Elegir qué direcciones se materializan y aprobar un lote de comparación con el mismo contenido: acceso, perfil, búsqueda, bandeja futura y una muestra de vista general futura del torneo; AdminWeb se limita a su base actual.
2. Reconciliar y aprobar el documento semántico del sistema, incluidos oscuro/claro, jerarquía, navegación propia de cada producto y límites del contrato. El documento es derivado, no reemplaza DERCAS.
3. Con autorización explícita, preparar un proyecto privado o espacio aislado de renovación, sin sobrescribir el proyecto histórico ni cambiar sus permisos de forma incidental.
4. Aprobar archivos/datos antes de cualquier subida. Reutilizar PNG oficiales sin transformación; capturas sintéticas y sanitizadas. API key solo en el entorno; no copiarla a instrucciones, informes o argumentos registrados.
5. Usar `manage-design-system` y `upload-to-stitch` con sus checkpoints; después `generate-design` para estructura, contenido y composición. Si existe sistema aplicado, no duplicar colores/fuentes en los prompts de generación. Descubrir esquemas MCP reales; no inventar herramientas.
6. Comparar alternativas en Web/móvil y en oscuro/claro con tareas y estados iguales. Revisar capturas y estructura, no aceptar solo la descripción del generador. No copiar HTML/Tailwind al código Angular.
7. Elegir dirección y piloto. Implementación posterior por vertical aprobada, conservando rutas, formularios y contratos; extender a fases futuras solo cuando estén autorizadas.

## 6. Criterios de aceptación de la renovación futura

- La dirección elegida cambia jerarquía, estructura y lenguaje de entidades de manera reconocible, no solo decoración. Explicar qué se eliminó, qué pasa a primer plano y por qué.
- Pruebas de tareas: entrar/recuperar acceso, editar perfil, buscar y regresar con estado, interpretar una notificación y llegar al destino permitido. Incluir usuario nuevo y frecuente; una revisión experta no sustituye pruebas con personas.
- Ambos temas en 320, 390, 768 y 1280 CSS px; reflow, zoom, etiquetas largas, contenido vacío y errores. No ocultar overflow para disimular contenido perdido.
- Teclado y foco visible, nombre/rol/valor, lectores de pantalla donde realmente se ejecuten, estados anunciados, áreas táctiles y movimiento reducido. Objetivo WCAG AA; 44 CSS px puede ser un objetivo de producto, no se confunde con el mínimo normativo AA de 24 con excepciones.
- En contraseñas: texto íntegro, selección/cursor, foco y estado de formulario preservados; un solo control de visibilidad de la aplicación, sin submit incidental. La matriz C definirá navegadores y límites nativos.
- Contrastes medidos por combinación real y estado; ninguna conformidad se deduce de una captura bonita. Logos, tokens, API y permisos deben conservarse.
- Reutilizar Playwright y controles de sincronización existentes. Establecer nuevas referencias visuales solo tras aprobación, sin sobreescribir evidencias históricas para ocultar diferencias.

## 7. Estado de entrega

Las tres direcciones quedan pendientes de revisión del propietario. No se ha elegido ninguna ni ejecutado el futuro flujo de generación/subida/implementación. No se cierran S7-D-001, Fase 1 o Fase 2; no hay commits, publicación o integración autorizadas por este documento.
