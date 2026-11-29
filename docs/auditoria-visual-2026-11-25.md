# Bloque D — Auditoría experta de UX y composición visual

Fecha de revisión: 25/11/2026. Estado: informe documental, sin correcciones autorizadas o aplicadas.

## 1. Alcance y calidad de evidencia

Los apartados 1–8 conservan la evaluación estática inicial del subagente. El
apartado 9 añade el contraste visual del principal, la revalidación de las
capturas con Node aprobado y la muestra actual de AdminWeb.

Revisión experta individual de interfaces **existentes**: identidad en Web Cliente y móvil; en AdminWeb, únicamente `/sistema`. No es estudio con usuarios, prueba de aceptación, certificación de accesibilidad ni validación nativa Android/iOS. No acredita cierre de Fase 1, resolución de S7-D-001 ni aprobación de Fase 2.

Se cargaron las skills canónicas `frontend-design`, `heuristic-evaluation` y `design-md` desde `FCMatch-Backend/.opencode/skills`. Se aplican como criterios auxiliares; no sus propuestas genéricas de otras paletas, fuentes, bibliotecas o generación Stitch. Se leyeron DERCAS v1.1, AGENTS y decisiones del espacio, Frontend, AdminWeb y Backend. Mandan el alcance y las decisiones del propietario.

**Método:** recorrido cognitivo sobre plantillas, estilos, rutas y textos actuales, para persona nueva y recurrente. La evidencia de cada hallazgo es código leído, no una interacción observada. La gravedad estima impacto y recurrencia; no se midieron tiempos, tasas de error o preferencias reales.

- Fuentes canónicas: `FCMatch-Frontend/web/src/app/features/identity`, `web/src/app/shared/identity`, `web/src/styles/identity.scss`, `design-system/components`; aplicación AdminWeb en `FCMatch-AdminWeb/src`.
- Se compararon SHA256 de las seis páginas y cuatro componentes de identidad citados: Web/móvil son idénticos. Las referencias a líneas Web aplican a esas copias móviles salvo condición explícita de plataforma.
- `identity.scss` Web/móvil coincide: SHA256 `CADEAEFD76978021FEEF7C803F4A31768683CD755A3E1511B297EA6CD464B795`.
- `themes.scss` coincide en los tres clientes: SHA256 `E58A5024C8050031B5A71759164B32FFD6D6524F4C0F6D9BC09E658E86B5CD80`. Se examinaron sus dos temas y los consumidores; no se midió contraste renderizado nuevo.
- Se localizaron capturas históricas en `FCMatch-Backend/.local/reports/stage7-block-d-infrastructure-captures/`. `s7-d-002-invariants.json:2–30` acredita comparaciones históricas del 17/11, no el render actual del 25/11. **No se utilizan como evidencia visual vigente**, ni se infiere frescura por su nombre o por existir un PNG. No se analizaron prototipos Stitch como si fueran aplicación.
- No se abrieron navegadores ni se arrancaron servidores, reprodujeron contraseñas, ejecutaron npm, actualizaron dependencias o mutaron Git. El diagnóstico funcional y las capturas nuevas corresponden a C; su integración visual queda para la sesión principal.
- Por tanto, recortes, solapamientos, foco efectivo, teclado virtual, contraste efectivo y densidad percibida **penden de contraste con capturas actuales**. No se presentan como defectos comprobados.

Escala Nielsen: **0** sin problema; **1** cosmético; **2** menor; **3** importante; **4** bloqueante/catastrófico. H1 estado; H2 lenguaje real; H3 control; H4 consistencia; H5 prevención; H6 reconocimiento; H7 eficiencia; H8 minimalismo; H9 recuperación; H10 ayuda.

## 2. Síntesis

La base es sobria y coherente: lenguaje directo, controles Ionic reconocibles, tareas de identidad acotadas y un tema compartido. Las oportunidades más sustentadas son de **orientación y microcopy**, no de sustituir la identidad: navegación Web pequeña sin etiquetas visibles, ambigüedad del guardado inmediato de foto frente a Cancelar, contexto de búsqueda enviada y ayuda ante estados vacíos.

