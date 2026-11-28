// Composer service launcher: the built entry the platform boots. It reads the
// reserved port from the service declaration and starts the Python aiohttp app
// on it, bound to every interface by app.py's web.run_app(host='0.0.0.0').
import { spawn } from 'node:child_process';
import { accessSync, constants, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Staged by the deploy because the launcher imports them; the extractor
// helpers under scripts/*.mjs resolve them from the shipped node_modules.
import 'undici';
import 'happy-dom';

import service from './service.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const port = service.port();

// The Python runtime resolves its dependencies from dist/python-libs and the
// app from the build output itself.
const env = {
  ...process.env,
  PORT: String(port),
  PYTHONPATH: path.join(here, 'python-libs'),
  PYTHONUNBUFFERED: '1',
};

// Persistent state (config.json, recordings) goes to /data when it is
// writable, as in Docker; otherwise to a writable directory in the build
// output so the app can still store its runtime config.
let dataDir = '/data';
try {
  accessSync('/data', constants.W_OK);
} catch {
  dataDir = path.join(here, '.easyproxy-data');
}
mkdirSync(dataDir, { recursive: true });
env.CONFIG_DIR = dataDir;

const child = spawn('python3', ['app.py'], {
  cwd: here,
  env,
  stdio: 'inherit',
});

child.on('error', (err) => {
  console.error('Failed to start python3:', err);
  process.exit(1);
});
child.on('exit', (code, signal) => {
  process.exit(code ?? (signal ? 1 : 0));
});

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => child.kill(signal));
}
