import { spawn } from 'node:child_process';
import path from 'node:path';
import { createServer } from 'vite';
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const outDir = path.resolve('dist-electron');
fs.mkdirSync(outDir, { recursive: true });

const sqlWasmSrc = path.join(path.dirname(require.resolve('sql.js')), 'sql-wasm.wasm');
fs.copyFileSync(sqlWasmSrc, path.join(outDir, 'sql-wasm.wasm'));

const sharedConfig = {
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  external: ['electron'],
  sourcemap: true,
};

await esbuild.build({
  ...sharedConfig,
  entryPoints: ['electron/main.ts'],
  outfile: 'dist-electron/main.cjs',
});
await esbuild.build({
  ...sharedConfig,
  entryPoints: ['electron/preload.ts'],
  outfile: 'dist-electron/preload.cjs',
});

const server = await createServer({
  configFile: path.resolve('vite.config.ts'),
});
await server.listen();
const devUrl = `http://localhost:${server.config.server.port}`;

const electronExe = require('electron');
const devEnv = { ...process.env, VITE_DEV_SERVER_URL: devUrl };
delete devEnv.ELECTRON_RUN_AS_NODE;

const child = spawn(electronExe, ['.'], {
  stdio: 'inherit',
  env: devEnv,
});

child.on('exit', async (code) => {
  await server.close();
  process.exit(code ?? 0);
});