La revisión estática registra ocho fricciones UX de gravedad 2 y dos observaciones estéticas de gravedad 1. La revisión visual posterior del principal añade D-VIS-003, también de gravedad 1: **tres observaciones estéticas en total**. **No se acredita ningún problema de gravedad 3 o 4 en el alcance estático de D**; eso no demuestra su ausencia. Los bugs funcionales reproducidos pertenecen al informe separado de C. Ninguna recomendación autoriza implementación.

## 3. Recorrido por tareas

| Tarea existente                             | Persona nueva                                                                                                                           | Persona experimentada                                                                                               | Evidencia y juicio                                                                                                     |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Entrar / crear cuenta / recuperar acceso    | Título y botón inequívocos; registro anticipa formato de usuario y longitud de contraseña. La transición al correo necesita mayor guía. | Autocompletado y recuperación cercana reducen pasos; no se exige confirmar contraseña en registro.                  | `auth-page.ts:26–69,79–86`; no se propone duplicar campos ni cambiar política de seguridad.                            |
| Verificar / restablecer / confirmar cambio  | Hay vías de reenvío y recuperación; la confirmación del nuevo correo carece de contexto suficiente.                                     | Acciones explícitas evitan consumir automáticamente enlaces sensibles.                                              | `action-page.ts:29–112`; D-UX-004/007.                                                                                 |
| Consultar perfil / copiar ID                | Identidad, dato privado y dato público están diferenciados.                                                                             | Copia directa y retorno desde búsqueda evitan recordar/repetir la consulta.                                         | `profile-details.ts:10–41`; `profile-page.ts:17–47`; tarjetas Estadísticas/Historial aprobadas, no objeto de rediseño. |
| Editar perfil y foto                        | Campos claros; puede interpretar que Guardar/Cancelar también gobierna la foto.                                                         | Mutación inmediata útil pero su alcance debe explicarse.                                                            | `account-form-page.ts:38–58,112–125,293–319`; D-UX-002.                                                                |
| Buscar y abrir usuario                      | Campo único entendible; sin resultados no orienta a corregir.                                                                           | Submit explícito y Cargar más favorecen control; el texto editado puede diferir de la consulta que generó la lista. | `search-page.ts:28–74,104–130,153–183`; D-UX-003/005.                                                                  |
| Cambiar correo/contraseña y cerrar sesiones | Advertencias de efecto y cancelación ayudan a prevenir sorpresas.                                                                       | Rutas cortas y cierre global separado del local.                                                                    | `settings-page.ts:17–43,56–71`; `account-form-page.ts:75–125`.                                                         |
| Navegar Web/móvil y alternar tema           | Móvil conserva texto e icono en sus tres pestañas de identidad; Web estrecha oculta el texto principal.                                 | Convenciones iconográficas y estado activo ayudan al uso repetido.                                                  | `page-frame.ts:61–98`; móvil `features/identity-tabs.ts:7–24`; D-UX-001/008.                                           |
| Comprobar infraestructura AdminWeb          | Texto identifica una base técnica, no un panel de negocio terminado.                                                                    | Conectividad textual y reintento explícito suficientes para su tarea actual.                                        | Admin `status-page.ts:9–17`; `api-status.ts:11–39`. No faltan aquí funciones administrativas aún no autorizadas.       |

## 4. Hallazgos trazables

Rutas de esta sección relativas a `FCMatch-Frontend/`, salvo prefijo AdminWeb. “UX” significa fricción deducible de contenido/estructura, **no bug funcional reproducido**. “Estético” es criterio compositivo sujeto a validación visual y preferencia del propietario.

### D-UX-001 — Navegación Web estrecha pierde reconocimiento textual

- **Tipo / heurística / gravedad:** UX; H6, H4; **2**. Confianza alta sobre la regla CSS; media sobre impacto real.
- **Ubicación:** `web/src/styles/identity.scss:364–392`; `web/src/app/shared/identity/page-frame.ts:61–78`.
- **Evidencia:** hasta 36rem los textos `.nav-label` se ocultan visualmente y reaparecen solo los iconos de búsqueda, perfil y ajustes. Su nombre accesible se conserva; no es falta de etiquetado para lector de pantalla.
- **Efecto:** una persona nueva que usa Web en teléfono debe reconocer iconos sin texto; la recurrente tiene menor dificultad. No equivale a un botón roto.
- **Recomendación:** comparar una solución compacta que conserve nombres visibles frente a un menú explícitamente rotulado, sin copiar las pestañas móviles a Web ni añadir destinos futuros. Preservar `aria-current`, áreas táctiles y tokens actuales. Validar con captura 320/390px antes de escoger.

