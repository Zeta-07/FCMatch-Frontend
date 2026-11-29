# Exploración Stitch — Bloque C, 26/11/2026

**Estado: BLOQUEADO antes de crear, generar o subir. Pilotos: 0/36.**

## Alcance y puerta de seguridad

Autorización limitada a diseño/documentación: tres direcciones (Arena Broadcast, Club Editorial y Match Control), tres flujos (login, perfil y notificaciones), Web/móvil y oscuro/claro: exactamente 36 pilotos si se verifica un proyecto efectivamente privado y sin costes adicionales. No incluye código de aplicación, configuración de OpenCode, dependencias, locks, workflows, SQL ni Git mutante. El consentimiento previo cubre los PNG originales y el documento sintético derivado, pero no elimina esas condiciones.

Se cargaron `frontend-design`, `heuristic-evaluation`, `design-md`, `generate-design`, `manage-design-system` y `upload-to-stitch`. Se leyeron AGENTS, DERCAS, el plan visual del 25/11, decisiones Frontend, tokens canónicos y decisiones/contrato/informe de Fase 2 en el worktree Backend, únicamente en lectura.

## Evidencia de privacidad efectiva

Dos consultas `get_project` del recurso `projects/12444931324029253224`:

| Comprobación UTC         | visibility | sharingSettings.accessType | generalAccessRole | Instancias |
| ------------------------ | ---------- | -------------------------- | ----------------- | ---------- |
| 2026-11-26T22:23:45.009Z | PUBLIC     | ANYONE                     | READER            | 99         |
| 2026-11-26T22:24:30.530Z | PUBLIC     | ANYONE                     | READER            | 99         |

El acceso general es público según la ACL devuelta, no solo según `visibility`. La lista de permisos devuelve un propietario; se omiten sus datos personales. No se consultó anónimamente una pantalla ni se difundieron enlaces públicos. No se cambió ningún permiso, diseño, instancia o sistema anterior.

### Capacidades reales descubiertas del MCP

- `create_project({title?})`: no admite `visibility`, `sharingSettings` ni límite de gasto en su entrada expuesta. No hay base para garantizar creación privada de antemano.
- `get_project({name})`: devuelve `visibility` y, cuando están disponibles las ACL, `sharingSettings` con `accessType`, rol general y permisos. Autenticarse con API key no demuestra privacidad.
- `update_project`: entrada con `name`, `title`, `backgroundTheme`, `screenInstances`, `visibility` y `updateMask`. **No expone `sharingSettings` en su entrada**, aunque la documentación del objeto de respuesta describe actualización de `sharing_settings`. Esa descripción no equivale a una capacidad invocable comprobada por este MCP.
- La búsqueda de herramientas por `sharing` no devolvió una herramienta de gestión de acceso. No se construyó una petición desconocida ni se probó mutación para descubrir su efecto.

Esto no demuestra que Stitch carezca de proyectos privados; demuestra que este procedimiento no ha podido garantizar las condiciones exigidas con evidencia disponible. No se creó un proyecto vacío como prueba, pues la autorización de creación también está condicionada.

## Comprobación de costes y límites

Consultas oficiales el 26/11/2026:

- `https://stitch.withgoogle.com/docs/`, `https://stitch.withgoogle.com/docs/faq/` y la raíz oficial devolvieron HTTP 200 y el título `Stitch - Design with AI`. La lectura Markdown no produjo contenido documental utilizable. La lectura HTTP devolvió el shell de la aplicación (25310, 25346 y 25290 caracteres respectivamente), sin coincidencias para `pricing`, `free of charge`, `no cost`, `private projects` o `restricted`. Esto **no prueba gratuidad ni inexistencia de documentación**; solo limita lo obtenido por esta comprobación.
- Se leyó el anuncio oficial `https://developers.googleblog.com/stitch-a-new-way-to-design-uis/`, fechado 20/05/2025. Describe generación, variantes y exportación; no proporciona una garantía actual aplicable a proyecto privado, uso MCP, 36 pilotos y costes adicionales. Un anuncio histórico no satisface esa condición.
- La búsqueda web falló con HTTP 402 en la integración de búsqueda. Ese error corresponde al buscador, **no es una tarifa ni un cobro de Stitch**.

No se verificaron condiciones actuales de coste cero ni cuotas suficientes para el lote privado. No se afirmará que el servicio es de pago ni que es gratuito sobre esta evidencia. No se activó facturación, suscripción ni servicio.

## Fuentes locales preservadas

