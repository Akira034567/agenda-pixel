// Pintura estatica do template XADREZ: ilha flutuante, tabuleiro isometrico (losangos 2:1 de
// 16x8, com moldura e faces laterais), ilhotas ao longe, mar de nuvens e o relogio de xadrez.
// Tudo e' rasterizado por projecao inversa: cada pixel sabe em que casa (c, r) da grade esta.
import { hexRgb, limiar, clarear, escurecer, misturar } from '../cor.js';
import { novoCanvas, pintarPixels, sprite } from '../sprites.js';
import { entre, inteiro, ruido1D } from '../sorteio.js';

export const ACABAMENTOS = {
  madeira: {
    claro: ['#f4d09a', '#e6bb7e', '#d4a468'],
    escuro: ['#a06a3e', '#8a5832', '#744828'],
    moldura: ['#7a4824', '#663c1e', '#543018', '#3e2210'],
    faces: ['#5c3218', '#45240f'],
    veio: 'madeira',
  },
  marmore: {
    claro: ['#f6f4f0', '#e8e5de', '#d4d0c8'],
    escuro: ['#74848c', '#62727a', '#52626a'],
    moldura: ['#565a68', '#464a58', '#383c48', '#2a2d36'],
    faces: ['#3c404c', '#2c2f38'],
    veio: 'marmore',
  },
  jade: {
    claro: ['#d6f0da', '#c2e6ca', '#acdab6'],
    escuro: ['#3e9068', '#32805c', '#28704e'],
    moldura: ['#eabc58', '#d09e40', '#b0822e', '#8c6420'],
    faces: ['#a07224', '#7c561a'],
    veio: 'jade',
  },
};

const GRAMA = ['#9ad86c', '#7ec454', '#64aa42', '#4e9036'];
const TERRA = { esq: ['#a06e46', '#86583a'], dir: ['#7e5236', '#623e28'] };
const ROCHA = ['#aa9b8c', '#88796d', '#685d55', '#4c4541', '#36312f'];

// ------------------------------------------------------------------ raster

