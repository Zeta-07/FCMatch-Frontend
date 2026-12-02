# Fase 5 — Cancelación en curso y retirada del participante (02/12/2026)

## Diagnóstico

El DERCAS v1.1 permite al organizador cancelar el torneo **incluso iniciado** (6.5) y describe el retiro en curso con avance del rival por W.O. (6.6). El Backend ya implementa ambas operaciones:

- `POST /tournaments/{id}/cancel` → `competition.cancel`: cancela partidos no confirmados, conserva confirmados y W.O., mantiene evidencias mientras el torneo esté cancelado y registra auditoría.
- `POST /tournaments/{id}/members/{memberId}/removal` con `reason: withdrawn` → `competition.withdraw`: resuelve por W.O. los cruces pendientes del jugador, conserva confirmados y avanza el cuadro; el organizador o colaborador conserva su rol.

La limitación estaba en la Web/móvil y en la descripción OpenAPI (redactada para un incremento anterior), no en las reglas del Backend. No se modificó lógica competitiva.

## Cambios

- **Cancelación.** El botón de peligro aparece en Administración con torneo en borrador, abierto o en curso. La confirmación explica que la competición se detiene, que los partidos sin confirmar se cancelan y que se conservan resultados confirmados, historial, auditoría y evidencias mientras siga cancelado. El botón del diálogo se llama «Cancelar torneo».
- **Retirada.** «Retirarme del torneo» aparece para el participante activo en torneos abiertos o en curso, con icono y objetivo táctil de 44 px. En curso explica el avance del rival por W.O. y la conservación de partidos confirmados, historial y auditoría; antes del inicio explica la liberación de cupo. Si el jugador es organizador o colaborador, conserva ese rol. El botón del diálogo se llama «Retirarme».
- **Permisos.** Solo el organizador ve la cancelación; solo el propio participante activo ve su retirada. Colaboradores y espectadores no reciben acciones impropias. Tras cancelar, desaparecen las acciones pendientes y la competición muestra el estado cancelado sin habilitar reportes.
- **Contrato.** Se actualizaron las descripciones de `cancelTournament` y `removeTournamentMember` en `docs/openapi.yaml`; no cambian rutas, DTO ni tipos generados.

## Verificación

- Pruebas sintéticas `competition` y `tournaments`: **38/38 Web** y **37/37 + 1 omitida móvil**. Cubren visibilidad por rol y participación, cancelación y retirada en curso, textos de consecuencia, confirmación explícita, cancelar el diálogo sin petición, cuerpo `withdrawn` con `confirm: true`, ausencia de acciones tras cancelar y conservación de estados confirmados/W.O.
- Aceptación real contra API `3060`, PostgreSQL `5560` y S3 `28333` con un torneo temporal de 8 jugadores:
  - Retirada del organizador participante: conserva `isOrganizer`, deja de participar, su cruce pasa a `wo` con ganador y se generan partidos W.O. sin marcadores ficticios.
  - Registro directo confirmado antes de cancelar: permanece `confirmed` con 2–0.
  - Cancelación en curso: torneo `cancelled`; el confirmado se conserva, los W.O. se conservan y los pendientes pasan a `cancelled` sin marcadores.
  - El escenario demo se restauró desde un respaldo previo y volvió a 8 usuarios, 5 torneos, 22 reportes y 22 evidencias.
- Capturas: `.local/demo/review/web-dark-withdraw-action.png`, `web-{dark,light}-withdraw-confirm-clean.png`, `web-{dark,light}-cancel-confirm-clean.png`, `web-dark-cancelled.png`, `web-light-confirmed-after-cancel.png`.
- Builds, ESLint, Stylelint, `check-colors`, Prettier, sincronización de fuentes/tests y `npm audit` en verde.

## Límites

No se publicó, no se abrieron PR, no se fusionaron ramas y no se inició Fase 6.
