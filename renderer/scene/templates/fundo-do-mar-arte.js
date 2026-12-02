// Pintura estatica e sprites do template FUNDO DO MAR: recife (rochas, corais, areia, conchas,
// estrelas-do-mar, bau ou ruina), kelp, leque-do-mar e os bichos (cardume, peixe-palhaco,
// tartaruga, caranguejo, cavalo-marinho, ostra e o sino da agua-viva).
import { hexRgb, limiar, clarear, escurecer } from '../cor.js';
import { novoCanvas, pintarPixels, sprite, espelhado } from '../sprites.js';
import { entre, inteiro, escolher, fbm, ruido1D } from '../sorteio.js';

// escolhe entre tons vizinhos com pontilhado: v em [0, 1] percorre a lista
export function tom(v, x, y, tons) {
  const f = Math.max(0, Math.min(0.9999, v)) * (tons.length - 1);
  const lo = Math.floor(f);
  return f - lo > limiar(x, y) ? tons[lo + 1] : tons[lo];
}

// tela de pixels com cache de cor, para pintar tudo de uma vez e virar canvas no fim
export class Raster {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.img = new ImageData(w, h);
    this.cache = new Map();
  }

  set(x, y, hex) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    let c = this.cache.get(hex);
    if (!c) {
      c = hexRgb(hex);
      this.cache.set(hex, c);
    }
    const i = (y * this.w + x) * 4;
    this.img.data[i] = c[0];
    this.img.data[i + 1] = c[1];
    this.img.data[i + 2] = c[2];
    this.img.data[i + 3] = 255;
  }

  pintado(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return false;
    return this.img.data[(y * this.w + x) * 4 + 3] > 0;
  }

  canvas() {
    const c = novoCanvas(this.w, this.h);
    c.getContext('2d').putImageData(this.img, 0, 0);
    return c;
  }
}

// ------------------------------------------------------------------ paletas

// cada cor de coral e' uma rampa: claro, base, sombra, contorno
export const TEMAS_CORAL = {
  tropical: {
    rosa: ['#ffc6dc', '#ff86b4', '#d6508a', '#86284f'],
    laranja: ['#ffd6a0', '#ff9c4c', '#d6692c', '#86391a'],
    lilas: ['#e2d0ff', '#b08cff', '#7a5ad0', '#46307c'],
    amarelo: ['#fff2aa', '#ffd84c', '#d6a62a', '#82601a'],
    turquesa: ['#bafff0', '#5ae6cc', '#2aa6a0', '#186060'],
  },
  quente: {
    rosa: ['#ffbcb2', '#ff7c6c', '#d6483e', '#842420'],
    laranja: ['#ffe2a2', '#ffae4a', '#de782c', '#88441a'],
    lilas: ['#ffb4e2', '#f272ba', '#c0408c', '#702050'],
    amarelo: ['#fff2b2', '#ffcc52', '#de9a32', '#885a1a'],
    turquesa: ['#ffdcc6', '#ffa88c', '#d67860', '#844436'],
  },
  pastel: {
    rosa: ['#ffe0ec', '#ffb2cc', '#e07ea2', '#90486a'],
    laranja: ['#fff0d0', '#ffd09a', '#e0a46a', '#8e6440'],
    lilas: ['#f0e6ff', '#d2bcff', '#a08ad8', '#5e4e8a'],
    amarelo: ['#fffbe0', '#fff0a2', '#e0c870', '#8a7a40'],
    turquesa: ['#e2fff6', '#aef0dc', '#78c8b4', '#467a70'],
  },
  frio: {
    rosa: ['#ffc8f0', '#ff8ad8', '#c656aa', '#782e66'],
    laranja: ['#c8e6ff', '#7cbcff', '#4a82d6', '#24467c'],
    lilas: ['#dcd0ff', '#a090ff', '#6a5ad6', '#38307e'],
    amarelo: ['#e6ffc0', '#b4f070', '#7cbc44', '#3e6a24'],
    turquesa: ['#c0fff8', '#5af0e6', '#26b0b4', '#146468'],
  },
};

// brilho da bioluminescencia, por tema
export const BRILHOS = {
  tropical: ['#5cfff0', '#ff6ee6', '#a8ff6a'],
  quente: ['#ffb060', '#ff6ec8', '#6affe0'],
  pastel: ['#a0fff0', '#ffa0f0', '#c8b0ff'],
  frio: ['#4cf0ff', '#6a8cff', '#c86aff'],
};

export const ROCHAS = {
  ametista: ['#b6a6c8', '#8c7ca4', '#685a82', '#483e60', '#2c2642'],
  basalto: ['#9eacba', '#76869a', '#586878', '#3e4a5c', '#283040'],
  arenito: ['#cab49c', '#a28a74', '#7c6856', '#58483e', '#3a302a'],
};

const AREIA = ['#fff0c8', '#f0daa6', '#dcc08a', '#bc9e6a', '#8e744e'];
const ALGA = ['#9ccc6a', '#72a650', '#50823e', '#36602e'];

// ------------------------------------------------------------------ peixes e bichos

// peixinho de cardume (7x3), olhando para a direita: f cauda, s dorso, c corpo, b barriga, e olho
const PEIXINHO = {
  a: ['f.ssss.', '.fcccec', 'f.bbbb.'],
  b: ['..ssss.', 'ffcccec', '..bbbb.'],
};

export const ESPECIES = {
  donzela: { s: '#2a64c4', c: '#4aa2f4', b: '#c4e8ff', f: '#ffd444', e: '#0e1228' },
  cirurgiao: { s: '#d89a10', c: '#ffd23a', b: '#fff2a8', f: '#f0b424', e: '#1a1408' },
  sardinha: { s: '#46688c', c: '#b4c8da', b: '#f2f8ff', f: '#8ca2ba', e: '#0e1820' },
  antias: { s: '#e04c88', c: '#ff8cb4', b: '#ffd4e4', f: '#ffb444', e: '#2a1020' },
  verdinho: { s: '#2a8a6a', c: '#5ad8a0', b: '#d4ffe8', f: '#2ab0d0', e: '#0e1a16' },
};