class Raster {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.img = new ImageData(w, h);
    this.cache = new Map();
  }

  set(x, y, hex) {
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

// percorre os pixels da regiao [g0, g1] x [g0, g1] da grade, deslocada oy px para baixo
function regiao(R, geo, g0, g1, oy, fn) {
  const { cx, y0 } = geo;
  const xMin = Math.floor(cx - (g1 - g0) * 8) - 1;
  const xMax = Math.ceil(cx + (g1 - g0) * 8) + 1;
  const yMin = Math.floor(y0 + oy + g0 * 8) - 1;
  const yMax = Math.ceil(y0 + oy + g1 * 8) + 1;
  for (let y = yMin; y <= yMax; y++) {
    for (let x = xMin; x <= xMax; x++) {
      const X = x + 0.5 - cx;
      const Y = y + 0.5 - y0 - oy;
      const c = (X / 8 + Y / 4) / 2;
      const r = (Y / 4 - X / 8) / 2;
      if (c >= g0 && c < g1 && r >= g0 && r < g1) {
        const cor = fn(x, y, c, r);
        if (cor) R.set(x, y, cor);
      }
    }
  }
}

function tom(v, x, y, tons) {
  const f = Math.max(0, Math.min(0.9999, v)) * (tons.length - 1);
  const lo = Math.floor(f);
  return f - lo > limiar(x, y) ? tons[lo + 1] : tons[lo];
}

// ------------------------------------------------------------------ ilha + tabuleiro

export const ESPESSURA_TABULEIRO = 5;
const ESPESSURA_ILHA = 7;
const MARGEM_ILHA = 1.25;

export function pintarIlha(W, H, geo, rng) {
  const R = new Raster(W, H);
  const g0 = -MARGEM_ILHA;
  const g1 = 8 + MARGEM_ILHA;
  const oy = ESPESSURA_TABULEIRO;
  const pingos = ruido1D(rng, 32);

  // faces laterais: empilha o losango para baixo, do fundo para cima
  for (let k = ESPESSURA_ILHA; k >= 1; k--) {
    regiao(R, geo, g0, g1, oy + k, (x, y) => {
      const esq = x < geo.cx;
      const gramaAte = 2 + (pingos(x / 3) > 0.62 ? 1 : 0) + (pingos(x / 2 + 9) > 0.8 ? 1 : 0);
      if (k <= gramaAte) return esq ? GRAMA[2] : GRAMA[3];
      const t = esq ? TERRA.esq : TERRA.dir;
      if ((x * 7 + k * 13) % 23 === 0) return '#b8a898';
      return k === ESPESSURA_ILHA ? escurecer(t[1], 0.15) : (limiar(x, y) < 0.3 ? t[1] : t[0]);
    });
  }
  // topo gramado
  regiao(R, geo, g0, g1, oy, (x, y, c, r) => {
    const borda = Math.min(c - g0, r - g0);
    if (borda < 0.12) return clarear(GRAMA[0], 0.12);
    const v = 0.35 + (rng() - 0.5) * 0.5 + (c + r) / 40;
    return tom(v, x, y, GRAMA);
  });

  // rocha por baixo, afinando ate a ponta
  const meia = (g1 - g0) * 8;
  let fundo = 0;
  for (let x = 0; x < W; x++) {
    for (let y = H - 1; y >= 0; y--) {
      if (R.pintado(x, y)) {
        fundo = Math.max(fundo, y);
        break;
      }
    }
  }
  const maxProf = Math.max(8, Math.min(30, H - fundo + 6));
  const ruido = ruido1D(rng, 48);
  for (let x = Math.floor(geo.cx - meia); x <= Math.ceil(geo.cx + meia); x++) {
    let base = -1;
    for (let y = H - 1; y >= 0; y--) {
      if (R.pintado(x, y)) {
        base = y;
        break;
      }
    }
    if (base < 0) continue;
    const d = Math.abs(x + 0.5 - geo.cx) / meia;
    const prof = Math.round(maxProf * Math.max(0, 1 - d) ** 1.25 * (0.65 + 0.35 * ruido(x / 4)));
    for (let k = 1; k <= prof; k++) {
      const y = base + k;
      const lado = (x - geo.cx) / meia;
      const v = 0.25 + lado * 0.35 + (k / (prof + 1)) * 0.45;
      let cor = tom(v, x, y, ROCHA);
      if ((x * 5 + y * 3) % 17 === 0 && k > 2) cor = ROCHA[4];
      R.set(x, y, cor);
    }
  }

  // trepadeiras penduradas
  const canvas = R.canvas();
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < 9; i++) {
    const x = Math.round(geo.cx + entre(rng, -meia * 0.85, meia * 0.85));
    let y = H - 1;
    while (y > 0 && !R.pintado(x, y)) y--;
    const topoFace = (() => {
      let yy = y;
      while (yy > 0 && R.pintado(x, yy - 1)) yy--;
      return yy;
    })();
    const ini = topoFace + inteiro(rng, 1, 3);
    const comp = inteiro(rng, 4, 14);
    for (let k = 0; k < comp; k++) {
      const yy = ini + k;
      const xx = x + (k > 4 && k % 6 === 5 ? 1 : 0);
      ctx.fillStyle = k > comp - 3 ? '#3e7a32' : '#4f8f3a';
      ctx.fillRect(xx, yy, 1, 1);
      if (k % 3 === 1) {
        ctx.fillStyle = '#74b84c';
        ctx.fillRect(xx + (k % 2 ? 1 : -1), yy, 1, 1);
      }
    }
  }
  // flores no gramado (em volta do tabuleiro)
  for (let i = 0; i < 40; i++) {
    const c = entre(rng, g0 + 0.1, g1 - 0.1);
    const r = entre(rng, g0 + 0.1, g1 - 0.1);
    if (c > -0.6 && c < 8.6 && r > -0.6 && r < 8.6) continue;
    const x = Math.round(geo.cx + (c - r) * 8);
    const y = Math.round(geo.y0 + oy + (c + r) * 4);
    ctx.fillStyle = ['#ffffff', '#ffd85a', '#ff8fb0'][i % 3];
    ctx.fillRect(x, y, 1, 1);
  }
  return canvas;
}

