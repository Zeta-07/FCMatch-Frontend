import { cp, mkdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// La implementación móvil aprobada (B1/B2) es la fuente canónica de la lógica y
// de las secciones reutilizables. Web conserva sus páginas contenedoras y su
// navegación, pero comparte estos archivos sin ediciones locales.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const check = process.argv.includes('--check');
const files = [
  'core/api/types.gen.ts',
  'core/matches/matches-api.ts',
  'core/notifications/notifications-api.ts',
  'core/notifications/notifications.ts',
  'core/proto/models.ts',
  'core/proto/selectors.ts',
  'core/proto/ui.ts',
  'core/sync/polling.ts',
  'core/tournaments/tournaments-api.ts',
  'core/tournaments/tournaments-store.ts',
  'shared/proto/avatar.ts',
  'shared/proto/brand-mark.ts',
  'shared/proto/confirm-dialog.ts',
  'shared/proto/emblem.ts',
  'shared/proto/expulsion-dialog.ts',
  'shared/proto/pager.ts',
  'shared/proto/removal-notice.ts',
  'shared/proto/status-pill.ts',
  'features/tournaments/v2/admin-section.ts',
  'features/tournaments/v2/bracket-section.ts',
  'features/tournaments/v2/bracket-tie.ts',
  'features/tournaments/v2/join-code-dialog.ts',
  'features/tournaments/v2/matches-section.ts',
  'features/tournaments/v2/players-section.ts',
  'features/tournaments/v2/standings-section.ts',
  'features/tournaments/v2/summary-section.ts',
  'features/tournaments/tournament-view-state.ts',
];
const styleFiles = ['prototype.scss', 'integrated-spectator.scss'];

for (const file of files) {
  const source = resolve(root, 'mobile/src/app', file);
  const destination = resolve(root, 'web/src/app', file);
  if (check) {
    if (!(await readFile(source)).equals(await readFile(destination)))
      throw new Error(`Torneos desincronizados: ${file}`);
  } else {
    await mkdir(dirname(destination), { recursive: true });
    await cp(source, destination);
  }
}

for (const file of styleFiles) {
  const source = resolve(root, 'mobile/src/styles', file);
  const destination = resolve(root, 'web/src/styles', file);
  if (check) {
    if (!(await readFile(source)).equals(await readFile(destination)))
      throw new Error(`Estilos de torneos desincronizados: ${file}`);
  } else {
    await mkdir(dirname(destination), { recursive: true });
    await cp(source, destination);
  }
}

// La aceptación real v2 es única y se distribuye sin ediciones locales. Las
// suites heredadas (*.legacy.ts / tournaments-real.spec.ts) no se ejecutan.
const acceptance = 'tournaments-v2-real.spec.ts';
for (const app of ['web', 'mobile']) {
  const source = resolve(root, 'client-tooling', acceptance);
  const destination = resolve(root, app, 'e2e', acceptance);
  if (check) {
    if (!(await readFile(source)).equals(await readFile(destination)))
      throw new Error('Pruebas reales de torneos v2 desincronizadas.');
  } else await cp(source, destination);
}

for (const app of ['web', 'mobile']) {
  for (const file of [
    'r1-tournament-checks.ts',
    'r1-removal-checks.ts',
    'r3-match-filter-checks.ts',
    'r4-lazy-ui-checks.ts',
  ]) {
    const source = resolve(root, 'client-tooling', file);
    const destination = resolve(root, app, 'e2e', file);
    if (check) {
      if (!(await readFile(source)).equals(await readFile(destination)))
        throw new Error('Pruebas R1 desincronizadas.');
    } else await cp(source, destination);
  }
}

console.info(
  `${check ? 'Verificados' : 'Distribuidos'} ${files.length} módulos y ${styleFiles.length} estilos de torneos desde móvil hacia Web, y ${acceptance} en Web y móvil. Las páginas contenedoras y la navegación de cada cliente siguen independientes.`,
);
