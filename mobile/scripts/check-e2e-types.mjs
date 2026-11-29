import { readFile, readdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

// Validation only: opt in to an existing Node declaration package. No installation,
// runtime application import, copied declarations, or implicit sibling-repo lookup.
const cwd = process.cwd();
const packagePath = process.argv[2] ?? process.env.FCMATCH_E2E_NODE_TYPES;
if (!packagePath) {
  console.error(
    'Indica la ruta de un @types/node ya instalado como argumento o FCMATCH_E2E_NODE_TYPES.',
  );
  process.exit(2);
}
const nodeTypes = resolve(cwd, packagePath);
const metadata = JSON.parse(await readFile(resolve(nodeTypes, 'package.json'), 'utf8'));
if (metadata.name !== '@types/node')
  throw new Error('Se requiere un paquete @types/node existente.');
const require = createRequire(resolve(cwd, 'package.json'));
const tsc = require.resolve('typescript/bin/tsc');
const tests = (await readdir(resolve(cwd, 'e2e')))
  .filter((file) => file.endsWith('.ts'))
  .map((file) => resolve(cwd, 'e2e', file));
const result = spawnSync(
  process.execPath,
  [
    tsc,
    '--ignoreConfig',
    '--noEmit',
    '--strict',
    '--skipLibCheck',
    '--target',
    'ES2022',
    '--module',
    'preserve',
    '--moduleResolution',
    'bundler',
    '--typeRoots',
    dirname(nodeTypes),
    '--types',
    'node',
    ...tests,
  ],
  { cwd, stdio: 'inherit' },
);
if (result.error) throw result.error;
console.info(
  `Tipos E2E: ${tests.length} archivos; Node ${metadata.version}; sin instalar dependencias.`,
);
process.exitCode = result.status ?? 1;
