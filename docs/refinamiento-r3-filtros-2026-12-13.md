# R3 — filtros de Partidos

## Alcance

Solo Frontend en `feature/r1-refinamiento-ui-ux`, sobre R1/R1.1/R2 aprobados. Sin Backend, contratos, datos, reglas competitivas, dependencias nuevas, push, merge ni R4. Se conserva Arena Elite y la corrección de retorno de la cabecera móvil.

## Implementación

- Estados principales siempre disponibles y un único botón «Filtros» para jugador y jornada/ronda. Contador de criterios adicionales aplicados y resumen textual.
- Panel Ionic compacto con borrador: Aplicar confirma y reinicia página; Limpiar vacía la selección provisional, manteniendo el estado principal; Cancelar, Escape o fondo no cambian lo aplicado.
- Reutilización de `MatchQuery`, `TournamentViewState`, metadatos originales de los partidos, componentes Ionic y tokens vigentes. Jornada numérica más fase impide mezclar rondas regulares y eliminatorias con el mismo número. Filtrado de presentación sobre la colección ya recibida; el store completo permanece intacto.
- Consulta y página por torneo; desplazamiento por torneo/sección; memoria invalidada al cambiar de sesión. Restauración independiente de la supervivencia del componente de Partidos en la caché de Ionic. Móvil activa los eventos oficiales de scroll; ambos clientes esperan la carga antes de restaurarlo. Los destinos de partido y perfil mantienen su validación y navegación existente.
- Sección, servicio y estilos canónicos en móvil, distribuidos a Web con `sync-tournaments.mjs`; contenedores propios por cliente. Sin cambios en marca, tipografía, cabeceras, logos ni pantallas ajenas.

## Revisión heurística focalizada

| Heurística                   | Riesgo tratado                                       | Respuesta                                              |
| ---------------------------- | ---------------------------------------------------- | ------------------------------------------------------ |
| Visibilidad del estado       | Criterios ocultos tras cerrar el panel (severidad 2) | Contador y resumen de filtros aplicados                |
| Control y libertad           | Aplicación involuntaria al editar o cerrar (2)       | Borrador, Aplicar y Cancelar independientes            |
| Reconocimiento y minimalismo | Más controles permanentes en pantalla estrecha (2)   | Solo un acceso adicional; estados principales visibles |
| Consistencia                 | Diferencias Web/móvil y pérdida de contexto (3)      | Componente compartido y estado por torneo/sesión       |

La evaluación se limita a este flujo; no certifica WCAG global ni comportamiento nativo Android/iOS.

## Referencias oficiales consultadas

Versiones instaladas: Angular/CLI 22.3.0, Ionic Angular 9.0.14, Playwright 1.65.1; Node local 26.14.0. La documentación actual describe también versiones posteriores: no se utilizan propiedades exclusivas de ellas. `npm outdated` detecta actualizaciones; se mantienen fuera de este refinamiento como en R1/R2. No se instala Ionic CLI ni se ejecuta Capacitor.

