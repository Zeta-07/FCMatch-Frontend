import { cp, mkdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const check = process.argv.includes('--check');
const files = [
  'core/tournaments/tournaments-api.ts',
  'core/matches/matches-api.ts',
  'features/tournaments/tournament-page-base.ts',
  'features/tournaments/tournament-labels.ts',
  'features/tournaments/competition-labels.ts',
  'features/tournaments/tournaments-page.scss',
  'features/tournaments/competition.scss',
  'features/tournaments/bracket.scss',
  'features/tournaments/bracket-board.ts',
  'features/tournaments/tournaments-page.ts',
  'features/tournaments/tournament-form-page.ts',
  'features/tournaments/tournament-page.ts',
  'features/tournaments/match-page.ts',
  'features/tournaments/join-tournament-page.ts',
];
for (const file of process.argv.includes('--tests-only') ? [] : files) {
  const source = resolve(root, 'web/src/app', file);
  const destination = resolve(root, 'mobile/src/app', file);
  if (check) {
    if (!(await readFile(source)).equals(await readFile(destination)))
      throw new Error(`Torneos desincronizados: ${file}`);
  } else {
    await mkdir(dirname(destination), { recursive: true });
    await cp(source, destination);
  }
}
for (const app of ['web']) {
  for (const file of ['tournaments.spec.ts', 'tournaments-real.spec.ts', 'competition.spec.ts']) {
    const source = resolve(root, 'client-tooling', file);
    const destination = resolve(root, app, 'e2e', file);
    if (check) {
      if (!(await readFile(source)).equals(await readFile(destination)))
        throw new Error(`Pruebas de torneos desincronizadas: ${app}/${file}`);
    } else {
      await mkdir(dirname(destination), { recursive: true });
      await cp(source, destination);
    }
  }
}
if (check) {
  const web = await readFile(resolve(root, 'web/src/app/core/api/types.gen.ts'));
  const mobile = await readFile(resolve(root, 'mobile/src/app/core/api/types.gen.ts'));
  if (!web.equals(mobile)) throw new Error('Los modelos generados Web/móvil difieren.');
}
console.info(
  `${check ? 'Verificados' : 'Distribuidos'} ${process.argv.includes('--tests-only') ? 'los tests' : 'las fuentes'} de torneos Web y los tests compartidos de Web; móvil conserva su suite integrada.`,
);
