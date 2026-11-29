# Diagnóstico de contraseñas — Bloque C · 25/11/2026

> **Revalidado con Node 26.13.0 explícito**, conforme a `engines`. La ejecución inicial con Node 24 se conserva como historial, no como validación del runtime requerido. Véase «Revalidación con Node 26.13.0» al final: mismas 64 combinaciones, cuatro complementos y 48 capturas nuevas; no son 128 casos distintos.

## Resultado y alcance

**Diagnóstico, sin correcciones funcionales.** Se reprodujeron el doble icono en Edge y el borrado al retomar un campo oculto. Se inventariaron todos los campos existentes y se observaron **64 combinaciones**: 8 campos por aplicación × Web/móvil × oscuro/claro × Chromium/Edge. Son observaciones diagnósticas sobre la aplicación real con transporte sintético, no aceptación de la API ni pruebas de dispositivos nativos.

- **Confirmado:** Edge agrega su control nativo `-ms-reveal` al botón propio de FCMatch; no son dos botones Ionic ni dos instancias de `ion-input-password-toggle`.
- **Confirmado:** `clearOnEdit` queda indefinido y Ionic lo interpreta como activado para `password`. Tras un blur, la primera tecla no excluida borra el valor antes de insertar el carácter.
- **Matiz importante:** mostrar mediante el botón propio y escribir con `type="text"` **no borró el texto** en las 64 combinaciones. Ocultar de nuevo, reenfocar y escribir sí dejó solamente el nuevo carácter en 64/64. Salir y regresar sin alternar también reprodujo el borrado en las cuatro comprobaciones complementarias de Edge.
- **No demostrado:** que mostrar con el ojo nativo y continuar, sin blur, borre por sí solo. La prueba complementaria no lo reprodujo. No atribuir ese recorrido exacto al navegador ni a Angular sin una secuencia adicional del dispositivo del usuario.

No se modificaron fuentes, interfaces, dependencias, locks, configuraciones públicas, tests permanentes ni `docs/decisiones.md`. No se ejecutaron migraciones, backend real, Capacitor, compilaciones nativas, commits ni operaciones de publicación. Las actualizaciones y la auditoría de paquetes pertenecen al Bloque A; este bloque conserva las versiones instaladas.

## Entorno y aislamiento de la ejecución inicial (histórico Node 24)

| Elemento                         | Versión/condición observada                                                            |
| -------------------------------- | -------------------------------------------------------------------------------------- |
| `@ionic/core`, `@ionic/angular`  | 9.0.11 en Web y móvil                                                                  |
| Angular core/forms               | 22.2.4                                                                                 |
| Angular CLI/build                | 22.2.7                                                                                 |
| Playwright                       | 1.65.1, instalación existente                                                          |
| Chromium instalado de Playwright | 159.0.8154.6, headless                                                                 |
| Microsoft Edge instalado         | 158.0.4370.33, headless, canal `msedge`                                                |
| Firefox/WebKit de Playwright     | Ejecutables ausentes; no instalados ni probados                                        |
| Node efectivo                    | 24.19.0; distinto de `engines >=26.13.0 <27` declarado por las aplicaciones            |
| Web                              | 1440 × 1000                                                                            |
| Móvil                            | 390 × 844, emulación de viewport/touch en la matriz principal; **no Android/iOS real** |
| Modo Ionic observado             | `md`; `ios` pendiente                                                                  |

Se leyeron AGENTS, DERCAS y las skills `playwright-cli`, `angular-developer`, `ionic-design`, contrastándolas con el código instalado. No se siguieron ejemplos que exigieran instalar dependencias o ejecutar `cap sync`.

Para no ejecutar `prestart` ni escribir cachés en las aplicaciones, se copiaron **sin cambios** `src/`, `public/` y tsconfigs a un workspace temporal. Se utilizó el CLI instalado, con `node_modules` mediante junction, caché desactivada y salida temporal. No es una maqueta del formulario: se compila la aplicación Angular/Ionic existente. La única adaptación es el workspace de ejecución temporal y el transporte interceptado.