### D-UX-002 — Foto inmediata dentro de un formulario con Guardar y Cancelar

- **Tipo / heurística / gravedad:** UX; H3, H5, H1; **2**. Confianza alta.
- **Ubicación:** `web/src/app/features/identity/account-form-page.ts:38–58,112–125,293–319`.
- **Evidencia:** Cambiar/Quitar foto invocan operaciones independientes inmediatamente; Guardar cambios solo envía usuario/liga y Cancelar navega. No hay texto previo que explique esa diferencia. Se muestran confirmaciones de foto después de la acción.
- **Efecto:** un usuario puede esperar que Cancelar deshaga la foto o que Guardar sea necesario para persistirla. El experto gana rapidez con guardado inmediato, pero necesita saber su alcance.
- **Recomendación:** aclarar junto a las acciones de foto que se aplican inmediatamente y distinguirlas del grupo editable; describir el alcance de Cancelar. No cambiar transacciones/API, añadir borradores de avatar ni prometer deshacer sin aprobación.

### D-UX-003 — Resultados sin referencia visible a la consulta enviada

- **Tipo / heurística / gravedad:** UX; H1, H6; **2**. Confianza alta.
- **Ubicación:** `web/src/app/features/identity/search-page.ts:30–74,104–130`.
- **Evidencia:** al enviar se guarda `query`; el campo puede volver a editarse después. Cargar más utiliza correctamente esa consulta enviada, pero la lista no la identifica visualmente.
- **Efecto:** tras editar sin pulsar Buscar se puede atribuir la lista o la página siguiente al borrador nuevo. No es un error de paginación; el comportamiento está aprobado en DT-014.
- **Recomendación:** mostrar un contexto breve de la búsqueda enviada junto a la lista, manteniendo el envío exclusivamente manual. No introducir búsqueda automática, filtros nuevos ni cambios de contrato.

### D-UX-004 — Confirmación de cambio de correo demasiado abstracta

- **Tipo / heurística / gravedad:** UX; H2, H5; **2**. Confianza alta.
- **Ubicación:** `web/src/app/features/identity/action-page.ts:37–49,122–127`.
- **Evidencia:** título “Confirmar correo”, texto “Confirma el cambio solicitado” y botón “Confirmar cambio”; el texto no identifica claramente que se sustituye el correo de la cuenta.
- **Efecto:** nueva verificación y cambio de correo se parecen pese a tener consecuencias distintas. Afecta especialmente a quien abre el enlace fuera del contexto de Ajustes.
- **Recomendación:** título y acción que nombren el cambio de correo de la cuenta, y una explicación breve del efecto. No exponer tokens, inferir direcciones del enlace ni ampliar el contrato para revelar información privada.

### D-UX-005 — Vacío de búsqueda informa, pero no orienta

- **Tipo / heurística / gravedad:** UX; H9, H10; **2**. Confianza alta.
- **Ubicación:** `web/src/app/features/identity/search-page.ts:31–41,93–101`.
- **Evidencia:** ayuda “Desde 2 caracteres” y estado “Sin resultados”; las restricciones completas solo aparecen como validación de error.
- **Efecto:** quien no encuentra a una persona no recibe una pista para revisar usuario/ID o probar otra consulta. No se necesita catálogo ni sugerir usuarios arbitrariamente.
- **Recomendación:** añadir una indicación breve para revisar usuario o ID y volver a Buscar; hacer visible la ayuda de formato realmente útil sin saturar. Conservar campo único y semántica de consulta aprobados.

### D-UX-006 — Cargando es igual para lecturas y cambios

- **Tipo / heurística / gravedad:** UX; H1; **2**. Confianza alta sobre el texto; impacto mayor en solicitudes lentas.
- **Ubicación:** `web/src/app/shared/identity/feedback.ts:6–13`; consumidores en `auth-page.ts:56` y `account-form-page.ts:112`.
- **Evidencia:** todas las operaciones usan “Cargando…”, tanto al leer como al enviar un enlace, guardar o cambiar foto. Los botones se bloquean durante la solicitud.
- **Efecto:** la persona sabe que hay actividad, pero no exactamente qué está realizando el sistema; el texto resulta menos tranquilizador durante una mutación.
- **Recomendación:** mensajes de progreso específicos por intención donde aporten información: enviar, guardar, actualizar foto. Mantener `role="status"`, bloqueo y confirmación solo tras éxito; no añadir progreso porcentual ficticio.

