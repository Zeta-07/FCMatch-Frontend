# Corrección del reenvío contextual de verificación

## Causa y alcance mínimo

La versión anterior mostraba reenvío ante cualquier HTTP401. El Backend devolvía el mismo código para todos los rechazos, por lo que el cliente no tenía evidencia de credenciales válidas. El propietario pide corregir este criterio, no rediseñar el acceso.

`SessionsService.login` ahora emite `EMAIL_VERIFICATION_REQUIRED` solo cuando la contraseña fue verificada, el usuario/hash siguen vigentes bajo bloqueo de fila, no hay bloqueo temporal y el correo continúa pendiente. Conserva HTTP401 y no crea sesión ni entrega tokens. Contraseña incorrecta y cuenta inexistente mantienen respuestas genéricas idénticas; también son genéricos el usuario eliminado, hash cambiado y cuenta temporalmente bloqueada. Contadores, transacciones, Argon2, retraso mínimo, CSRF y límites permanecen intactos.

El contrato OpenAPI documenta el código sin añadir campos, esquemas o modelos. Web/móvil requieren **estado 401 y código específico**, no mensajes de error ni suposiciones sobre el correo. El aviso desaparece al cambiar correo o contraseña, comenzar otro intento o salir de la página. Una respuesta tardía no restaura el aviso en otro estado del formulario. Se sigue limpiando la contraseña y no se guarda una copia ni un hash suyo en el cliente.

## Conservación

Sin cambios de CSS, tipografía, componentes de campos, logos, temas, navegación, dependencias, locks, workflows o migraciones. El Backend de Fase 2 y las nueve skills se preservan. Sin commits ni publicaciones. El reenvío continúa usando su endpoint existente con CSRF y límites; la verificación obligatoria tras registro y el login de cuentas verificadas se conservan.

## Regresiones

Se añaden comprobaciones unitarias de credenciales inexistentes/incorrectas, usuario eliminado, hash cambiado concurrentemente, bloqueo y correo pendiente confirmado. Integración real comprueba respuesta genérica indistinguible, código específico para Web/móvil y ausencia de cookies/tokens/sesiones. UI cubre ambos temas, credenciales incorrectas/cuentas inexistentes sin reenvío y aviso invalidado al editar; aceptación real incluye ambos rechazos y posterior confirmación de correo pendiente.

Backend: **62/62 unitarias y 73/73 de integración**, tipos, ESLint, OpenAPI y build correctos. Las pruebas específicas del reenvío en Chromium/Edge y la aceptación real Web/móvil con API/PostgreSQL/SMTP/S3 pasan.

El primer pase completo móvil detectó una carrera en el arnés de teclado de infraestructura, no en el login: se pulsaba Tab mientras el botón «Comprobar conexión» todavía tenía su binding nativo `disabled` durante la finalización asíncrona. Se conserva la aserción de foco y se espera expresamente `toBeEnabled()` antes de navegar con teclado, sin sleeps, reintentos, cambio de timeouts ni modificaciones de funcionalidad. El registro inicial se conserva; la repetición completa móvil y la comprobación específica Web/Admin pasan.

Resultado final: **376/376** comprobaciones de navegador y aceptación real: Web **175/175**, móvil **171/171**, AdminWeb **24/24** y aceptación real **3/3 por cliente**. Sin omitidas, inesperadas ni inestables en los pases finales. Los tres clientes pasan lint, estilos/colores, formato, tipos de aplicación/E2E y build; también se comprueba estáticamente el ajuste posterior del arnés. Evidencia consolidada: `.local/reports/login-verification-confirmed-20261128/verification-final.json`.

Las comprobaciones de preservación confirman estilos, recursos, presupuestos, componentes de campo y navegación intactos. La única excepción autorizada en fuentes productivas del Backend es `src/modules/users/service/sessions.ts`. Sin cambios protegidos inesperados, dependencias, migraciones, skills o fuentes de Fase 2. API de revisión reiniciada con la corrección; los cuatro servidores quedan funcionando para revisión personal.

## Revisión local

- Web: <http://localhost:4200/iniciar-sesion>
- Móvil: <http://localhost:8100/iniciar-sesion>
- AdminWeb, sin cambios funcionales: <http://localhost:4201/sistema>
- API: <http://localhost:3000/api/v1/health>
