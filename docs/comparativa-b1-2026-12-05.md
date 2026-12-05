# Comparativa del Bloque B1 — prototipo frente a app móvil (05/12/2026)

Referencia obligatoria: `prototipo-torneos-movil/` en `http://localhost:4315`.
Implementación: `mobile/` en `http://localhost:8100`, Backend demo aislado en `3052`.
Método: mismas rutas y estados equivalentes, viewport 393 × 780 (salvo las capturas de 320), tema oscuro (salvo la captura clara), inspección visual directa con Playwright.

## Matriz de comparación

| Pantalla | Prototipo | App real | Resultado | Diferencias justificadas |
|---|---|---|---|---|
| Listado y paginación | `proto-listado.png` | `app-listado.png` | Fiel | Datos reales, sin «datos ficticios» ni control de rol. Progreso y campeón se cargan de forma diferida. |
| Crear/editar | `proto-formulario.png` | `app-formulario.png` | Fiel | Sin fecha de inicio; botón secundario «Cancelar» en lugar de «Guardar borrador» porque el contrato no permite forzar el estado borrador. |
| Resumen | `proto-resumen.png` | `app-resumen.png` | Fiel | Datos reales; campeón y subcampeón reales. Las estadísticas individuales y el resumen compartible quedan pendientes de Fase 8. |
| Organización del inicio | `proto-inicio.png` | `app-inicio.png` | Fiel con adaptación | La vista previa usa el sembrado espejo real del Backend, no el emparejamiento secuencial del prototipo; por eso los cruces pueden diferir en orden. |
| Tabla de Liga | `proto-tabla.png` | `app-tabla.png` | Fiel | Clasificación calculada por el Backend. |
| Grupos | `proto-grupos.png` | `app-grupos.png` | Fiel con adaptación | Se añade la tarjeta temporal de validación de cruces mientras el Backend no automatice la transición. En edición manual se oculta el sorteo y se conserva el borrador al cambiar de modo. |
| Cuadro eliminatorio | `proto-cuadro.png` | `app-cuadro.png` | Fiel | Marcadores, globales, ganador y pases directos vienen del Backend. |
| Partidos | `proto-partidos.png` | `app-partidos.png` | Fiel | Filtros, estados y paginación con datos reales. |
| Detalle de partido | `proto-detalle-partido.png` | `app-detalle-partido.png` | Fiel | Evidencia real firmada en lugar de la vista simulada. |
| Reporte | — | `app-reporte.png` | Fiel | Modal del prototipo con archivo real, vista previa y validaciones. |
| Jugadores | `proto-jugadores.png` | `app-jugadores.png` | Fiel | Roles simultáneos reales; «Tú» compacto; acciones por rol. |
| Gestión finalizada | `proto-gestion-finalizado.png` | `app-gestion-finalizado.png` | Fiel | Solo lectura, sin acciones ni selectores. |
| Jugador expulsado | — | `r2-expulsado-light.png` | Correcto | Conserva el nombre real y muestra la etiqueta «Expulsado»; no aparece «Por definir». |
| Cabecera del listado | — | `r2-listado-393-dark.png`, `r2-listado-320-dark.png`, `r2-listado-393-light.png` | Fiel | Solo logo oficial ampliado y botón verde «+ Crear torneo» junto al título; sin botón + en la cabecera. |
| Resumen finalizado | — | `r2-resumen-finalizado-light.png` | Correcto | Campeón y subcampeón reales; sin estadísticas ni «Compartir» incompletos de Fase 8. |
| Espectador | — | `r2-espectador-393-dark.png`, `r2-espectador-320-dark.png`, `r2-espectador-393-light.png` | Fiel con privacidad | Banda, cifras, tablas, cuadro y resultados con el lenguaje del prototipo; solo endpoints `spectate`, sin evidencias ni gestión. |
| 320 px | — | `app-listado-320.png`, `r2-listado-320-dark.png`, `r2-espectador-320-dark.png` | Correcto | Sin desbordamiento horizontal; el cuadro conserva desplazamiento lateral. |
| Tema claro | — | `app-resumen-light.png`, `r2-listado-393-light.png`, `r2-espectador-393-light.png` | Correcto | Mismos tokens y contraste; logo oficial legible. |

Capturas en `docs/revision-b1/`.

## Diferencias que siguen abiertas

1. **Grupos → eliminatorias automático.** Decisión del propietario pendiente de implementar en el Backend. La app conserva la validación manual actual y lo explica en la tarjeta «Cruces».
2. **Estadísticas y resumen final.** Fase 8 debe exponer `/stats` y `/summary`; hasta entonces el Resumen solo muestra campeón y subcampeón reales y no ofrece «Compartir».
3. **Sincronización tri-cliente.** `themes.scss`, tipografías y esta identidad deben replicarse en Web y AdminWeb en PR separados.
4. **Nativo.** Autenticación Capacitor, almacenamiento seguro, compilaciones Android/iOS y R2 productivo siguen fuera de este bloque.
5. **Datos de demostración.** Los escenarios y capturas usan la base demo aislada; no son datos de producción.
6. **Expulsión/retiro.** El Backend conserva resultados y exige motivo/confirmación, pero la auditoría de la baja en todos los estados y la notificación al expulsado quedan documentadas para GPT.

## Verificación

- Comparación visual en 393 y 320 px, ambos temas, para listado, espectador, resumen finalizado y jugador expulsado; el resto de la matriz conserva las capturas de la primera corrección.
- Interacciones reales comprobadas: identidad de expulsado en partidos y cuadro, expulsión con motivo, grupos manuales, cabecera, resumen finalizado y espectador. Las operaciones de la primera corrección siguen cubiertas por la suite focalizada.
- Suite Playwright focalizada de torneos: **15/15**. No se repitieron las suites completas de identidad/notificaciones.
- `lint`, `format`, tipos E2E, `build` y `npm audit` en verde; `sync-tournaments --check` en verde. Web mantiene lint, formato y build en verde. `sync-design --check` sigue reflejando la divergencia intencional de tema.

