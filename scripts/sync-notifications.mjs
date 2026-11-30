import { cp, mkdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Versioned copies, not imports between independent applications.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const check = process.argv.includes('--check');
const files = [
  'core/notifications/notifications-api.ts',
  'core/notifications/notifications.ts',
  'features/notifications/notifications-page.ts',
  'features/notifications/notifications-page.scss',
];
for (const file of files) {
  const source = resolve(root, 'web/src/app', file);
  const destination = resolve(root, 'mobile/src/app', file);
  if (check) {
    if (!(await readFile(source)).equals(await readFile(destination)))
      throw new Error(`Notificaciones desincronizadas: ${file}`);
  } else {
    await mkdir(dirname(destination), { recursive: true });
    await cp(source, destination);
  }
}
for (const app of ['web', 'mobile']) {
  for (const name of [
    'notifications.spec.ts',
    'notifications-real.spec.ts',
    'notifications-accessibility.spec.ts',
  ]) {
    const source = resolve(root, 'client-tooling', name);
    const destination = resolve(root, app, 'e2e', name);
    if (check) {
      if (!(await readFile(source)).equals(await readFile(destination)))
        throw new Error('Pruebas de notificaciones desincronizadas.');
    } else await cp(source, destination);
  }
}
console.info(`${check ? 'Verificadas' : 'Distribuidas'} las fuentes de notificaciones Web/móvil.`);
