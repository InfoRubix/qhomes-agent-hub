// Joins the feature files in src/engine/ (in number order) into public/engine.js.
// The files share one scope, exactly like the old single <script> in index.html,
// so a function in one file can use a function from any other file.
// Run with --watch to rebuild whenever a file changes.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(root, 'src/engine');
const OUT = path.join(root, 'public/engine.js');
const VER = path.join(root, 'src/engine-version.js');

export function joinEngine() {
  const files = fs.readdirSync(SRC).filter((f) => /^\d\d-.*\.js$/.test(f)).sort();
  return { files, code: files.map((f) => fs.readFileSync(path.join(SRC, f), 'utf8')).join('') };
}

function build() {
  const { files, code } = joinEngine();
  // Stop with a clear message if a file has a typo, instead of a blank page later.
  new vm.Script(code, { filename: 'engine.js' });
  fs.writeFileSync(OUT, code);
  // A short fingerprint, so browsers fetch the new engine.js after each change.
  const v = crypto.createHash('sha1').update(code).digest('hex').slice(0, 10);
  const line = `// Made by scripts/build-engine.mjs. Do not edit.\nexport const ENGINE_VERSION = '${v}';\n`;
  if (!fs.existsSync(VER) || fs.readFileSync(VER, 'utf8') !== line) fs.writeFileSync(VER, line);
  console.log(`engine: joined ${files.length} files into public/engine.js (${v})`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  try { build(); } catch (e) { console.error('engine: ' + e.message); process.exit(1); }
  if (process.argv.includes('--watch')) {
    let t;
    fs.watch(SRC, () => {
      clearTimeout(t);
      t = setTimeout(() => { try { build(); } catch (e) { console.error('engine: ' + e.message); } }, 100);
    });
    console.log('engine: watching src/engine for changes');
  }
}