const PALHACO = {
  a: ['...owo...', 'o.wowowo.', 'oowowoweo', 'o.wOwOwO.', '...O.O...'],
  b: ['...owo...', '.owowowo.', 'oowowoweo', '.OwOwOwO.', '...O.O...'],
};
const CORES_PALHACO = { o: '#ff8a2a', O: '#e0641a', w: '#fffaf0', e: '#140c10' };

const CARANGUEJO = {
  a: ['c.e...e.c', 'cc.rrr.cc', '.rrrRrrr.', '..rrrrr..', '.l.l.l.l.'],
  b: ['c.e...e.c', 'cc.rrr.cc', '.rrrRrrr.', '..rrrrr..', 'l.l...l.l'],
  pinca: ['.c.e...e.c.', 'cc..rrr..cc', '.c.rrRrr.c.', '...rrrrr...', '..l.l.l.l..'],
};
const CORES_CARANGUEJO = { c: '#ff7a48', r: '#e8583a', R: '#ff9c6c', e: '#140c0c', l: '#b43a22' };

// cavalo-marinho de perfil, olhando para a direita
const CAVALO = [
  '..hd..',
  '.hhhe.',
  '..hhhh',
  '..hh..',
  '.dhh..',
  'dhhb..',
  'dhhb..',
  '.hhb..',
  '..hb..',
  '..h.h.',
  '...hh.',
];
const CORES_CAVALO = [
  { h: '#ffc04a', d: '#e0862a', b: '#ffe28c', e: '#201010' },
  { h: '#ff9ab8', d: '#d8628a', b: '#ffd0de', e: '#201018' },
  { h: '#b6e05a', d: '#7cae34', b: '#e2f8a8', e: '#101a10' },
];

// tartaruga: casco e cabeca; as nadadeiras sao desenhadas a cada quadro
const TARTARUGA = [
  '.......cccccc..........',
  '.....ccbaabaacc........',
  '....cbaabbaabbac.......',
  '...cbbaabcbaabbbc..kkk.',
  '..cbbbbcbbbbcbbbbckkkkk',
  '.ccccccccccccccccckkekk',
  '..pppppppppppppppKkkKk.',
  '...pppppppppppppp.KK...',
];
const CORES_TARTARUGA = {
  a: '#b8ac5a', b: '#8a8040', c: '#56502a', k: '#8cb6a2', K: '#5c8676', e: '#101010', p: '#ecdca4',
};

export function construirBichos(rng, especie, especie2) {
  const par = (mapa, cores, contorno) => {
    const d = sprite(mapa, cores, contorno);
    return { 1: d, [-1]: espelhado(d) };
  };
  const ladoA = (cores) => ({ a: par(PEIXINHO.a, cores, null), b: par(PEIXINHO.b, cores, null) });
  return {
    peixe: ladoA(ESPECIES[especie]),
    peixe2: ladoA(ESPECIES[especie2]),
    palhaco: { a: par(PALHACO.a, CORES_PALHACO, '#2a1208'), b: par(PALHACO.b, CORES_PALHACO, '#2a1208') },
    caranguejo: {
      a: sprite(CARANGUEJO.a, CORES_CARANGUEJO, null),
      b: sprite(CARANGUEJO.b, CORES_CARANGUEJO, null),
      pinca: sprite(CARANGUEJO.pinca, CORES_CARANGUEJO, null),
    },
    cavalo: par(CAVALO, escolher(rng, CORES_CAVALO), '#3a2016'),
    tartaruga: par(TARTARUGA, CORES_TARTARUGA, '#2a2a18'),
  };
}

export const NADADEIRA = { claro: '#8cb6a2', escuro: '#5c8676', contorno: '#2a3a30' };

