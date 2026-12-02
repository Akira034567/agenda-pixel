// Mostra a cena sorteada para N dias seguidos (padrao: 30 a partir de hoje) e confere que o
// mesmo dia sorteia sempre a mesma coisa. Uso: node scripts/sorteio-dias.mjs [dias] [AAAA-MM-DD]
import { sortearDia, escolher } from '../renderer/scene/sorteio.js';

// mesma ordem de renderer/scene/templates/index.js
const IDS = ['paisagem', 'xadrez', 'quarto-lofi', 'cabana-neve', 'cerejeiras', 'fundo-do-mar', 'acampamento', 'trem', 'cidade-chuva', 'praia'];
const BIOMAS = ['campo', 'floresta', 'lago'];
const ACABAMENTOS = ['madeira', 'marmore', 'jade'];
const PARES = ['marfim × ébano', 'marfim × rubi', 'prata × ouro'];

const dias = Number(process.argv[2] ?? 30);
const inicio = process.argv[3] ? new Date(`${process.argv[3]}T12:00:00`) : new Date();
const chave = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const contagem = {};
for (let i = 0; i < dias; i++) {
  const d = new Date(inicio);
  d.setDate(d.getDate() + i);
  const k = chave(d);
  const a = sortearDia(k, IDS);
  const b = sortearDia(k, IDS);
  if (a.id !== b.id || a.rng() !== b.rng()) throw new Error(`sorteio nao e' deterministico em ${k}`);
  const { id, rng } = sortearDia(k, IDS);
  let variacao = '';
  if (id === 'paisagem') variacao = ` (${escolher(rng, BIOMAS)})`;
  if (id === 'xadrez') variacao = ` (${escolher(rng, ACABAMENTOS)}, ${escolher(rng, PARES)})`;
  const rotulo = `${id}${variacao}`;
  contagem[rotulo] = (contagem[rotulo] ?? 0) + 1;
  console.log(`${k}  ${rotulo}`);
}
console.log('\nresumo:');
for (const [r, n] of Object.entries(contagem).sort()) console.log(`  ${String(n).padStart(2)}  ${r}`);
