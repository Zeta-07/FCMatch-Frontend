# Fase 2 — Notificaciones internas

## Alcance autorizado

El propietario confirma el cierre formal de Fase 1 y autoriza completar Fase 2 según RF-18–20 y la planificación existente, con commits exclusivamente locales. No se realizan push, PR, fusiones, maquetas ni consultas Stitch. Amigos, torneos, partidos y sus productores no se adelantan: el plan incorpora sus primeros eventos en fases posteriores. Los servicios de revisión se mantienen activos al entregar.

## Implementación

- Web: campana con nombre accesible y contador global; ruta protegida `/notificaciones`.
- Móvil: pestaña Notificaciones funcional, conservando Perfil, Buscar y Ajustes. No se simulan pestañas pendientes de Torneos/Amigos.
- Bandeja: filtros Todas/No leídas/Leídas enviados al Backend; páginas de veinte con cursor opaco y botón Cargar más; fechas UTC mostradas en horario local.
- Acciones: marcar una/todas como leídas y eliminar exclusivamente las leídas, con confirmación que explica su alcance global. La respuesta persistida se relee; no se calcula el contador sobre la página parcial.
- Estados de carga, error y reintento manual, vacío y final de lista. El contador indisponible no se presenta como cero. No hay polling periódico, correo ni push.
- Arena Elite: componentes Ionic, titular deportivo contenido, tokens existentes y logos oficiales, ambos temas, sin cambios en `themes.scss`.

El estado solo vive en memoria y pertenece a una revisión de sesión. Al cambiar identidad se purga y se ignoran respuestas tardías. Los errores 401/403 de solicitudes antiguas tampoco invalidan el acceso o CSRF de una cuenta nueva. La confirmación de borrado captura la revisión al abrirse y no puede trasladarse a otro usuario; al salir se descarta el diálogo. Las acciones que desmontan filas recuperan foco en el encabezado de la bandeja si la página/revisión siguen vigentes. Ionic conserva vistas fuera de detección de cambios: `ionViewWillLeave` retira el contenido privado antes de desacoplar la vista y `ionViewWillEnter` lo reconstruye/revalida. No basta vaciar signals al cerrar sesión si el DOM oculto quedó cacheado.

La API única conserva autorización por destinatario, CSRF, errores uniformes y no-store. No se acepta un destinatario desde el cliente ni existe creación pública de notificaciones. Los modelos aditivos se copian del contrato Backend, incluidos los de AdminWeb; este último no añade interfaz ni funciones de notificaciones.

## Destinos y eventos futuros

Los destinos de OpenAPI son una unión tipada, nunca URLs. Sus recursos deberán verificar los permisos actuales al abrirse; una notificación no concede acceso. En Fase 2 aún no existen las pantallas o productores de Amigos, torneos y partidos. La acción Abrir marca el aviso como leído y explica que esa sección se incorporará con su módulo, sin destinos ficticios, redirección a Perfil ni acceso a evidencias. La navegación efectiva a esos recursos y la selección de destinatarios reales se validarán con sus fases. Este límite previsto no se presenta como cobertura integral del dominio RF-19–20.

No se siembran avisos de demostración en desarrollo o producción. La bandeja de revisión puede estar vacía. La aceptación real emite eventos sintéticos únicamente en `fcmatch_phase2_test`, a través del servicio Backend y con limpieza de los usuarios/avisos propios; nunca mediante endpoints de prueba públicos.

## Infraestructura y preservación

Se reutiliza el clúster existente de Fase 2 en `127.0.0.1:5544`, sin initdb ni recreación de bases. S3 y filer tienen datos/configuración/credenciales propios y puertos aislados `28333/28888`; no se copian claves a la instancia original ni se cambia la API anterior. Detalles reproducibles de arranque y validación en `.local/phase2-runtime-readme.md` del worktree Backend original de Fase 2; los secretos permanecen en su `.env` ignorado.

El Backend integra sus cuatro commits existentes mediante cherry-picks con referencia de origen en una rama nueva sobre el cierre actual de Fase 1; conserva la rama y commits originales, sin rebase ni fusiones. La DLL ocupada por la API anterior requiere instalar/validar el candidato actualizado en una copia temporal fiel con dependencias propias, sin detener el servidor existente. Los hashes y el runtime exacto quedan acreditados en el expediente Backend.

