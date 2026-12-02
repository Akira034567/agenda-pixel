// Interior do vagao do TREM, pintado uma vez: papel de parede, lambri de madeira, moldura da
// janela com cantos arredondados, mesinha com mao-francesa, encostos estofados com a toalhinha
// de renda, cortina presa com cordao, arandela de vidro, letreiro de bordo e o que esta na mesa.
// O canvas tem 2 px a mais de altura (1 em cima, 1 em baixo) para o balanco do vagao nao abrir
// fresta nas bordas.
import { hexRgb, limiar, escurecer } from '../cor.js';
import { novoCanvas, sprite, espelhado } from '../sprites.js';
import { escolher } from '../sorteio.js';

export const MADEIRAS = {
  mogno: ['#b06a48', '#8e5238', '#6e3c2a', '#4e281c', '#341a12'],
  carvalho: ['#d8a468', '#ba8a52', '#986e40', '#74522e', '#4e3620'],
  nogueira: ['#9a7656', '#7c5c42', '#604632', '#463224', '#2e2018'],
};

export const ESTOFADOS = {
  vinho: ['#d8606a', '#b84854', '#963644', '#702634', '#4c1824'],
  verde: ['#6aa878', '#528e62', '#3e7450', '#2e5a3e', '#1e3e2a'],
  azul: ['#6a8cc8', '#5272ac', '#3e5a8e', '#2e4470', '#1e2e4e'],
  mostarda: ['#e8be56', '#cc9e40', '#a87e30', '#805c22', '#583e16'],
};

export const PAREDES = [
  { base: '#efe2c6', listra: '#e4d4b2', motivo: '#d8c49e' },
  { base: '#dfe4cc', listra: '#d0d8ba', motivo: '#bcc6a2' },
  { base: '#f0d8cc', listra: '#e6c8ba', motivo: '#d4b0a0' },
  { base: '#dcdcea', listra: '#ccccde', motivo: '#b8b8d0' },
];

export const CORTINAS = [
  ['#f2e6c8', '#e0d0aa', '#c8b48a', '#a89068'],
  ['#d86a6a', '#bc5256', '#9a4046', '#742e34'],
  ['#78a8c8', '#6090b4', '#4a7698', '#365a78'],
  ['#9ab878', '#80a062', '#66864e', '#4c6a3a'],
  ['#e8c060', '#d0a448', '#ae8436', '#866426'],
];

const LATAO = ['#f8e2a0', '#e0b860', '#b88a3a', '#7e5a24'];

// ------------------------------------------------------------------ layout

export function layoutVagao(W, H) {
  const jx0 = Math.round(W * 0.17);
  const jx1 = W - Math.round(W * 0.17);
  const jy0 = Math.round(H * 0.135);
  const jy1 = Math.round(H * 0.655);
  return {
    jx0, jx1, jy0, jy1,
    raio: 5,
    moldura: 5,
    mesa0: jy1 + 4,
    mesa1: jy1 + 10,
    rodape: jy1 + 15,
    banco: Math.round(W * 0.115),
    bancoTopo: Math.round(H * 0.45),
  };
}

// dentro do vao da janela (retangulo de cantos arredondados)
export function dentroJanela(L, x, y) {
  if (x < L.jx0 || x >= L.jx1 || y < L.jy0 || y >= L.jy1) return false;
  const r = L.raio;
  const cx = x < L.jx0 + r ? L.jx0 + r : x >= L.jx1 - r ? L.jx1 - r - 1 : x;
  const cy = y < L.jy0 + r ? L.jy0 + r : y >= L.jy1 - r ? L.jy1 - r - 1 : y;
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r + 1;
}

// ------------------------------------------------------------------ itens da mesa

