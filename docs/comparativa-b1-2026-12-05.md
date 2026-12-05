# Comparativa del Bloque B1 — prototipo frente a app móvil (05/12/2026)

Referencia obligatoria: `prototipo-torneos-movil/` en `http://localhost:4315`.
Implementación: `mobile/` en `http://localhost:8100`, Backend demo aislado en `3052`.
Método: mismas rutas y estados equivalentes, viewport 393 × 780 (salvo las capturas de 320), tema oscuro (salvo la captura clara), inspección visual directa con Playwright.

## Matriz de comparación

| Pantalla | Prototipo | App real | Resultado | Diferencias justificadas |
|---|---|---|---|---|
| Listado y paginación | `proto-listado.png` | `app-listado.png` | Fiel | Datos reales, sin «datos ficticios» ni control de rol. Progreso y campeón se cargan de forma diferida. |
| Crear/editar | `proto-formulario.png` | `app-formulario.png` | Fiel | Sin fecha de inicio; botón secundario «Cancelar» en lugar de «Guardar borrador» porque el contrato no permite forzar el estado borrador. |
| Resumen | `proto-resumen.png` | `app-resumen.png` | Fiel | Datos y estadísticas reales; sin insignias ni textos simulados. |
| Organización del inicio | `proto-inicio.png` | `app-inicio.png` | Fiel con adaptación | La vista previa usa el sembrado espejo real del Backend, no el emparejamiento secuencial del prototipo; por eso los cruces pueden diferir en orden. |
| Tabla de Liga | `proto-tabla.png` | `app-tabla.png` | Fiel | Clasificación calculada por el Backend. |
| Grupos | `proto-grupos.png` | `app-grupos.png` | Fiel con adaptación | Se añade la tarjeta temporal de validación de cruces mientras el Backend no automatice la transición. |
| Cuadro eliminatorio | `proto-cuadro.png` | `app-cuadro.png` | Fiel | Marcadores, globales, ganador y pases directos vienen del Backend. |
| Partidos | `proto-partidos.png` | `app-partidos.png` | Fiel | Filtros, estados y paginación con datos reales. |
| Detalle de partido | `proto-detalle-partido.png` | `app-detalle-partido.png` | Fiel | Evidencia real firmada en lugar de la vista simulada. |
| Reporte | — | `app-reporte.png` | Fiel | Modal del prototipo con archivo real, vista previa y validaciones. |
| Jugadores | `proto-jugadores.png` | `app-jugadores.png` | Fiel | Roles simultáneos reales; «Tú» compacto; acciones por rol. |
| Gestión finalizada | `proto-gestion-finalizado.png` | `app-gestion-finalizado.png` | Fiel | Solo lectura, sin acciones ni selectores. |
| 320 px | — | `app-listado-320.png` | Correcto | Sin desbordamiento horizontal. |
| Tema claro | — | `app-resumen-light.png` | Correcto | Mismos tokens y contraste. |

Capturas en `docs/revision-b1/`.

## Diferencias que siguen abiertas

1. **Grupos → eliminatorias automático.** Decisión del propietario pendiente de implementar en el Backend. La app conserva la validación manual actual y lo explica en la tarjeta «Cruces».
2. **Vista de espectador.** Mantiene la vista pública anterior con endpoints `spectate`; su adaptación al nuevo lenguaje visual queda para un bloque posterior.
3. **Sincronización tri-cliente.** `themes.scss`, tipografías y esta identidad deben replicarse en Web y AdminWeb en PR separados.
4. **Nativo.** Autenticación Capacitor, almacenamiento seguro, compilaciones Android/iOS y R2 productivo siguen fuera de este bloque.
5. **Datos de demostración.** Los escenarios y capturas usan la base demo aislada; no son datos de producción.

## Verificación

- Comparación visual en 393 y 320 px, ambos temas, para las pantallas de la matriz.
- Interacciones reales comprobadas: crear, editar, sortear/editar grupos, iniciar, reportar con evidencia, confirmar, disputar, resolver, registrar directamente, cancelar y volver desde un perfil conservando torneo/sección/página/desplazamiento.
- Suite Playwright móvil completa: **176 aprobadas y 5 omitidas** (las que requieren un Backend real externo). Incluye 10 pruebas de la integración de torneos.
- `lint`, `format`, tipos E2E, `build` y `npm audit` en verde; `sync-tournaments --check` en verde. Web mantiene lint, formato y build en verde. `sync-design --check` sigue reflejando la divergencia intencional de tema.

