// Builds the deployable tree in dist/: the Python sources and assets, the
// service declaration and launcher, and the Python dependencies installed into
// dist/python-libs so the build output is self-contained.
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const pythonLibs = path.join(dist, 'python-libs');

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

// 1. Python sources, assets and helper scripts the app reads at run time.
for (const file of ['app.py', 'config.py', 'config_store.py', '__init__.py']) {
  if (existsSync(path.join(root, file))) cpSync(path.join(root, file), path.join(dist, file));
}
for (const dir of ['extractors', 'routes', 'services', 'utils', 'static', 'templates', 'scripts']) {
  cpSync(path.join(root, dir), path.join(dist, dir), { recursive: true });
}

// 2. Composer service declaration and launcher, by their .mjs names so the
//    launcher's relative import resolves inside the build output.
cpSync(path.join(root, 'service.mjs'), path.join(dist, 'service.mjs'));
cpSync(path.join(root, 'scripts', 'launcher.mjs'), path.join(dist, 'launcher.mjs'));

// 3. Python dependencies. pip is bootstrapped on the fly when the interpreter
//    has none (Debian images ship without it).
const pipEnv = { ...process.env };
const tmp = mkdtempSync(path.join(os.tmpdir(), 'easyproxy-build-'));
const probe = spawnSync('python3', ['-m', 'pip', '--version'], { env: pipEnv });
if (probe.status !== 0) {
  const getPip = path.join(tmp, 'get-pip.py');
  const url = 'https://bootstrap.pypa.io/get-pip.py';
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Downloading ${url} failed: ${res.status}`);
  writeFileSync(getPip, Buffer.from(await res.arrayBuffer()));
  const pipTools = path.join(tmp, 'pip-tools');
  execFileSync('python3', [getPip, '--target', pipTools], { stdio: 'inherit' });
  pipEnv.PYTHONPATH = pipTools;
}
execFileSync(
  'python3',
  ['-m', 'pip', 'install', '--quiet', '--no-compile', '--target', pythonLibs,
   '--requirement', path.join(root, 'requirements.txt')],
  { env: pipEnv, stdio: 'inherit' },
);
rmSync(tmp, { recursive: true, force: true });

// The packager refuses symlinked build trees.
function assertNoSymlinks(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) throw new Error(`Symlink in build output: ${path.join(dir, entry.name)}`);
    if (entry.isDirectory()) assertNoSymlinks(path.join(dir, entry.name));
  }
}
assertNoSymlinks(dist);

console.log('Build output ready:', dist);
