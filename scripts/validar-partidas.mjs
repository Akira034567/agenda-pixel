// Confere que toda partida de renderer/scene/templates/games.js e' legal do primeiro ao ultimo
// lance e termina em mate. Sai com codigo 1 se alguma falhar.
import { Chess } from 'chess.js';
import { PARTIDAS } from '../renderer/scene/templates/games.js';

let falhas = 0;
for (const p of PARTIDAS) {
  const jogo = new Chess();
  try {
    jogo.loadPgn(p.pgn.replace(/\s+/g, ' ').trim());
    const lances = jogo.history({ verbose: true });
    const flags = new Set(lances.flatMap((l) => l.flags.split('')));
    const mate = jogo.isCheckmate();
    console.log(`${mate ? 'OK   ' : 'SEM MATE'} ${p.id.padEnd(12)} ${String(lances.length).padStart(3)} lances  flags: ${[...flags].sort().join('')}`);
    if (!mate) falhas++;
  } catch (e) {
    falhas++;
    console.log(`FALHA ${p.id}: ${e.message}`);
  }
}
process.exit(falhas ? 1 : 0);
