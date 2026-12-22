// Copies the single-threaded "lite" Stockfish build from node_modules into
// public/engine/ so Vite serves it at engine/stockfish.js (+ .wasm), along with its license.
import { copyFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkgDir = join(root, 'node_modules', 'stockfish');

function findAll(dir, test, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) findAll(full, test, out);
    else if (test(name)) out.push(full);
  }
  return out;
}

const matches = findAll(pkgDir, (n) => /-lite-single\.js$/.test(n));
if (matches.length !== 1) {
  console.error(`copy-engine: expected exactly one *-lite-single.js in ${pkgDir}, found ${matches.length}:`, matches);
  process.exit(1);
}
const js = matches[0];
const wasm = js.replace(/\.js$/, '.wasm');
const outDir = join(root, 'public', 'engine');
mkdirSync(outDir, { recursive: true });
copyFileSync(js, join(outDir, 'stockfish.js'));
copyFileSync(wasm, join(outDir, 'stockfish.wasm'));
copyFileSync(join(pkgDir, 'Copying.txt'), join(outDir, 'COPYING.txt'));
console.log(`copy-engine: copied ${js} (+ .wasm) to public/engine/`);