### D-UX-007 — Puente al correo posterior al envío poco accionable

- **Tipo / heurística / gravedad:** UX; H10, H6; **2**. Confianza media: la respuesta genérica de seguridad debe conservarse.
- **Ubicación:** `web/src/app/features/identity/auth-page.ts:56–68,125–134`; `web/src/app/features/identity/action-page.ts:77–98`; `web/src/app/core/api/identity-api.ts:83–84`.
- **Evidencia:** la respuesta compartida dice “Si corresponde, recibirás un correo. La recepción no está garantizada.” Hay enlaces para continuar, pero no una explicación permanente del paso siguiente junto al formulario de recuperación. La verificación posee reenvío, pero exige descubrir su ubicación. La cautela de entrega es correcta; la oportunidad es acompañarla de instrucciones, no eliminarla.
- **Efecto:** una persona nueva puede no distinguir “solicitud recibida” de “cuenta lista” o no saber cómo continuar si no encuentra el mensaje. No se afirma fallo de entrega SMTP.
- **Recomendación:** acompañar el estado con orientación neutral: revisar correo y carpeta no deseada, abrir el enlace y usar la vía de reenvío existente cuando corresponda. No afirmar que una dirección existe, entrega garantizada o cuenta creada/verificada.

### D-UX-008 — Acciones públicas móviles solo mediante iconos

- **Tipo / heurística / gravedad:** UX; H6, H4; **2**. Confianza alta sobre presentación; media sobre impacto.
- **Ubicación:** `web/src/app/shared/identity/page-frame.ts:80–95`, condición `platform === 'mobile'`.
- **Evidencia:** al abrir un perfil público sin sesión en móvil, Iniciar sesión y Crear cuenta se presentan como iconos sin texto visible, aunque sí tienen `aria-label`. Web muestra nombres completos.
- **Efecto:** un visitante nuevo debe diferenciar entrar de crear cuenta por iconografía; es una puerta de adquisición y no una acción ya aprendida. No se evalúa autenticación administrativa.
- **Recomendación:** comparar alternativas de acceso público con nombres visibles y prioridad clara dentro del espacio disponible, manteniendo logo/tema y sin anticipar pantallas. No resolver solo con tooltip, poco fiable en uso táctil.

### D-VIS-001 — Escala de secciones de Ajustes cambia de lenguaje visual

- **Tipo / heurística / gravedad:** **estético**, H8 como criterio de jerarquía; **1**. Confianza media, pendiente render actual.
- **Ubicación:** `web/src/styles/identity.scss:43–50,261–266`.
- **Evidencia:** h2 general 1.25rem/600; las secciones de Ajustes pasan a 0.875rem, mayúsculas y espaciado adicional. Usuario del perfil tiene otra escala deliberada para identidad.
- **Efecto posible:** Ajustes puede parecer un kit visual distinto del resto; no se acredita pérdida de legibilidad ni incumplimiento de contraste.
- **Recomendación:** comparar jerarquía basada en tamaño/peso y sentence case con la actual. No imponer fuente nueva ni convertir todos los títulos a una escala idéntica: nombre de perfil y sección cumplen roles diferentes.

### D-VIS-002 — Marco de tarjeta anidado en formularios estrechos

- **Tipo / heurística / gravedad:** **estético**, H8; **1**. Confianza media sobre composición, pendiente captura vigente.
- **Ubicación:** `web/src/styles/identity.scss:1–14,33–38,333–341`; `account-form-page.ts:26–32`.
- **Evidencia:** marco estrecho máximo 36rem, padding de contenedor más padding/borde de tarjeta. Existe una excepción móvil específica del editor aprobada en DT-015.
- **Efecto posible:** los marcos consumen anchura útil y repiten contención en formularios pequeños; en escritorio pueden, en cambio, facilitar enfoque. No se afirma desbordamiento ni se invalida el ajuste móvil aprobado.
- **Recomendación:** comparar una superficie de formulario más continua frente a la tarjeta actual usando solo `var(--bg-primary)`, `var(--bg-surface)` y `var(--border-subtle)`. Conservar inicialmente el ancho del editor móvil y las tarjetas Estadísticas/Historial expresamente aprobadas; cualquier alteración posterior necesita revisión del propietario.