Servidores propios: `127.0.0.1:43271` Web y `127.0.0.1:43272` móvil; control de cierre propio `127.0.0.1:43273`. Se cerraron al terminar, sin detener servidores ajenos. Cada navegador/contexto fue nuevo y efímero, sin adjuntarse al perfil personal ni exportar cookies/estado.

Playwright interceptó `config.json` en memoria para apuntar a la misma URL loopback y satisfizo **todas** las peticiones `/api/v1/**` sintéticamente; bloqueó hosts distintos de `localhost`/`127.0.0.1`. No se conectó a la API local real del puerto 3000. Correo, usuario, tokens y contraseñas de las evidencias son ficticios. La sesión sintética sirve para atravesar los guards del cliente, no demuestra permisos del backend.

Los SHA-256 antes/después de `public/**`, `package.json`, `package-lock.json` y `angular.json` en los tres clientes coinciden: `before.json`, `after.json`, `summary.json`. Además, `source-integrity.json` compara los 71 archivos fuente copiados con sus originales: cero diferencias. No se ejecutaron scripts npm de prestart/prebuild.

## Inventario completo

Los archivos de esta tabla existen con el mismo patrón en `web/src/app/` y `mobile/src/app/`.

| Ruta/vista                | Campo              | Binding Signal Forms      | Autocomplete       | Fuente                                         |
| ------------------------- | ------------------ | ------------------------- | ------------------ | ---------------------------------------------- |
| `/iniciar-sesion`         | Contraseña         | `fields.password`         | `current-password` | `features/identity/auth-page.ts:48–54`         |
| `/registro`               | Contraseña         | `fields.password`         | `new-password`     | mismo bloque, según `mode`                     |
| `/restablecer-contrasena` | Nueva contraseña   | `passwordFields.password` | `new-password`     | `features/identity/action-page.ts:57–63`       |
| misma vista               | Repetir contraseña | `passwordFields.repeat`   | `new-password`     | `action-page.ts:64–69`                         |
| `/cambiar-contrasena`     | Contraseña actual  | `fields.current`          | `current-password` | `features/identity/account-form-page.ts:87–92` |
| misma vista               | Nueva contraseña   | `fields.password`         | `new-password`     | `account-form-page.ts:94–100`                  |
| misma vista               | Repetir contraseña | `fields.repeat`           | `new-password`     | `account-form-page.ts:101–106`                 |
| `/cambiar-correo`         | Contraseña actual  | `fields.current`          | `current-password` | `account-form-page.ts:87–92`                   |

Total: **8 contextos de campo por aplicación, 16 entre Web y móvil**, implementados mediante seis declaraciones de plantilla por aplicación. Todos pasan por `shared/identity/text-field.ts`, idéntico en ambos clientes. Recuperar contraseña solicita correo, no contraseña. No existe todavía un formulario de eliminación de cuenta que añada otro campo; no se inventó.

**AdminWeb:** búsqueda de `password`/`contraseña` en `src/` encuentra únicamente tipos/contrato API generado (`src/app/core/api/types.gen.ts`), no controles de contraseña ni formulario de autenticación implementado. Inventario UI actual: **0**. No se arrancó ni se creó autenticación administrativa.

## Fallo 1: icono duplicado

### Evidencia confirmada

`shared/identity/text-field.ts:59–70` inserta un único `ion-button` con un único `ion-icon` (`eyeOutline`/`eyeOffOutline`). En runtime cada campo tiene un botón propio y **cero** `ion-input-password-toggle`.

El `ion-input` observado no tiene ShadowRoot de autor: usa input nativo en DOM accesible con estilos scoped `sc-ion-input-md`. Su input nativo sí tiene Shadow DOM **user-agent**, visible mediante CDP con `DOM.getDocument({depth:-1,pierce:true})`:

```text
INPUT type=password
  #shadow-root (user-agent), solo Edge:
    DIV id=text-field-container pseudo=-internal-password-container
      DIV id=password-reveal pseudo=-ms-reveal
```

En Chromium 159 no apareció ese nodo reveal en la misma comprobación. Esto **no** prueba que todos los Chromium/versiones/políticas carezcan de un control equivalente.

Evidencia visual directa del doble ojo: `edge-mobile-dark-iniciar-sesion-Contraseña-typed.png`, también disponible para Web y ambos temas. Su pareja `chromium-mobile-dark-iniciar-sesion-Contraseña-typed.png` permite comparar. Los archivos `*-ua.json` conservan el árbol nativo sanitizado.