const XICARA = [
  '.wwwwwww...',
  'wttTtttTw..',
  'wwwwwwwwwhh',
  'pPpPpPpPw.h',
  '.wwwwwwwwh.',
  '..swwwws...',
  'ooooooooooo',
  '.OOOOOOOOO.',
];
const LIVRO = [
  '.pppppppvppppppp.',
  'pkkpkkkpvpkkkpkkp',
  'ppppppppvpppppppp',
  'pkkkpkkpvpkkpkkkp',
  'ppppppppvpppppppp',
  'ccccccccrcccccccc',
  '........r........',
];
const BOLO = [
  '......rr....',
  '...ffffff...',
  '..fffffffs..',
  '..ssssssss..',
  '..cccccccc..',
  '..ssssssss..',
  '.PPPPPPPPPP.',
  'PpppppppppppP',
  '.PPPPPPPPPP.',
];
const VASO = ['.f.f.', 'fYfYf', '.fgf.', '..g..', '.lg..', '..g..', '.vvv.', '.vVv.', 'vvVvv', 'vvVvv', '.vvv.'];
const RELOGIO = [
  '.......gg.......',
  '......gWWg......',
  '.....gWkWWg.....',
  '.....gWWkWg.ttt.',
  '.....gWWWWgtTtTt',
  '......gWWg.tttTt',
  '.......gg...ttt.',
];
const MACAS = ['..l....l.', '.rrr..rrr', 'rRrrrrRrr', 'rrrr.rrrr', '.rr...rr.'];

function spriteItem(tipo, rng) {
  if (tipo === 'livro') {
    const capa = escolher(rng, ['#8a3a3a', '#3a5a8a', '#3a6a4a', '#6a4a8a']);
    return sprite(LIVRO, { p: '#fbf6ea', k: '#b8b0a4', v: '#ddd4c2', c: capa, r: '#d84a4a' }, '#3a3028');
  }
  if (tipo === 'bolo') {
    return sprite(BOLO, { r: '#e8384a', f: '#ffb6c8', s: '#f0c878', c: '#fff4e2', P: '#e6e0d8', p: '#f8f4ee' }, '#4a3a34');
  }
  if (tipo === 'vaso') {
    const flor = escolher(rng, ['#ff8aa8', '#ffd85a', '#c9a0ff', '#ffffff', '#ff7a5a']);
    return sprite(VASO, { f: flor, Y: '#ffe070', g: '#5a9a4a', l: '#7ab85a', v: '#8ac0d0', V: '#c8eef6' }, '#2e3a40');
  }
  if (tipo === 'relogio') {
    return sprite(RELOGIO, { g: '#e0b050', W: '#fbf6ea', k: '#2a2a30', t: '#f0e2c0', T: '#c84a3a' }, '#4a3a20');
  }
  return sprite(MACAS, { l: '#5a9a3a', r: '#d8403a', R: '#ff8a7a' }, '#4a1a14');
}

// ------------------------------------------------------------------ pintura

function tom(v, x, y, tons) {
  const f = Math.max(0, Math.min(0.9999, v)) * (tons.length - 1);
  const lo = Math.floor(f);
  return f - lo > limiar(x, y) ? tons[lo + 1] : tons[lo];
}

