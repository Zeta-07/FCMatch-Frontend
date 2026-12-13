# R2 móvil — Cabeceras unificadas y Avisos (13/12/2026)

Corrección de las inconsistencias observadas en móvil entre Torneos, Perfil y Avisos: cabeceras distintas (logo, tamaño, alineación, altura, texto de marca, sombra y botón de tema), títulos principales con tipografías distintas y acciones de Avisos con anchos dispares. Sin rediseño general ni cambios de funcionalidad. Web conserva su resultado.

## Cambios

- **Cabecera única:** nuevo componente compartido `fc-brand-header` con `ion-header`/`ion-toolbar`, logo por tema con 8.5rem de contenedor, nombre FCMatch, altura 4.75rem, padding 1rem/0.5rem, borde inferior y sin sombra. El logo conserva el tamaño visible que tenía Perfil antes de R2.1 (≈51×56 px): el PNG 2752×1536 solo muestra una cresta de ~1024×1139 centrada, con 864px transparentes por lado que se compensan con margen CSS negativo. Así la cresta queda al inicio del bloque y a 8px del nombre. El botón de tema queda siempre a la derecha con 44px.
- **Torneos** deja su cabecera propia y usa el mismo componente. **Perfil, Avisos y Ajustes** lo heredan desde `fc-page-frame` en móvil. Se retiran las reglas móviles de `identity-header` y `app-header--brand` que quedaron sin uso.
- **Títulos principales:** en móvil comparten Barlow Condensed itálica, peso 700, `clamp(2rem, 8.5vw, 2.6rem)`, línea 0.95 y tracking compacto. Web mantiene su escala y composición.
- **Avisos:** en móvil, Actualizar ocupa su propia fila y Marcar todas / Eliminar leídas comparten una cuadrícula de dos columnas, con objetivos de 44px. La variante se activa por plataforma, no por ancho, para preservar Web. Se reutilizan `ion-button`, `ion-segment`, `ion-item` y los tokens Arena Elite; sin estilos de color ni dependencias nuevas.

## Verificación

- Nueva suite móvil `r2-mobile-headers.spec.ts`: 4/4 (dos temas × 320/390) comparando las tres pantallas. Altura de cabecera, caja del logo (~136px de contenedor), tamaño y familia de la marca, sombra, posición y tamaño del botón de tema y escala del título coinciden; las acciones de Avisos se distribuyen en cuadrícula con la primera fila completa y dos columnas iguales. Se comprueba además que una cabecera con «Volver» no desborda.
- Regresiones focalizadas en móvil: notificaciones funcionales 4/4, cabecera y navegación accesibles 2/2, ARENA-ELITE 8/8.
- Web sin cambios de resultado: R2 Web 8/8, reflow de notificaciones 8/8, cabecera y navegación 2/2.
- Lint, builds Web y móvil, sincronizaciones de diseño/identidad/notificaciones/torneos y auditorías correctos. Se mantienen los avisos de presupuesto preexistentes.
- Capturas comparativas en `.local/r2m-review/` (320/390, claro/oscuro, tres pantallas). Revisadas: misma cabecera y mismo tratamiento tipográfico; Avisos con acciones ordenadas.

## Corrección posterior — vuelta desde perfiles públicos (13/12/2026)

- **Causa raíz.** El control «Volver» se pasaba a `fc-brand-header` como contenido proyectado dentro de bloques `@if`. Angular no materializaba ese nodo condicional en el slot, así que el perfil público se abría sin botón de retorno. No era un fallo de la navegación de Ionic ni de las rutas: los destinos de retorno (Búsqueda con su estado y Jugadores con `?ver=jugadores`) seguían calculándose.
- **Corrección.** La cabecera compartida recibe `back` y `historyBack` y dibuja el control internamente: `ion-back-button` cuando debe volver por historial y `ion-button` con `routerLink` para destinos fijos. Las acciones públicas continúan proyectadas con `ngProjectAs`. Se reutilizan los mecanismos existentes de `PageFrame`, `SearchReturn` y `TournamentProfileReturn`; no cambia el diseño ni Web.
- **Pruebas de regresión.** Ejecutan ida y vuelta reales: Búsqueda → perfil → volver conservando consulta, páginas y desplazamiento; Jugadores → perfil → volver al torneo en `?ver=jugadores`; Editar perfil → volver a Perfil; Partido → volver al torneo en `?ver=partidos`. Todas en ambos temas. La cabecera con «Volver» se comprueba además sin desbordamiento.

## Límites

Cambios exclusivamente visuales en el cliente móvil; sin Backend, datos, permisos ni lógica. No sustituye validación nativa Android/iOS ni certificación WCAG global. La aserción histórica de la pestaña «Buscar» en la suite móvil de notificaciones sigue pendiente de R4 y no se ha modificado.
