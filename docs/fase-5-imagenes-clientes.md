# Fase 5 — Imágenes en Web y móvil (02/12/2026)

Integración autorizada del bloque Backend de imágenes (`396ec86`, `95a7f9a`) en la Web Cliente y la app móvil. Sin cambios de reglas competitivas, permisos, contrato ni publicación.

## Contrato sincronizado

- `types.gen.ts` copiado de `FCMatch-Backend/src/shared/api/types.gen.ts` y mantenido idéntico en `web/` y `mobile/`.
- Reportes `POST/PATCH /matches/:id/report`: exactamente un archivo `evidence` PNG/JPEG/WebP. La edición exige una imagen nueva.
- Avatar `PUT /users/me/avatar`: archivo `file` y campo textual opcional `crop = JSON.stringify({left,top,size})`, en píxeles enteros de la imagen ya orientada EXIF.
- La lectura de evidencias sigue devolviendo hasta dos elementos históricos con MIME anteriores; la interfaz no asume un único elemento en `GET`.

## Migración y respaldos

- Respaldo `pg_dump` de personal (`5550`) y demo (`5560`) en `.local/backups/images-20261202/`, con inventario SHA-256 de objetos S3 de ambos entornos.
- Restauración verificada en bases temporales antes de migrar: personal 1 usuario, 1 torneo, 1 miembro y 10 migraciones; demo 8 usuarios, 5 torneos, 34 miembros, 22 reportes y 22 evidencias.
- Migración aditiva `1796227200000_evidence_webp` aplicada en ambos entornos (11 migraciones). Solo amplía el CHECK MIME; no transforma filas ni objetos.
- APIs `3004` y `3060` reiniciadas con el código nuevo; usuarios, torneos, sesiones, avatares y evidencias conservados.

## Editor de foto de perfil

- Componente compartido `fc-avatar-editor` (`shared/identity/avatar-editor.ts`) reutilizado por Web y móvil mediante el script de sincronización de identidad.
- Recorte cuadrado 1:1 con previsualización circular, arrastre con ratón o puntero táctil, zoom con `ion-range`, pellizco de dos punteros y flechas/`+`/`-` con el área enfocada.
- La imagen se decodifica con `createImageBitmap(..., { imageOrientation: 'from-image' })` para respetar la orientación EXIF; existe respaldo con `Image.decode()`.
- Al guardar se envían el archivo original y `crop` calculado en píxeles de la imagen orientada; el cliente no recorta ni recodifica la foto y nunca la almacena.
- «Cancelar» cierra el editor sin petición y conserva el avatar anterior. Un error mantiene el editor abierto y la foto vigente. El estado de procesamiento y la confirmación se anuncian con `role="status"`; los errores con `role="alert"`.
- Cancelar una selección no borra la foto anterior; la eliminación explícita sigue siendo «Quitar foto».

## Evidencia única

- Formularios de reporte y edición con un solo archivo, aceptando `image/png,image/jpeg,image/webp`, textos en singular y ayuda de 5 MiB.
- Previsualización completa con `object-fit: contain`; botones «Sustituir imagen» y «Quitar imagen» antes de enviar.
- `MatchesApi.report/updateReport` envían un único campo `evidence`.
- La galería de evidencias privadas mantiene el bucle sobre `items`, por lo que reportes históricos con dos imágenes siguen mostrándose completos.

## Verificación

- Pruebas focalizadas sintéticas: `competition` 24/24 Web y 23/23 + 1 omitida móvil; `identity` del editor 2/2 en cada cliente. Cubren recorte vertical/horizontal/cuadrado, cancelación, error con avatar conservado, evidencia única con sustitución/eliminación y dos evidencias históricas.
- Aceptación real contra API `3060`, PostgreSQL `5560` y S3 `28333`: avatar WebP cuadrado ≤512 con recorte y orientación, borrado posterior; reporte con una evidencia WebP ≤1920 conservando proporción; moderador visualiza la evidencia. El escenario demo se restauró y los objetos temporales se eliminaron.
- Capturas reales: `.local/demo/review/web-dark-avatar-editor.png`, `web-light-avatar-editor.png`, `web-light-report-single.png`, `mobile-dark-evidence-single.png`.
- Builds, ESLint, Stylelint, `check-colors`, Prettier y sincronización de fuentes/tests en verde.

## Límites

- No se modificó el procesamiento del Backend ni se duplicó su validación.
- No se publicó, no se abrieron PR, no se fusionaron ramas y no se inició Fase 6.