La prueba complementaria pulsó el reveal nativo por su box model CDP: `native-reveal-mobile-dark.png` muestra texto legible y el control nativo junto al propio. A pesar del texto visible, el DOM seguía en `type=password`, `visible()` de FCMatch seguía en `false` y `getComputedStyle(...).webkitTextSecurity` seguía devolviendo `disc`. **Ni ese estilo ni `type` bastan para inferir la visibilidad del reveal del navegador.**

### Causa raíz

Concurren dos mecanismos de presentación independientes: reveal del navegador y botón propio. No hay evidencia de duplicación del componente Angular, de iconos de Ionic automáticos ni de intervención de un gestor de contraseñas externo. La conclusión está confirmada para las versiones de Edge y entorno de este informe, no para WebView Android, Safari/iOS o Firefox no ejecutados.

## Fallo 2: pérdida del valor al continuar

### Pasos reproducibles

1. Abrir una de las cinco rutas de la tabla con transporte sintético; para restablecer usar fragmento `#token=` seguido de 43 caracteres `s`.
2. Escribir por teclado `Diag-sintetica-123` (no usar solamente `fill`, porque no genera la misma secuencia `keydown`).
3. Pulsar **Mostrar**, regresar al campo y escribir `X`: se conserva el texto anterior. En móvil el clic al centro ubica el cursor antes del último carácter y genera `Diag-sintetica-12X3`; en Web genera `Diag-sintetica-123X`. Es ubicación por clic, no borrado ni una pérdida de selección demostrada.
4. Pulsar **Ocultar**, regresar al campo y escribir `Y`: valor nativo y modelo terminan en `Y`.
5. Control causal temporal: poner `ionInput.clearOnEdit=false` únicamente mediante `evaluate` sobre el DOM, rellenar la muestra, salir y regresar, escribir `Z`: termina en `Diag-sintetica-123Z`, 64/64.
6. Variante independiente del toggle: escribir la muestra, pulsar el título, regresar al campo oculto y escribir `B`: termina en `B` en las cuatro variantes complementarias de Edge.

### Evidencia de eventos y estado

Extracto representativo de `results.json` (Chromium, Web, oscuro, login):

```text
Antes: password, valor/modelo=Diag-sintetica-123, selección=18..18,
       foco=INPUT, dirty=true, touched=false.
Mostrar: valor/modelo sin cambios, foco=ION-BUTTON > BUTTON,
         dirty=true, touched=true; cambio de type se completa asíncronamente.
Escribir X con type=text: conserva el valor previo.
Ocultar y reenfocar: password, valor/modelo aún completos.
keydown Y: valor previo completo, selección=19..19.
ionInput: detail.value="", detail.event.type="keydown", valor nativo="".
beforeinput insertText: valor="", selección=0..0.
input / ionInput: valor/modelo="Y", selección=1..1.
submit: 0.
```

El borrado **ocurre antes de `beforeinput`**, emitido por Ionic durante `keydown`, no por un submit ni por un reset de Signal Forms. El binding `(ionInput)="value.set($event.detail.value ?? '')"` propaga correctamente ese vacío al modelo. En estos recorridos no hubo peticiones de envío de formularios. `ionChange` se observa al commit/blur; el componente actual solo actualiza el valor con `ionInput` y comunica touch con `ionBlur`.

### Causa raíz confirmada

La implementación instalada, `node_modules/@ionic/core/hydrate/index.js`, permite leer la misma lógica no minificada del componente (el bundle `components/ion-input.js` contiene su equivalente):

- Líneas 21348–21350: `clearOnEdit === undefined ? type === 'password' : clearOnEdit`.
- Líneas 21128–21138: `onBlur` restablece `didInputClearOnEdit=false` y emite `ionBlur`.
- Líneas 21355–21386: si corresponde limpiar, hay valor y no se limpió durante el foco actual, asigna `value=''` y emite `ionInput` desde `keydown`.
- Teclas excluidas: `Enter`, `Tab`, `Shift`, `Meta`, `Alt`, `Control`. La lógica instalada no excluye las flechas, Home/End o Backspace; esos recorridos adicionales necesitan regresión específica.

