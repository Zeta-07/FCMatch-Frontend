# Corrección del flujo de expulsión — 07/12/2026

## Alcance

Se corrigió el flujo de expulsión en Web y móvil y la consulta segura del motivo,
sin añadir reincorporación, funciones administrativas ni reglas competitivas.

## Contrato y Backend

- Nuevo `GET /api/v1/tournaments/{id}/removal`: baja propia del usuario autenticado.
- Nuevo `GET /api/v1/tournaments/{id}/members/{memberId}/removal`: afectado,
  organizador o colaborador activo; cualquier otro recibe 404.
- Respuesta `TournamentRemovalDetail`: `memberId`, `reason`, `explanation`,
  `createdAt`, leída de la última auditoría `tournament_member_removed`.
- `Cache-Control: no-store`. La explicación no se añade a `TournamentMember`,
  listados, respuestas públicas ni destinos de notificación.
- Notificaciones: `participation_expelled`, `participation_withdrawn` y
  `participation_disqualified`; `participation_ended` se conserva para filas
  históricas. Migración `1796480004000_participation_notification_types.cjs`.
- OpenAPI regenerado y tipos copiados a Web, móvil y AdminWeb.

## Respaldo y migración demo

- Respaldo previo: `.local/backups/expulsion-20261207/fcmatch_integration_demo_20261205-pre-expulsion.dump`.
- `pg_dump` correcto, `pg_restore --list` correcto (235 entradas), SHA-256
  `736F54C0D3897AF2A007D5D61D6F80425C5827B6603F52BC76476F11E9126699`.
- Migración aplicada solo a `fcmatch_integration_demo_20261205`. La base personal
  no se modificó.
- Se conservaron las 7 filas históricas `participation_ended`.

## Clientes

- `shared/proto/expulsion-dialog.ts`: explicación 1–500, contador, validación solo
  al confirmar, consecuencias según estado/formato, aviso irreversible y
  privacidad. Diálogo compacto (máx. 460 px), sin motivo preestablecido.
- `players-section` de Web y móvil usa el mismo componente; se eliminó el modal
  duplicado y el botón ancho.
- `shared/proto/removal-notice.ts`: motivo, explicación real, fecha y acceso
  «Ver torneo como espectador». La bandeja muestra el nombre del torneo.
- Los avisos históricos `participation_ended` mantienen la navegación; si hay
  auditoría, muestran el detalle.

## Verificación

- Backend: `removals` 25/25, notificaciones/contrato 21/21, torneos 22/22.
- Web: `tournament-v2` 26/26. Móvil: `integrated-tournament` 23/23.
- Lint, formato, tipos y builds de Web/móvil.
- Recorrido real: torneo `2e101396-fcf5-4a3e-b2eb-4d638ba68ca3`, DemoVolante
  inscrito y expulsado por DemoOrganizador con la explicación
  «Conducta antideportiva reiterada y uso de cuentas no autorizadas.».
  El afectado consultó el motivo en Web y móvil, en ambos temas, y abrió el
  torneo como espectador sin acceso a Gestión. Capturas en
  `.local/demo/review/expulsion/`.
- Autorización: el afectado, organizador y colaborador activo consultan; un
  tercero y un miembro activo sin baja reciben 404. Los listados no contienen la
  explicación.

## Datos demo

El torneo de verificación queda con DemoOrganizador como único participante y
DemoVolante expulsado. No se reiniciaron seeds ni se tocó la base personal.

## Pendiente

Revisión del propietario. Sin publicar, sin fusionar y sin avanzar a B5.
