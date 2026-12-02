// Arte estatica do QUARTO LO-FI: paletas, geometria, parede, janela, cortinas, estante com
// livros, escrivaninha, piso e os objetos da mesa, mais os sprites do gato e das plantas.
// Tudo e' pintado uma vez em canvas; o template (quarto-lofi.js) so' anima por cima.
import { sprite, pintarPixels, novoCanvas } from '../sprites.js';
import { limiar, clarear, escurecer } from '../cor.js';
import { entre, inteiro, escolher } from '../sorteio.js';

// escolhe entre tons vizinhos com pontilhado: v em [0, 1] percorre a lista
export function tom(v, x, y, tons) {
  const f = Math.max(0, Math.min(0.9999, v)) * (tons.length - 1);
  const lo = Math.floor(f);
  return f - lo > limiar(x, y) ? tons[lo + 1] : tons[lo];
}

// como tom(), mas com transicao pontilhada estreita: faixas chapadas e so' a borda pontilhada
export function tomFaixa(v, x, y, tons, faixa = 0.3) {
  const f = Math.max(0, Math.min(0.9999, v)) * (tons.length - 1);
  const lo = Math.floor(f);
  const fr = (f - lo - (0.5 - faixa / 2)) / faixa;
  return fr > limiar(x, y) ? tons[Math.min(tons.length - 1, lo + 1)] : tons[lo];
}

// ------------------------------------------------------------------ paletas

export const PAREDES = [
  { id: 'salvia', tons: ['#b9c6a6', '#a4b493', '#8fa07f', '#788a6c', '#62725a'], cortina: ['#f4ead2', '#e0d2b2', '#c4b391', '#a49272'], tapete: ['#c98a6a', '#efe0c4', '#8a6a8e'] },
  { id: 'rosa', tons: ['#e2bcb0', '#cfa69b', '#ba9087', '#a07a74', '#86645f'], cortina: ['#f4ecdc', '#e0d4ba', '#c4b498', '#a49478'], tapete: ['#7f9a8a', '#f0e4cc', '#c4706a'] },
  { id: 'azul', tons: ['#a8b8cc', '#93a4bb', '#7e8fa6', '#69798f', '#556278'], cortina: ['#f2d89c', '#dcbd7c', '#bc9d5e', '#987c44'], tapete: ['#d88a5a', '#efe2c6', '#5a6a8e'] },
  { id: 'terracota', tons: ['#dba488', '#c88e72', '#b07860', '#94634e', '#7a5040'], cortina: ['#f2e8d2', '#dccdae', '#bfad8c', '#9e8c6c'], tapete: ['#6f8a74', '#f0e2c4', '#3f5a6a'] },
  { id: 'creme', tons: ['#ebdcbe', '#d9c8a8', '#c3b190', '#a99778', '#8e7d62'], cortina: ['#97b4a0', '#7f9c88', '#668470', '#506a5a'], tapete: ['#b8604c', '#f2e6cc', '#4f6a7e'] },
  { id: 'lavanda', tons: ['#c0b4d4', '#ab9fc2', '#968aad', '#807496', '#6a5f7e'], cortina: ['#f4e8d6', '#dfd0b8', '#c2b096', '#a28f76'], tapete: ['#d8a24a', '#f0e4cc', '#7a5a8a'] },
];

const MADEIRA = ['#d6a774', '#bb8a5c', '#9c6e46', '#7c5434', '#5c3c26', '#40291a'];
const PISO = ['#a8774f', '#916441', '#7a5235', '#62412a', '#4a3020'];
const MOLDURA = ['#fbf6ec', '#e6ddcc', '#c6baa4', '#9a8e7a', '#6e6456'];
const METAL = ['#5a5462', '#3e3846', '#2a2530'];
export const LIVROS = ['#c8604c', '#e0a84a', '#5f86ad', '#6f9c6c', '#ead9b8', '#94608e', '#3f6273', '#c07a4e', '#d88c8c', '#8a9a52', '#e6c27a', '#4e4a6e'];
export const FOLHAS = ['#a6d47c', '#7fb85e', '#5e9a4a', '#447a3c', '#30582c'];
const VASOS = [
  ['#e0906a', '#c4704c', '#9c5438'], // terracota
  ['#f2efe8', '#d6d0c4', '#aaa294'], // ceramica branca
  ['#6f9aa8', '#557e8c', '#3e606c'], // esmaltado azul
  ['#e8c46a', '#c9a04a', '#9c7a34'], // mostarda
];
export const LUMINARIAS = ['#e8b84a', '#4f9a8e', '#e9e2d4', '#c8584a', '#5a6aa8'];
export const CANECAS = ['#f2ece0', '#e0805a', '#6a9ac0', '#e8c060', '#7aa070', '#c48ab0'];

export const GATOS = [
  { id: 'laranja', l: '#f6bd82', b: '#e8975a', s: '#c0703e', r: '#c8763e', m: '#fbefe0', f: '#fbefe0', w: '#fbefe0', p: '#f2a0a0', e: '#4a2418', o: '#b8d050', c: '#4a2a1c' },
  { id: 'preto', l: '#5a546a', b: '#3e3a50', s: '#2c283a', r: '#3e3a50', m: '#4a4660', f: '#3e3a50', w: '#3e3a50', p: '#b87a8a', e: '#151220', o: '#e8d050', c: '#16121e' },
  { id: 'cinza', l: '#c4c4ce', b: '#a2a2b0', s: '#80808f', r: '#86869a', m: '#f4f4f6', f: '#f4f4f6', w: '#f4f4f6', p: '#eea2ac', e: '#3a3846', o: '#a8d070', c: '#3a3846' },
  { id: 'siames', l: '#f6eedc', b: '#eadcc2', s: '#cab696', r: '#eadcc2', m: '#6a4a3a', f: '#6a4a3a', w: '#6a4a3a', k: '#6a4a3a', p: '#c88a84', e: '#2e2018', o: '#78b0e8', c: '#4a3428' },
  { id: 'frajola', l: '#56525e', b: '#423e4a', s: '#302c38', r: '#423e4a', m: '#f6f4f0', f: '#f6f4f0', w: '#f6f4f0', p: '#eea2ac', e: '#18161e', o: '#c8d860', c: '#16141c' },
  { id: 'tricolor', l: '#f8f2e8', b: '#eee6d8', s: '#cfc4b2', r: '#e08a44', m: '#f8f2e8', f: '#f8f2e8', w: '#f8f2e8', k: '#3e3640', p: '#eea2ac', e: '#3a2a24', o: '#c8b050', c: '#3a2c26' },
];

