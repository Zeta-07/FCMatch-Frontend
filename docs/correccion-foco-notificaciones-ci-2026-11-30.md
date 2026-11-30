# Fase 2: sincronización del arnés de foco — 30/11/2026

## Evidencia y diagnóstico

El propietario autoriza resolver el bloqueo y continuar las fusiones con CI satisfactorio. Los CI de promoción `46431718906` y `46431753046` fallaron en Web, `notifications-accessibility.spec.ts`, escenario oscuro de devolución de foco: después de Enter esperaba una fila y observó dos. Ambos runs tienen **cero artefactos descargables**; el error-context mencionado en logs no fue subido. No se inventa una captura o traza histórica.

La instrumentación temporal `b6c6980` registra eventos de foco/teclado, peticiones y retirada de nodos, sin tocar producción ni aserciones. En Linux, run `46471897005`, ambos clientes pasan; en esa ejecución el foco inicial H1 llega antes de las acciones y se observan los dos PATCH esperados. Las sondas locales ordinaria y con CPU limitada tampoco reproducen el fallo espontáneo. No se reejecutan candidatos idénticos para buscar un verde.

El defecto demostrable del arnés es la falta de sincronización con `AccessiblePage.ionViewDidEnter()`: este callback enfoca H1, mientras el test empieza en cuanto aparecen las filas y ejecuta `focus()` seguido de Enter sin comprobar el foco. Una sonda de planificación controlada conserva la aplicación y el stub originales, y entrega ese foco de entrada entre ambos pasos:

| Secuencia                                             | Destino de Enter | PATCH | Filas | Leídas |
| ----------------------------------------------------- | ---------------- | ----- | ----- | ------ |
| Precondiciones originales + entrada tardía controlada | H1               | 0     | 2     | 0      |
| Entrada completada y foco comprobado antes de actuar  | Botón Marcar     | 1     | 1     | 1      |

La reproducción controlada alcanza exactamente la aserción histórica `Expected: 1 / Received: 2` a 15 segundos, sin alterar resultados ni simular éxito de API. La prueba complementaria verifica que la nueva precondición impide comenzar las acciones hasta entregar el foco de entrada; después verifica PATCH, persistencia del stub, una fila y devolución del foco a H2.

**Límite de certeza:** queda demostrada una carrera del arnés que explica y reproduce el síntoma, no un defecto de lectura del producto. Al no existir traza del fallo original, no es posible certificar retrospectivamente su orden exacto de eventos. No se atribuye una pérdida de datos o defecto del Backend a esos logs.

## Corrección mínima

Solo el escenario afectado, distribuido idéntico a Web/móvil:

1. Esperar el foco H1 que acredita la entrada de página antes de interactuar.
2. Esperar que Actualizar esté habilitado tras cambiar el filtro.
3. Comprobar foco real de Marcar y Abrir antes de enviar Enter.

Se conservan **todas las aserciones originales**, incluidas filas 2 → 1, devolución de foco a H2 en ambas acciones, mensaje y URL. Se añaden cuatro comprobaciones, sin sleeps, reintentos, tolerancias, skips, timeouts ampliados ni cambios funcionales/visuales. Se retira toda instrumentación temporal de los archivos finales. Producción, contratos, dependencias, workflows, branding y datos quedan byte a byte intactos respecto al candidato de develop anterior al diagnóstico.

## Verificación y publicación

Sonda causal controlada y escenario corregido específico en Web/móvil; ESLint, tipos E2E, formato y distribución. CI completo solo para el candidato Frontend cambiado y sus fusiones requeridas. Backend ya integrado con CI final `46431009070` correcto y AdminWeb pendiente con CI correcto se reutilizan, sin repetir sus controles de candidatos intactos.

La rama correctiva entra mediante PR a develop; el PR de promoción #9 existente recibe esa actualización y solo se fusiona con todos sus controles satisfactorios. Igual condición para AdminWeb #9. Después se comprueba CI final de main, sincronización de referencias y continuidad de datos. Los PR y Engram registran los resultados finales; este procedimiento no afirma que ya hayan ocurrido.

Evidencias privadas ignoradas: `.local/phase2-focus-linux-diagnostic.log`, `phase2-focus-controlled-microtask.log`, `phase2-focus-entry-causal-proof.json`, `focus-entry-regression.mjs` y el fuente de la sonda. No contienen credenciales o sesiones reales; no se publican logs privados ni perfiles. Desarrollo personal permanece en PostgreSQL5550/API3004/S331333, pruebas independientes. No se inicia Fase 3.