FCMatch no fija `[clearOnEdit]`, cambia dinámicamente `type` y el botón propio roba foco, provocando blur. Al volver a `password` y editar, se ejecuta la política por defecto. El `effect` de `TextField` que oculta cuando `value` queda vacío puede reaccionar **después** del borrado; no es su origen. El `finally` del envío de login sí reinicia contraseña (`auth-page.ts:145`), pero no participa aquí: no hubo submit.

En el recorrido del ojo nativo, pulsarlo no cambió el modelo; teclear inmediatamente con el foco interno del reveal no insertó `N`. Reenfocar y escribir `R` **conservó** la muestra en los cuatro casos (inserción según cursor). Por tanto, el informe no afirma que ese ojo aislado cause borrado: la causalidad demostrada requiere el blur/refoco/política de Ionic o el recorrido de ocultar descrito.

## Foco, selección y estado del formulario

- El toggle propio es `type=button`; se observaron **cero submits** en las 64 secuencias.
- Clic en Mostrar/Ocultar mueve el foco del input al botón (incluido su botón nativo en Shadow DOM). Marca `touched=true` por `ionBlur`; `dirty` ya era true por la escritura y no se reinició.
- `supplement.json` registra selección explícita `5..9` antes y después del toggle propio: ese rango se conservó en el input, pero el foco quedó en `ION-BUTTON`. No afirmar pérdida del rango por el cambio de `type`: no se reprodujo en esa prueba.
- No existe restauración explícita de foco/selection en el handler `visible.set(!visible())`. Los cambios de propiedad/render de Ionic son asíncronos: algunos snapshots inmediatamente posteriores al clic tienen `visible=true` y aún `type=password`; deben esperarse condiciones DOM antes de afirmar el estado final.
- Las validaciones continúan siguiendo el modelo. Una contraseña borrada a un carácter puede invalidar registro/reset/cambio; en login un carácter sigue satisfaciendo `required`. No es evidencia de envío exitoso ni de validez de credenciales.

## Solución propuesta — NO implementada

1. Configurar explícitamente `[clearOnEdit]="false"` para el control compartido de contraseña de ambos clientes. El control causal temporal demuestra que evita este borrado; no basta con cambiar `autocomplete` o alternar el icono.
2. Mantener **un solo mecanismo de mostrar/ocultar**, accesible y en español. Si se conserva el control de aplicación, suprimir específicamente `input[type=password]::-ms-reveal` dentro del ámbito correcto del input nativo; verificar el resultado en Edge antes de extender selectores a otros motores. No aplicar reglas genéricas que oculten botones de autofill o gestores de contraseñas. Es una propuesta, no CSS validado ni aplicado.
3. Revisar primero el componente nativo `ion-input-password-toggle` instalado. Su implementación evita `pointerdown` por defecto, usa `type=button` y alterna el tipo, pero **no configura `clearOnEdit=false`**. Sustituir el botón por ese componente, sin más, no prueba que se resuelva el borrado. Además usa etiquetas inglesas internas en esta versión; validar localización y sincronización con `visible`/reset antes de elegirlo.
4. Si el componente nativo no cumple todos los requisitos, conservar el adaptador existente con cambios mínimos autorizados: tomar snapshot de valor/foco/selection (incluida dirección), evitar blur por puntero cuando corresponde, alternar sin recrear el input y restaurar foco/rango **tras** el render. No usar `fill` ni reset del formulario como restauración, porque alteran eventos/dirty. Para teclado, no cancelar globalmente Space/Enter/Tab ni atrapar el foco; devolverlo al campo solo según la acción esperada.
5. Alternar debe conservar valor, dirty y validación; no introducir cambios artificiales en touched por un blur provocado por la propia interacción de puntero. El blur real hacia otro control debe seguir marcando touched. No emitir `ionInput`/`ionChange` sintéticos ni submit al mostrar/ocultar. Ocultar al limpiar o abandonar la vista, sin cambiar el saneamiento actual de credenciales.

No tocar backend, reglas de contraseña, almacenamiento, contratos, logo o paleta para resolver estos fallos. No se requiere una nueva dependencia.

