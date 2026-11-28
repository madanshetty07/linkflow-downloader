import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const outDir = path.resolve('dist-electron');
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

// Copy sql.js WASM file next to the built electron bundle so sql.js finds it reliably in dev & production
const sqlWasmSrc = path.join(path.dirname(require.resolve('sql.js')), 'sql-wasm.wasm');
fs.copyFileSync(sqlWasmSrc, path.join(outDir, 'sql-wasm.wasm'));

const sharedConfig = {
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  external: ['electron'],
  sourcemap: false,
  logLevel: 'info',
};

await Promise.all([
  esbuild.build({
    ...sharedConfig,
    entryPoints: ['electron/main.ts'],
    outfile: 'dist-electron/main.cjs',
  }),
  esbuild.build({
    ...sharedConfig,
    entryPoints: ['electron/preload.ts'],
    outfile: 'dist-electron/preload.cjs',
  }),
]);
