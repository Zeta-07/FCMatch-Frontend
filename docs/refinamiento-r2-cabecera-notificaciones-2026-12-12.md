# R2 — Cabecera Web y notificaciones (12/12/2026)

Refinamiento posterior a R1/R1.1, sobre la misma rama. Compacta la cabecera Web en resoluciones estrechas, unifica la jerarquía de cabeceras principal y de detalle, simplifica Notificaciones y contiene acciones que ocupaban todo el ancho de escritorio. Sin rediseño general: se conservan Arena Elite, colores, tipografías, logos, navegación y funcionalidades.

## Cambios

**Cabecera Web**

- La altura principal baja de 5.5rem a 4.75rem y la de detalle a 4rem. El logo de cabecera se ajusta proporcionalmente (7.5rem principal, 6.25rem detalle) sin recortes ni filtros.
- En anchos ≤40rem la marca y las acciones comparten una fila y la navegación pasa a una tira única de iconos. Las etiquetas siguen en el DOM con nombre accesible y `aria-current`; los destinos y el orden no cambian.
- Se mantienen los objetivos táctiles de 44px del tema, campana y controles. En 48–64rem la navegación conserva sus etiquetas en una fila propia.
- Alturas medidas: 106.6px en 320 y 390px (antes 241 y 189), 132.9px en 768px y 77px en 1440px (antes 101). El detalle queda por debajo del principal sin igualar todas las alturas.

**Notificaciones**

- Una sola cabecera de página: título «Tu actividad, al día.» con subtítulo y contador global. Se elimina el segundo título «Notificaciones» que repetía la pantalla; el título visible es también el destino de foco tras marcar o eliminar.
- Las acciones secundarias se agrupan en una única barra compacta: Actualizar, Marcar todas como leídas y Eliminar leídas. Los botones mantienen sus nombres accesibles, estados deshabilitados y 44px.
- Filas más densas, con acción de apertura y lectura en línea. En pantallas estrechas ya no se apilan como botones de ancho completo; los objetivos táctiles se conservan.
- Se reutilizan `ion-button`, `ion-segment`, `ion-item` y los componentes compartidos; los colores siguen saliendo de los tokens de `themes.scss`.

**Escritorio**

- La acción principal del detalle de partido y los bloques dentro del contenido se limitan a 24rem; el pie de acciones se contiene en 26rem alineado a la derecha. Se conserva `expand="block"` de Ionic dentro de su contenedor.

## Verificación

- Nueva suite Web `web/e2e/r2-layout.spec.ts`: 8/8 (dos temas × 320/390/768/1440) con cabecera, navegación, título único, grupo de acciones, filas y capturas.
- Regresiones focalizadas: notificaciones Web reflow 8/8; cabecera y navegación accesibles 2/2; ARENA-ELITE 8/8; contención de la acción de partido 1/1.
- Móvil: notificaciones funcionales 4/4. La prueba de reflow móvil se detiene en una aserción previa que espera una pestaña «buscar» inexistente desde la integración de Torneos; las comprobaciones de la página anteriores a ese punto pasan y el fallo no proviene de R2.
- Lint, builds Web (728.11 kB) y móvil (728.93 kB), sincronizaciones de diseño/identidad/torneos/notificaciones y auditorías sin vulnerabilidades. Se mantienen los avisos de presupuesto preexistentes.
- Capturas revisadas en `.local/r2-review/web/`: cabecera y notificaciones en ambos temas y cuatro anchos.

## Alcance y límites

Sin Backend, datos, lógica competitiva, R3, R4, staging ni requisitos legales. No se añadieron dependencias ni estilos de color propios. La validación es de navegador; no certifica comportamiento nativo ni WCAG global.