function dentroPoligono(px, py, pts) {
  let dentro = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

// manta vista de cima, nadando para a direita: 8 quadros da batida das asas (a envergadura
// encolhe quando a asa sobe ou desce, como passaro visto de cima)
export function quadrosArraia() {
  const W = 30;
  const Hh = 25;
  const cx = 19;
  const cy = 12;
  const COR = { base: '#34406a', longe: '#2a3456', borda: '#6a7cb4', ombro: '#dfe6f4', dorso: '#44528a', contorno: '#161c34' };
  const quadros = [];
  for (let q = 0; q < 8; q++) {
    const fase = (q / 8) * Math.PI * 2;
    const env = 11 * (0.5 + 0.5 * Math.abs(Math.cos(fase)) * 0.9 + 0.05);
    const recuo = -1.5 - Math.sin(fase) * 2;
    const pts = [
      [7.5, 0], [5.5, -2.2], [recuo, -env * 0.86], [-4.2, -2.4], [-6, 0], [-4.2, 2.4], [recuo + 0.5, env], [5.5, 2.2],
    ];
    const dentro = (x, y) => dentroPoligono(x - cx + 0.5, y - cy + 0.5, pts);
    const c = pintarPixels(W, Hh, (x, y) => {
      const lx = x - cx + 0.5;
      const ly = y - cy + 0.5;
      // chifres cefalicos e cauda
      if ((Math.abs(ly) > 1 && Math.abs(ly) < 2.6 && lx > 6 && lx < 9) && !(Math.abs(ly) < 1.6 && lx > 8)) return COR.base;
      if (Math.abs(ly - Math.sin(lx * 0.35) * 0.4) < 0.55 && lx < -5 && lx > -18) return lx < -14 ? COR.longe : COR.contorno;
      if (!dentro(x, y)) {
        const viz = dentro(x - 1, y) || dentro(x + 1, y) || dentro(x, y - 1) || dentro(x, y + 1);
        return viz ? COR.contorno : null;
      }
      if (!dentro(x + 1, y) || (!dentro(x + 1, y - 1) && ly < 0) || (!dentro(x + 1, y + 1) && ly > 0)) return COR.borda;
      if (lx > -1 && lx < 2 && Math.abs(ly) > 2.6 && Math.abs(ly) < 4.6) return COR.ombro;
      if (Math.abs(ly) < 1.3 && lx > -5) return COR.dorso;
      return ly < 0 ? COR.longe : COR.base;
    });
    quadros.push(c);
  }
  return { 1: quadros, [-1]: quadros.map((c) => espelhado(c)), cx, cy };
}

// ------------------------------------------------------------------ agua-viva

export const CORES_AGUA_VIVA = [
  { sino: '#ffb4dc', borda: '#ffe4f2', miolo: '#ff78b4', tentaculo: '#ffcce6', brilho: '#ff8ee0' },
  { sino: '#c8b4ff', borda: '#ece4ff', miolo: '#9a7cff', tentaculo: '#ddd0ff', brilho: '#a890ff' },
  { sino: '#a8dcff', borda: '#e4f6ff', miolo: '#6ab0ff', tentaculo: '#cceaff', brilho: '#6ad8ff' },
  { sino: '#ffc8a0', borda: '#fff0e0', miolo: '#ff9a6a', tentaculo: '#ffe0c8', brilho: '#ffb070' },
];

// sino da agua-viva em 4 quadros do pulso: largo e baixo (relaxado) ate estreito e alto
export function sinosAguaViva(cores) {
  const formas = [
    { w: 11, h: 5 },
    { w: 10, h: 6 },
    { w: 8, h: 7 },
    { w: 9, h: 6 },
  ];
  return formas.map(({ w, h }) => {
    const L = 11;
    const meio = (L - 1) / 2;
    const c = pintarPixels(L, h + 1, (x, y) => {
      const nx = (x - meio) / (w / 2);
      const ny = (h - y) / h;
      if (nx * nx + ny * ny > 1.02) return null;
      if (y === h) return Math.abs(nx) < 0.95 ? cores.borda : null;
      if (y === 0 || nx * nx + ny * ny > 0.72) return cores.borda;
      if (y >= h - 2 && Math.abs(x - meio) <= 2 && (x + y) % 2 === 0) return cores.miolo;
      if (nx < -0.15 && ny > 0.45) return clarear(cores.sino, 0.45);
      return cores.sino;
    });
    return { img: c, w, h };
  });
}

// ------------------------------------------------------------------ objetos do recife

const BAU = [
  '..llllllllllll..',
  '.lLLLLLLLLLLLLl.',
  '.lLgLLLLLLLLgLl.',
  '.kGgGkGgGGgkGgk.',
  'GgGGGGGGGGGGGGgG',
  'bwwwwwwGGwwwwwwb',
  'bwwwwwwGkwwwwwwb',
  'bWWWWWWWWWWWWWWb',
  'bwwwwwwwwwwwwwwb',
  'bwwwwwwwwwwwwwwb',
  'bWWWWWWWWWWWWWWb',
];
const CORES_BAU = {
  l: '#4a2c18', L: '#6a4226', g: '#ffe070', G: '#e0a82a', k: '#2a160c',
  W: '#6c4224', w: '#a8703e', b: '#5a361c',
};

// anfora deitada, boca para a direita
const ANFORA = [
  '..aAAAAa.hh..',
  '.aAaaaaaah.ML',
  'aAaaaaaaaasMk',
  'aaaaaaaaaasMk',
  '.saaaaaash.ML',
  '..ssssss.hh..',
];
const CORES_ANFORA = { a: '#c87a4c', A: '#eaa676', s: '#8a4a2a', h: '#a85a34', M: '#dc8e5e', L: '#a85a34', k: '#3a1a0e' };

const ESTRELA = [
  '...o...',
  'oooOooo',
  '.ooOoo.',
  '.oo.oo.',
  'o.....o',
];
const CORES_ESTRELA = [
  { o: '#ff8a4a', O: '#ffc48a' },
  { o: '#e84a4a', O: '#ff9a8a' },
  { o: '#b45ad8', O: '#e0a8ff' },
  { o: '#ffb43a', O: '#ffe08a' },
];

const VIEIRA = ['.ppp.', 'pPpPp', 'pPpPp', '.bpb.'];
const CARAMUJO = ['..sss.', '.sSsss', 'ss.ss.'];
const CORES_CONCHAS = [
  { p: '#ffc8c0', P: '#e88a88', b: '#c86a6a', s: '#f0d8b0', S: '#c89a6a' },
  { p: '#fff0d0', P: '#e0b890', b: '#b88a60', s: '#ffd0e0', S: '#d890a8' },
];

export const OSTRA = {
  fechada: [
    '..aaaaaaaa..',
    '.aAaAaAaAaa.',
    'aAaAaAaAaAaa',
    'bbbbbbbbbbbb',
    '.bBbBbBbBbb.',
  ],
  aberta: [
    '...aaaaaa...',
    '..aAaAaAaa..',
    '.aAaAaAaAaa.',
    'aaaaaaaaaaaa',
    '.iiiiiiiiii.',
    '.ffffPPffff.',
    '.fffPQQPfff.',
    'bbbbbbbbbbbb',
    '.bBbBbBbBbb.',
  ],
};
const CORES_OSTRA = {
  a: '#a49ab4', A: '#cac0d8', b: '#8a80a0', B: '#b4aac6', i: '#e6e0f4', f: '#ffb8c4', P: '#e8e8f0', Q: '#ffffff',
};

export function spritesOstra() {
  return {
    fechada: sprite(OSTRA.fechada, CORES_OSTRA, '#3a3448'),
    aberta: sprite(OSTRA.aberta, CORES_OSTRA, '#3a3448'),
  };
}

// ------------------------------------------------------------------ kelp e leque

// um talo de kelp reto (o balanco e' por fatias na hora de desenhar); base em baixo
export function pintarKelp(rng, altura) {
  const larg = 17;
  const meio = 8;
  const R = new Raster(larg, altura);
  const TONS = ['#c8c45a', '#a4a43c', '#7c8430', '#566024'];
  const BEXIGA = ['#e8d46a', '#b89c3a'];
  const curva = rng() * 6;
  const cx = (y) => meio + Math.round(Math.sin(y * 0.05 + curva) * 1.3);
  for (let y = 0; y < altura; y++) {
    R.set(cx(y), y, TONS[2]);
    if (y > altura * 0.45) R.set(cx(y) + 1, y, TONS[3]);
  }
  let lado = rng() < 0.5 ? -1 : 1;
  for (let y = altura - inteiro(rng, 8, 12); y > 4; y -= inteiro(rng, 4, 6)) {
    lado = -lado;
    const comp = inteiro(rng, 4, 7) - (y < altura * 0.2 ? 1 : 0);
    const x0 = cx(y) + (lado > 0 ? 1 : 0);
    // folha subindo para fora, com espessura de 2 px e a ponta mais clara
    for (let k = 1; k <= comp; k++) {
      const x = x0 + lado * k;
      const yy = y - Math.round(k * 0.6);
      R.set(x, yy, k === comp ? TONS[0] : TONS[1]);
      if (k < comp) R.set(x, yy + 1, TONS[2]);
      if (k > 1 && k < comp - 1 && k % 2 === 0) R.set(x, yy - 1, TONS[1]);
    }
    if (rng() < 0.7) {
      R.set(x0 + lado, y + 1, BEXIGA[0]);
      R.set(x0 + lado, y + 2, BEXIGA[1]);
    }
  }
  // folhas abertas no topo, perto da superficie
  for (let k = 0; k < 3; k++) {
    const l = k % 2 ? 1 : -1;
    for (let j = 1; j <= 5; j++) R.set(cx(0) + l * j, k + Math.round(j * 0.3), j === 5 ? TONS[0] : TONS[1]);
  }
  return { canvas: R.canvas(), larg, meio };
}

// leque-do-mar (gorgonia): treliça em leque sobre um tronquinho
export function pintarLeque(rng, raio, rampa) {
  const L = raio * 2 + 3;
  const A = raio + 4;
  const bx = raio + 1;
  const by = A - 1;
  const borda = ruido1D(rng, 16);
  const nNervuras = inteiro(rng, 6, 8);
  const nervuras = Array.from({ length: nNervuras }, (_, i) => -Math.PI + ((i + 0.5) / nNervuras) * Math.PI);
  const R = new Raster(L, A);
  const bio = [];
  for (let y = 0; y < A; y++) {
    for (let x = 0; x < L; x++) {
      const dx = x + 0.5 - bx;
      const dy = y + 0.5 - by;
      const ang = Math.atan2(dy, dx);
      if (ang > -0.25 || ang < -Math.PI + 0.25) continue;
      const d = Math.hypot(dx, dy * 1.15);
      const lim = raio * (0.78 + 0.22 * borda(((ang + Math.PI) / Math.PI) * 10));
      if (d > lim || d < 2.5) continue;
      const nervura = nervuras.some((n) => Math.abs(ang - n) * d < 0.6);
      const malha = (x * 2 + y) % 5 === 0 || (x * 2 - y + 50) % 5 === 0;
      const bordaExt = d > lim - 1.2;
      if (!(nervura || malha || bordaExt)) continue;
      const luz = -dx / raio * 0.3 - dy / raio * 0.2;
      const cor = bordaExt ? rampa[1] : nervura ? (luz > 0.1 ? rampa[0] : rampa[1]) : luz > 0.15 ? rampa[0] : rampa[2];
      R.set(x, y, cor);
      if (bordaExt && rng() < 0.12) bio.push({ x, y });
    }
  }
  for (let y = by - 3; y < A; y++) {
    R.set(bx, y, rampa[3]);
    R.set(bx - 1, y, rampa[2]);
  }
  return { canvas: R.canvas(), bx, by, bio };
}

// ------------------------------------------------------------------ fundo distante

// silhuetas ao longe (niveis 1 = mais longe, 2 = mais perto), coloridas pela agua a cada minuto
export function formaLonge(W, H, S, yAreia, rng) {
  const niveis = new Int8Array(W * H);
  const f1 = fbm(rng, 3);
  const f2 = fbm(rng, 3, true);
  const d1 = rng() * 40;
  const d2 = rng() * 40;
  const topo1 = Array.from({ length: W }, (_, x) => Math.round(H * 0.5 + (1 - f2(x / 34 + d1)) * H * 0.18));
  const topo2 = Array.from({ length: W }, (_, x) => Math.round(yAreia - 8 - f1(x / 26 + d2) * H * 0.16));
  for (let x = 0; x < W; x++) {
    for (let y = topo1[x]; y < H; y++) niveis[y * W + x] = 1;
    for (let y = topo2[x]; y < H; y++) niveis[y * W + x] = 2;
  }
  // kelp distante: talos finos subindo do recife ao longe
  const nKelp = inteiro(rng, 4, 7);
  for (let i = 0; i < nKelp; i++) {
    const x0 = inteiro(rng, 4, W - 5);
    const topo = Math.round(entre(rng, S + 8, H * 0.38));
    const fase = rng() * 6;
    for (let y = topo; y < topo1[x0] + 2; y++) {
      const x = x0 + Math.round(Math.sin(y * 0.06 + fase) * 1.5);
      if (x >= 0 && x < W && !niveis[y * W + x]) niveis[y * W + x] = 1;
      if ((y + i) % 5 === 0) {
        const l = (y + i) % 10 === 0 ? 1 : -1;
        for (let k = 1; k <= 2; k++) {
          const xx = x + l * k;
          if (xx >= 0 && xx < W && !niveis[(y - k + 1) * W + xx]) niveis[(y - k + 1) * W + xx] = 1;
        }
      }
    }
  }
  // arcos de pedra ao longe (um buraco na silhueta perto)
  if (rng() < 0.6) {
    const cx = inteiro(rng, Math.round(W * 0.3), Math.round(W * 0.7));
    const r = inteiro(rng, 5, 8);
    const cy = topo2[cx] + r + 3;
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (x < 0 || x >= W || y < 0 || y >= H) continue;
        if ((x - cx) ** 2 + ((y - cy) * 1.3) ** 2 <= r * r && y < yAreia - 2) niveis[y * W + x] = 1;
      }
    }
  }
  return niveis;
}