## 5. Fortalezas que conservar

1. **H1/H9:** carga, errores y éxitos tienen regiones de estado/alerta; perfil y editor ofrecen Reintentar (`feedback.ts:6–13`, `profile-page.ts:22–24`, `account-form-page.ts:33–35`). No sustituirlos por toasts efímeros como única evidencia.
2. **H2/H4:** botones usan verbos concretos — Guardar cambios, Cambiar foto, Copiar ID, Cargar más — y los iconos de acciones relevantes se acompañan de texto en Ajustes y copia de ID.
3. **H3/H5:** cancelar cambios y confirmar cierre de todas las sesiones; el diálogo informa que incluye este dispositivo (`settings-page.ts:56–71`). Cambio de contraseña anuncia revocación de sesiones (`account-form-page.ts:107`).
4. **H5/H10:** restricciones del usuario/contraseña y archivo de foto anticipadas; mostrar/ocultar contraseña tiene nombre dinámico y estado pulsado (`text-field.ts:59–75`). No añadir requisitos de contraseña ajenos al backend.
5. **H6/H7:** búsqueda manual única, ID copiables y restauración de búsqueda/scroll al regresar. Mantener las decisiones DT-014–016 y sus regresiones.
6. **Composición:** ancho de lectura contenido, medidas fluidas, títulos con jerarquía, texto secundario mediante `var(--text-secondary)`, diferenciación de acciones peligrosas con `var(--action-danger)` y nombre explícito. Hay material para evolucionar sin rehacer todas las pantallas.
7. **Identidad:** tema único en tres aplicaciones; mecanismo `data-theme`, logo por tema y toggle semántico (`design-system/components/theme-toggle.ts:8–16,49–60`). El uso corporativo de `var(--color-primary)` no es un defecto por coincidir con una tendencia genérica.
8. **AdminWeb:** su contenido dice honestamente “Base técnica”, sin métricas inventadas, menús vacíos de negocio o pantallas del cliente. Estado de conectividad es textual, no depende solo del color.

## 6. Límites, no hallazgos

- No faltan “Mis partidos”, catálogo de torneos, pagos, horarios, push o más métricas: no deben incorporarse. Torneos, Amigos y Notificaciones futuros no se puntúan como errores actuales.
- Las tres pestañas móviles de identidad son temporales y aprobadas (Frontend DT-013), no incumplimiento por no mostrar aún la navegación futura de negocio.
- Estadísticas e Historial del perfil están expresamente aprobados (DT-014); sus estados actuales no se toman como fallo de consulta de módulos todavía inexistentes ni se recomienda rediseñarlos.
- No se diagnostican de nuevo S7-B-001 o S7-D-002 desde patrones antiguos. Hay correcciones y evidencia histórica específicas; no se declaran regresiones sin reproducirlas. Tampoco se deduce foco efectivo de un selector CSS.
- AdminWeb no tiene todavía autenticación administrativa ni funciones del propietario; su única tarea evaluable es infraestructura `/sistema`, conforme a sus decisiones vigentes.
- No hay medición actual de contraste, legibilidad real en ambos temas, clipping del logo, scroll a 200%, orden de foco, lector de pantalla o safe areas nativas. Los hashes coincidentes acreditan fuentes comunes, no equivalencia perceptiva entre plataformas.

## 7. Criterios para contrastar opciones visuales, sin seleccionar una

La sesión principal preparará sus tres direcciones. Para que no sean cambios cosméticos equivalentes, deberían diferenciar **composición y jerarquía**, no paleta o stack:

| Eje a contrastar   | Variación legítima                                                                          | Criterio de evaluación                                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Contención         | Tarjeta focal frente a superficie continua o agrupación por filas                           | ¿La tarea principal se reconoce sin que cada grupo necesite un marco? ¿Mejora el ancho útil en teléfono?                       |
| Ritmo y densidad   | Más aire en acceso frente a ritmo compacto en consulta repetida                             | ¿Se reduce desplazamiento inútil sin empeorar tacto, zoom o lectura? No densificar a costa de nombres visibles.                |
| Jerarquía          | Diferencia de títulos/peso y espaciado, con la familia actual                               | ¿Se distingue identidad, tarea, ayuda y acción? ¿Se evita que varios elementos reclamen igual prioridad?                       |
| Navegación         | Texto visible compacto frente a acceso agrupado explícito en Web pequeña                    | ¿Una persona nueva reconoce destino y contexto sin memorizar iconos? Móvil conserva navegación propia.                         |
| Acento corporativo | Uso de `var(--button-background)` en la acción principal y `var(--nav-active)` en ubicación | ¿El acento comunica acción/estado en lugar de decorar todos los bloques? No sustituir la paleta ni simular estados deportivos. |

