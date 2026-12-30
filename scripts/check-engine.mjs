// "npm run check": makes sure every engine file is valid JavaScript.
import vm from 'node:vm';
import { joinEngine } from './build-engine.mjs';

const { files, code } = joinEngine();
try {
  new vm.Script(code, { filename: 'engine.js' });
  console.log(`OK: ${files.length} engine files, no syntax errors`);
} catch (e) {
  console.error('Syntax error: ' + e.message);
  process.exit(1);
}
