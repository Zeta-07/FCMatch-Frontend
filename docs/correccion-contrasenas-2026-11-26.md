# Corrección de contraseñas — Bloque B · 26/11/2026

## Alcance y cambio aplicado

Corrección limitada a `shared/identity/text-field.ts`, canónico en Web y distribuido sin diferencias a móvil mediante `scripts/sync-identity.mjs`. No se crean formularios de AdminWeb, pantallas, reglas de contraseña, dependencias, paletas ni funcionalidades nuevas.

1. `[clearOnEdit]="type() === 'password' ? false : undefined"`: conserva la política anterior para otros tipos y evita el borrado predeterminado de Ionic al retomar contraseñas.
2. Un único `ion-button`, `type="button"`, nombre español Mostrar/Ocultar y `aria-pressed`. La misma instancia del input permanece montada; no se escribe su valor ni el modelo para alternar visibilidad.
3. `pointerdown` impide únicamente el traslado de foco al pulsar el ojo con el input ya enfocado. Así no genera un `touched` artificial. Un blur real sigue notificando touch. Tab, Shift+Tab, Space y Enter conservan su comportamiento nativo; la activación por teclado mantiene el foco en el botón y no envía el formulario.
4. Snapshot de selección, incluida dirección, y restauración tras Angular/Ionic mediante `afterNextRender` + frame del navegador. La restauración no fuerza foco y se descarta si cambia la versión de la acción, conexión del input, disabled, valor o elemento activo. No hay `fill`, reset, `ionInput` ni `ionChange` sintéticos en producción.
5. Única regla nueva: `:host ::ng-deep > ion-input input[type='password']::-ms-reveal { display: none; }`. El selector atraviesa exclusivamente el light DOM creado por Ionic dentro del campo. No oculta `::-ms-clear`, autofill, decoraciones de gestores ni controles de otros inputs; no incorpora colores ni modifica estilos globales. El uso puntual de `::ng-deep` se limita a esta interoperabilidad con el input generado fuera de la vista emulada de Angular.

El efecto existente que oculta al vaciar el valor y el saneamiento al salir/enviar permanecen intactos. Ningún validador, payload, contrato, almacenamiento o permiso se modifica.

## Evaluación de Ionic nativo y decisiones propuestas