## Versiones y verificaciones

Node 26.13.1 LTS y npm 12.2.3 se preparan en una carpeta local nueva, sin alterar procesos ni PATH global. La distribución oficial de Node se verifica por SHA256 antes de extraer. Web/móvil actualizan locks a versiones estables compatibles; Angular 22.3.0 no admite TypeScript 7 (`>=6.0 <6.1`), por lo que se conserva 6.0.3. Los cambios de dependencias se conservan en un commit separado.

Las suites distinguen transporte interceptado explícitamente y aceptación real UI → Express/JWT/CSRF → PostgreSQL. No se eliminan aserciones anteriores, se amplían tolerancias ni se añaden reintentos. Las regresiones de identidad solo añaden una respuesta explícita del contador nuevo a su stub. Las fuentes y suites comunes se distribuyen con `sync-identity.mjs` y `sync-notifications.mjs`; las rutas y navegación siguen siendo independientes.

### Resultados y recuperación del 30/11/2026

Tras el agotamiento de cuota y apagado del equipo se recuperan los archivos, commits y evidencias existentes, sin repetir implementaciones. `git fsck --connectivity-only` es correcto en los tres repositorios y los cuatro modelos API tienen SHA-256 idéntico. Backend confirma 250/250 hashes de la copia y raíz, dependencias cargables y recuperación WAL nativa en el clúster existente. No se borran PID/WAL ni se recrean bases. Se conservan como válidas sus **69 unitarias, 81 integraciones y 1 aceptación de fixture**, contrato y auditoría; la recuperación añade health real, no finge una segunda regresión completa.

| Control de clientes                                         | Evidencia                                                                                                          |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Regresión anterior válida, sin reejecución                  | Web **175/175**, móvil **171/171**                                                                                 |
| Notificaciones, seguridad y accesibilidad                   | **60/60 por aplicación**, Chromium/Edge, ambos temas; resultados iniciales y ejecuciones dirigidas complementarias |
| Aceptación UI → API real → PostgreSQL aislado               | **2/2 por aplicación**, oscuro/claro, limpieza de fixtures propios                                                 |
| Tipos E2E, lint, formato y build                            | Correctos; sin instalar declaraciones de Node adicionales                                                          |
| Dependencias Web/móvil actualizadas                         | Auditorías completas cero; TypeScript mayor incompatible documentado                                               |
| Distribución de identidad, notificaciones, diseño y modelos | Archivos compartidos idénticos; rutas propias conservadas                                                          |

Los escenarios reales prueban login, paginación 20+5, contador independiente, lectura persistida tras recarga, lectura masiva fuera de página, cancelación/eliminación de leídas, aislamiento entre dos cuentas, respuesta real retenida de una sesión anterior y purga del DOM tras logout. Los escenarios adicionales prueban 401/403 tardíos y confirmaciones antiguas sin afectar la cuenta nueva. Accesibilidad incluye 320/390/768/1440 px, teclado, objetivos de 44 px, foco y contraste efectivo, incluidos indicador y texto seleccionados en modos MD/iOS; esto no acredita dispositivos nativos.

Los fallos se conservan, no se reintentan para ocultarlos: la declaración inicial de trace/video dentro de describe impedía coleccionar las pruebas y se movió al nivel superior. El cursor simulado repetía siempre la segunda página y se corrigió; los selectores ahora se corresponden con el enlace nativo de la campana y el host interactivo del segmento Ionic, sin force click. La medición identificó 32 px reales en la campana: se corrige el control a 44 px. El indicador de selección consume el token de acción con contraste comprobado, incluido texto sobre indicador iOS. La primera aceptación real encontró tres filas retenidas en una vista cacheada tras logout; se corrigió la retirada del DOM antes de que Ionic desacople la vista y se volvió a ejecutar esa aceptación. No se redujeron umbrales ni aserciones.

La evidencia definitiva es `.local/reports/fase2-notificaciones-20261129/final-result.json`, acompañada de los JSON de cada ejecución y `final-quality.json`. El agregado conserva el historial fallido y exige el último resultado satisfactorio de cada escenario: no significa que las 60 pruebas se hayan repetido juntas. No se repiten los controles de candidatos inalterados. Sin reintentos automáticos, publicación, PR, fusiones o implementación de Fase 3.