## Matriz de regresión propuesta

**Campos:** los 16 contextos del inventario. **Temas:** oscuro/claro. **Plataformas:** Web escritorio y responsive, aplicación móvil en navegador, luego Android WebView e iOS WKWebView reales en la fase nativa autorizada. **Ionic:** `md` e `ios`.

| Motor/plataforma      | Disponible y observado ahora                           | Regresión futura                                                        |
| --------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------- |
| Chromium 159.0.8154.6 | 32 combinaciones: 8 × 2 apps × 2 temas                 | Repetir después de corrección; no equiparar con Chrome estable          |
| Edge 158.0.4370.33    | 32 combinaciones más 4 complementarias                 | Doble ojo con escritura real, foco y UA reveal; políticas del navegador |
| Firefox               | No, ejecutable ausente                                 | Pendiente, sin atribuirle `-ms-reveal`                                  |
| WebKit Playwright     | No, ejecutable ausente                                 | Pendiente; no equivale a Safari/iOS real                                |
| Chrome estable        | No se localizó instalación en la comprobación estándar | Pendiente si entra en soporte objetivo                                  |
| Android/iOS nativos   | No ejecutados por alcance                              | Teclado/IME, touch, autofill, selección, WebView/WKWebView              |
| AdminWeb              | 0 campos implementados                                 | Incorporar su login cuando exista, sin crearlo para esta prueba         |

Para cada celda disponible, parametrizar en Playwright:

1. Entrada vacía/no vacía, teclado real `pressSequentially`, pegado/autofill, espacios y emoji de muestra sin credenciales reales.
2. Mostrar → escribir; ocultar → escribir; 10 alternancias; blur/refoco; borrar; flechas/Home/End/Backspace; selección colapsada y rango en medio/al final con dirección.
3. Mouse, touch, Tab/Shift+Tab, Space/Enter del toggle; comprobar un solo control visual/accesible y nombre español que cambie con su estado.
4. Comparar valor nativo, `TextField.value` y Signal Forms antes/después; foco/rango, dirty/touched/errors y contador de submits. Toggle no debe enviar ni reiniciar; blur real conserva semántica touched.
5. Validaciones cruzadas nueva/repetir, independencia de visibilidad entre campos, estado disabled/readonly, cierre de vista/reapertura y borrado tras submit previsto. La corrección no debe relajar reglas ni impedir saneamiento al salir.
6. Transporte interceptado por defecto; antes de una prueba de envío completar datos sintéticos válidos y comprobar payload exacto sin capturar secretos. No confundir esta prueba con aceptación del backend.

No se añadieron tests al repositorio. No se ejecutaron suite completa, lint/build de producción por no existir modificación funcional y para evitar prebuild/config persistente; sí se compiló en desarrollo el código de ambos clientes en el workspace temporal y se ejecutaron los recorridos descritos.

## Evidencias locales y muestras para Bloque D

Directorio ignorado, **no publicar**:

`FCMatch-Frontend/.local/reports/password-diagnosis-20261125-c-7e4c1f/`

- `results.json`: 64 observaciones con valor sintético, modelo, foco, selección, formstate y eventos acumulados por etapa.
- `summary.json`: conteos, cero submits y comparación de manifests.
- `supplement.json`: native reveal, blur sin toggle y selección no colapsada.
- `*-ua.json`: Shadow DOM user-agent de los inputs de login en Edge/Chromium.
- `*-typed.png`: capturas de login con muestra sintética, incluidos los dos ojos en Edge.
- `native-reveal-*.png`: texto visible mediante control nativo de Edge; solo datos inventados.
- **48 capturas `baseline-{web|mobile}-{dark|light}-{ruta}.png`**, sin modificaciones diagnósticas en el DOM de los campos: login, registro, recuperación, verificación, reset, cambio de contraseña/correo, editar perfil, perfil, ajustes, búsqueda y estado. El tema se aplica mediante la preferencia sintética `fcmatch-theme` antes del arranque, conservando el mecanismo real del cliente. `baseline-index.json` registra ruta solicitada/real, título y encabezado. Son muestras del cliente actual con datos sintéticos, no diseños nuevos; algunos estados (verificación sin token, listas vacías) son deliberadamente limitados.
- `view-*.png`: estados posteriores al diagnóstico; **no confundir con baseline**.
- `orchestrate.cjs`, `diagnose.cjs`, `supplement.cjs`, `capture.cjs`: scripts temporales reproducibles; `before.json`, `after.json`, logs de compilación y manifest de integridad.

