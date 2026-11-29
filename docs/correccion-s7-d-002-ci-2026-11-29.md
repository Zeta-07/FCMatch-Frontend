# S7-D-002: baseline de foco tras validación — 29/11/2026

## Alcance y evidencia Linux

El propietario autoriza diagnosticar y corregir el bloqueo de CI, conservando accesibilidad, Arena Elite y todas las aserciones originales, sin tolerancias ni reintentos. Autoriza continuar las fusiones y cierre formal solo tras controles satisfactorios. No se inicia Fase 2.

Los runs iniciales fallaron en `identity.spec.ts:702`, comparación exacta `expect(await layoutBox()).toEqual(before)`: Web +12 px y móvil +24 px en Y; x, ancho y alto del botón no cambiaron. Los jobs no publicaban artefactos descargables. El diagnóstico se reprodujo en los **mismos runners Ubuntu y workflow existentes**, sin instalar WSL/Docker ni alterar CI: commit instrumental `17e366b`, [push](https://github.com/Zeta-07/FCMatch-Frontend/actions/runs/46301419031) y [PR](https://github.com/Zeta-07/FCMatch-Frontend/actions/runs/46301425344). Las mediciones se registraron en el mismo callback que toma la caja original, sin cambiar sus valores/aserciones; no se registraron valores de campos, tokens o cookies. La instrumentación temporal se retira del candidato correctivo.

## Causa exacta confirmada

La secuencia Tab provocaba `ionBlur` y `touch.emit()`. Esperar que el botón «Mostrar contraseña» tuviera foco **no esperaba** la propagación de touched, el render de los errores Angular ni el `afterRenderEffect` que asocia `aria-invalid`. La prueba podía tomar el baseline en un estado de validación anterior al que comprobaba después. No se identifica un timer de Ionic ni un defecto del estilo de foco como causa.

La traza Linux del PR confirma simultáneamente:

| Medida                     | Baseline prematuro | Después                |
| -------------------------- | ------------------ | ---------------------- |
| Correo: `aria-invalid`     | false              | true                   |
| Correo: error visible      | no existe          | «Escribe tu correo.»   |
| Alto de Correo             | 56 px              | 80 px                  |
| Párrafo nuevo              | ausente            | 16 px + 8 px de margen |
| Alto del card              | 580.390625 px      | 604.390625 px          |
| Y del card Web             | 227.3125 px        | 215.3125 px            |
| Y del botón Web (layout)   | 654.703125 px      | 666.703125 px          |
| Y del card móvil           | 110.90625 px       | 110.90625 px           |
| Y del botón móvil (layout) | 747.296875 px      | 771.296875 px          |

Correo no tiene helper inicial: su error añade **24 px** reales. En Web, el centrado vertical del card en la fila de dos columnas absorbe 12 px y el botón cambia +12; en móvil, la columna alineada al inicio mantiene el card y el botón cambia +24. Usuario/Contraseña ya tenían helper; su reemplazo no aumenta el alto en esa traza. Fuentes estaban `loaded`, scroll documental 0 y scroll Ionic sin variación en las muestras fallidas: no explican el desplazamiento. Las muestras Linux que pasan y los controles Windows ya tenían los tres feedback completos en el baseline y mantienen la caja exacta.

## Corrección mínima del arnés

Antes de capturar `before`, y después de la misma secuencia Tab original, se comprueban en cada campo los mensajes existentes, su visibilidad y `aria-invalid="true"`. Son precondiciones semánticas de render/accesibilidad, no esperas temporizadas ni polling de coordenadas. Después se ejecuta la misma comprobación de foco.

El archivo final es el original anterior al diagnóstico **más ese único bloque de precondiciones**. Se preservan íntegros el helper de coordenadas, `expect(await layoutBox()).toEqual(before)`, contraste ≥3, contorno/ancho/offset, estilos normales, foco Tab, omisión de deshabilitados y comportamiento por puntero. No se cambian tolerancias, viewport, CSS, fuentes, componentes, validaciones, dependencias, presupuesto, workflow ni número de reintentos. El canónico se distribuye idéntico a Web y móvil.

## Verificación y continuación

ESLint, Prettier, tipos E2E de ambos clientes y sincronización canónica comprobados. Pruebas pertinentes de S7-D-002 en ambos temas: **Web 4/4 y móvil 4/4**, sin fallos, omitidos, flaky ni reintentos. La comparación íntegra del archivo demuestra que solo se añade el bloque de precondiciones; producción/dependencias y Fase 2 conservan sus bytes. El estado del candidato correctivo en Linux y su auditoría se acredita en el [PR #6](https://github.com/Zeta-07/FCMatch-Frontend/pull/6), sin relanzar los runs anteriores ni convertir un pase local en CI verde. No se repiten pruebas de producción/Backend/Admin o la carga del catálogo sobre candidatos inalterados.

Se conservan el commit instrumental y los runs fallidos como historia, sin rebase/squash. Solo con CI satisfactorio se reanuda la entrega: Backend/API primero, luego consumidores, PR a develop y promoción a main con sus controles y sincronización final. El catálogo público `4e5a63d65e172558a18370ec6d12d2564fa8523f` y su carga independiente ya estaban acreditados; sus pins no cambian. Fase 2 permanece intacta, sin publicar ni integrar.

Evidencias ignoradas: `.local/reports/s7-d-002-ci-fix-20261129/` (`linux-diagnostic.json`, logs originales, control Windows, comparación del bloque añadido y hashes). Los resultados locales anteriores 376/376 siguen siendo historia de aquel candidato, no sustituyen los checks requeridos del nuevo head. Advertencias y límites nativos/HTTPS/R2/WCAG del [expediente de publicación](publicacion-fase-1-2026-11-29.md) se conservan.
