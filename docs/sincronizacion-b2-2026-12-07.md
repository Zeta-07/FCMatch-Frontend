# Sincronización móvil B2 — Backend fases 5, 6 y 7

Fecha: 07/12/2026. Rama: `feature/fase-7-integracion-movil`. Backend de referencia: `feature/fase-7-backend`, commit `437d935`. Sin publicar ni fusionar.

## Alcance

Integración exclusiva de `FCMatch-Frontend/mobile` con el contrato definitivo A1–A4. No se modificó Backend, Web ni AdminWeb. El diseño, los temas, el logo y la navegación aprobados se conservaron.

## Contrato

- `src/app/core/api/types.gen.ts` se copió desde `FCMatch-Backend/src/shared/api/types.gen.ts` (SHA-256 `7980A5538A57147B7D907F13EC2193D459D9E4A5DFEF9CB20ADD7FB395D852A3`).
- El OpenAPI sigue siendo la fuente de verdad en Backend; el móvil consume únicamente los tipos generados.
- Los tipos incorporan `participationStatus`, `publication`, `explanation`, `participation_ended`, `MATCH_BLOCKED` y los tipos writable de membresía.

## Ajustes integrados

1. **Participación independiente del rol:** el roster usa `participationStatus`; solo `active` cuenta. `unknown` se muestra como «Sin historial» sin inventar retiro. Organizador y colaborador retirados conservan identidad, rol, permisos y Gestión aunque no tengan partidos.
2. **Colaboradores desde jugadores activos:** Jugadores y Gestión solo ofrecen activos para nuevas asignaciones; un colaborador retirado conserva el permiso y solo puede revocarse.
3. **Auditoría de bajas:** la genera el Backend; el cliente no la reconstruye.
4. **Avisos privados:** `participation_ended` se etiqueta «Cambió la participación en un torneo» y abre la vista general; no expone motivo, actor ni categoría.
5. **Expulsión:** diálogo con explicación obligatoria de 1–500 caracteres, normalización de controles y confirmación explícita; se envían `reason`, `explanation` y `confirm: true`.
6. **Borradores:** «Guardar borrador» envía `publication: "draft"`; «Publicar torneo» envía `publication: "open"` desde el formulario, Resumen o Gestión. Editar un torneo abierto no envía `publication`.
7. **MATCH_BLOCKED:** se muestra el mensaje del Backend y se separa de `MATCH_STATE_CONFLICT`; sin reintentos automáticos.
8. **Grupos automáticos:** se eliminaron botón, diálogo y llamada de validación manual. `awaiting_validation` legacy se muestra como aviso informativo con «Actualizar»; el cuadro aparece cuando el Backend lo crea.

## Verificación de código

| Control                     | Resultado          |
| --------------------------- | ------------------ |
| Playwright móvil focalizado | 22/22              |
| Lint, Stylelint y colores   | Verde              |
| Prettier                    | Verde              |
| Tipos E2E                   | Verde              |
| Build móvil                 | Verde              |
| `npm audit --omit=dev`      | 0 vulnerabilidades |

## Verificación real en el entorno demo

- Respaldo previo a migraciones localizado y verificado: `.local/backups/integration-20261205/pre-migration-fcmatch_integration_demo_20261205.dump` (5 dic, 186 entradas, `pg_restore --list` correcto).
- Respaldo adicional del estado actual: `.local/backups/integration-20261205/pre-b2-fcmatch_integration_demo_20261205.dump` (SHA-256 `bb4ec5b05fd05b7b5921b12819b0245df0908fb73134c9359874cafa73affae8`, 246 entradas).
- Escenario **B2 · borrador y roles**: borrador no inscribible, publicación explícita, colaborador solo activo, expulsión 422 sin explicación y 200 con ella, auditoría con explicación y consecuencias, aviso `participation_ended`, retiro de organizador y colaborador sin partidos con permisos conservados, rechazo 409 al intentar nombrar colaborador a un retirado y reincorporación de DemoCapitan como participante y colaborador activo.
- Escenario **B2 · grupos automático**: 12 partidos de fase regular confirmados; `group_state.transition_mode='automatic'`, `validated_by` nulo, cuadro de 2 rondas y 4 partidos KO creado sin llamada a `validate-seeding`.
- **MATCH_BLOCKED real**: un reporte sobre un partido bloqueado devolvió 409 con `code: "MATCH_BLOCKED"`.
- **Integridad**: 9 usuarios, 21 torneos (18 originales + 2 escenarios B2 + 1 borrador móvil de revisión), 207 partidos, 30 reportes, 30 evidencias, 48 miembros de grupo y 102 participantes activos. DemoModerador conserva 0 membresías; DemoCapitan mantiene participante+colaborador en sus 14 membresías.
- **Capturas**: `docs/revision-b1/b2-*.png` (Jugadores, Gestión, Grupos, Eliminatorias, borrador, publicación y expulsión) en tema oscuro y claro.

## Commits locales

- `8828a3d` feat(mobile): sincronizar contrato y participación A1
- `7ff4dcd` feat(mobile): integrar borradores, expulsión explicada y grupos automáticos
- `3547f2c` test(mobile): cubrir contrato A1-A4 y flujos B2
- `f14f34c` docs: documentar la sincronización móvil B2
- `b931d51` fix(mobile): habilitar el inicio en Liga y Grupos desde Gestión
- `487b03f` test(mobile): conservar el legado unknown sin inventar retiro

## Pendientes reales

- La verificación de autenticación nativa, almacenamiento seguro, builds Android/iOS y R2 productivo sigue fuera de este bloque.
- Cualquier ajuste de Web o AdminWeb queda fuera de B2.
- Los escenarios B2 y el borrador móvil quedan en la base demo aislada para revisión; no se ejecutaron seeds ni se alteraron las bases originales.