export function pintarTabuleiro(W, H, geo, acab, rng) {
  const R = new Raster(W, H);
  const T = ESPESSURA_TABULEIRO;
  const sementes = Array.from({ length: 64 }, () => rng());
  const veios = Array.from({ length: 4 }, () => ({ a: entre(rng, 0.6, 1.8), b: entre(rng, 0.4, 1.4), f: rng() * 10 }));

  for (let k = T; k >= 1; k--) {
    regiao(R, geo, -0.5, 8.5, k, (x, y) => {
      const cor = x < geo.cx ? acab.faces[0] : acab.faces[1];
      if (k === T) return escurecer(cor, 0.25);
      if (k === 1) return clarear(cor, 0.08);
      return (y + x * 0.5) % 5 < 0.6 ? escurecer(cor, 0.12) : cor;
    });
  }
  // moldura
  regiao(R, geo, -0.5, 8.5, 0, (x, y, c, r) => {
    const fora = Math.min(c + 0.5, r + 0.5);
    const dentro = Math.max(-c, -r, c - 8, r - 8);
    if (fora < 0.07) return clarear(acab.moldura[0], 0.2);
    if (dentro < 0.09 && dentro > -0.01) return acab.moldura[3];
    return tom(0.15 + (c + r) / 40 + (rng() - 0.5) * 0.25, x, y, acab.moldura.slice(0, 3));
  });
  // casas
  regiao(R, geo, 0, 8, 0, (x, y, c, r) => {
    const ic = Math.floor(c);
    const ir = Math.floor(r);
    const fc = c - ic;
    const fr = r - ir;
    const clara = (ic + ir) % 2 === 0;
    const tons = clara ? acab.claro : acab.escuro;
    const s = sementes[ir * 8 + ic];
    let idx = 1;
    if (acab.veio === 'madeira') {
      const g = (ic + ir) % 2 ? fc : fr;
      const o = (ic + ir) % 2 ? fr : fc;
      const listra = Math.sin(g * 19 + s * 40 + Math.sin(o * 6 + s * 9) * 1.4);
      idx = listra > 0.78 ? 2 : listra < -0.85 ? 0 : 1;
    } else if (acab.veio === 'marmore') {
      const veia = veios.some((v) => Math.abs(Math.sin(c * v.a + r * v.b + Math.sin(r * 1.9 + v.f) * 0.9 + v.f)) < 0.05);
      if (veia) return clara ? '#a8a49c' : '#a6b6be';
      idx = limiar(x, y) < 0.12 ? 2 : limiar(x + 3, y) < 0.06 ? 0 : 1;
    } else {
      const v = 0.9 - (fc + fr) * 0.45;
      idx = v > limiar(x, y) + 0.35 ? 0 : (fc + fr) > 1.55 && limiar(x, y) < 0.5 ? 2 : 1;
      if (limiar(x * 3, y * 5) < 0.04) idx = 0;
    }
    let cor = tons[idx];
    if (fc < 0.07) cor = clarear(cor, 0.12);
    else if (fc > 0.94 || fr > 0.94) cor = escurecer(cor, 0.1);
    return cor;
  });
  return R.canvas();
}

// mascara de uma casa (16x8) para destacar lances e xeque
export function mascaraCasa(cor) {
  const R = new Raster(16, 8);
  regiao(R, { cx: 8, y0: 0 }, 0, 1, 0, () => cor);
  return R.canvas();
}