// ------------------------------------------------------------------ geometria

export function geometria(W, H) {
  const topo = 15; // faixa escura do topo cobre isso
  const pisoY = H - Math.max(9, Math.round(H * 0.088));
  const jan = { x0: Math.round(W * 0.3), x1: Math.round(W * 0.7), y0: topo + 5, y1: Math.round(H * 0.57) };
  const vidro = { x0: jan.x0 + 3, y0: jan.y0 + 3, x1: jan.x1 - 3, y1: jan.y1 - 2 };
  const meioX = Math.round((vidro.x0 + vidro.x1) / 2) - 1;
  const travessaY = vidro.y0 + Math.round((vidro.y1 - vidro.y0) * 0.4);
  const vidracas = [
    { x0: vidro.x0, y0: vidro.y0, x1: meioX, y1: travessaY },
    { x0: meioX + 2, y0: vidro.y0, x1: vidro.x1, y1: travessaY },
    { x0: vidro.x0, y0: travessaY + 2, x1: meioX, y1: vidro.y1 },
    { x0: meioX + 2, y0: travessaY + 2, x1: vidro.x1, y1: vidro.y1 },
  ];
  const parapeito = { x0: jan.x0 - 4, x1: jan.x1 + 4, y: jan.y1 };
  const mesaY = Math.round(H * 0.735);
  const mesa = { x0: Math.round(W * 0.245), x1: W - 3, y: mesaY, frente: mesaY + 5, base: mesaY + 10 };
  const estante = { x0: 2, x1: Math.max(30, Math.round(W * 0.2)), y0: topo + 7, y1: pisoY };
  return { W, H, topo, pisoY, jan, vidro, meioX, travessaY, vidracas, parapeito, mesa, estante };
}

export function dentroVidro(G, x, y) {
  const v = G.vidro;
  return x >= v.x0 && x < v.x1 && y >= v.y0 && y < v.y1;
}

// ------------------------------------------------------------------ helpers de pintura

