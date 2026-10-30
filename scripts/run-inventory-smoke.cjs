const { mkdtempSync, unlinkSync, rmdirSync } = require('node:fs');
const { createRequire } = require('node:module');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');

const esbuild = createRequire(require.resolve('@angular-devkit/build-angular/package.json'))('esbuild');
const project = join(__dirname, '..');

async function main() {
  const temporary = mkdtempSync(join(project, '.inventory-smoke-'));
  const outfile = join(temporary, 'inventory-smoke.mjs');
  let built = false;
  try {
    await esbuild.build({
      entryPoints: [join(__dirname, 'inventory-smoke.ts')],
      outfile,
      bundle: true,
      packages: 'external',
      platform: 'node',
      format: 'esm',
    });
    built = true;
    await import(pathToFileURL(outfile).href);
  } finally {
    if (built) {
      unlinkSync(outfile);
    }
    rmdirSync(temporary);
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