// ------------------------------------------------------------------ cenario em volta

export function ilhota(rng, largura) {
  const w = largura;
  const h = Math.round(w * 0.75);
  const meio = (w - 1) / 2;
  const ruido = ruido1D(rng, 16);
  return pintarPixels(w, h, (x, y) => {
    const d = Math.abs(x - meio) / (meio + 0.5);
    if (y <= 1) return d <= 1 ? (y === 0 ? GRAMA[1] : GRAMA[3]) : null;
    const prof = (h - 2) * Math.max(0, 1 - d) ** 1.2 * (0.7 + 0.3 * ruido(x / 2));
    if (y - 2 > prof) return null;
    return tom(0.2 + (x - meio) / w + (y / h) * 0.5, x, y, ROCHA);
  });
}

// faixa de nuvens (mar de nuvens) com niveis 0 claro, 1 base, 2 sombra; colorida depois
export function formaMarDeNuvens(rng, largura, altura) {
  const bolhas = [];
  for (let x = -6; x < largura + 6; x += inteiro(rng, 7, 13)) {
    bolhas.push({ x, y: entre(rng, 6, 11), r: entre(rng, 5, 10) });
  }
  const niveis = new Int8Array(largura * altura).fill(-1);
  for (let x = 0; x < largura; x++) {
    let topo = altura;
    for (const b of bolhas) {
      const dx = x + 0.5 - b.x;
      if (Math.abs(dx) <= b.r) topo = Math.min(topo, b.y - Math.sqrt(b.r * b.r - dx * dx));
    }
    topo = Math.max(0, Math.round(topo));
    for (let y = topo; y < altura; y++) {
      const p = y - topo;
      niveis[y * largura + x] = p < 2 ? 0 : p < 6 ? 1 : 2;
    }
  }
  return { largura, altura, niveis };
}

export function colorirMarDeNuvens(forma, estado) {
  const cores = [clarear(estado.nuvem, 0.3), estado.nuvem, misturar(estado.nuvem, estado.topo, 0.28)];
  return pintarPixels(forma.largura, forma.altura, (x, y) => {
    const n = forma.niveis[y * forma.largura + x];
    if (n < 0) return null;
    if (n === 1 && limiar(x, y) < 0.25) return cores[0];
    if (n === 2 && limiar(x, y) < 0.3) return cores[1];
    return cores[n];
  });
}

// relogio de xadrez: dois mostradores com aro e os dois botoes em cima
const RELOGIO = [
  '...bb......bb...',
  '.WWWWWWWWWWWWWW.',
  '.WrrrrrWWrrrrrW.',
  '.WrooorWWrooorW.',
  '.WrooorWWrooorW.',
  '.WrooorWWrooorW.',
  '.WrrrrrWWrrrrrW.',
  '.wwwwwwwwwwwwww.',
  '.wwwwwwwwwwwwww.',
];
// centro de cada mostrador dentro do sprite (ja' contando o contorno de 1 px)
export const CENTROS_RELOGIO = [{ x: 5, y: 5 }, { x: 12, y: 5 }];

export function spritesRelogio() {
  const base = { b: '#d8d8e0', W: '#b07040', w: '#8a5530', r: '#3a2a20' };
  return {
    normal: sprite(RELOGIO, { ...base, o: '#f4ecd8' }, '#2a1a10'),
    alerta: sprite(RELOGIO, { ...base, o: '#ffc060' }, '#2a1a10'),
  };
}

const LANTERNA = [
  '.k.',
  'kyk',
  'kYk',
  'kkk',
  '.p.',
  '.p.',
  '.p.',
  '.p.',
  'ppp',
];

export function spriteLanterna() {
  return sprite(LANTERNA, { k: '#3a2a20', y: '#ffd27a', Y: '#fff0b0', p: '#5a3a24' }, null);
}
