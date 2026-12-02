// Abre o app pelo Electron do projeto. Remove ELECTRON_RUN_AS_NODE, que o VS Code (e outros
// apps feitos em Electron) deixam no ambiente e que faz o Electron rodar como Node puro.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import electron from 'electron';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

const filho = spawn(electron, ['.', ...process.argv.slice(2)], { cwd: raiz, env, stdio: 'inherit' });
filho.on('exit', (codigo) => process.exit(codigo ?? 0));