- `docs/plan-renovacion-visual-2026-11-25.md`: las tres direcciones siguen siendo propuestas, ninguna elegida; el sistema histórico inconsistente no se adopta como autoridad.
- `docs/decisiones.md`: `system-ui, sans-serif`; número público visible en vez de UUID; PNG por tema; navegación y responsabilidades independientes.
- `web/src/styles/themes.scss`: autoridad de tokens. SHA-256 idéntico en Web, móvil y AdminWeb: `E58A5024C8050031B5A71759164B32FFD6D6524F4C0F6D9BC09E658E86B5CD80` (2105 bytes cada uno). No se detecta deriva entre estos tres archivos.
- `Logo.png`: 785726 bytes, SHA-256 `C73EA6256CAD87B326199F54637529C785E47E2CA655A84595809770DEC9BC74`.
- `Logo-modo-oscuro.png`: 889220 bytes, SHA-256 `22E5FDCA0E29D259CC1A0F0BD26C17AEF5C86B9299AC1E63D1B77642A56F64FA`.
- Worktree `C:/Users/DELL5401/AppData/Local/Temp/opencode/fcmatch-fase2-backend`, HEAD `7a398132f1462e4a9d78e810413c11ba8b68f274`, `docs/decisiones.md` DT-017/019, `docs/openapi.yaml` y `docs/fase-2-notificaciones-backend.md`. No modificado.

El contrato contiene cinco endpoints bajo `/api/v1`: listado con cursor y filtros `all/read/unread`, contador global independiente, lectura individual, lectura de todas y borrado solo de leídas. Los destinos son tipados, no URLs, y no conceden autorización. Los productores de negocio siguen pendientes; sus pruebas sintéticas no constituyen eventos productivos. No se distribuyeron modelos ni se implementaron pantallas.

## Resultado y evaluación pendiente

No hay proyecto nuevo, URL de proyecto nuevo ni IDs de pantallas nuevas. No se generaron, editaron, descargaron o aceptaron capturas/HTML; no se subieron logos ni documento, y no se creó/aplicó un sistema de diseño. No hay canvas de 36 propuestas ni iteraciones históricas nuevas.

La comparación visual de las tres direcciones y la evaluación heurística **no son evaluables sin resultados**: no se asigna falsamente severidad 0 (ausencia de problema) a pantallas inexistentes. La escala pendiente es 0 sin problema, 1 cosmético, 2 menor, 3 mayor y 4 crítico; no debe confundirse con el bloqueo de privacidad/coste, que es una condición de autorización, no un hallazgo de usabilidad de la aplicación.

Los prototipos futuros no equivaldrán a código Ionic/Angular ejecutado, certificación WCAG ni pruebas nativas. Sin pruebas/build/lint de aplicación nuevos: no se tocó aplicación ni se ejecutó instalación o actualización de herramientas. La verificación de este bloque consiste en lectura, descubrimiento MCP, comprobaciones HTTP y revisión de la documentación/evidencia añadidas.

## Pasos seguros mínimos para reanudar solo C

1. Obtener documentación oficial vigente que confirme ausencia de costes adicionales para crear/usar el proyecto privado y el lote de 36 pilotos por el canal empleado, incluidas cuotas y límites; no inferirla de una clave válida o de promociones históricas.
2. Verificar una vía admitida que garantice privacidad en creación y permita comprobar ACL efectiva. La capacidad descrita pero no expuesta no debe suplirse con campos inventados. Si el propietario prepara un proyecto por su cuenta, su existencia tampoco sustituye la comprobación de coste y ACL.
3. Antes de la primera subida y cada operación generativa, leer el proyecto destino y exigir conjuntamente `visibility=PRIVATE`, `sharingSettings.accessType=RESTRICTED` y permisos explícitos revisados. Falta/ambigüedad/cambio de ACL obliga a detenerse. El proyecto anterior permanece intacto.
4. Solo entonces usar el consentimiento ya dado: PNG originales y documento sintético derivado de tokens, no código/capturas privadas. Perfil sin email, estadísticas indisponibles e historial vacío; notificaciones sintéticas explícitas con destinos futuros anotados no operativos. Mantener exactamente 36 pilotos y revisar capturas/HTML, corregir mediante edición y organizar grupos/filas/columnas sin reemplazar recursos.
5. Confirmar privacidad final y documentar IDs, comparación visual, severidades y limitaciones reales. No se amplía alcance ni se solicita aprobación intermedia innecesaria para lo ya autorizado.

Evidencia sanitizada: `../.local/reports/stitch-exploration-20261126-unique/checkpoint.json`. No contiene API keys, identidad del propietario, enlaces públicos de compartición ni URLs firmadas.