export function pintarVagao({ W, H, L, rng, madeira, estofado, parede, cortina, ladoCortina, itens }) {
  const M = MADEIRAS[madeira];
  const E = ESTOFADOS[estofado];
  const P = parede;
  const C = cortina;
  const AH = H + 2;
  const img = new ImageData(W, AH);
  const cache = new Map();
  // coordenadas de tela (y) -> linha do canvas (y + 1)
  const set = (x, y, hex) => {
    x = Math.round(x);
    y = Math.round(y) + 1;
    if (x < 0 || y < 0 || x >= W || y >= AH) return;
    let c = cache.get(hex);
    if (!c) {
      c = hexRgb(hex);
      cache.set(hex, c);
    }
    const i = (y * W + x) * 4;
    img.data[i] = c[0];
    img.data[i + 1] = c[1];
    img.data[i + 2] = c[2];
    img.data[i + 3] = 255;
  };
  const limpar = (x, y) => {
    const i = ((Math.round(y) + 1) * W + Math.round(x)) * 4;
    img.data[i + 3] = 0;
  };

  const { jx0, jx1, jy0, jy1, moldura: mo, mesa0, mesa1, rodape } = L;

  // ---- parede: papel listrado com motivo miudo, sombra do teto em cima
  for (let y = -1; y <= rodape; y++) {
    for (let x = 0; x < W; x++) {
      let cor = (x % 9 === 0 || x % 9 === 1) ? P.listra : P.base;
      if ((x + 4) % 9 === 0 && (y + (Math.floor((x + 4) / 9) % 2) * 5) % 10 === 0) cor = P.motivo;
      const teto = 1 - (y + 1) / 14;
      if (teto > limiar(x, y)) cor = escurecer(cor, 0.12);
      set(x, y, cor);
    }
  }
  // ---- lambri: rodameio + paineis de madeira
  for (let x = 0; x < W; x++) {
    set(x, rodape, M[0]);
    set(x, rodape + 1, M[1]);
    set(x, rodape + 2, M[3]);
  }
  const larguraPainel = Math.round(W / 6);
  for (let y = rodape + 3; y <= H; y++) {
    for (let x = 0; x < W; x++) {
      const px = x % larguraPainel;
      const borda = px < 3 || px >= larguraPainel - 2 || y < rodape + 6 || y > H - 4;
      let cor = borda ? M[2] : M[1];
      if (!borda) {
        if (px === 3 || y === rodape + 6) cor = M[3];
        else if (px === larguraPainel - 3 || y === H - 4) cor = M[0];
        else if ((y * 3 + Math.floor(Math.sin(x * 0.4 + y) * 2)) % 7 === 0) cor = M[2];
      } else if (px === 0) {
        cor = M[3];
      }
      set(x, y, cor);
    }
  }

  // ---- sombra da mesa na parede
  for (let y = mesa1 + 2; y < mesa1 + 6; y++) {
    for (let x = jx0 - 2; x < jx1 + 2; x++) {
      if ((mesa1 + 6 - y) / 4 > limiar(x, y)) set(x, y, escurecer(M[2], 0.25));
    }
  }

  // ---- moldura da janela
  for (let y = jy0 - mo; y < jy1 + mo; y++) {
    for (let x = jx0 - mo; x < jx1 + mo; x++) {
      if (dentroJanela(L, x, y)) continue;
      // distancia ate a borda externa da moldura (cantos arredondados)
      const dx = Math.min(x - (jx0 - mo), jx1 + mo - 1 - x);
      const dy = Math.min(y - (jy0 - mo), jy1 + mo - 1 - y);
      const d = Math.min(dx, dy);
      if (dx < 2 && dy < 2 && dx + dy < 2) continue;
      let cor;
      if (d === 0) cor = M[4];
      else if (d === 1) cor = y < jy0 || x < jx0 ? M[0] : M[1];
      else if (d === mo - 1) cor = y >= jy1 ? M[0] : M[3];
      else cor = tom(0.3 + (y - jy0) / (jy1 - jy0) * 0.3, x, y, M.slice(0, 3));
      set(x, y, cor);
    }
  }
  // borda interna do vao: sombra em cima/esquerda, luz embaixo
  for (let y = jy0 - 1; y <= jy1; y++) {
    for (let x = jx0 - 1; x <= jx1; x++) {
      if (dentroJanela(L, x, y)) continue;
      const viz = dentroJanela(L, x + 1, y) || dentroJanela(L, x - 1, y) || dentroJanela(L, x, y + 1) || dentroJanela(L, x, y - 1);
      if (!viz) continue;
      set(x, y, y > jy1 - 3 ? M[0] : x > (jx0 + jx1) / 2 && y > jy0 + 3 ? M[2] : M[4]);
    }
  }
  // o vao da janela fica transparente (o ceu e a paisagem aparecem por tras)
  for (let y = jy0; y < jy1; y++) for (let x = jx0; x < jx1; x++) if (dentroJanela(L, x, y)) limpar(x, y);
  // trinco de latao no meio de baixo
  const tx = Math.round((jx0 + jx1) / 2);
  for (const [dx, dy, i] of [[-2, 1, 1], [-1, 1, 0], [0, 1, 1], [1, 1, 2], [-1, 2, 2], [0, 2, 3]]) set(tx + dx, jy1 + dy, LATAO[i]);

  // ---- mesinha
  for (let y = mesa0; y <= mesa1 + 2; y++) {
    for (let x = jx0 - 3; x < jx1 + 3; x++) {
      const canto = (x === jx0 - 3 || x === jx1 + 2) && (y === mesa0 || y === mesa1 + 2);
      if (canto) continue;
      let cor;
      if (y === mesa0) cor = M[0];
      else if (y < mesa1) {
        const veio = Math.sin(x * 0.11 + Math.sin(x * 0.05 + y * 1.7) * 2 + y * 2.3);
        cor = veio > 0.82 ? M[2] : veio < -0.9 ? M[0] : M[1];
        if (y === mesa1 - 1) cor = M[1];
      } else if (y === mesa1) cor = M[0];
      else if (y === mesa1 + 1) cor = M[2];
      else cor = M[3];
      set(x, y, cor);
    }
  }
  // maos-francesas sob a mesa
  for (const xb of [jx0 + 8, jx1 - 9]) {
    for (let k = 0; k < 9; k++) {
      const larg = Math.max(1, 6 - Math.floor(k * 0.7));
      for (let j = 0; j < larg; j++) {
        const x = xb + (xb < tx ? j : -j) + (xb < tx ? -2 : 2);
        set(x, mesa1 + 3 + k, j === larg - 1 ? M[3] : j === 0 ? M[1] : M[2]);
      }
    }
  }

  // ---- encostos dos bancos nas laterais, com toalhinha de renda
  const bw = L.banco;
  for (const lado of [-1, 1]) {
    for (let y = L.bancoTopo; y <= H; y++) {
      for (let k = 0; k < bw; k++) {
        const x = lado < 0 ? k : W - 1 - k;
        const dentro = bw - 1 - k;
        const dy = y - L.bancoTopo;
        if (dentro < 6 && dy < 6 && (6 - dentro) ** 2 + (6 - dy) ** 2 > 36) continue;
        let cor;
        if (dentro === 0 || dy === 0 || (dentro < 6 && dy < 6 && (6 - dentro) ** 2 + (6 - dy) ** 2 > 25)) cor = E[0];
        else if (dentro === 1 || dy === 1) cor = E[1];
        else {
          // gomos verticais acolchoados
          const gomo = (k + 1) % 5;
          cor = gomo === 0 ? E[3] : gomo === 1 ? E[0] : gomo === 4 ? E[2] : E[1];
          if (dy > 3 && (dy + Math.floor(k / 5) * 4) % 8 === 0 && gomo === 2) cor = E[4];
        }
        set(x, y, cor);
      }
    }
    // toalhinha de renda no alto do encosto
    const t0 = L.bancoTopo + 3;
    for (let y = t0; y < t0 + 8; y++) {
      for (let k = 2; k < bw - 2; k++) {
        const x = lado < 0 ? k : W - 1 - k;
        const bico = y === t0 + 7 && k % 3 !== 1;
        if (bico) continue;
        const furo = (k + y) % 4 === 0 && y > t0 && y < t0 + 6;
        set(x, y, furo ? '#d8d2c6' : y === t0 + 6 ? '#ece6da' : '#fbf8f0');
      }
    }
    // assento (almofada) la' embaixo
    const ya = H - 8;
    for (let y = ya; y <= H; y++) {
      for (let k = 0; k < bw + 6; k++) {
        const x = lado < 0 ? k : W - 1 - k;
        set(x, y, y === ya ? E[0] : y === ya + 1 ? E[1] : k > bw + 3 ? E[3] : E[2]);
      }
    }
  }

  // ---- cortina presa de um lado
  const borla = desenharCortina(set, L, C, ladoCortina);

  // ---- arandela do outro lado e letreiro do mesmo lado da cortina
  const ladoLamp = ladoCortina === 'esq' ? 1 : -1;
  const lampX = ladoLamp > 0 ? W - Math.round(W * 0.062) : Math.round(W * 0.062);
  const lampY = Math.round(H * 0.25);
  const letreiro = {
    w: 22,
    h: 9,
    x: ladoLamp > 0 ? Math.round(W * 0.062) - 11 : W - Math.round(W * 0.062) - 11,
    y: Math.round(H * 0.24),
  };
  // painel do letreiro: moldura de latao e vidro escuro
  for (let y = letreiro.y; y < letreiro.y + letreiro.h; y++) {
    for (let x = letreiro.x; x < letreiro.x + letreiro.w; x++) {
      const borda = x === letreiro.x || y === letreiro.y || x === letreiro.x + letreiro.w - 1 || y === letreiro.y + letreiro.h - 1;
      set(x, y, borda ? (y === letreiro.y || x === letreiro.x ? LATAO[1] : LATAO[2]) : (x + y) % 2 ? '#1c1a20' : '#221f26');
    }
  }
  set(letreiro.x + 1, letreiro.y + 1, '#3a3640');
  set(letreiro.x + 2, letreiro.y + 1, '#3a3640');
  // suporte do letreiro
  set(letreiro.x + 5, letreiro.y - 1, LATAO[2]);
  set(letreiro.x + letreiro.w - 6, letreiro.y - 1, LATAO[2]);

  const canvas = novoCanvas(W, AH);
  canvas.getContext('2d').putImageData(img, 0, 0);
  const ctx = canvas.getContext('2d');

  // arandela: braco de latao e cupula de vidro em tulipa
  const arandela = sprite([
    '..aGGGGGa..',
    '.aGGWWWGGa.',
    '.aGWWyWWGa.',
    '..aGWyWGa..',
    '...aGGGa...',
    '....bBb....',
    '...bBBBb...',
    '....bBb....',
    '.....b.....',
    '.....b.....',
    '.....bb..p.',
    '......bbpPp',
    '.......bpPp',
    '........pPp',
    '.........p.',
  ], { a: '#d8c4a0', G: '#fff0d4', W: '#fffaf0', y: '#ffe08a', b: LATAO[2], B: LATAO[1], p: LATAO[3], P: LATAO[0] }, '#5a4428');
  const lampImg = ladoLamp > 0 ? arandela : espelhado(arandela);
  const lampX0 = ladoLamp > 0 ? lampX - 7 : lampX - lampImg.width + 8;
  ctx.drawImage(lampImg, lampX0, lampY + 1);
  const luz = { x: lampX0 + (ladoLamp > 0 ? 6 : lampImg.width - 7), y: lampY + 3 };

  // ---- itens da mesa
  const ladoItens = ladoCortina === 'esq' ? 1 : -1;
  const posX = (f) => (ladoItens > 0 ? Math.round(jx0 + f * (jx1 - jx0)) : Math.round(jx1 - f * (jx1 - jx0)));
  const baseMesa = mesa0 + 4;
  const colocar = (img2, f) => {
    const x = posX(f) - Math.floor(img2.width / 2);
    const y = baseMesa - img2.height + 2;
    ctx.drawImage(img2, x, y + 1);
    return { x, y, w: img2.width, h: img2.height };
  };
  const ordem = [0.27, 0.86];
  const postos = itens.map((tipo, i) => ({ tipo, ...colocar(spriteItem(tipo, rng), ordem[i]) }));
  const xic = sprite(XICARA, { w: '#f8f4ec', t: '#a85a26', T: '#d0864a', h: '#e8e2d6', p: escolher(rng, ['#6a8ad0', '#d87a90', '#6ab08a']), P: '#f8f4ec', s: '#d8d0c4', o: '#ece6dc', O: '#c4bcb0' }, '#5a4a40');
  const xicara = colocar(xic, 0.6);

  return {
    canvas,
    borla,
    luz,
    letreiro,
    xicara: { x: xicara.x + 1, y: xicara.y + 1, w: 9 },
    itens: postos,
  };
}