Workspace original de diagnóstico: `C:/Users/DELL5401/AppData/Local/Temp/opencode/password-c-20261125/`. Para reproducir desde ese directorio: ejecutar `node orchestrate.cjs`, esperar disponibilidad de ambas URLs loopback, ejecutar `node diagnose.cjs` y `node supplement.cjs`; opcional `node capture.cjs`. Cerrar solo estos procesos mediante `http://127.0.0.1:43273/stop`. El orquestador no instala paquetes ni llama prestart. Comprobar puertos libres y conservar el aislamiento antes de repetir.

## Revalidación con Node 26.13.0

### Runtime aprobado y compilación aislada

Se repitió la compilación de desarrollo y todo el diagnóstico usando exclusivamente:

`C:/Users/DELL5401/Documents/Desarrollo_movil/fc_torneos/.tools/node-v26.13.0-win-x64/node.exe`

El ejecutable reportó `v26.13.0`, dentro de `>=26.13.0 <27`. No se usó el alias global `node`, no se ejecutó npm ni se instalaron paquetes. Los scripts nuevos incluyen `runtime-check.cjs`: abortan si `process.version` o `process.execPath` no corresponden al ejecutable aprobado. Los servidores hijos se lanzan con `process.execPath`, no mediante resolución de PATH.

| Proceso comprobado                      | PID               | Runtime registrado                    |
| --------------------------------------- | ----------------- | ------------------------------------- |
| Orquestador                             | 8000              | Node 26.13.0, ruta explícita aprobada |
| CLI/servidor Web hijo                   | 21232, padre 8000 | Node 26.13.0, misma ruta              |
| CLI/servidor móvil hijo                 | 23340, padre 8000 | Node 26.13.0, misma ruta              |
| Orquestador Playwright, matriz completa | 8036              | Node 26.13.0 + Playwright 1.65.1      |
| Orquestador Playwright, complementos    | 4016              | Node 26.13.0 + Playwright 1.65.1      |
| Orquestador Playwright, baseline        | 13816             | Node 26.13.0 + Playwright 1.65.1      |

Pruebas: `runtime/*.json` registran versión/ruta desde cada proceso; `process-proof.json` corrobora con Windows `ExecutablePath`, argumentos y relación padre/hijo del orquestador y servidores; los logs de ambos servidores comienzan con su fingerprint Node 26 y terminan la compilación correctamente. Playwright se usa como biblioteca local en los procesos Node 26 registrados, no mediante un daemon/CLI global. Los navegadores mantienen sus propios binarios: Chromium **159.0.8154.6**, Edge **158.0.4370.33**, sin actualizaciones entre ambas ejecuciones.

Se creó otro workspace temporal desde las mismas fuentes originales: **71/71 archivos `src` idénticos** respecto al snapshot Node 24 y a la copia Node 26, comprobados por SHA-256 antes y después. Angular core/forms **22.2.4**, CLI/build **22.2.7**, Ionic core/angular **9.0.11** y Playwright **1.65.1** permanecieron iguales en Web y móvil (`integrity-before.json`, `integrity-after.json`). No se reutilizó el directorio antiguo ni se sobrescribió ningún artefacto inicial.

Nuevos puertos libres al inicio: Web `127.0.0.1:43371`, móvil `127.0.0.1:43372`, cierre propio `127.0.0.1:43373`. Caché desactivada, salida temporal, sin prestart/prebuild ni cambios de configuración persistente. Se conservaron los perfiles efímeros, transporte sintético y bloqueo de destinos externos. Los tres puertos propios quedaron cerrados tras terminar; no se detuvieron servidores ajenos.

### Resultados comparables