// ------------------------------------------------------------------ recife

function cerebro(R, cx, base, rx, ry, rampa, bio, rng) {
  const fase = rng() * 9;
  for (let y = Math.floor(base - ry); y <= base; y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const nx = (x + 0.5 - cx) / rx;
      const ny = (y + 0.5 - base) / ry;
      const d = nx * nx + ny * ny;
      if (d > 1) continue;
      const borda = d > 0.78;
      const sulco = Math.sin(x * 1.25 + Math.sin(y * 0.95 + x * 0.35 + fase) * 2.4) > 0.5;
      const luz = 0.45 + nx * 0.35 - ny * 0.4;
      let cor;
      if (borda && (ny > -0.5 || nx > 0.2)) cor = rampa[3];
      else if (sulco) cor = luz < 0.35 ? rampa[1] : rampa[2];
      else cor = tom(1 - luz, x, y, rampa.slice(0, 3));
      R.set(x, y, cor);
    }
  }
  bio.push({ x: Math.round(cx - rx * 0.3), y: Math.round(base - ry * 0.75) }, { x: Math.round(cx + rx * 0.35), y: Math.round(base - ry * 0.55) });
}

function galhos(R, x, y, ang, comp, esp, prof, rampa, bio, rng) {
  let px = x;
  let py = y;
  for (let k = 0; k < comp; k++) {
    px += Math.cos(ang);
    py += Math.sin(ang);
    const ix = Math.round(px);
    const iy = Math.round(py);
    R.set(ix, iy, k === comp - 1 && prof >= 2 ? rampa[0] : rampa[1]);
    if (esp > 1) {
      R.set(ix + 1, iy, rampa[2]);
      R.set(ix - 1, iy, rampa[3]);
    } else if (k % 2 === 0) {
      R.set(ix + 1, iy, rampa[2]);
    }
    ang += (rng() - 0.5) * 0.25;
  }
  if (prof >= 2 || comp < 3) {
    R.set(Math.round(px), Math.round(py) - 1, rampa[0]);
    bio.push({ x: Math.round(px), y: Math.round(py) - 1 });
    return;
  }
  const n = rng() < 0.35 ? 3 : 2;
  for (let i = 0; i < n; i++) {
    const a = ang + (i - (n - 1) / 2) * entre(rng, 0.55, 0.8);
    galhos(R, px, py, a, Math.max(2, Math.round(comp * entre(rng, 0.6, 0.8))), Math.max(1, esp - 1), prof + 1, rampa, bio, rng);
  }
}

