# Arena Elite — ajustes finales tras revisión personal

El propietario aprueba la implementación previa y autoriza estos ajustes el 28/11/2026. No se cambia la estética, tipografía, estilos de campos ni navegación actuales. No se instalan dependencias, generan maquetas, usa Stitch o adelantan funcionalidades de otras fases. Sin commits, push, PR ni fusiones.

## Acceso y verificación

Se retira exclusivamente el enlace independiente «Verificar correo» del login Web/móvil. Registro y enlaces de correo conservan la verificación obligatoria.

La API existente devuelve el mismo HTTP401 para credenciales incorrectas, cuenta inexistente y usuario sin verificar. Se conserva esa protección contra enumeración: tras el rechazo se ofrece un reenvío contextual y opcional, sin afirmar que el correo exista ni que la contraseña haya sido correcta. Esto permite continuar a quien proporcionó credenciales válidas pero aún no verificó su dirección. No se concede sesión ni se distingue el motivo del rechazo en el cliente.

El reenvío usa `/auth/resend-verification`, mantiene CSRF y límites del Backend y responde con el mensaje neutro existente. La acción desaparece si cambia el correo, no aparece ante errores de red o HTTP429, bloquea duplicados mientras está ocupada y no conserva la contraseña del intento. No se modifica el contrato, servicio de sesiones ni la seguridad del Backend.

## Navegación futura — documentada, no ejecutada

`DESIGN.md` y su copia AdminWeb registran la decisión: al avanzar y autorizar las fases correspondientes, **Ajustes se integrará dentro de Perfil** y **Buscar dentro de Amigos**. No se reordenan ahora rutas, pestañas ni cabeceras y no se crea Amigos.

## Advertencias de compilación

Se sustituyen los imports del barrel raíz de Ionic por sus **exports públicos granulares** instalados (`/ion-button`, `/ion-input`, `/provide`, etc.). La comprobación de reexports confirma que resuelven a las mismas clases; no se usan APIs `/lazy`, rutas internas ni un segundo sistema de componentes. Los imports de los componentes canónicos también se distribuyen a los tres clientes.

El grafo del barrel retenía prematuramente componentes y dependencias utilizados por páginas lazy. Los imports granulares permiten mantener esas dependencias junto a sus consumidores. Las rutas ya utilizaban `loadComponent`: no se reorganizan ni se altera su navegación.

| Aplicación | Inicial antes | Inicial final | Reducción aproximada | Advertencia de 500 kB |
| ---------- | ------------: | ------------: | -------------------: | --------------------- |
| Web        |     779,01 kB |     531,77 kB |   247,24 kB (31,7 %) | Persiste: +31,77 kB   |
| Móvil      |     808,57 kB |     534,23 kB |   274,34 kB (33,9 %) | Persiste: +34,23 kB   |
| AdminWeb   |     517,84 kB |     437,45 kB |    80,39 kB (15,5 %) | **Resuelta**          |

Son tamaños iniciales raw de builds production, no gzip ni descarga total tras abrir rutas lazy. La comparación usa los snapshots pareados de esta investigación; el baseline AdminWeb reproducido fue 517,84 kB, distinto del registro histórico de 517,43 kB. Los builds finales integrados y sus regresiones pasan.

Los excesos residuales de Web/móvil se mantienen explícitos: `provideIonicAngular` conserva sus providers y dependencias de Modal/Popover. No se elimina esa infraestructura para forzar una cifra. No se ha verificado otra reducción segura que lleve ambos clientes por debajo de 500 kB bajo este alcance. Los presupuestos de advertencia 500 kB y error 1 MB no se aumentan; tampoco se retira CSS de Ionic, se cambian fuentes, se alteran campos o se modifica el diseño. Evidencia de seis builds aislados, destinos de exports y contribuyentes por módulo: `.local/reports/arena-elite-final-20261128/bundles/`.

Se verificaron Node 26.13.0, Angular instalado 22.2.4 y CLI 22.2.7. El registro ya anuncia versiones posteriores; se respeta la prohibición expresa de instalar dependencias y no se modifican paquetes ni lockfiles. Esta tarea no constituye una actualización de herramientas.

## Infraestructura Fase 2: causas exactas y propuesta

Diagnóstico de solo lectura, sin reiniciar servicios ni ejecutar SQL/migraciones:

1. **PostgreSQL 5544 está apagado; no se ha evaluado su integridad lógica.** El clúster propio de Fase 2 existe, `pg_controldata` informa `shut down`, no hay `postmaster.pid` ni listener y TCP reproduce `ECONNREFUSED`. Su log registra apagado rápido solicitado el 22/11 y finalizado limpiamente. No se ha determinado qué persona o proceso lo solicitó. `setup-phase2.mjs` no supervisa ni inicia PostgreSQL: no debe reejecutarse como reparación.
2. **S3 8333 pertenece al Backend original y desconoce las claves de Fase 2.** El proceso activo carga el `s3.json` original; las parejas de claves de ambos entornos difieren. Una petición S3 de lectura con las claves propias de Fase 2 reproduce HTTP403 `InvalidAccessKeyId`. No se trata de un endpoint caído.
3. **Las pruebas fijan endpoints compartidos.** El arnés de Fase 2 fija 8333 y el filer 8888; cambiar solo `S3_ENDPOINT` en `.env` no basta. 18333 tampoco es una alternativa libre: es un puerto gRPC ocupado por la instancia original, igual que 19333 y 18888.

**Solución propuesta, no ejecutada:** iniciar únicamente el clúster existente de Fase 2 en 5544 con `pg_ctl`, sin inicializar/recrear bases; servir su almacenamiento con su propia configuración y credenciales en una instancia independiente, reservando todos los puertos HTTP/gRPC necesarios. Para las pruebas, usar una copia de ejecución temporal con solo los endpoints del arnés adaptados, conservando aserciones y producción, o un entorno de red realmente aislado que permita conservar 8333/8888. Validar primero conexiones de lectura; posteriormente ejecutar integración solo en las bases/buckets de prueba propios.

No copiar claves entre entornos, añadir claves al servidor original ni detenerlo para liberar puertos. La puesta en marcha y adaptación operativa requieren aprobación adicional; el encargo actual solicita diagnóstico y propuesta. Evidencia sanitizada y comando PostgreSQL propuesto: `.local/reports/arena-elite-final-20261128/phase2-diagnostic.md`, `phase2-diagnostic-evidence.json` y script reproducible de esa carpeta. El Backend de Fase 2 permanece intacto.

## Verificaciones y revisión local

Resultados completos guardados, sin repetir las suites tras la interrupción:

- Web: **171/171**; móvil: **167/167**; AdminWeb: **24/24**, en Chromium/Edge según sus proyectos existentes.
- Aceptación con API/PostgreSQL/SMTP/S3 reales: Web **3/3** y móvil **3/3**. Incluye credenciales válidas de un usuario aún no verificado, reenvío aceptado sin conceder sesión y posterior verificación obligatoria.
- Total de navegador: **368/368**, sin omitidas, inesperadas ni inestables.
- Tres clientes: ESLint, Stylelint, colores, Prettier, tipos de aplicación, tipos E2E estrictos y build correctos.
- Backend original: tipos, ESLint, OpenAPI, build y suites unitarias/integración correctos; sin cambios de producción, contrato o configuración.
- Nuevas regresiones de reenvío: ausencia del enlace inicial, mantenimiento de verificación tras registro, mensaje neutro, limpieza de contraseña, protección contra envío duplicado, cambio de correo y respeto de HTTP429, en ambos temas. Se conserva toda la regresión de contraseñas y seguridad previa.

La comprobación de invariantes confirma **30 recursos/estilos/presupuestos sin cambios** y **68 cuerpos TypeScript idénticos al excluir imports**; las dos páginas AuthPage son la excepción funcional intencional. Incluye los estilos/lógica de campos, temas, logos y navegación. Se revisaron catorce capturas representativas en ambos temas; las pantallas de acceso solo cambian por retirar el enlace solicitado. Un muestreo informativo de contraste fue inconsistente en una captura móvil clara y correcto al inspeccionarla individualmente; no se usa ese muestreo como certificación ni se cambian colores o umbrales. Las pruebas funcionales de contraste, foco y reflow están en verde. Sin certificación global WCAG ni validación nativa Android/iOS/IME/gestores reales de contraseñas.

Las nueve skills y el cierre S7-D-001 permanecen preservados. La Fase 2 no se modifica ni se declara validada por este diagnóstico de infraestructura. Evidencia final: `.local/reports/arena-elite-final-20261128/validation.json`, resultados JSON por aplicación y registros de calidad.

Servicios dejados activos para revisión:

- Web: <http://localhost:4200/iniciar-sesion>
- Móvil: <http://localhost:8100/iniciar-sesion>
- AdminWeb: <http://localhost:4201/sistema>
- API: <http://localhost:3000/api/v1/health>
