// "npm run dev": keeps public/engine.js up to date and starts the Next.js dev server.
import { spawn } from 'node:child_process';

const run = (args) => spawn(process.execPath, args, { stdio: 'inherit' });
const engine = run(['scripts/build-engine.mjs', '--watch']);
const next = run(['node_modules/next/dist/bin/next', 'dev', ...process.argv.slice(2)]);
const stop = () => { engine.kill(); next.kill(); process.exit(); };
process.on('SIGINT', stop);
next.on('exit', stop);