Mantener en todas las opciones Angular/Ionic, Capacitor solo móvil, fuentes y tokens vigentes, logos originales por tema, `data-theme` y preferencias persistentes. No generar comps ni escoger dirección en este bloque. No usar un rediseño como atajo para omitir correcciones UX de contenido.

## 8. Traspaso para la revisión visual principal

Prioridad propuesta de revisión, no orden de implementación autorizado:

1. Contrastar D-UX-001/008 con capturas **nuevas de C**, identificando ruta, plataforma, viewport, tema y revisión/huellas de fuentes. Revisar reconocimiento, no solo ausencia de overflow.
2. Revisar el lenguaje de foto/Cancelar, consulta enviada y cambio de correo (D-UX-002/003/004); no necesitan primero una nueva dirección estética.
3. Evaluar D-VIS-001/002 con pares claro/oscuro de la misma ruta y tamaño. No elevar una preferencia a bug funcional por inspección de una sola imagen.
4. Para cualquier hipótesis funcional emergente, remitirla a C y esperar evidencia; evitar diagnósticos duplicados o números de fallo incompatibles.
5. Considerar efectos futuros **solo como criterio**: consistencia de nombres/estados, jerarquía al aumentar datos y separación de navegación por producto. No crear rutas, módulos, menús o controles de Fase 2.

Único archivo creado por el subagente de este bloque: `FCMatch-Frontend/docs/auditoria-visual-2026-11-25.md`. Sin cambios productivos, decisiones nuevas adoptadas, dependencias, locks, memoria, commits o publicación. Su revisión estática no ejecuta pruebas/lint/build de aplicación; las verificaciones posteriores de la coordinación y C se registran por separado.

## 9. Contraste visual posterior por el principal

Se inspeccionaron directamente **14 capturas baseline**, siete pares claro/oscuro,
del directorio ignorado de C
`.local/reports/password-diagnosis-20261125-c-7e4c1f/`:

| Plataforma                | Rutas y archivos `baseline-<plataforma>-<tema>-<ruta>.png`                         |
| ------------------------- | ---------------------------------------------------------------------------------- |
| Web, 1440 × 1000          | `iniciar-sesion`, `perfil`, `buscar`, cada una en oscuro y claro                   |
| Móvil, viewport 390 × 844 | `iniciar-sesion`, `perfil`, `ajustes`, `editar-perfil`, cada una en oscuro y claro |

Son capturas nuevas de la aplicación compilada a partir de las fuentes actuales,
con datos sintéticos y transporte interceptado, no propuestas Stitch. La primera
compilación diagnóstica de C usó Node 24 global y queda como historial. C repitió
compilación, recorridos y 48 capturas con Node **26.13.0** explícito. El principal
comparó SHA256 de los 48 PNG de ambos juegos: **48/48 idénticos byte a byte**;
por tanto, los 14 PNG inspeccionados tienen contraparte idéntica en el conjunto
canónico `.local/reports/password-diagnosis-20261125-node26-b93d2a/`.
El resultado se registra en `capture-comparison.json` del temporal de coordinación.
La igualdad no implica que se inspeccionaran visualmente las otras 34 capturas,
ni certifica otros navegadores o estados.

También se inspeccionó `edge-mobile-dark-iniciar-sesion-Contraseña-typed.png`,
donde se ven los dos ojos. Esa captura pertenece al diagnóstico de C y no se usa
como baseline limpia, ni como prueba de Android/iOS real.

### D-VIS-003 — Acceso como isla central, sin una composición propia por plataforma

- **Tipo / heurística / gravedad:** estético; H8 como criterio de composición;
  **1**. Confianza alta sobre la muestra; la preferencia requiere elección del
  propietario.
