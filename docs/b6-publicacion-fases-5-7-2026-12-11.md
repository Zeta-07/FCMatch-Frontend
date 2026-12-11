# Publicación y cierre técnico de las fases 5, 6 y 7 — B6 (11/12/2026)

## Autorización y alcance

El propietario autorizó B6 para publicar y cerrar técnicamente las fases 5, 6 y
7 en Web Cliente y app móvil. No se añadieron funcionalidades ni rediseños; solo
se corrigieron problemas de publicación y CI. No se inició staging ni B7.

## Publicación

- Rama: `feature/fase-7-integracion-movil`.
- Pull Request: https://github.com/Zeta-07/FCMatch-Frontend/pull/13.
- Desarrollo fusionado: `b382583` (`Merge pull request #13`).
- Incluye las correcciones aprobadas posteriores a B5: acceso «Unirse por
  código» (`12bd546`), participación del organizador como jugador (`d49d8bc`) y
  el ajuste de tipos E2E del cupo sintético.
- Asignado a `Zeta-07`; GitHub no permite solicitar revisión al autor.

## CI y aceptación real

- PR: matriz `clients (web)` y `clients (mobile)` **verde**, incluido lint,
  formato, build, Playwright, sincronización y `npm audit` (runs 48858175928 y
  48858165271).
- develop: `Calidad de los clientes` **verde** sobre `b382583`
  (run 48859398857).
- Aceptación real v2 en GitHub Actions con la referencia publicada del Backend
  `a8dece128f579f53fcb83e4bcf56ad391ccdc032`
  (run 48858174768): `clients (web)`, `clients (mobile)`,
  `tournaments-real (web)` y `tournaments-real (mobile)` **verdes**.

## Evidencias reutilizadas

- B5: Web 202 Playwright, móvil 195, builds, lint, formato y auditoría verdes.
- Posteriores focalizadas: identidad real 4/4 Web y 4/4 móvil; torneos v2 real
  1/1 y 1/1; unirse por código 3/3 y 3/3; participación del organizador 1/1 y
  1/1.
- No se repitió la regresión completa; el CI validó la integración publicada.

## Dependencias y secretos

- `css-what` actualizado a 8.1.0 en ambos lockfiles para corregir la
  vulnerabilidad moderada detectada antes de publicar.
- `npm audit --audit-level=low`: **0 vulnerabilidades**.
- Sin secretos versionados; solo `.env.example`.
- Bases personales y demo preservadas; las pruebas usaron entornos aislados.

## Promoción a main

Se promueve el mismo árbol validado de `develop`. El CI de `main` se verifica
tras la fusión y se registra en el informe final de B6 y en Engram.

## Pendientes conocidos

- Despliegue en staging: no iniciado.
- Suites F4: conservadas como `*.legacy.ts`, no ejecutadas.
- Identidad y notificaciones reales siguen siendo opt-in local; torneos v2 es
  opt-in en CI.