| Comprobación                                                               |    Histórico Node 24 | Revalidación Node 26.13.0 |
| -------------------------------------------------------------------------- | -------------------: | ------------------------: |
| Combinaciones distintas de la matriz                                       |                   64 |  Las mismas 64, repetidas |
| Mostrar y escribir conserva el texto anterior                              |                64/64 |                     64/64 |
| Ocultar, reenfocar y escribir `Y` deja solamente `Y`                       |                64/64 |                     64/64 |
| Control DOM temporal `clearOnEdit=false` conserva muestra + `Z`            |                64/64 |                     64/64 |
| Submit por toggle/recorrido diagnóstico                                    |                    0 |                         0 |
| Complementos Edge: blur sin toggle borra al escribir `B`                   |                  4/4 |                       4/4 |
| Complementos Edge: reveal nativo + refoco conserva muestra al escribir `R` |                  4/4 |                       4/4 |
| Nodo nativo `password-reveal`                                              | Edge sí, Chromium no |                     Igual |
| Capturas baseline                                                          |                   48 |                 48 nuevas |

`comparison-node24-node26.json` compara por clave navegador/aplicación/tema/ruta/label. En las etapas `before`, `appendShown`, `appendHidden` y `clearDisabled` encontró **cero diferencias** en valor, modelo, selección, campos Signal Forms y contador de submits. Los cuatro complementos también coinciden excluyendo coordenadas del box model. El índice de las 48 vistas solicitadas/reales, títulos y encabezados es idéntico al histórico; no se afirma igualdad binaria de PNG ni se suman repeticiones como mayor cobertura.

**No hay discrepancias funcionales detectadas por el cambio de Node.** Se mantienen las causas confirmadas y los límites: Firefox/WebKit no disponibles, sin pruebas nativas ni aceptación del backend; no se demostró que el ojo nativo aislado borre. El cambio comprobado es el runtime de compilación/orquestación conforme a engines.

Hubo un intento prematuro de la matriz mientras los servidores aún compilaban: devolvió `ERR_CONNECTION_REFUSED`, sin ejecutar los casos. Se conserva como `results-premature-attempt.json` y `runtime/playwright-diagnose-premature-attempt.json`, **no se cuenta como resultado ni como caso**. La posterior ejecución completa produjo las 64 observaciones comparadas.

### Preservación y evidencias finales para Bloque D

Nuevo directorio ignorado, separado del histórico:

`FCMatch-Frontend/.local/reports/password-diagnosis-20261125-node26-b93d2a/`

Contiene los resultados nuevos, scripts con guard Node 26, registros `runtime/`, logs de compilación, `process-proof.json`, manifests de configuración y:

- `comparison-node24-node26.json`: comparación de resultados sin duplicar cobertura.
- `historical-before.json` / `historical-after.json`: SHA-256 de **306 archivos históricos** en el directorio temporal inicial y su carpeta de evidencias; **cero archivos añadidos, eliminados o con contenido modificado** en esos directorios.
- `integrity-after.json`: 71 fuentes comparadas, cero diferencias entre original/histórico/copia nueva y cero diferencias históricas. `before.json` / `after.json`: configuración pública, packages, locks y angular.json de los tres clientes sin variación.
- **48 nuevos `baseline-{web|mobile}-{dark|light}-{ruta}.png`** más `baseline-index.json`: conjunto completo, no se redujo a las 12 prioritarias. Incluye login, perfil y ajustes en ambas aplicaciones/temas. Son las capturas finales recomendadas para Bloque D y usan la preferencia de tema real antes del bootstrap, sin modificar controles ni estilos.

Nuevo temporal: `C:/Users/DELL5401/AppData/Local/Temp/opencode/password-c-node26-20261125-b93d2a/`. Para repetir, invocar **cada script** con la ruta explícita de Node 26 anterior; arrancar `orchestrate.cjs`, esperar a que ambos logs anuncien su URL local y ejecutar `diagnose.cjs`, `supplement.cjs`, `capture.cjs`, `compare.cjs`. Cerrar solamente mediante `http://127.0.0.1:43373/stop` y ejecutar `integrity.cjs after`. Conservar intactos ambos juegos de evidencias existentes; una repetición futura debe crear otro directorio.

Los timestamps de runtime/log usan UTC ISO y registran `2026-11-26T02:13–02:15Z`; se conserva el identificador de la tarea/informe del 25/11. No se guardó memoria persistente. El único archivo no ignorado editado por esta revalidación es este informe.