function tubos(R, x0, base, rampa, bio, rng) {
  const n = inteiro(rng, 2, 4);
  let x = x0;
  for (let i = 0; i < n; i++) {
    const larg = inteiro(rng, 3, 4);
    const alt = inteiro(rng, 6, 13);
    const topo = base - alt;
    for (let y = topo; y <= base; y++) {
      for (let k = 0; k < larg; k++) {
        let cor = k === 0 ? rampa[0] : k === larg - 1 ? rampa[2] : rampa[1];
        if (y === topo) cor = k === 0 || k === larg - 1 ? rampa[1] : rampa[3];
        if (y === topo + 1 && k > 0 && k < larg - 1) cor = rampa[3];
        if (y > topo + 2 && (y + i * 3) % 6 === 0 && k > 0) cor = rampa[2];
        R.set(x + k, y, cor);
      }
    }
    R.set(x, topo - 1, rampa[0]);
    R.set(x + larg - 1, topo - 1, rampa[1]);
    bio.push({ x: x + 1, y: topo });
    x += larg - (rng() < 0.5 ? 1 : 0);
  }
}

function mesa(R, cx, y, rx, rampa) {
  for (let x = Math.round(cx - rx); x <= Math.round(cx + rx); x++) {
    const d = Math.abs(x - cx) / rx;
    R.set(x, y, d > 0.85 ? rampa[1] : rampa[0]);
    R.set(x, y + 1, rampa[1]);
    if (d < 0.9) R.set(x, y + 2, rampa[3]);
  }
  R.set(Math.round(cx), y + 3, rampa[2]);
  R.set(Math.round(cx), y + 4, rampa[2]);
}

function dedos(R, cx, base, rampa, rng) {
  const n = inteiro(rng, 4, 7);
  for (let i = 0; i < n; i++) {
    const x = cx + i - Math.floor(n / 2) + (i % 2);
    const alt = inteiro(rng, 3, 6);
    for (let k = 0; k < alt; k++) R.set(x, base - k, k === alt - 1 ? rampa[0] : i % 2 ? rampa[2] : rampa[1]);
  }
}