function ret(ctx, x, y, w, h, cor) {
  ctx.fillStyle = cor;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

function px(ctx, x, y, cor) {
  ctx.fillStyle = cor;
  ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
}

function linha(ctx, x0, y0, x1, y1, cor) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  ctx.fillStyle = cor;
  for (;;) {
    ctx.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}
export { linha };

// ------------------------------------------------------------------ parede, janela, cortinas

function pintarParede(G, P) {
  const { W, H, jan, mesa, estante } = G;
  return pintarPixels(W, H, (x, y) => {
    if (dentroVidro(G, x, y)) return null;
    const cx = (x - W * 0.5) / (W * 0.5);
    let v = 0.3 + 0.2 * cx * cx + 0.22 * Math.max(0, 1 - (y - G.topo) / (H * 0.28));
    // luz da janela clareia a parede em volta dela
    const djx = Math.max(0, jan.x0 - x, x - jan.x1) / 30;
    const djy = Math.max(0, jan.y0 - y, y - jan.y1) / 30;
    v -= 0.1 * Math.max(0, 1 - Math.hypot(djx, djy));
    if (P.padrao === 'listras' && (x % 9 === 0)) v += 0.1;
    if (P.padrao === 'poa' && x % 8 === 3 && (y + (Math.floor(x / 8) % 2) * 4) % 8 === 2) v += 0.22;
    // sombras de contato
    if (y >= G.parapeito.y + 4 && y < G.parapeito.y + 7 && x >= G.parapeito.x0 && x < G.parapeito.x1) v += 0.3 * (1 - (y - G.parapeito.y - 4) / 3);
    if (y > mesa.base && x >= mesa.x0 - 1 && x < mesa.x1) v += 0.42 + 0.1 * Math.min(1, (y - mesa.base) / 6);
    if (x >= estante.x1 && x < estante.x1 + 3 && y > estante.y0 + 2) v += 0.25 * (1 - (x - estante.x1) / 3);
    return tomFaixa(v, x, y, P.tons, 0.22);
  });
}

function pintarJanela(ctx, G) {
  const { jan, vidro, meioX, travessaY, parapeito } = G;
  const M = MOLDURA;
  // moldura externa (3 px: luz em cima/esquerda, sombra embaixo/direita)
  ret(ctx, jan.x0, jan.y0, jan.x1 - jan.x0, 3, M[1]);
  ret(ctx, jan.x0, jan.y0, 3, jan.y1 - jan.y0, M[1]);
  ret(ctx, jan.x1 - 3, jan.y0, 3, jan.y1 - jan.y0, M[2]);
  ret(ctx, jan.x0, vidro.y1, jan.x1 - jan.x0, 2, M[2]);
  ret(ctx, jan.x0, jan.y0, jan.x1 - jan.x0, 1, M[0]);
  ret(ctx, jan.x0, jan.y0, 1, jan.y1 - jan.y0, M[0]);
  ret(ctx, jan.x1 - 1, jan.y0, 1, jan.y1 - jan.y0, M[3]);
  // chanfro interno (sombra no vidro)
  ret(ctx, vidro.x0 - 1, vidro.y0 - 1, vidro.x1 - vidro.x0 + 2, 1, M[3]);
  ret(ctx, vidro.x0 - 1, vidro.y0 - 1, 1, vidro.y1 - vidro.y0 + 1, M[3]);
  // travessas
  ret(ctx, meioX, vidro.y0, 2, vidro.y1 - vidro.y0, M[1]);
  ret(ctx, meioX + 1, vidro.y0, 1, vidro.y1 - vidro.y0, M[2]);
  ret(ctx, vidro.x0, travessaY, vidro.x1 - vidro.x0, 2, M[1]);
  ret(ctx, vidro.x0, travessaY, vidro.x1 - vidro.x0, 1, M[0]);
  ret(ctx, meioX, travessaY, 2, 2, M[1]);
  // fecho no meio
  ret(ctx, meioX - 1, travessaY - 1, 4, 2, METAL[0]);
  px(ctx, meioX - 1, travessaY - 1, '#8a8494');
  // parapeito
  const w = parapeito.x1 - parapeito.x0;
  ret(ctx, parapeito.x0, parapeito.y, w, 1, M[0]);
  ret(ctx, parapeito.x0, parapeito.y + 1, w, 1, M[1]);
  ret(ctx, parapeito.x0, parapeito.y + 2, w, 1, M[2]);
  ret(ctx, parapeito.x0 + 1, parapeito.y + 3, w - 2, 1, M[3]);
  ret(ctx, parapeito.x0 + 2, parapeito.y + 4, w - 4, 1, M[4]);
}

// cortinas presas com laco, dobras em faixas verticais
function pintarCortinas(ctx, G, P) {
  const { jan, parapeito } = G;
  const yVara = jan.y0 - 3;
  const C = P.cortina;
  const yFim = parapeito.y + 1;
  const alt = yFim - yVara;
  const yLaco = yVara + Math.round(alt * 0.58);
  const lados = [
    { borda: jan.x0 - 11, dir: 1 },
    { borda: jan.x1 + 11, dir: -1 },
  ];
  for (const { borda, dir } of lados) {
    for (let y = yVara + 1; y < yFim; y++) {
      const k = (y - yVara) / alt;
      let larg;
      if (y < yLaco) larg = 14 - 8 * ((y - yVara) / (yLaco - yVara)) ** 1.4;
      else larg = 6 + 4 * Math.min(1, (y - yLaco) / (yFim - yLaco)) ** 0.8;
      larg = Math.round(larg);
      for (let i = 0; i < larg; i++) {
        const x = borda + dir * i;
        const dobra = (i + (y < yLaco ? 0 : 1)) % 4;
        let n = [0, 1, 2, 1][dobra];
        if (i === larg - 1) n = Math.min(3, n + 1);
        // embaixo do laco o pano fica um tom mais escuro, com a passagem pontilhada
        if (y > yLaco + 1 && k > 0.7 + limiar(x, y) * 0.25) n = Math.min(3, n + 1);
        ctx.fillStyle = C[n];
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // laco
    const xl = borda + dir * 1;
    for (let i = 0; i < 7; i++) {
      px(ctx, xl + dir * i, yLaco, escurecer(P.tapete[0], 0.05));
      px(ctx, xl + dir * i, yLaco + 1, escurecer(P.tapete[0], 0.3));
    }
  }
  // varao com ponteiras
  ret(ctx, jan.x0 - 13, yVara, jan.x1 - jan.x0 + 26, 1, METAL[1]);
  ret(ctx, jan.x0 - 15, yVara - 1, 2, 3, METAL[0]);
  ret(ctx, jan.x1 + 13, yVara - 1, 2, 3, METAL[0]);
  for (let x = jan.x0 - 11; x <= jan.x1 + 11; x += 3) px(ctx, x, yVara + 1, METAL[2]);
}

// fio das luzinhas em catenaria sobre a janela; devolve a posicao das lampadas
function pintarFioLuzes(ctx, G, rng) {
  const { jan } = G;
  const x0 = jan.x0 - 10;
  const x1 = jan.x1 + 10;
  const yBase = jan.y0 - 2;
  const curvas = 2;
  const lampadas = [];
  const larg = (x1 - x0) / curvas;
  const fy = (x) => {
    const k = ((x - x0) % larg) / larg;
    return yBase + Math.round(Math.sin(Math.PI * k) * 5);
  };
  for (let x = x0; x <= x1; x++) px(ctx, x, fy(x), '#4a3a30');
  const passo = 6;
  let i = 0;
  for (let x = x0 + 3; x < x1 - 1; x += passo) {
    lampadas.push({ x, y: fy(x) + 1, i: i++, fase: rng() * Math.PI * 2 });
  }
  return lampadas;
}

// ------------------------------------------------------------------ estante

function livroVertical(ctx, x, yBase, w, h, cor, rng) {
  const claro = clarear(cor, 0.22);
  const escuro = escurecer(cor, 0.28);
  for (let i = 0; i < w; i++) ret(ctx, x + i, yBase - h, 1, h, i === 0 ? claro : i === w - 1 && w > 2 ? escuro : cor);
  px(ctx, x, yBase - h, clarear(cor, 0.4));
  // faixas da lombada
  const f = inteiro(rng, 2, Math.max(2, h - 4));
  ret(ctx, x, yBase - f, w, 1, rng() < 0.5 ? escurecer(cor, 0.4) : '#f2e2b0');
  if (h > 9 && rng() < 0.5) ret(ctx, x, yBase - h + 2, w, 1, escurecer(cor, 0.35));
}

function vasinho(ctx, x, yBase, rng, folhas = FOLHAS) {
  const v = escolher(rng, VASOS);
  ret(ctx, x, yBase - 3, 4, 3, v[1]);
  ret(ctx, x, yBase - 3, 4, 1, v[0]);
  px(ctx, x + 3, yBase - 2, v[2]);
  px(ctx, x + 3, yBase - 1, v[2]);
  // tufo de folhas
  const pts = [[1, -4], [2, -4], [0, -5], [3, -5], [1, -6], [2, -5], [-1, -4], [4, -4], [2, -7], [0, -3]];
  pts.forEach(([dx, dy], i) => {
    if (i > 7 && rng() < 0.5) return;
    px(ctx, x + dx, yBase + dy, folhas[1 + ((i + dx) % 3)]);
  });
  px(ctx, x + 1, yBase - 6, folhas[0]);
}

function pintarEstante(ctx, G, rng) {
  const E = G.estante;
  const w = E.x1 - E.x0;
  const h = E.y1 - E.y0;
  const M = MADEIRA;
  // fundo
  for (let y = E.y0; y < E.y1; y++) {
    for (let x = E.x0; x < E.x1; x++) {
      ctx.fillStyle = tom(0.55 + 0.25 * ((x + y * 3) % 11 === 0 ? 1 : 0), x, y, [M[3], M[4], M[5]]);
      ctx.fillRect(x, y, 1, 1);
    }
  }
  // laterais e tampo
  ret(ctx, E.x0, E.y0, 2, h, M[2]);
  ret(ctx, E.x0, E.y0, 1, h, M[1]);
  ret(ctx, E.x1 - 2, E.y0, 2, h, M[2]);
  ret(ctx, E.x1 - 1, E.y0, 1, h, M[3]);
  ret(ctx, E.x0 - 1, E.y0 - 2, w + 2, 2, M[1]);
  ret(ctx, E.x0 - 1, E.y0 - 2, w + 2, 1, M[0]);
  // prateleiras
  const n = Math.max(3, Math.round(h / 20));
  const passo = h / n;
  const prateleiras = [];
  for (let i = 1; i <= n; i++) {
    const y = Math.round(E.y0 + passo * i) - 2;
    prateleiras.push(y);
    ret(ctx, E.x0 + 2, y, w - 4, 2, M[2]);
    ret(ctx, E.x0 + 2, y, w - 4, 1, M[1]);
    ret(ctx, E.x0 + 2, y + 2, w - 4, 1, M[5]);
  }
  // conteudo de cada vao
  let topoVao = E.y0;
  prateleiras.forEach((yP, iv) => {
    const altVao = yP - topoVao;
    let x = E.x0 + 3;
    const fim = E.x1 - 3;
    let colocouObjeto = false;
    while (x < fim - 1) {
      const r = rng();
      const resta = fim - x;
      if (iv === prateleiras.length - 1 && resta > 10 && !colocouObjeto && r < 0.35) {
        // ultima prateleira: caixa de discos / revistas deitadas
        for (let k = 0; k < 4; k++) ret(ctx, x, yP - 2 - k * 2, Math.min(resta - 1, 9), 2, escolher(rng, LIVROS));
        ret(ctx, x, yP - 9, Math.min(resta - 1, 9), 1, '#f2e8d4');
        x += Math.min(resta - 1, 9) + 1;
        colocouObjeto = true;
        continue;
      }
      if (r < 0.12 && resta > 8 && !colocouObjeto) {
        // pilha deitada
        const lw = inteiro(rng, 6, Math.min(9, resta - 1));
        const nq = inteiro(rng, 2, 3);
        for (let k = 0; k < nq; k++) {
          const cor = escolher(rng, LIVROS);
          ret(ctx, x, yP - 2 - k * 2, lw - (k % 2), 2, cor);
          ret(ctx, x, yP - 2 - k * 2, lw - (k % 2), 1, clarear(cor, 0.2));
          px(ctx, x + lw - 1 - (k % 2), yP - 1 - k * 2, '#efe2c4');
        }
        if (rng() < 0.6 && altVao - nq * 2 > 8) vasinho(ctx, x + 1, yP - nq * 2, rng);
        x += lw + 1;
        colocouObjeto = true;
        continue;
      }
      if (r < 0.2 && resta > 5 && !colocouObjeto) {
        if (rng() < 0.5) {
          vasinho(ctx, x + 1, yP, rng);
        } else {
          // porta-retrato
          ret(ctx, x, yP - 6, 5, 6, M[3]);
          ret(ctx, x + 1, yP - 5, 3, 4, escolher(rng, ['#9cc4d8', '#e8b890', '#b8d8a0']));
          px(ctx, x + 2, yP - 3, '#f4ecd8');
        }
        x += 6;
        colocouObjeto = true;
        continue;
      }
      if (r < 0.27) {
        x += inteiro(rng, 1, 3);
        continue;
      }
      const lw = Math.min(resta, inteiro(rng, 2, 3));
      const lh = Math.max(5, altVao - inteiro(rng, 2, 6));
      livroVertical(ctx, x, yP, lw, lh, escolher(rng, LIVROS), rng);
      x += lw;
    }
    topoVao = yP + 2;
  });
  // vasinho em cima da estante
  vasinho(ctx, E.x0 + inteiro(rng, 3, w - 9), E.y0 - 2, rng);
}

// ------------------------------------------------------------------ mesa, piso e objetos

function pintarPiso(ctx, G, P, rng, comTapete) {
  const { W, H, pisoY } = G;
  for (let y = pisoY; y < H; y++) {
    const r = Math.floor((y - pisoY) / 3);
    const dentro = (y - pisoY) % 3;
    for (let x = 0; x < W; x++) {
      const emenda = (x + r * 17) % 29 === 0;
      let v = 0.35 + (r % 2) * 0.12 + (dentro === 0 ? 0.35 : 0) + (emenda ? 0.4 : 0) - 0.15 * ((y - pisoY) / (H - pisoY));
      if (y < pisoY + 3 && x >= G.mesa.x0 - 2 && x < G.mesa.x1 + 1) v += 0.3; // sombra da mesa
      ctx.fillStyle = tom(v, x, y, PISO);
      ctx.fillRect(x, y, 1, 1);
    }
  }
  // rodape
  ret(ctx, 0, pisoY - 3, W, 1, MOLDURA[0]);
  ret(ctx, 0, pisoY - 2, W, 1, MOLDURA[1]);
  ret(ctx, 0, pisoY - 1, W, 1, MOLDURA[3]);
  if (!comTapete) return;
  // tapete listrado
  const tx0 = Math.round(W * entre(rng, 0.28, 0.36));
  const tx1 = Math.round(W * entre(rng, 0.7, 0.8));
  const ty0 = pisoY + 4;
  const T = P.tapete;
  for (let y = ty0; y < H; y++) {
    const recuo = y === ty0 ? 2 : y === ty0 + 1 ? 1 : 0;
    for (let x = tx0 + recuo; x < tx1 - recuo; x++) {
      const borda = y === ty0 || x === tx0 + recuo || x === tx1 - recuo - 1;
      const faixa = Math.floor((y - ty0) / 2) % 3;
      let cor = borda ? T[0] : [T[1], T[0], T[2]][faixa];
      if (!borda && faixa === 1 && (x - tx0) % 4 === 0) cor = T[1];
      ctx.fillStyle = cor;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  // franjas
  for (let y = ty0 + 1; y < H; y += 2) {
    px(ctx, tx0 - 1, y, T[1]);
    px(ctx, tx1, y, T[1]);
  }
}

function pintarMesa(ctx, G) {
  const m = G.mesa;
  const M = MADEIRA;
  const w = m.x1 - m.x0;
  // pernas (atras: mais escuras e mais curtas; frente: ate o piso)
  for (const lx of [m.x0 + 3, m.x1 - 6]) {
    ret(ctx, lx, m.base, 3, G.pisoY - m.base + 2, M[3]);
    ret(ctx, lx, m.base, 1, G.pisoY - m.base + 2, M[2]);
    ret(ctx, lx + 2, m.base, 1, G.pisoY - m.base + 2, M[4]);
  }
  // tampo visto de cima: fundo junto a parede mais escuro, veios em tom de baixo
  for (let y = m.y; y < m.frente; y++) {
    for (let x = m.x0; x < m.x1; x++) {
      let cor = y === m.y ? M[3] : y === m.y + 1 ? M[2] : M[1];
      const veio = Math.sin(x * 0.13 + y * 2.1) + Math.sin(x * 0.041 - y * 0.7) > 1.35;
      if (veio && y > m.y + 1) cor = M[2];
      ctx.fillStyle = cor;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  // borda frontal e saia
  ret(ctx, m.x0 - 1, m.frente, w + 2, 1, M[0]);
  ret(ctx, m.x0 - 1, m.frente + 1, w + 2, m.base - m.frente - 1, M[2]);
  ret(ctx, m.x0 - 1, m.base - 1, w + 2, 1, M[4]);
  ret(ctx, m.x0 - 1, m.frente + 1, 1, m.base - m.frente - 1, M[1]);
  // gaveta sob a luminaria
  const gx = m.x1 - 34;
  ret(ctx, gx, m.frente + 2, 22, 1, M[3]);
  ret(ctx, gx, m.frente + 2, 1, m.base - m.frente - 4, M[3]);
  ret(ctx, gx + 21, m.frente + 2, 1, m.base - m.frente - 4, M[1]);
  ret(ctx, gx + 9, m.frente + 3, 4, 1, M[5]);
  ret(ctx, gx + 9, m.frente + 4, 4, 1, M[0]);
}

function pintarCaixote(ctx, G, rng) {
  const m = G.mesa;
  const x = m.x0 + 10;
  const y = G.pisoY + 1;
  // discos aparecendo
  for (let i = 0; i < 14; i++) {
    const cor = escolher(rng, LIVROS);
    const h = inteiro(rng, 8, 10);
    ret(ctx, x + 1 + i, y - h, 1, h, i % 3 === 2 ? escurecer(cor, 0.3) : cor);
  }
  const M = MADEIRA;
  for (const yy of [y - 7, y - 4]) {
    ret(ctx, x, yy, 16, 2, M[2]);
    ret(ctx, x, yy, 16, 1, M[1]);
  }
  ret(ctx, x, y - 7, 1, 7, M[3]);
  ret(ctx, x + 15, y - 7, 1, 7, M[4]);
  ret(ctx, x, y - 1, 16, 1, M[4]);
}

// quadro na parede: montanhas sob um sol, cores do proprio quarto
function pintarQuadro(ctx, x, y, w, h, P, rng) {
  ret(ctx, x, y, w, h, MADEIRA[4]);
  ret(ctx, x + 1, y + 1, w - 2, h - 2, '#f4ecdc');
  const ix = x + 2;
  const iy = y + 2;
  const iw = w - 4;
  const ih = h - 4;
  const ceu = escolher(rng, ['#f2c28a', '#a8c8e0', '#e8a8a0', '#c8d8b0']);
  const monte = escolher(rng, [P.tons[3], '#5a6a8a', '#6a8a6a', P.cortina[3]]);
  const sol = escolher(rng, ['#f4e2a0', '#ffffff', '#f08a6a']);
  const sx = ix + inteiro(rng, 2, iw - 3);
  const sy = iy + inteiro(rng, 2, Math.max(2, Math.floor(ih / 2) - 1));
  for (let yy = 0; yy < ih; yy++) {
    for (let xx = 0; xx < iw; xx++) {
      const gx = ix + xx;
      const gy = iy + yy;
      let cor = ceu;
      if ((gx - sx) ** 2 + (gy - sy) ** 2 <= 3) cor = sol;
      const crista = ih * 0.55 + Math.abs(xx - iw * 0.4) * 0.6;
      if (yy > crista) cor = monte;
      if (yy > ih * 0.78 + Math.abs(xx - iw * 0.75) * 0.4) cor = escurecer(monte, 0.25);
      ctx.fillStyle = cor;
      ctx.fillRect(gx, gy, 1, 1);
    }
  }
}

function pintarRelogioParede(ctx, cx, cy) {
  const R = 6;
  for (let dy = -R; dy <= R; dy++) {
    for (let dx = -R; dx <= R; dx++) {
      const d = Math.hypot(dx, dy);
      if (d > R + 0.4) continue;
      const cor = d > R - 0.8 ? MADEIRA[4] : d > R - 1.6 ? MADEIRA[2] : (dx + dy > 3 ? '#e8e0d0' : '#f8f2e6');
      px(ctx, cx + dx, cy + dy, cor);
    }
  }
  for (const [dx, dy] of [[0, -4], [4, 0], [0, 4], [-4, 0]]) px(ctx, cx + dx, cy + dy, '#8a7a6a');
}

// toca-discos (caixa de madeira) + capa de disco encostada; devolve a geometria do prato
function pintarTocaDiscos(ctx, x, yBase, rng) {
  const M = MADEIRA;
  const w = 25;
  // caixa
  ret(ctx, x, yBase - 5, w, 5, M[2]);
  ret(ctx, x, yBase - 5, w, 1, M[1]);
  ret(ctx, x, yBase - 1, w, 1, M[4]);
  ret(ctx, x + 1, yBase - 4, w - 2, 1, '#2e2a36');
  ret(ctx, x + w - 5, yBase - 3, 1, 1, '#e8e0d0');
  ret(ctx, x + w - 3, yBase - 3, 1, 1, '#e8e0d0');
  px(ctx, x + 2, yBase - 3, '#c83a3a');
  // prato e disco (elipse achatada)
  const cx = x + 10;
  const cy = yBase - 6;
  ret(ctx, cx - 5, cy - 1, 11, 1, '#2a2632');
  ret(ctx, cx - 8, cy, 17, 1, '#1e1a26');
  ret(ctx, cx - 7, cy + 1, 15, 1, '#2a2632');
  ret(ctx, cx - 4, cy, 2, 1, '#3a3646');
  ret(ctx, cx + 3, cy, 2, 1, '#3a3646');
  // braco
  ret(ctx, x + 20, yBase - 8, 2, 2, '#b8b4c0');
  px(ctx, x + 20, yBase - 8, '#e8e4ee');
  linha(ctx, x + 20, yBase - 9, x + 15, yBase - 9, '#d4d0dc');
  px(ctx, x + 14, yBase - 8, '#d4d0dc');
  // capa encostada na parede, atras
  const capa = escolher(rng, [['#e8c060', '#c84a3a'], ['#6a9ac0', '#f2e8d4'], ['#e88a8a', '#4e4a6e'], ['#8ab070', '#f4e4c4']]);
  const ax = x + w + 2;
  ret(ctx, ax, yBase - 11, 10, 10, capa[0]);
  ret(ctx, ax, yBase - 11, 10, 1, clarear(capa[0], 0.25));
  ret(ctx, ax + 9, yBase - 11, 1, 10, escurecer(capa[0], 0.25));
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (dx * dx + dy * dy <= 5) px(ctx, ax + 5 + dx, yBase - 6 + dy, capa[1]);
  px(ctx, ax + 5, yBase - 6, capa[0]);
  return { cx, cy, x, w, yBase };
}

function pintarPilhaLivros(ctx, x, yBase, rng) {
  const larg = [12, 10, 11];
  let y = yBase;
  for (let k = 0; k < 3; k++) {
    const cor = escolher(rng, LIVROS);
    const dx = k === 1 ? 1 : 0;
    ret(ctx, x + dx, y - 3, larg[k], 3, cor);
    ret(ctx, x + dx, y - 3, larg[k], 1, clarear(cor, 0.25));
    ret(ctx, x + dx + larg[k] - 2, y - 2, 2, 2, '#f2e6cc');
    ret(ctx, x + dx, y - 1, larg[k], 1, escurecer(cor, 0.3));
    y -= 3;
  }
  return y;
}

function pintarCaneca(ctx, x, yBase, cor) {
  const claro = clarear(cor, 0.3);
  const esc = escurecer(cor, 0.25);
  ret(ctx, x, yBase - 6, 6, 6, cor);
  ret(ctx, x, yBase - 6, 1, 6, claro);
  ret(ctx, x + 5, yBase - 6, 1, 6, esc);
  ret(ctx, x, yBase - 6, 6, 1, claro);
  ret(ctx, x + 1, yBase - 6, 4, 1, '#5a3424');
  ret(ctx, x + 6, yBase - 5, 2, 1, esc);
  ret(ctx, x + 7, yBase - 4, 1, 2, esc);
  ret(ctx, x + 6, yBase - 2, 2, 1, esc);
  ret(ctx, x, yBase - 1, 6, 1, esc);
}

function pintarCaderno(ctx, x, yBase) {
  // caderno aberto visto de cima, com lapis
  for (let i = 0; i < 16; i++) {
    const meio = i === 7 || i === 8;
    ret(ctx, x + i, yBase - 3, 1, 3, meio ? '#d8ccb4' : '#f6f0e2');
  }
  ret(ctx, x, yBase - 3, 16, 1, '#fffaf0');
  for (const i of [1, 2, 3, 4, 5, 10, 11, 12, 13]) px(ctx, x + i, yBase - 2, '#a8b8d0');
  ret(ctx, x - 1, yBase, 18, 1, '#c8584a');
  linha(ctx, x + 14, yBase - 4, x + 19, yBase - 1, '#e8b84a');
  px(ctx, x + 19, yBase - 1, '#3a3030');
  px(ctx, x + 14, yBase - 4, '#e88a9a');
}

// luminaria articulada: base na mesa, bracos, cupula virada para baixo-esquerda
function pintarLuminaria(ctx, lx, yBase, cor) {
  const esc = escurecer(cor, 0.3);
  const cla = clarear(cor, 0.3);
  // base
  ret(ctx, lx - 3, yBase - 2, 8, 2, esc);
  ret(ctx, lx - 2, yBase - 3, 6, 1, cor);
  px(ctx, lx - 2, yBase - 3, cla);
  // bracos
  const cot = { x: lx + 5, y: yBase - 15 };
  const top = { x: lx - 6, y: yBase - 24 };
  linha(ctx, lx + 1, yBase - 3, cot.x, cot.y, METAL[1]);
  linha(ctx, lx + 2, yBase - 3, cot.x + 1, cot.y, METAL[0]);
  linha(ctx, cot.x, cot.y, top.x, top.y, METAL[1]);
  px(ctx, cot.x, cot.y, '#b8b0c0');
  // cupula (cone virado para baixo)
  const S = [
    '...cc....',
    '..ccll...',
    '.cclllc..',
    'cclllccc.',
    'ccccccccc',
    '.bbbbbbb.',
  ];
  const cores = { c: cor, l: cla, b: '#fff4c8' };
  const sx = top.x - 6;
  const sy = top.y - 1;
  S.forEach((l, j) => {
    for (let i = 0; i < l.length; i++) {
      const ch = l[i];
      if (ch === '.') continue;
      px(ctx, sx + i, sy + j, i > 5 && ch === 'c' ? esc : cores[ch]);
    }
  });
  px(ctx, top.x, top.y, '#b8b0c0');
  return { bx: sx + 4, by: sy + 5 };
}

// ------------------------------------------------------------------ plantas

// jiboia pendurada: vaso de ceramica preso por cordas, ramos caindo com folhas alternadas
export function pintarPlantaPendurada(rng, compr = 34) {
  const w = 24;
  const h = compr + 10;
  const c = novoCanvas(w, h);
  const ctx = c.getContext('2d');
  const vaso = escolher(rng, VASOS);
  const cx = 12;
  // cordas (o ponto de cima fica escondido sob a faixa do topo)
  linha(ctx, cx, 0, cx - 5, 7, '#d8c8a8');
  linha(ctx, cx, 0, cx + 5, 7, '#d8c8a8');
  // vaso
  ret(ctx, cx - 5, 7, 11, 2, vaso[0]);
  ret(ctx, cx - 5, 9, 11, 3, vaso[1]);
  ret(ctx, cx - 4, 12, 9, 1, vaso[1]);
  ret(ctx, cx - 3, 13, 7, 1, vaso[2]);
  ret(ctx, cx + 4, 9, 1, 3, vaso[2]);
  ret(ctx, cx - 5, 9, 1, 2, clarear(vaso[0], 0.3));
  // ramos
  const ramos = inteiro(rng, 4, 6);
  for (let r = 0; r < ramos; r++) {
    let x = cx - 5 + Math.round((r + 0.5) * (11 / ramos));
    const len = inteiro(rng, Math.round(compr * 0.35), compr);
    const fase = rng() * 6;
    for (let y = 8; y < 8 + len; y++) {
      const xx = x + Math.round(Math.sin(y * 0.18 + fase) * 1.2);
      if (y > 12) px(ctx, xx, y, FOLHAS[3]);
      if ((y + r) % 3 === 0) {
        const lado = (y + r) % 2 ? 1 : -1;
        px(ctx, xx + lado, y, FOLHAS[1]);
        px(ctx, xx + lado * 2, y, FOLHAS[2]);
        px(ctx, xx + lado, y + 1, FOLHAS[2]);
        if (rng() < 0.5) px(ctx, xx + lado, y - 1, FOLHAS[0]);
      }
    }
    px(ctx, x + Math.round(Math.sin((8 + len) * 0.18 + fase) * 1.2), 8 + len, FOLHAS[1]);
  }
  // folhas por cima da borda do vaso
  for (let i = 0; i < 9; i++) {
    const fx = cx - 6 + inteiro(rng, 0, 12);
    const fy = inteiro(rng, 4, 8);
    px(ctx, fx, fy, FOLHAS[inteiro(rng, 0, 2)]);
    px(ctx, fx + 1, fy, FOLHAS[2]);
  }
  return c;
}

// planta no parapeito: cacto ou suculenta num vasinho
export function pintarPlantaParapeito(rng) {
  const c = novoCanvas(9, 12);
  const ctx = c.getContext('2d');
  const vaso = escolher(rng, VASOS);
  ret(ctx, 1, 8, 7, 1, vaso[0]);
  ret(ctx, 2, 9, 5, 3, vaso[1]);
  ret(ctx, 6, 9, 1, 3, vaso[2]);
  if (rng() < 0.5) {
    // cacto com bracinho
    ret(ctx, 3, 2, 3, 6, FOLHAS[2]);
    ret(ctx, 3, 2, 1, 6, FOLHAS[1]);
    ret(ctx, 5, 3, 1, 5, FOLHAS[3]);
    ret(ctx, 1, 4, 2, 1, FOLHAS[2]);
    ret(ctx, 1, 3, 1, 1, FOLHAS[1]);
    ret(ctx, 6, 5, 2, 1, FOLHAS[3]);
    ret(ctx, 7, 4, 1, 1, FOLHAS[2]);
    px(ctx, 4, 1, '#f08aa0');
    px(ctx, 4, 4, FOLHAS[0]);
  } else {
    // suculenta em roseta
    const pts = [[4, 4, 0], [3, 5, 1], [5, 5, 1], [2, 6, 2], [6, 6, 2], [4, 6, 0], [1, 7, 3], [7, 7, 3], [3, 7, 1], [5, 7, 2], [4, 3, 1]];
    for (const [x, y, k] of pts) px(ctx, x, y, ['#b8dcb0', '#8cc0a0', '#6aa08a', '#4e8070'][k]);
  }
  return c;
}

// ------------------------------------------------------------------ gato

// gato enrolado dormindo, cabeca a esquerda. l claro, b base, s sombra, r listra, m focinho,
// f patas, p orelha/nariz, e olho fechado, o olho aberto, t rabo, w ponta do rabo
const GATO_A = [
  '.................',
  '.b...b...........',
  '.bp.pb...lllll...',
  'bbbbbbb.lllrllrl.',
  'beebeeb.bbbrbbrbb',
  'bbmpmbbbbbrbbrbbb',
  '.bmmmbbbbbbbbbbbs',
  '..ffsffssssssssss',
  '.wtttttttttttts..',
];
// inspirando: o dorso sobe um pixel e alarga
const GATO_B = [
  '.........lll.....',
  '.b...b..lllllll..',
  '.bp.pb.lllrllrll.',
  'bbbbbbb.bbbrbbrbb',
  'beebeeb.bbrbbrbbb',
  'bbmpmbbbbbbbbbbbb',
  '.bmmmbbbbbbbbbbbs',
  '..ffsffssssssssss',
  '.wtttttttttttts..',
];
// acordado (alerta): cabeca erguida, olhos abertos
const GATO_ACORDADO = [
  '.b...b...........',
  '.bp.pb...........',
  'bbbbbbb..lllll...',
  'bobbbob.lllrllrl.',
  'bbmpmbb.bbbrbbrbb',
  '.bmmmbbbbbrbbrbbb',
  '..bbbbbbbbbbbbbbs',
  '..ffsffssssssssss',
  '.wtttttttttttts..',
];

// pelagens que dependem do lugar: mascara do siames, manchas do tricolor
function ajustarMapa(mapa, g) {
  if (g.id === 'siames') {
    return mapa.map((l, y) => [...l].map((ch, x) => {
      if (x <= 6 && (ch === 'b' || ch === 'l') && y >= mapa.length - 8 && !(y >= 5 && x === 0)) return 'k';
      if (ch === 't' && x < 6) return 'k';
      return ch;
    }).join(''));
  }
  if (g.id === 'tricolor') {
    const manchas = { '3,9': 'r', '3,10': 'r', '4,9': 'r', '4,10': 'r', '5,10': 'r', '4,13': 'k', '4,14': 'k', '5,13': 'k', '5,14': 'k', '5,15': 'k', '3,1': 'r', '3,2': 'r', '2,0': 'r', '8,8': 'k', '8,9': 'k', '8,10': 'r' };
    return mapa.map((l, y) => [...l].map((ch, x) => {
      const m = manchas[`${y},${x}`];
      return m && ch !== '.' && ch !== 'e' && ch !== 'o' && ch !== 'p' ? m : ch;
    }).join(''));
  }
  return mapa;
}

export function spritesGato(g) {
  const cores = { l: g.l, b: g.b, s: g.s, r: g.r, m: g.m, f: g.f, w: g.w, p: g.p, e: g.e, o: g.o, t: g.b, k: g.k ?? g.b };
  const fazer = (mapa) => sprite(ajustarMapa(mapa, g), cores, g.c);
  const rabo = (mapa) => mapa.map((l, y) => (y === mapa.length - 2 ? `${l[0]}w${l.slice(2)}` : y === mapa.length - 1 ? `..${l.slice(2)}` : l));
  return {
    a: fazer(GATO_A),
    b: fazer(GATO_B),
    rabo: fazer(rabo(GATO_A)),
    acordado: fazer(GATO_ACORDADO),
  };
}

// ------------------------------------------------------------------ montagem do quarto

export function pintarQuarto(G, P, rng, opcoes) {
  const c = pintarParede(G, P);
  const ctx = c.getContext('2d');
  const { mesa } = G;
  const pos = {};

  // decoracao da parede direita
  const xDir = G.jan.x1 + 14;
  const larguraDir = G.W - xDir - 3;
  // com a planta pendurada na parede, o relogio chega para perto da janela
  const folga = opcoes.quadro ? Math.min(larguraDir * 0.35, 12) : Math.min(larguraDir * 0.2, 6);
  pos.relogio = { x: Math.round(xDir + folga), y: G.jan.y0 + 9 };
  pintarRelogioParede(ctx, pos.relogio.x, pos.relogio.y);
  if (opcoes.quadro && larguraDir > 22) {
    const qw = 15;
    const qh = 19;
    pintarQuadro(ctx, Math.round(G.W - qw - 4), G.jan.y0 + 20, qw, qh, P, rng);
  }

  pintarJanela(ctx, G);
  pintarCortinas(ctx, G, P);
  pos.lampadas = pintarFioLuzes(ctx, G, rng);
  pintarEstante(ctx, G, rng);
  pintarPiso(ctx, G, P, rng, opcoes.tapete);
  pintarMesa(ctx, G);
  pintarCaixote(ctx, G, rng);

  // objetos da mesa
  // da direita para a esquerda, a partir da luminaria: o caderno e a caneca ficam no cone de luz
  const yItens = mesa.y + 3;
  const lx = mesa.x1 - 10;
  const xCaderno = lx - 28;
  const xCaneca = xCaderno - 12;
  const xDisco = mesa.x0 + 4;
  // a pilha de livros fica no meio do vao entre a capa do disco e a caneca
  const xLivros = Math.round((xDisco + 38 + xCaneca) / 2) - 6;
  pos.disco = pintarTocaDiscos(ctx, xDisco, yItens - 1, rng);
  const topoLivros = pintarPilhaLivros(ctx, xLivros, yItens, rng);
  if (rng() < 0.6) vasinho(ctx, xLivros + 4, topoLivros, rng);
  pintarCaneca(ctx, xCaneca, yItens + 1, opcoes.caneca);
  pos.caneca = { x: xCaneca + 3, y: yItens - 6 };
  pintarCaderno(ctx, xCaderno, yItens + 1);
  pos.luminaria = pintarLuminaria(ctx, lx, yItens, opcoes.luminaria);
  pos.postit = { x: G.jan.x1 + 13, y: G.parapeito.y + 4 };
  return { canvas: c, pos };
}