- **Evidencia:** los cuatro PNG de acceso muestran una tarjeta focal con el mismo
  orden de bloques. En escritorio flota en un lienzo amplio y en teléfono deja
  una banda libre importante antes de comenzar la tarea. La identidad de
  competición procede casi exclusivamente del logo y el acento de acción.
- **Interpretación:** no se considera ilegítimo el espacio vacío ni se demuestra
  un fallo de teclado. Es una explicación perceptiva de por qué cambiar radios,
  bordes o color no resolvería por sí solo la falta de personalidad señalada por
  el propietario.
- **Recomendación:** comparar una composición dividida y contextual en escritorio
  con un acceso móvil anclado a la tarea, o una superficie editorial continua.
  No rellenar el espacio con estadísticas, fotografías o promesas ficticias.
  Mantener el formulario, restricciones y flujo de recuperación existentes.

### Conclusiones perceptivas de la muestra

- **Conservar:** los pares claro/oscuro tienen identidad reconocible; perfiles
  muestran jerarquía nombre/usuario, ID y acción; Ajustes usa filas Ionic
  previsibles y distingue la acción de cerrar todas las sesiones. Nada de esto
  exige otra biblioteca o una nueva paleta.
- **D-VIS-001 contrastado visualmente:** las etiquetas en mayúsculas de Ajustes
  difieren de los títulos del perfil/editor. Se mantiene como preferencia de
  jerarquía, no como problema de contraste o legibilidad medido.
- **D-VIS-002 acotado:** el editor móvil aprovecha su ancho y muestra la ayuda,
  Guardar y Cancelar. No se observó una pérdida de contenido en esa captura;
  la oportunidad es comparar contención, no declarar regresión del ajuste
  aprobado en DT-015.
- Las tarjetas Estadísticas/Historial son estados vacíos honestos y previamente
  aprobados. No se llenan con datos inventados para hacer una propuesta más
  vistosa ni se modifican por esta revisión.
- D-UX-001/008 siguen pendientes de una muestra específica de Web estrecha y
  perfil público sin sesión. La búsqueda inicial vacía no reproduce por sí sola
  la divergencia entre consulta enviada y borrador de D-UX-003.
- No se midieron nuevos contrastes ni se probaron lectores de pantalla, teclado
  virtual, zoom nativo o todas las transiciones. Inspeccionar imágenes no eleva
  estas hipótesis a conformidad WCAG ni a validación de dispositivos.

Las tres direcciones estructurales y la estrategia para fases futuras se detallan
en `plan-renovacion-visual-2026-11-25.md`; no se adopta una dirección al añadir
esta revisión.

### Muestra renderizada actual de AdminWeb

El principal compiló la aplicación existente mediante su CLI local con Node
26.13.0, **sin prestart/prebuild**, y abrió únicamente `/sistema` en Chromium
159.0.8154.6. Se capturaron y revisaron cuatro estados estables: 1440 × 1000 y
390 × 844, ambos temas. Ruta de evidencia privada:
`C:/Users/DELL5401/AppData/Local/Temp/opencode/fcmatch-review-20261125-coordinator/`,
archivos `admin-stable-<1440|390>-<dark|light>.png` y
`admin-stable-captures.json`.

El transporte health fue sintético y la configuración se interceptó solo en
memoria; el texto «API y PostgreSQL conectados» de la captura **no demuestra una
conexión real**. Se bloquearon solicitudes fuera del origen loopback propio,
se usaron contextos efímeros y se cerró el servidor propio del puerto 49381.
Las configuraciones y fuentes originales permanecieron intactas.

La vista muestra de forma honesta una base técnica, no un panel funcional del
propietario. Su cabecera de producto, marca y contenido técnico tienen una
composición distinta del cliente: no se recomienda copiarlos ni inventar CRUD,
autenticación, métricas o notificaciones administrativas. Ambas anchuras conservan
la lectura del contenido en la muestra; esto no sustituye zoom/teclado/lector de
pantalla ni mediciones de contraste.

Se conservaron los intentos auxiliares fallidos: uno por import ESM Windows y
otro por no retirar ANSI al detectar la URL del servidor. Una captura inicial
tomada durante transición se descartó para evaluación; no se declaró pantalla
en blanco como bug de aplicación. Las cuatro muestras `admin-stable-*` esperaron
hidratación Ionic, fuentes y final de animaciones antes de capturar. No se
modificó la interfaz para obtenerlas.
