# Arena Elite — implementación local, 28/11/2026

## Alcance y conservación

Implementadas las ocho referencias aprobadas como sistema visual para todas las interfaces existentes de identidad de Fase 1 en Web y móvil: acceso, registro, recuperación, verificación, restablecimiento, perfil propio/público, búsqueda, edición y ajustes de cuenta. También se adaptan las vistas técnicas existentes y únicamente la estructura `/sistema` de AdminWeb. No se añaden notificaciones UI ni funciones administrativas de Fase 10.

`DESIGN.md` documenta composición, tipografía deportiva, superficies, degradados, patrones decorativos, radios y accesibilidad. Los componentes comunes viven en `design-system/`; los tokens canónicos en `web/src/styles/themes.scss`, distribuidos idénticamente a los tres clientes. `sync-design.mjs --check` verifica el sistema y la copia AdminWeb de `DESIGN.md`; `sync-identity.mjs --check` verifica las dieciocho fuentes y los dos estilos compartidos Web/móvil, sin mezclar rutas ni navegación.

Se conservan los PNG oficiales sin modificar, favicon y logo automáticos por tema, persistencia y primer render; selector sol/luna etiquetado. El hero profundo Web utiliza explícitamente el logo oscuro decorativo también en tema claro. Se conservan los flujos, contratos y correcciones aprobadas de contraseña, incluidos `clearOnEdit=false`, reveal Edge acotado, selección, foco y validaciones. Estadísticas e historial mantienen los estados reales disponibles; ningún dato de las maquetas se convierte en funcionalidad.

## Validación

- ESLint, Stylelint, comprobación de colores, Prettier, tipos de aplicación, tipos E2E estrictos y build: correctos en los tres clientes.
- AdminWeb: 24/24 pruebas en Chromium y Edge, sin omisiones ni casos inestables.
- Backend original: tipos, ESLint, OpenAPI, build y 55/55 pruebas unitarias correctos. El primer pase de integración obtuvo 69/73; los cuatro HTTP429 pasan individualmente. La causa heredada es la cuota compartida entre escenarios independientes del arnés de perfiles. Se aplica el mismo aislamiento por escenario previamente validado en Fase 2, sin cambiar producción, límites, servicios persistentes ni peticiones compartidas dentro de cada escenario. Resultado completo posterior: **73/73**, sin omisiones; se conservan también los registros del fallo inicial.
- Backend Fase 2 preservado: 42/42 unitarias. La integración no se pudo validar en este arranque: PostgreSQL dedicado `127.0.0.1:5544` está detenido y el almacenamiento activo no acepta sus credenciales. No se redirigen pruebas a desarrollo ni se cambian sus fuentes o configuración.
- Regresión Web: **159/159** en Chromium y Edge, sin omisiones ni casos inestables.
- Regresión móvil final: **155/155** en Chromium y Edge, sin omisiones ni casos inestables.
- Aceptación final con API/PostgreSQL/SMTP/S3 reales: Web **3/3** y móvil **3/3**, sin omisiones ni casos inestables.
- Inspección de catorce capturas de las aplicaciones en ambos temas, comparadas con las referencias aprobadas. Muestreo de contraste sobre el fondo renderizado, incluidos degradados y controles nativos Ionic: sin muestras de texto por debajo del objetivo AA. No equivale a certificación WCAG global.

La comprobación estricta de tipos E2E usa `scripts/check-e2e-types.mjs` con ruta explícita a `FCMatch-Backend/node_modules/@types/node`, ya instalado. No instala paquetes ni crea imports de ejecución entre repositorios. La aceptación real usa API de pruebas 3006 y copias locales aisladas de los clientes; no la API de desarrollo 3000.

La aceptación real inicial falló al recargar el perfil por una cuota HTTP compartida entre escenarios del arnés: el diagnóstico sanitizado confirmó refresh HTTP429, cuota restante 0 y ventana pendiente de 18 segundos, después de guardar correctamente en PostgreSQL. Se inicia y limpia un proceso real de aceptación por escenario independiente, manteniendo todos sus usuarios, contextos y solicitudes concurrentes en la misma API. Sin cambios del fixture Backend, límites, aserciones, esperas, reintentos ni suplantación de IP; el registro del fallo inicial se conserva.

También se corrige la suposición de que dos access JWT consecutivos deben tener bytes distintos: el emisor usa claims e `iat` de precisión de segundos, por lo que una renovación rápida puede devolver el mismo JWT válido. La prueba exige refresh HTTP200, access recibido en memoria, cambio del secreto de refresh comparando hashes en memoria y generación consumida en PostgreSQL; conserva los controles de cookie. La prueba de foco compara geometría exacta en coordenadas del contenido Ionic, descontando el scroll nativo legítimo; no se relajan contraste, visibilidad ni estabilidad del layout. Detalle y justificación en `docs/decisiones.md`.

## Presupuestos y límites

Los builds concluyen correctamente, pero conservan advertencias del presupuesto inicial de 500 kB: Web 779,01 kB, móvil 808,57 kB y AdminWeb 517,43 kB. El límite de error de 1 MB y los workflows permanecen intactos. Los PNG originales pueden generar advertencias de tamaño Angular; no se reducen ni alteran para ocultarlas.

Se revisan temas, ancho reducido, reflow y foco/teclado en navegador. No se valida aquí Android/iOS nativo, IME, gestores reales de contraseñas ni zoom nativo del navegador. El SMTP local descarta mensajes: no hay bandeja manual de códigos; las vistas protegidas requieren una cuenta existente.

## Revisión local

- Web: <http://localhost:4200/iniciar-sesion>
- Móvil en navegador: <http://localhost:8100/iniciar-sesion>
- AdminWeb, estructura actual: <http://localhost:4201/sistema>
- API: <http://localhost:3000/api/v1/health>

Las cuatro URL respondieron HTTP200; API informó base de datos conectada. Servicios dejados activos para revisión personal. Evidencias locales ignoradas: `.local/reports/arena-elite-implementation-20261128/`.

Sin Stitch, nuevas maquetas, instalaciones, cambios de lockfiles/workflows, commits, push, PR o fusiones. Se conservan las nueve skills, el cierre formal S7-D-001 y el Backend Fase 2. Esta entrega no declara cierre de fases ni autorización de publicación.

Resultado final de navegador: **344/344** comprobaciones entre las tres aplicaciones y aceptación real, cero omitidas, inesperadas o inestables en los últimos pases completos. La guardia de preservación no detectó cambios protegidos en referencias Git, fuentes de Fase 2, manifiestos, lockfiles, workflows o skills respecto de la línea base previa a esta tarea. Los cambios previos del propietario permanecen intactos. Implementación lista para revisión personal; se detiene el trabajo a la espera de aprobación.