function desenharCortina(set, L, C, lado) {
  const { jx0, jx1, jy0, jy1 } = L;
  const espelho = (x) => (lado === 'esq' ? x : jx0 + jx1 - 1 - x);
  const topo = jy0 - 7;
  const amarra = jy0 + Math.round((jy1 - jy0) * 0.5);
  const fim = jy1 + 3;
  const esq = jx0 - 7;
  for (let y = topo; y <= fim; y++) {
    let dir;
    if (y <= amarra) {
      const f = (y - topo) / (amarra - topo);
      dir = jx0 + 17 - (12 * (f * f * (3 - 2 * f)));
    } else {
      const f = (y - amarra) / (fim - amarra);
      dir = jx0 + 5 + 7 * Math.sqrt(f);
    }
    const largura = dir - esq;
    for (let x = esq; x <= Math.round(dir); x++) {
      const q = (x - esq) / largura;
      const dobra = Math.cos(q * Math.PI * 2 * 3.5 + 0.6);
      let v = 0.45 - dobra * 0.3 + q * 0.2;
      if (x >= Math.round(dir) - 1) v = 0.95;
      if (y < topo + 2) v = 0.85;
      if (y === fim) v = 0.1;
      if (Math.abs(y - amarra) < 2) v += 0.15;
      set(espelho(x), y, tom(v, x, y, C));
    }
    if (y === fim) for (let x = esq; x <= Math.round(dir); x += 2) set(espelho(x), y + 1, C[2]);
  }
  // cordao dourado na amarracao
  for (let x = esq; x <= jx0 + 6; x++) {
    set(espelho(x), amarra - 1, LATAO[1]);
    set(espelho(x), amarra, LATAO[2]);
  }
  // varao de latao
  for (let x = jx0 - 9; x <= jx1 + 8; x++) {
    set(x, topo - 1, LATAO[1]);
    set(x, topo, LATAO[2]);
  }
  return { x: espelho(jx0 + 6), y: amarra + 1, lado: lado === 'esq' ? 1 : -1 };
}