function pedra(R, blobs, rampa, rng, yChao) {
  const xs = blobs.flatMap((b) => [b.cx - b.rx, b.cx + b.rx]);
  const ys = blobs.flatMap((b) => [b.cy - b.ry, b.cy + b.ry]);
  const x0 = Math.floor(Math.min(...xs));
  const x1 = Math.ceil(Math.max(...xs));
  const y0 = Math.floor(Math.min(...ys));
  const y1 = Math.min(yChao + 3, Math.ceil(Math.max(...ys)));
  // contorno irregular: o raio de cada bloco varia com o angulo
  for (const b of blobs) {
    b.borda = ruido1D(rng, 12);
    b.fase = rng() * 12;
  }
  const dono = (x, y) => {
    for (let i = blobs.length - 1; i >= 0; i--) {
      const b = blobs[i];
      let nx = (x + 0.5 - b.cx) / b.rx;
      let ny = (y + 0.5 - b.cy) / b.ry;
      const r = 1 + (b.borda(((Math.atan2(ny, nx) + Math.PI) / (2 * Math.PI)) * 12 + b.fase) - 0.5) * 0.34;
      nx /= r;
      ny /= r;
      if (nx * nx + ny * ny <= 1) return { b, nx, ny, i };
    }
    return null;
  };
  const semente = rng() * 1000;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const d = dono(x, y);
      if (!d) continue;
      const acima = dono(x, y - 1);
      // luz de cima-esquerda numa esfera achatada
      const nz = Math.sqrt(Math.max(0, 1 - d.nx * d.nx - d.ny * d.ny));
      const luz = -0.5 * d.nx - 0.78 * d.ny + 0.35 * nz;
      let v = 0.58 - luz * 0.55;
      // sombra projetada pelo bloco da frente, logo abaixo e ao lado dele
      if (acima && acima.i > d.i) v += 0.32;
      else {
        const lado = dono(x - 1, y) ?? dono(x + 1, y);
        if (lado && lado.i > d.i) v += 0.18;
      }
      const h = ruido2(x, y, semente);
      if (h < 0.05) v += 0.22;
      else if (h > 0.97 && luz > 0.2) v -= 0.2;
      let cor = tom(v, x, y, rampa);
      if (!acima) cor = luz > -0.2 ? rampa[0] : rampa[1];
      else if (!dono(x, y - 2) && luz > 0 && limiar(x, y) < 0.5) cor = rampa[0];
      R.set(x, y, cor);
    }
  }
}

// ruido de valor por pixel (deterministico), para texturas sem padrao de grade
function ruido2(x, y, s) {
  const n = Math.sin(x * 127.1 + y * 311.7 + s) * 43758.5453;
  return n - Math.floor(n);
}

// topo pintado de cada coluna (ou null)
function topoDe(R, x, de = 0) {
  for (let y = de; y < R.h; y++) if (R.pintado(x, y)) return y;
  return null;
}

