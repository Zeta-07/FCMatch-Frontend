# R1 — correcciones focalizadas de uso (11/12/2026)

## Alcance y base

Exclusivamente R1 tras B6 publicado. Rama local `feature/r1-refinamiento-ui-ux`, creada desde `develop` adelantada por referencia a `main` (`de367d9`), después de `fetch`. Ambos tenían el mismo árbol; no se creó commit de integración ni se hizo push o merge.

Arena Elite, logos, temas, navegación, API, permisos, datos y competición se conservan. Sin R2–R4, staging, requisitos legales, migraciones ni comandos nativos.

## Correcciones

- **Jugadores:** incorpora únicamente a la lista presentada la identidad del organizador ya recibida del Backend si no figura en el roster. No modifica `participants`, roster competitivo ni contadores. Una sola fila con rol Organizador y condición explícita: «No participa como jugador», «Jugador activo», «Retirado» o el estado histórico correspondiente. `unknown` sigue siendo «Sin historial». La condición puede envolver líneas en pantallas estrechas. Conserva perfil y las acciones existentes según participación/rol.
- **Partidos:** consume el nombre normalizado `Grupo B` sin anteponer otro «Grupo».
- **Diálogos:** confirmación y código limitan su altura al espacio disponible y desplazan el panel completo, incluidas las acciones. Los botones se redistribuyen según el espacio real y admiten texto multilínea. Los pies de formularios de partido, expulsión y aviso privado admiten scroll cuando el texto ampliado consume la altura disponible; el contenido sigue usando `ion-content`. Sin reducir texto ni ocultar acciones.
- **44 px:** área interactiva del ojo de contraseña, acciones públicas de cabecera y selección manual de jugadores de grupos. No se aumenta el tamaño de los iconos. El ojo conserva selección, foco, valor y visibilidad existentes.

## Arquitectura y pruebas

Secciones y estilos canónicos de torneos en móvil, distribuidos a Web mediante `scripts/sync-tournaments.mjs`. Identidad y shell canónicos Web, distribuidos a móvil mediante `scripts/sync-identity.mjs`. Sin imports runtime entre aplicaciones. Los nuevos criterios de aceptación viven en `client-tooling/r1-tournament-checks.ts`, se distribuyen y verifican con `sync-tournaments`, y reutilizan los fixtures sintéticos de las suites v2 existentes.

Matriz: Web/móvil × oscuro/claro × 320/390/768/1440 px. Comprueba los cuatro estados del organizador, ausencia de duplicados, cupos y acciones conservadas; Grupo B; objetivos nativos de 44 px; icono sin ampliación; contraseña conservada; código, confirmación de cancelación, expulsión, reporte y disputa con texto raíz 200 % y altura 320 px. Usa foco/Enter, scroll y verificación de visibilidad íntegra de las acciones; no envía mutaciones funcionales a la demo. Las suites existentes prueban además las confirmaciones y envíos con transporte interceptado.

Capturas locales no versionadas: `.local/r1-review/`. No equivalen a validación Android/iOS ni a certificación WCAG global.

## Herramientas y límites

Node local 26.14.0 y dependencias instaladas de B6: Angular 22.3.0, Ionic 9.0.14, Playwright 1.65.1. La primera consulta detectó Node global 24.19.0; las verificaciones posteriores usan el Node local. `npm outdated` encuentra actualizaciones disponibles, incluidas mayores de Capacitor y TypeScript: no se aplican por la restricción expresa de ejecutar solo R1 y no introducir cambios nativos. Ionic CLI no está instalada; se reutiliza Angular CLI sin añadir herramientas. Auditorías Web/móvil sin vulnerabilidades.

El chequeo de tipos E2E requiere pasar explícitamente el paquete `@types/node` ya instalado en Backend; la primera invocación sin ese argumento no ejecutó la comprobación. No se instaló dependencia adicional.

## Verificación y demo

- Suites v2 existentes + matriz R1 inicial: **60/60 Web y 57/57 móvil** (28/25 escenarios previos y 32 R1 por cliente).
- Ampliación con reporte/disputa y condición íntegramente visible del organizador: **24/24 adicionales en cada cliente**; incluye revalidación de 16 criterios previos y 8 nuevos, sin sumar las repeticiones como cobertura distinta. R1 consta de **40 escenarios distintos por cliente**.
- `lint`, comprobación estricta de tipos E2E con `@types/node` existente, sincronización de torneos/identidad/diseño y builds productivos: correctos. No se repitió B5 completo.
- `format:check` por defecto señala CRLF en archivos preexistentes del checkout Windows (77 Web y 75 móvil), no un cambio de R1. Comprobación de ejemplo: `web/angular.json` en HEAD cumple Prettier, su copia local solo difiere por CRLF. **Prettier con `--end-of-line auto` pasa en ambos clientes** y los archivos modificados cumplen el formato; no se normalizó masivamente el repositorio ni se modificó CI.
- Build Web: 726,74 kB iniciales; móvil: 727,71 kB. Ambos completan con avisos de presupuesto de 500 kB y de los estilos heredados `competition.scss` (4,67 kB) y `tournaments-page.scss` (5,39 kB). Sin relajar umbrales. El navegador de desarrollo avisa del tamaño intrínseco de los PNG oficiales, que no se modifican.
- Revalidación final tras ajustar las etiquetas de los pies: **16/16 Web y 16/16 móvil** (código, confirmación, expulsión, reporte y disputa en toda la matriz).
- Regresión `PASSWORD-FIX`: **24/24 móvil; 23/24 Web en la primera ejecución y el caso restante 1/1 al repetirlo**. El caso de repetir contraseña en recuperación, tema claro, agotó los 30 s durante navegación/escritura mientras se ejecutaban otras verificaciones; no falló una aserción de valor, selección o foco. Pasó con el mismo timeout, fixture y prueba, sin cambios de producto ni relajaciones.
- Demo operativa con el checkout R1 en los servidores Angular existentes: **Web http://localhost:4200**, **móvil http://localhost:8100**, consumiendo **API http://localhost:3052/api/v1**. AdminWeb existente **http://localhost:4201** no se modifica. API responde 200 con base conectada; AdminWeb responde 200; Chromium efímero confirma 16 combinaciones de acceso público/objetivo táctil en Web/móvil. Ninguna escritura funcional intentada. Se retiraron únicamente los dos servidores estáticos auxiliares creados en esta tarea para evitar listeners IPv4/IPv6 distintos; se conservan los procesos originales de la demo. No se reinició, sembró ni limpió la base demo.

Entrega exclusivamente local: código, pruebas y decisiones en la rama feature; Engram actualizado. No se hizo push ni merge. Publicación pendiente de autorización del propietario.