### Revisión personal

- Web: **http://localhost:4200/notificaciones**.
- Móvil en navegador: **http://localhost:8100/notificaciones**.
- API aislada: **http://localhost:3002/api/v1/health**.
- Correo de seguridad de cuentas, visor local: **http://localhost:8026**; SMTP 1026. Mensajes solo en memoria, sin logs de tokens, HTML ejecutable o correo de torneos.

Se puede registrar y verificar una cuenta real en este entorno aislado. No se copian cuentas de Fase 1 ni se verifica por SQL. La bandeja vacía es esperable hasta conectar los productores de las fases posteriores; las demostraciones sintéticas se limitan a las pruebas `_test`. Los servicios quedan activos, con scripts locales de recuperación documentados en Backend. Los repositorios mantienen ramas y commits exclusivamente locales para revisión.

## Límites

La revisión de seguridad se centra en el cambio, sus flujos de identidad/destinatario, el contrato y las dependencias; no equivale a una garantía general de ausencia de vulnerabilidades. Navegador Chromium/Edge, teclado, contraste y reflow no certifican WCAG global, Android/iOS nativo, IME, gestores de contraseñas, almacenamiento seguro nativo ni despliegue HTTPS/cookies/R2 real. Capacitor no añade plataformas, sync o compilaciones nativas en esta fase.

Los builds actuales conservan la advertencia de presupuesto inicial de 500 kB: Web 544,87 kB y móvil 549,73 kB, sin elevar el presupuesto ni ocultar la advertencia. Los avisos NG0913 de los PNG oficiales se registran, sin modificar sus archivos.

# Continuidad de revisión personal — 30/11/2026

## Resolución autorizada del bloqueo de promoción

El fallo de foco Web bloqueó la promoción #9 después de integrar develop; Backend ya tiene main y CI final satisfactorios. El propietario autoriza diagnóstico/corrección y continuación. Se demuestra una carrera de precondiciones del arnés con foco de entrada tardío; se corrige solo la prueba y se mantienen producción y aserciones. [Informe y límite de certeza sobre la traza histórica](correccion-foco-notificaciones-ci-2026-11-30.md). Los resultados y referencias de cierre se completan en los PR, sin recrear datos ni repetir controles de candidatos intactos. No iniciar Fase 3.

## Aprobación y cierre autorizado — 30/11/2026

El propietario aprueba funcional y visualmente Fase 2. Antes de publicar solicita únicamente corregir «Eliminar leídas»: deshabilitado sin leídas eliminables, cualquiera que sea el filtro. La corrección consulta existencia global en la API actual y conserva la interfaz Arena Elite, permisos y continuidad. Pruebas específicas Web/móvil en oscuro/claro, más lectura/borrado y aislamiento de cuenta; la regresión completa queda a los controles requeridos de CI, sin repetirla localmente. Publicación y fusiones feature → develop → main autorizadas **solo con CI satisfactorio**; los resultados y SHA de integración se registran en los PR y Engram. Esta autorización no equivale por sí sola a una fusión realizada ni inicia Fase 3. AdminWeb recibe solo los modelos aditivos; Backend se publica antes de los clientes. Sin credenciales, archivos locales, bases, avatares ni datos personales en Git.

La revisión personal vigente usa API `http://localhost:3004/api/v1` con una copia íntegra de los datos originales, actualizada solo con la migración pendiente de notificaciones. Web `http://localhost:4200` y móvil `http://localhost:8100` permanecen activos; ambos `/config.json` devuelven la nueva API. Hacer recarga completa antes de iniciar sesión normalmente. No se modificó autenticación ni se crearon cuentas; la comprobación de contraseña corresponde al propietario. Desarrollo persistente `5550/fcmatch`, almacenamiento `31333/31888`; pruebas separadas `5544/fcmatch_phase2_test` y `28333/28888`. No se repitió la regresión de Fase 2. Los puertos `3002` que figuran en el informe histórico siguiente se conservan como evidencia anterior y su entorno no se sobrescribió. Política: `docs/decisiones.md` y `FCMatch-Backend/docs/continuidad-datos-desarrollo.md`.