export function pintarRecife({ W, H, S, yAreia, rng, X, tema, rocha, objeto }) {
  const R = new Raster(W, H);
  const T = TEMAS_CORAL[tema];
  const rampaRocha = ROCHAS[rocha];
  const bio = [];
  const dir = X(1) > X(0) ? 1 : -1;

  // ---- rocha grande do lado oposto ao kelp
  const alt = Math.round(H * entre(rng, 0.3, 0.36));
  const base = yAreia + 3;
  const cxR = X(0.85);
  const blobs = [
    { cx: cxR + dir * W * 0.06, cy: base - alt * 0.42, rx: W * 0.17, ry: alt * 0.52 },
    { cx: cxR - dir * W * 0.1, cy: base - alt * 0.18, rx: W * 0.1, ry: alt * 0.3 },
    { cx: cxR + dir * W * 0.03, cy: base - alt * 0.78, rx: W * 0.075, ry: alt * 0.3 },
    { cx: cxR - dir * W * 0.035, cy: base - alt * 0.55, rx: W * 0.07, ry: alt * 0.25 },
  ];
  for (let i = 0; i < 2; i++) {
    blobs.push({ cx: cxR + dir * entre(rng, -W * 0.12, W * 0.12), cy: base - alt * entre(rng, 0.1, 0.5), rx: W * entre(rng, 0.04, 0.07), ry: alt * entre(rng, 0.15, 0.25) });
  }
  pedra(R, blobs, rampaRocha, rng, yAreia);

  // ---- rocha baixa no meio-esquerdo, base da anemona
  const cxA = X(0.36);
  const altA = inteiro(rng, 9, 12);
  pedra(R, [
    { cx: cxA, cy: base - altA * 0.45, rx: 11, ry: altA * 0.6 },
    { cx: cxA - dir * 8, cy: base - 2, rx: 7, ry: 5 },
    { cx: cxA + dir * 9, cy: base - 1, rx: 6, ry: 4 },
  ], rampaRocha, rng, yAreia);
  const topoAnemona = topoDe(R, cxA) ?? base - altA;

  // ---- areia (cobre o pe das rochas)
  const forma = fbm(rng, 3);
  const desl = rng() * 20;
  const areiaTopo = Array.from({ length: W }, (_, x) => Math.round(yAreia + (forma(x / 46 + desl) - 0.5) * 7));
  const ehAreia = new Uint8Array(W * H);
  for (let x = 0; x < W; x++) {
    for (let y = areiaTopo[x]; y < H; y++) {
      const prof = (y - areiaTopo[x]) / Math.max(1, H - areiaTopo[x]);
      // ondinhas de areia: linhas curvas um pouco mais escuras
      const onda = (y - areiaTopo[x] + Math.round(Math.sin(x * 0.22 + y * 0.4) * 1.4)) % 5 === 0 && y > areiaTopo[x] + 2;
      let cor;
      if (y === areiaTopo[x]) cor = AREIA[0];
      else cor = tom(0.12 + prof * 0.55 + (onda ? 0.22 : 0), x, y, AREIA.slice(0, 4));
      // a areia cobre o pe das rochas, com a borda levemente irregular
      if (R.pintado(x, y) && y <= areiaTopo[x] + Math.round(Math.sin(x * 0.7) + 1)) continue;
      R.set(x, y, cor);
      ehAreia[y * W + x] = 1;
    }
  }
  // sombra de contato das rochas na areia
  for (let x = 0; x < W; x++) {
    for (let y = areiaTopo[x]; y < areiaTopo[x] + 4; y++) {
      if (!ehAreia[y * W + x] || ehAreia[(y - 1) * W + x]) continue;
      R.set(x, y, AREIA[2]);
      if (limiar(x, y + 1) < 0.5) R.set(x, y + 1, AREIA[2]);
    }
  }

  // ---- vida em cima das rochas: algas finas e coralinas
  for (let i = 0; i < W * 0.5; i++) {
    const x = inteiro(rng, 0, W - 1);
    const t = topoDe(R, x);
    if (t === null || ehAreia[t * W + x]) continue;
    const cor = escolher(rng, ALGA.slice(0, 3));
    const h = inteiro(rng, 1, 2);
    for (let k = 1; k <= h; k++) R.set(x, t - k, k === h ? ALGA[0] : cor);
  }
  for (let i = 0; i < 26; i++) {
    const x = inteiro(rng, 0, W - 1);
    const t = topoDe(R, x);
    if (t === null) continue;
    const y = t + inteiro(rng, 2, 18);
    if (!R.pintado(x, y) || ehAreia[y * W + x] || y >= areiaTopo[x]) continue;
    const cor = escolher(rng, [T.rosa[1], T.lilas[2], T.amarelo[1], T.turquesa[1]]);
    R.set(x, y, cor);
    if (rng() < 0.5) R.set(x + 1, y, clarear(cor, 0.3));
    if (rng() < 0.3) bio.push({ x, y });
  }

  // ---- corais na rocha grande
  const coluna = (f) => {
    const x = X(f);
    return { x, t: topoDe(R, x) ?? base };
  };
  {
    const p = coluna(0.73);
    galhos(R, p.x, p.t + 1, -Math.PI / 2 - dir * 0.2, inteiro(rng, 5, 7), 2, 0, T.rosa, bio, rng);
  }
  {
    const p = coluna(0.95);
    galhos(R, p.x, p.t + 1, -Math.PI / 2 + dir * 0.15, inteiro(rng, 4, 6), 2, 0, T.rosa, bio, rng);
  }
  {
    const p = coluna(0.84);
    cerebro(R, p.x, p.t + 3, inteiro(rng, 6, 8), inteiro(rng, 4, 5), T.amarelo, bio, rng);
  }
  {
    const p = coluna(0.66);
    tubos(R, p.x - 2, p.t + 6, T.laranja, bio, rng);
  }
  {
    // mesa saindo da lateral da rocha, virada para o meio
    const x = X(0.67);
    const y = Math.round(base - alt * 0.45);
    if (R.pintado(x + dir * 3, y)) mesa(R, x, y, inteiro(rng, 5, 7), T.turquesa);
  }
  dedos(R, X(0.9), (topoDe(R, X(0.9)) ?? base) + 1, T.lilas, rng);

  // ---- corais na areia, ao pe das rochas
  cerebro(R, X(0.6), areiaTopo[X(0.6)] + 2, inteiro(rng, 5, 7), inteiro(rng, 3, 4), T.laranja, bio, rng);
  galhos(R, X(0.47), areiaTopo[X(0.47)] + 1, -Math.PI / 2, inteiro(rng, 3, 4), 1, 1, T.lilas, bio, rng);
  dedos(R, X(0.27), areiaTopo[X(0.27)] + 1, T.turquesa, rng);
  tubos(R, X(0.43), (topoDe(R, X(0.43)) ?? areiaTopo[X(0.43)]) + 2, T.amarelo, bio, rng);

  // ---- bau ou ruina
  const objs = {};
  let fonteBolhas = null;
  if (objeto === 'bau') {
    const spr = sprite(BAU, CORES_BAU, '#24140a');
    objs.bau = { spr, x: X(0.54) - Math.floor(spr.width / 2), y: areiaTopo[X(0.54)] - spr.height + 4 };
    fonteBolhas = { x: X(0.54), y: objs.bau.y + 4 };
  } else {
    // coluna grega quebrada de pe, um tambor caido e uma anfora deitada
    const cx = X(0.53);
    const altC = inteiro(rng, 17, 23);
    const chao = areiaTopo[cx];
    const topoC = chao - altC;
    const PEDRA = ['#f4ecdc', '#d8ceba', '#b4aa96', '#887e6e', '#5c564c'];
    const caneluras = [1, 0, 1, 0, 1, 2, 1, 2, 3];
    const quebra = [4, 2, 0, 1, 3, 2, 4, 6, 5].map((q) => q + inteiro(rng, 0, 1));
    for (let k = -4; k <= 4; k++) {
      const yTopo = topoC + quebra[k + 4];
      for (let y = yTopo; y < chao + 1; y++) {
        let cor = PEDRA[caneluras[k + 4]];
        if (y === yTopo) cor = k < 2 ? PEDRA[0] : PEDRA[1];
        else if (y === yTopo + 1 && k > -4 && k < 3) cor = PEDRA[2];
        // rachadura diagonal
        if (Math.abs(y - (topoC + 8) - k) < 0.6 && k > -3 && k < 4) cor = PEDRA[3];
        R.set(cx + k, y, cor);
      }
    }
    // pedestal largo na areia
    for (let k = -6; k <= 6; k++) {
      R.set(cx + k, chao - 1, k < 3 ? PEDRA[1] : PEDRA[2]);
      R.set(cx + k, chao, k < 0 ? PEDRA[2] : PEDRA[3]);
    }
    for (let k = 0; k < 9; k++) {
      const y = topoC + inteiro(rng, 4, altC - 3);
      const x = cx + inteiro(rng, -4, -1);
      R.set(x, y, ALGA[1]);
      R.set(x, y + 1, ALGA[2]);
      if (rng() < 0.5) R.set(x - 1, y + 1, ALGA[0]);
    }
    // tambor caido do outro lado, com a face redonda virada para a frente
    const tx = cx - dir * 13;
    const ty = areiaTopo[tx] - 3;
    for (let y = 0; y < 5; y++) {
      for (let x = -4; x <= 4; x++) {
        const dentroFace = ((x + 2.5) / 2.6) ** 2 + ((y - 2) / 2.6) ** 2 <= 1;
        const corpo = x > -2 && y > 0 && y < 5;
        if (!dentroFace && !corpo) continue;
        let cor = dentroFace ? (x < -2 && y < 3 ? PEDRA[0] : PEDRA[1]) : y === 1 ? PEDRA[1] : y % 2 ? PEDRA[2] : PEDRA[3];
        if (dentroFace && Math.abs(x + 2.5) + Math.abs(y - 2) < 0.8) cor = PEDRA[2];
        R.set(tx + (dir > 0 ? x : -x), ty + y, cor);
      }
    }
    const anf = sprite(ANFORA, CORES_ANFORA, '#4a2414');
    const img = dir > 0 ? anf : espelhado(anf);
    const axc = X(0.6);
    objs.anfora = { spr: img, x: axc - Math.floor(img.width / 2), y: areiaTopo[axc] - img.height + 3 };
    fonteBolhas = { x: dir > 0 ? objs.anfora.x + img.width - 2 : objs.anfora.x + 1, y: objs.anfora.y + 3 };
  }

  // ---- conchas, estrelas e pedrinhas na areia
  const canvas = R.canvas();
  const ctx = canvas.getContext('2d');
  if (objs.bau) {
    ctx.drawImage(objs.bau.spr, objs.bau.x, objs.bau.y);
    // moedas espalhadas e areia cobrindo o pe do bau
    for (let k = 0; k < 5; k++) {
      ctx.fillStyle = k % 2 ? '#ffe070' : '#e0a82a';
      ctx.fillRect(objs.bau.x + inteiro(rng, -4, objs.bau.spr.width + 3), objs.bau.y + objs.bau.spr.height - inteiro(rng, 1, 2), 1, 1);
    }
    for (let k = -2; k < objs.bau.spr.width + 2; k++) {
      const x = objs.bau.x + k;
      const y = objs.bau.y + objs.bau.spr.height - 2 + Math.round(Math.abs(k - objs.bau.spr.width / 2) / 6);
      ctx.fillStyle = AREIA[1];
      ctx.fillRect(x, y, 1, 3);
      ctx.fillStyle = AREIA[0];
      ctx.fillRect(x, y, 1, 1);
    }
  }
  if (objs.anfora) {
    ctx.drawImage(objs.anfora.spr, objs.anfora.x, objs.anfora.y);
    for (let k = 0; k < objs.anfora.spr.width; k++) {
      ctx.fillStyle = AREIA[1];
      ctx.fillRect(objs.anfora.x + k, objs.anfora.y + objs.anfora.spr.height - 2, 1, 2);
    }
  }
  const estrelaCores = escolher(rng, CORES_ESTRELA);
  const estrela = sprite(ESTRELA, estrelaCores, escurecer(estrelaCores.o, 0.45));
  const conchas = escolher(rng, CORES_CONCHAS);
  const vieira = sprite(VIEIRA, conchas, null);
  const caramujo = sprite(CARAMUJO, conchas, null);
  const livre = (x, y, w, h) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (!ehAreia[yy * W + xx]) return false;
    return true;
  };
  const colocar = (img, fMin, fMax, profMin) => {
    for (let tentativa = 0; tentativa < 20; tentativa++) {
      const x = X(entre(rng, fMin, fMax)) - Math.floor(img.width / 2);
      if (x < 1 || x + img.width >= W - 1) continue;
      const yMin = areiaTopo[Math.max(0, Math.min(W - 1, x))] + profMin;
      const y = inteiro(rng, yMin, H - img.height - 1);
      if (!livre(x, y, img.width, img.height)) continue;
      ctx.drawImage(img, x, y);
      for (let yy = y; yy < y + img.height; yy++) for (let xx = x; xx < x + img.width; xx++) ehAreia[yy * W + xx] = 0;
      return { x, y };
    }
    return null;
  };
  colocar(estrela, 0.42, 0.7, 6);
  if (rng() < 0.5) colocar(sprite(ESTRELA, escolher(rng, CORES_ESTRELA), '#5a2a1a'), 0.75, 0.97, 8);
  for (let i = 0; i < 3; i++) colocar(i % 2 ? vieira : caramujo, 0.08, 0.95, 4);
  for (let i = 0; i < W / 8; i++) {
    const x = inteiro(rng, 0, W - 2);
    const y = inteiro(rng, areiaTopo[x] + 2, H - 2);
    if (!ehAreia[y * W + x]) continue;
    ctx.fillStyle = rng() < 0.5 ? AREIA[4] : '#a8a0a8';
    ctx.fillRect(x, y, 1, 1);
    if (rng() < 0.4) {
      ctx.fillStyle = AREIA[0];
      ctx.fillRect(x, y - 1, 1, 1);
    }
  }

  return {
    canvas,
    areiaTopo,
    ehAreia,
    bio,
    anemona: { x: cxA, y: topoAnemona + 1 },
    fonteBolhas,
    rochaTopo: Math.round(base - alt),
  };
}