Se revisaron antes de implementar el componente instalado `ion-input-password-toggle` de Ionic **9.0.11** y la [documentación oficial](https://ionicframework.com/docs/api/input-password-toggle). En `@ionic/core/hydrate/index.js` las etiquetas internas son `Show password` / `Hide password`; las propiedades públicas documentadas no ofrecen localización. El toggle tampoco configura `clearOnEdit=false`. Se mantiene por ello el adaptador Ionic mínimo existente, sin nueva dependencia ni un segundo mecanismo de visibilidad.

Propuestas para registro por la sesión principal: conservar este adaptador hasta que el componente nativo permita localización y cumpla los requisitos de estado; mantener la supresión acotada de reveal de Edge y la regresión por teclado. **Este bloque no escribe `docs/decisiones.md`** por la coordinación de escritores; tampoco modifica el diagnóstico histórico del 25/11.

## Entorno y aislamiento

- Node **26.13.0**, siempre invocado por ruta explícita: `C:/Users/DELL5401/Documents/Desarrollo_movil/fc_torneos/.tools/node-v26.13.0-win-x64/node.exe`. Los hijos del orquestador usan `process.execPath`. No se invoca el alias global Node 24 ni npm.
- Angular core/forms **22.2.4**, CLI/build **22.2.7**, Ionic core/angular **9.0.11**, Playwright **1.65.1**: instalaciones existentes, sin cambios de paquetes o locks. Actualizaciones fuera del alcance de este bloque.
- Chromium Playwright **159.0.8154.6** y Edge real instalado, canal `msedge`, **158.0.4370.33**, headless. Firefox y WebKit: ejecutables ausentes; no instalados ni ejecutados.
- Aplicaciones reales compiladas desde copias de `src`, `public` y tsconfigs, con junction al `node_modules` existente, caché desactivada y salida dentro de la carpeta nueva de evidencias. SHA-256 del componente compilado coincide con el original en ambos clientes.
- Web 1440×1000; móvil 390×844. La ejecución móvil final incluye contexto touch/isMobile y pulsaciones `tap`; no es Android/iOS nativo.
- Servicios propios de prueba: `127.0.0.1:43481` Web, `:43482` móvil y `:43483` control de cierre. No se utilizan ni se detienen los servicios manuales ajenos de 4200/8100/3000/5433/1025/8333.
- Contextos efímeros nuevos, sin adjuntarse al navegador personal ni exportar autenticación. Solo URLs loopback; configuración interceptada en memoria y todas las llamadas `/api/v1/**` respondidas sintéticamente. Cero conexión de estas pruebas a API o BD reales. Los mocks de sesión solo atraviesan guards del cliente, no acreditan permisos del backend.
- Builds de producción con CLI directo, sin `prebuild` ni `configure-env`: la configuración pública original no se reescribe ni necesita restauración.

## Pruebas permanentes

Se añaden al final de `client-tooling/identity.spec.ts` y se distribuyen idénticas a `web/e2e/identity.spec.ts` y `mobile/e2e/identity.spec.ts`. No cambia el workflow ni la configuración Playwright versionada. Se preserva íntegro el contenido de los tests anteriores, incluidos **S7-B-001** y **S7-D-002**; solo se añade un import de tipo y el nuevo bloque `PASSWORD-FIX`.

Matriz principal: los 8 contextos por aplicación inventariados en el diagnóstico (login, registro, reset nueva/repetir, cambio actual/nueva/repetir y cambio de correo actual), ambos temas y ambos motores: **64 combinaciones distintas**. Cada una comprueba:

- Escritura secuencial real, rango central hacia atrás, reemplazo parcial y continuación sin recolocar el cursor.
- Mostrar, diez alternancias, ocultar y seguir escribiendo; blur/refoco con End/Home/flechas/Backspace.
- Foco del input y selección/dirección conservados por puntero; en móvil también touch.
- Tab/Shift+Tab y Space/Enter nativos, sin atrapar foco, sin submit.
- Igualdad valor nativo / `TextField.value` / Signal Forms; dirty, touched, errores y validez antes/después de alternar; cero eventos de valor adicionales por el toggle.
- Un único botón accesible en español, `aria-pressed`, ausencia de toggle Ionic adicional y ocultación al vaciar.

Complementos permanentes: reveal UA mediante CDP + captura visual, readonly/disabled y validación cruzada/independencia en reset y cambio. El caso readonly utiliza un harness de desarrollo que sustituye temporalmente el accessor de entrada y aplica detección Angular: las vistas actuales no enlazan readonly. No se añade una pantalla solo para probarlo. Disabled comprueba tanto el control nativo como la guardia del handler; no constituye una prueba de permisos.

**Matiz de teclado:** Chromium selecciona todo el input al regresar con Shift+Tab en algunos recorridos. El test usa esa selección real para calcular la inserción esperada; no fuerza el cursor al final. Reemplazar una selección completa por una tecla es comportamiento nativo, no el fallo de `clearOnEdit`.

## Resultados

| Comprobación                                                               | Resultado final                                             |
| -------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Matriz principal, Web                                                      | 32/32: 8 campos × 2 temas × 2 motores                       |
| Matriz principal, móvil                                                    | 32/32; incluye pointer/tap y teclado, viewport 390×844      |
| Complementos permanentes                                                   | 32/32: CDP, readonly/disabled y validación cruzada          |
| Regresión anterior completa, Chromium Web                                  | **87/87 PASS**, incluidos S7-B-001 y S7-D-002               |
| Regresión anterior completa, Chromium móvil                                | **83/83 PASS**, incluidos S7-B-001 y S7-D-002               |
| Ionic `ios`, login en ambos clientes/temas/motores                         | **8/8 PASS**; clase `ios` verificada, no dispositivo nativo |
| Repetición visual/CDP móvil a 390×844                                      | **4/4 PASS**; repetición, no cuatro combinaciones nuevas    |
| ESLint, Stylelint, colores, formato, tipos estrictos de aplicación y build | **12/12 comandos PASS**, seis por aplicación                |
| `sync-identity.mjs --check`                                                | PASS, 18 fuentes idénticas y tests distribuidos             |

**Cero submits** en las 64 secuencias principales; sin eventos adicionales input/change/ionInput/ionChange por alternar. Los snapshots prueban igualdad de valor/modelo/Signal Forms y conservación de dirty/touched/validación durante cada alternancia. En Edge, CDP sigue identificando el nodo UA `password-reveal`, pero su estilo es `display:none` y `DOM.getBoxModel` no obtiene caja; Chromium no presenta ese nodo en estos recorridos. Capturas inspeccionadas de Edge oscuro/claro confirman un solo ojo. Las capturas móviles principales son de 390×844; se repitió específicamente el complemento visual/CDP a ese tamaño porque el primer complemento había usado el viewport por defecto.

Los builds terminan correctamente, con advertencia de presupuesto inicial: Web **770.02 kB** y móvil **799.24 kB** frente a 500 kB; no se relaja el presupuesto ni se atribuye la advertencia a este parche sin un baseline de producción comparable.

**Cierre:** se detuvieron únicamente los servidores propios PID 20036/9996 y sus árboles mediante el control propio. Los puertos **43481/43482/43483 están cerrados**. `closure-final.json` confirma que los servicios manuales siguen accesibles: 4200/8100 por `localhost`/`::1` (no escuchan en IPv4 loopback), y 3000/5433/1025/8333 por `127.0.0.1`. No se terminaron procesos ajenos.

### Intentos fallidos y límites de validación

- Primer intento de matriz: 16 fallos; **14 ERR_CONNECTION_REFUSED** por iniciar antes de acabar la compilación y **2 expectativas incorrectas** de inserción tras Shift+Tab. Se conservaron `results-web.json` y `test-results-web/`. La corrección fue esperar el servicio y respetar la selección nativa en el test; no se cambió producción para eludir esos fallos.
- Primer chequeo de formato: falló en las dos copias E2E durante la incorporación de casos; tras formatear el canónico y distribuir, ambos pasan. `quality.json` conserva el intento y `quality-final.json` la ejecución final.
- Utilidad adicional `ios`: falló inicialmente al leer `ionInput.mode`, propiedad virtual no devuelta por esa lectura. Se corrigió solo la utilidad para comprobar la clase de render real; la repetición pasa 8/8.
- Typecheck adicional ad hoc de E2E: el CLI TS6 exigió `--ignoreConfig`; después faltaron los tipos de Node (`node:fs`, `@types/node`) en el cliente. **No se instaló una dependencia** para esta comprobación fuera del pipeline existente. E2E se valida por Playwright y lint; el typecheck estricto verde de la tabla corresponde a `tsconfig.app.json`, no se presenta como chequeo estático integral de tests.
- `failures-history.json` registra estos intentos; no se ocultan ni se cuentan como aceptación. No hubo fallos funcionales finales en las suites ejecutadas.

## Ejecución reproducible y evidencias

Directorio nuevo, local e ignorado; no publicar:

`FCMatch-Frontend/.local/reports/password-fix-20261126-b6e219/`

Todos los comandos siguientes usan el ejecutable Node explícito anterior (`$node`), no el alias `node`:

```powershell
# Desde FCMatch-Frontend
& $node scripts/sync-identity.mjs
& $node .local/reports/password-fix-20261126-b6e219/orchestrate.cjs
# Esperar disponibilidad de ambos servidores antes de lanzar Playwright.

# Desde web; repetir desde mobile con PASSWORD_APP=mobile.
$env:PASSWORD_RUN='matrix-v2' # móvil: matrix-v3
& $node node_modules/playwright/cli.js test --config=../.local/reports/password-fix-20261126-b6e219/playwright.config.cjs --grep=PASSWORD-FIX --workers=1 --max-failures=3

# Desde FCMatch-Frontend, regresión previa completa con transporte interceptado
& $node .local/reports/password-fix-20261126-b6e219/regression.cjs web
& $node .local/reports/password-fix-20261126-b6e219/regression.cjs mobile
& $node .local/reports/password-fix-20261126-b6e219/ionic-ios.cjs
& $node .local/reports/password-fix-20261126-b6e219/quality.cjs final
& $node scripts/sync-identity.mjs --check
& $node .local/reports/password-fix-20261126-b6e219/verify.cjs
```

`quality.cjs` ejecuta en **cada aplicación**, con Node explícito: `eslint .`, `stylelint src/**/*.scss`, `scripts/check-colors.mjs`, `prettier --check .`, `tsc --noEmit -p tsconfig.app.json` y `ng build --output-path=<evidencias>/production-<app>-final`. Los JSON guardan argumentos exactos y códigos de salida. La regresión antigua se copia sin cambiar sus casos a un workspace local de pruebas; solo se añade un hook de aislamiento de red/configuración. Sus capturas de rutas antiguas quedan también bajo este directorio, no sobre informes históricos.

Las utilidades temporales son específicas de esta ejecución; repetir exige otro directorio/puertos libres y no sobrescribir las evidencias actuales.

Artefactos principales:

- `results-web-matrix-v2.json` y `results-mobile-matrix-v3.json`: 48 PASS por aplicación, desglosados por motor; adjuntos JSON de estado y reveal UA.
- `regression-web/results.json` y `regression-mobile/results.json`: regresión anterior íntegra; sus logs conservan los nombres de cada caso.
- `results-mobile-visual-390.json` y `test-results-mobile-visual-390/`: repetición CDP/capturas a ancho móvil real de navegador.
- `test-results-web-matrix-v2/` y `test-results-mobile-matrix-v3/`: capturas de los 64 recorridos principales y complementos.
- `ionic-ios.json` y `ios-*.png`: 8 comprobaciones adicionales del modo Ionic ios, no nativo.
- `quality-final.json`, logs `*-final.log`, `versions.json`, `runtime.json`, `pids.json`, `before.json`, `after.json`, `preservation-final.json`, `closure-final.json` y `summary.json`.
- `results-web.json`, `quality.json` y `failures-history.json`: intentos anteriores fallidos y sus causas, separados de los resultados finales.

## Preservación y límites

- Fuente compartida: SHA-256 `a563ca59b455d13a1ee087a9281a05f5ffecd809982ef5c0eafe7287321e1040`, idéntico en Web, móvil y sus fuentes temporales compiladas.
- Tests canónicos y copias: SHA-256 `6de90a4c562d379604d79c418288cbbfd54dc9ce30e1cdbbae9a4070e6f11add`.
- `before.json` y el manifiesto final comparan configuración pública, packages, locks, angular/playwright configs, fuentes de los tres clientes, fuentes Backend, documentación preexistente y ambos directorios históricos del diagnóstico. El manifiesto inicial se tomó después del parche inicial al componente; el diff Git de solo lectura y `originalTestsPreserved` complementan esa comprobación.
- Cambios concurrentes conocidos: la sesión principal actualizó `docs/decisiones.md` y el informe ajeno `docs/exploracion-stitch-2026-11-26.md` corresponde al Bloque C coordinado. Se identifican expresamente; no se revierten ni se presentan como modificaciones de este bloque. `preservation-final.json` excluye solo estos cambios documentales conocidos y conserva sus nombres; no hay cambio inesperado en fuentes/configuración/locks/históricos comparados.
- Sin Git mutante, commits, push, PR, merge, migraciones, API/BD real, `cap sync`, compilación nativa ni cambios de AdminWeb/Backend/worktree Fase 2. No se guarda memoria persistente.
- No se valida aquí autofill real de un gestor, políticas corporativas de Edge, Firefox, WebKit/Safari, Android WebView, iOS WKWebView, IME ni teclados nativos. No se ocultaron sus controles por CSS; esto no equivale a certificar su interoperabilidad. La aceptación real de API y la revisión manual se mantienen separadas.