- Ionic: [modal inline, cierre, accesibilidad y dimensiones](https://ionicframework.com/docs/api/modal), [select, etiquetas y eventos](https://ionicframework.com/docs/api/select), [content, scrollEvents y scrollToPoint](https://ionicframework.com/docs/api/content).
- Angular: [signals y computed](https://angular.dev/guide/signals), [navegación y RouterLink](https://angular.dev/guide/routing/navigate-to-routes).
- Playwright: [assertions y expect.poll](https://playwright.dev/docs/test-assertions).

Se aplicaron las seis skills solicitadas, contrastadas con estas referencias y los documentos locales. `design-md` se usa sobre el sistema semántico Arena Elite existente; no se consulta Stitch ni se generan diseños nuevos.

## Validación y demo

- **R3: 16/16 por cliente** (32 casos): oscuro/claro × 320/390/768/1440 px × aplicación/cancelación/limpieza y navegación. Se fuerza paginación de transporte y de presentación; se verifica jugador local/visitante, separación de fase/jornada, borrador, Escape, estado principal intacto, contador, página 2 y scroll tras volver de partido y perfil. Son interacciones de navegador reales sobre transporte sintético aislado, no escrituras en la demo ni aceptación de Backend real.
- La ampliación final de comprobaciones de Escape, acciones de 44 px y desbordamiento vuelve a ejecutar únicamente los ocho casos de filtros de cada cliente, todos verdes; no se repiten las suites completas.
- **R2 focalizado:** Web 8/8; vuelta móvil de torneo/partido/perfil 4/4; cabeceras móviles 4/4 y búsqueda→perfil→volver con consulta/páginas/scroll 2/2. Sin modificación de las cabeceras aprobadas.
- Lint Web/móvil, builds, cuatro verificaciones de sincronización, formato de archivos afectados, tipos estrictos de los dos specs integrados y harness R3, y auditorías npm: correctos, cero vulnerabilidades. El chequeo E2E Web usa las definiciones Node ya disponibles en móvil mediante `--typeRoots`; no añade dependencias ni cambia configuración de producto.
- Capturas en `.local/r3-review/{web,mobile}/{dark,light}/{320,390,768,1440}/`. Revisados visualmente los 16 paneles de la matriz, más ejemplos de lista paginada, limpieza y criterios aplicados. Panel contenido; a 320 px las acciones envuelven a dos filas y permanecen visibles; en escritorio no se estira a todo el ancho. Contador y resumen legibles en ambos temas.
- Se mantienen los avisos de presupuesto inicial y estilos heredados, y la advertencia Angular del PNG oficial sobredimensionado. No se alteran presupuestos ni logos para silenciarlos.
- Demo con builds actuales: Web `http://localhost:4200`, móvil `http://localhost:8100`, AdminWeb `http://localhost:4201`, API `http://localhost:3052/api/v1/health`. Smoke público **16/16**, HTTP 200, base conectada y `blockedWrites=[]`. Sin inicialización, migraciones, seed ni jobs competitivos. Verificación adicional mediante Playwright CLI en Chromium efímero, cerrado al terminar.
- Revisión manual del propietario pendiente. Sin push, merge ni avance a R4.

## Ajuste puntual — listas desplegables con altura limitada

- Se conservan los dos selectores y su interfaz popover. La opción oficial `interfaceOptions.cssClass` acota a estos desplegables una única variable global `--max-height` de 19rem, limitada también por el alto de ventana. Aproximadamente 5–6 opciones visibles; las demás se recorren con el desplazamiento interno que ya implementa Ionic. Sin buscador, paginación, dependencias ni cambios de selección/diseño.
- Referencias adicionales: [Ionic Popover](https://ionicframework.com/docs/api/popover) (`cssClass`, estilos globales y `--max-height`) y [Angular bindings](https://angular.dev/guide/templates/binding). Se contrastaron con los componentes instalados (Angular 22.3.0, Ionic 9.0.14; Playwright 1.65.1).
- Pruebas nuevas: **4/4 por cliente**, ambos temas en 320×568 y 390×700, con 20 jugadores y 19 jornadas/rondas. Se mide la altura, se comprueban 5–6 opciones completas, scroll real hasta la última opción, selección de Jugador 20/Jornada 18, reapertura con radio seleccionado, Escape sin pérdida, Aplicar y persistencia del borrador al reabrir. El DOM no contiene controles de búsqueda o paginación nuevos.
- Regresión Aplicar/Limpiar/Cancelar: **2/2 por cliente** (390px, ambos temas). Un chequeo inicial capturó 43.999969px durante la animación de apertura: se sustituyó la medición instantánea por `expect.poll`, manteniendo el mínimo de 44px y sin cambiar estilos ni relajar el umbral. Repetición aislada y matriz final de listas extensas correctas.
- Capturas estabilizadas con `animations: 'disabled'` en `.local/r3-review/{web,mobile}/{dark,light}/{320,390}/options-{players,rounds}.png`, revisadas visualmente. Colores y geometría intactos; el popover puede abrirse encima o debajo conforme al posicionamiento nativo de Ionic.
- Lint, builds, tipos E2E estrictos, formato y cuatro sincronizaciones correctos. Persisten únicamente los avisos conocidos de presupuestos/PNG. Sin repetición de suites completas.
- Tras el reinicio del servidor se relanzaron PostgreSQL y almacenamiento existentes, la API demo sin jobs competitivos y los tres servidores de clientes. Smoke público **16/16**, API/base conectadas, Admin HTTP200 y `blockedWrites=[]`. Datos conservados, sin seed, migraciones, restauraciones ni cambios de Backend. Web4200/móvil8100/Admin4201/API3052 operativos con los builds actualizados.
- Commit exclusivamente local en la rama de refinamiento; sin push, merge ni ampliación a R4.
