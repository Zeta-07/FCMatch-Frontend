import { cp, readFile, readdir, mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const check = args.includes('--check');
const targetIndex = args.indexOf('--target');
const targets =
  targetIndex >= 0
    ? [resolve(args[targetIndex + 1])]
    : [resolve(root, 'web'), resolve(root, 'mobile')];
const requiredFontDependencies = [
  '@fontsource-variable/manrope',
  '@fontsource/barlow-condensed',
];
const requiredFontStyles = [
  'node_modules/@fontsource-variable/manrope/wght.css',
  'node_modules/@fontsource/barlow-condensed/latin-500.css',
  'node_modules/@fontsource/barlow-condensed/latin-600.css',
  'node_modules/@fontsource/barlow-condensed/latin-700.css',
  'node_modules/@fontsource/barlow-condensed/latin-800.css',
  'node_modules/@fontsource/barlow-condensed/latin-700-italic.css',
];
const mappings = [
  ['web/public/assets/branding/Logo.png', 'public/assets/branding/Logo.png'],
  [
    'web/public/assets/branding/Logo-modo-oscuro.png',
    'public/assets/branding/Logo-modo-oscuro.png',
  ],
  ['web/src/styles/themes.scss', 'src/styles/themes.scss'],
  ['web/src/styles/responsive.scss', 'src/styles/responsive.scss'],
  ['design-system/styles/arena.scss', 'src/styles/arena.scss'],
  ['client-tooling/eslint.config.mjs', 'eslint.config.mjs'],
  ['client-tooling/stylelint.config.mjs', 'stylelint.config.mjs'],
  ['client-tooling/check-colors.mjs', 'scripts/check-colors.mjs'],
  ['client-tooling/check-e2e-types.mjs', 'scripts/check-e2e-types.mjs'],
  ['client-tooling/configure-env.mjs', 'scripts/configure-env.mjs'],
  ['client-tooling/playwright.config.ts', 'playwright.config.ts'],
  ['client-tooling/infrastructure.spec.ts', 'e2e/infrastructure.spec.ts'],
  ['client-tooling/api-base-url.ts', 'src/app/core/api/api-base-url.ts'],
  ['client-tooling/theme-init.js', 'public/theme-init.js'],
];
for (const name of await readdir(resolve(root, 'design-system/components'))) {
  mappings.push([`design-system/components/${name}`, `src/app/shared/design/${name}`]);
}
for (const target of targets) {
  const isFrontend =
    targets.length > 1 || target === resolve(root, 'web') || target === resolve(root, 'mobile');
  for (const [source, destination] of [
    ...mappings,
    ...(!isFrontend ? [['DESIGN.md', 'DESIGN.md']] : []),
    [isFrontend ? 'client-tooling/identity-main.ts' : 'client-tooling/main.ts', 'src/main.ts'],
  ]) {
    const from = resolve(root, source);
    const to = resolve(target, destination);
    if (check) {
      if (!(await readFile(from)).equals(await readFile(to)))
        throw new Error(`Diseño desincronizado: ${to}`);
    } else {
      await mkdir(dirname(to), { recursive: true });
      if (from !== to) await cp(from, to);
    }
  }
  const manifest = JSON.parse(await readFile(resolve(target, 'package.json'), 'utf8'));
  for (const dependency of requiredFontDependencies)
    if (!manifest.dependencies?.[dependency])
      throw new Error(`Fuente tipográfica ausente en ${target}: ${dependency}`);
  const angular = await readFile(resolve(target, 'angular.json'), 'utf8');
  for (const style of requiredFontStyles)
    if (!angular.includes(style))
      throw new Error(`Estilo tipográfico ausente en ${target}: ${style}`);
  const fingerprint = createHash('sha256')
    .update(await readFile(resolve(root, 'web/src/styles/themes.scss')))
    .digest('hex');
  console.info(`${check ? 'Verificado' : 'Sincronizado'}: ${target}; tema SHA256 ${fingerprint}`);
}
