// Pintura estatica do template PRAIA: areia (seca, molhada, marcas do vento, pegadas, conchas e
// estrelas-do-mar), canga e guarda-sol com sombra, castelinho de areia, coqueiros (tronco em
// gomos + copa em varios quadros de balanco), ilhota com farol, barcos e os bichos (gaivota,
// caranguejo) e a garrafa com o bilhete do alerta.
import { limiar, clarear, escurecer } from '../cor.js';
import { pintarPixels, sprite, espelhado } from '../sprites.js';
import { entre, inteiro, escolher, fbm, ruido1D } from '../sorteio.js';
import { escrever, larguraTexto } from '../fonte.js';

export const GUARDA_SOIS = [
  ['#e8483c', '#fff4e6'],
  ['#2f7fd0', '#fff4e6'],
  ['#f6c03c', '#2aa49c'],
  ['#ff7a8e', '#ffeccc'],
  ['#7a5cd0', '#ffd86a'],
  ['#2fa070', '#fff4e6'],
];
const CANGAS = [
  ['#ff8a5c', '#ffd27a'],
  ['#5cc0e0', '#ffffff'],
  ['#e86a9a', '#ffe0ec'],
  ['#7ad07a', '#fff6c8'],
  ['#f0d060', '#e86040'],
];

export const AREIA = ['#f8eac6', '#f0dcae', '#e6cc98', '#d6b680', '#c09c68'];
const MOLHADA = ['#e4c896', '#d8b886', '#c8a676'];
const TRONCO = ['#d0b080', '#ae8c5e', '#8a6a44', '#62492e'];
const FRONDE = ['#94d462', '#62ae4a', '#43903e', '#2c6e38', '#1e522c'];

export function tom(v, x, y, tons) {
  const f = Math.max(0, Math.min(0.9999, v)) * (tons.length - 1);
  const lo = Math.floor(f);
  return f - lo > limiar(x, y) ? tons[lo + 1] : tons[lo];
}

function criarRaster(w, h) {
  const cores = new Array(w * h).fill(null);
  return {
    set(x, y, cor) {
      const xi = Math.round(x);
      const yi = Math.round(y);
      if (xi < 0 || yi < 0 || xi >= w || yi >= h) return;
      cores[yi * w + xi] = cor;
    },
    canvas: () => pintarPixels(w, h, (x, y) => cores[y * w + x]),
  };
}

// ------------------------------------------------------------------ areia

// linha[x]: primeira linha de areia em cada coluna; molhado: ate onde as ondas costumam chegar
export function gerarAreia(W, H, linha, molhado, rng, itens) {
  const vento = fbm(rng, 3);
  const c = pintarPixels(W, H, (x, y) => {
    const yl = linha[x];
    if (y < yl) return null;
    const d = y - yl;
    if (d <= molhado + 1) {
      return tom(d / (molhado + 2), x, y, [MOLHADA[2], MOLHADA[1], MOLHADA[0], AREIA[3], AREIA[2]]);
    }
    const prof = (y - yl) / Math.max(1, H - yl);
    let v = 0.1 + prof * 0.35 + (vento(x / 30 + y / 11) - 0.5) * 0.35;
    // marcas de vento: ondinhas na areia seca
    const onda = (y * 2 + Math.round(Math.sin(x / 5 + y * 0.7) * 1.5)) % 7;
    if (onda === 0 && d > molhado + 2) v += 0.2;
    return tom(v, x, y, AREIA);
  });
  const ctx = c.getContext('2d');
  // graozinhos
  for (let k = 0; k < W * 1.2; k++) {
    const x = inteiro(rng, 0, W - 1);
    const y = inteiro(rng, linha[x] + molhado + 2, H - 1);
    ctx.fillStyle = rng() < 0.5 ? AREIA[0] : AREIA[3];
    ctx.fillRect(x, y, 1, 1);
  }
  for (const it of itens) it(ctx);
  return c;
}

// pegadas em pares indo do guarda-sol ate a agua
export function pegadas(ctx, de, ate, rng) {
  const n = Math.round(Math.hypot(ate.x - de.x, ate.y - de.y) / 3.2);
  for (let i = 0; i < n; i++) {
    const f = i / n;
    const x = Math.round(de.x + (ate.x - de.x) * f + (i % 2 ? 1 : -1));
    const y = Math.round(de.y + (ate.y - de.y) * f);
    ctx.fillStyle = AREIA[3];
    ctx.fillRect(x, y, 2, 1);
    ctx.fillStyle = AREIA[4];
    ctx.fillRect(x, y + 1, 1, 1);
  }
}

const CONCHAS = [
  { mapa: ['.a.', 'aba', 'bcb'], cores: { a: '#fff0e4', b: '#f4b8a8', c: '#d8907c' } },
  { mapa: ['ab', 'bc'], cores: { a: '#ffffff', b: '#e8dcd0', c: '#b8a898' } },
  { mapa: ['.a..', 'abbc', '.cc.'], cores: { a: '#fff4d8', b: '#f0c890', c: '#c89860' } },
  { mapa: ['..o..', '.ooo.', 'ooOoo', '.o.o.'], cores: { o: '#f08850', O: '#ffb070' } },
];

export function conchas(ctx, W, H, linha, molhado, rng, livre) {
  const sprs = CONCHAS.map((c) => sprite(c.mapa, c.cores, null));
  for (let k = 0; k < Math.round(W / 18); k++) {
    const x = inteiro(rng, 3, W - 6);
    const y = inteiro(rng, linha[x] + 2, H - 4);
    if (!livre(x, y)) continue;
    const s = sprs[k % 7 === 3 ? 3 : inteiro(rng, 0, 2)];
    ctx.fillStyle = 'rgba(120,90,50,0.35)';
    ctx.fillRect(x, y + s.height, s.width, 1);
    ctx.drawImage(s, x, y);
  }
}

// canga em perspectiva (paralelogramo) com listras
export function canga(ctx, x, y, w, h, rng) {
  const [a, b] = escolher(rng, CANGAS);
  for (let j = 0; j < h; j++) {
    const off = Math.round((h - j) * 0.6);
    for (let i = 0; i < w; i++) {
      const listra = Math.floor(i / 3) % 2 === 0;
      let cor = listra ? a : b;
      if (j === h - 1) cor = escurecer(cor, 0.2);
      else if (i === 0 || i === w - 1) cor = escurecer(cor, 0.08);
      ctx.fillStyle = cor;
      ctx.fillRect(x + off + i, y + j, 1, 1);
    }
  }
  // franjinha nas pontas
  ctx.fillStyle = escurecer(a, 0.15);
  for (let j = 0; j < h; j += 2) {
    const off = Math.round((h - j) * 0.6);
    ctx.fillRect(x + off - 1, y + j, 1, 1);
    ctx.fillRect(x + off + w, y + j, 1, 1);
  }
}

// sombra sobre a areia: miolo cheio, borda pontilhada
export function sombra(ctx, cx, cy, rx, ry, forca = 0.7) {
  ctx.fillStyle = `rgba(120,76,40,${(0.3 * forca).toFixed(3)})`;
  for (let dy = -ry; dy <= ry; dy++) {
    for (let dx = -rx; dx <= rx; dx++) {
      const d = (dx / rx) ** 2 + (dy / ry) ** 2;
      if (d > 1) continue;
      if (d < 0.6 || limiar(cx + dx, cy + dy) < (1 - d) * 2.2) ctx.fillRect(cx + dx, cy + dy, 1, 1);
    }
  }
}

export function guardaSol(ctx, x, base, cores, incl) {
  const alt = 25;
  const tx = x + incl;
  const ty = base - alt;
  for (let i = 0; i <= alt; i++) {
    const px = Math.round(x + (incl * i) / alt);
    ctx.fillStyle = '#f2ece0';
    ctx.fillRect(px, base - i, 1, 1);
    ctx.fillStyle = '#a89c88';
    ctx.fillRect(px + 1, base - i, 1, 1);
  }
  const rx = 15;
  const ry = 9;
  const gomos = 6;
  // gomos irradiando do apice, como uma sombrinha vista de lado
  const aMin = Math.atan2(ry + 1.5, rx);
  const aMax = Math.PI - aMin;
  for (let dy = -ry; dy <= 1; dy++) {
    for (let dx = -rx; dx <= rx; dx++) {
      const yy = Math.min(0, dy);
      if ((dx / rx) ** 2 + (yy / ry) ** 2 > 1) continue;
      const ang = Math.atan2(dy + ry + 0.5, dx);
      const g = Math.min(gomos - 1, Math.max(0, Math.floor(((aMax - ang) / (aMax - aMin)) * gomos)));
      if (dy === 1) {
        // borda em ondinhas: a ponta de cada gomo desce um pixel
        const a0 = aMax - ((g + 0.5) * (aMax - aMin)) / gomos;
        if (Math.abs(ang - a0) > 0.09) continue;
      }
      let cor = g % 2 === 0 ? cores[0] : cores[1];
      const luz = -(dx / rx) * 0.55 - (yy / ry) * 0.6;
      if (luz > 0.5) cor = clarear(cor, 0.22);
      else if (luz < -0.05) cor = escurecer(cor, 0.16);
      if (dy >= 0) cor = escurecer(cor, 0.28);
      ctx.fillStyle = cor;
      ctx.fillRect(tx + dx, ty + dy, 1, 1);
    }
  }
  ctx.fillStyle = '#f2ece0';
  ctx.fillRect(tx, ty - ry - 2, 1, 2);
  ctx.fillStyle = '#a89c88';
  ctx.fillRect(tx, ty - ry - 3, 1, 1);
}

const CASTELO = [
  '..f.........',
  '..ff........',
  '..p......k.k',
  'k.p.k....LLD',
  'LLLLD....LLD',
  'LLLLD....LwD',
  'LwLLD....LLD',
  'LLLLDk.k.LLD',
  'LLLLDLLLDLLD',
  'LLLLDLddDLLD',
  'MMMMMMddMMMM',
  '.MMMMMMMMMM.',
];

export function castelo() {
  return sprite(CASTELO, {
    f: '#e8483c', p: '#6a4a2a', k: '#f4dca8', L: '#f2d8a2', D: '#c9a36c', w: '#8a6a44', d: '#7a5a38', M: '#dcbc84',
  }, '#9a7648');
}

export function bola() {
  return sprite([
    '.rrwy.',
    'rrrwyy',
    'rrwwyy',
    'bbwwgg',
    'bbbwgg',
    '.bbwg.',
  ], { r: '#e8483c', w: '#ffffff', y: '#f6c83c', b: '#2f7fd0', g: '#3aa860' }, '#5a3a2a');
}

export function balde(cor) {
  return sprite(['.hhh.', 'h...h', 'bbbbb', 'bBbbb', '.bbb.', '.bbb.'], { h: '#6a6a6a', b: cor, B: clarear(cor, 0.4) }, escurecer(cor, 0.45));
}

// ------------------------------------------------------------------ coqueiros

function quad(p0, p1, p2, t) {
  const u = 1 - t;
  return { x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x, y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y };
}

export function troncoCoqueiro(ctx, base, topo, incl) {
  const meio = { x: base.x + incl * 0.25, y: base.y + (topo.y - base.y) * 0.55 };
  const comp = Math.hypot(topo.x - base.x, topo.y - base.y);
  const n = Math.ceil(comp * 2);
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const p = quad(base, meio, topo, s);
    const larg = 5.2 - s * 2;
    const y = Math.round(p.y);
    const gomo = (y + 100) % 3 === 0;
    for (let dx = -Math.ceil(larg / 2); dx <= Math.floor(larg / 2); dx++) {
      const lado = dx / (larg / 2);
      let k = lado < -0.5 ? 0 : lado < 0.25 ? 1 : 2;
      if (gomo) k = Math.min(3, k + 1);
      ctx.fillStyle = TRONCO[k];
      ctx.fillRect(Math.round(p.x) + dx, y, 1, 1);
    }
  }
}

// copa em 8 quadros de balanco; centro da copa em (cx, cy) dentro do canvas
export function copasCoqueiro(rng, escala, lado) {
  const frondes = [];
  const n = 11;
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    const ang = -Math.PI * 1.1 + f * Math.PI * 1.2 + entre(rng, -0.1, 0.1);
    frondes.push({
      ang,
      comp: entre(rng, 18, 25) * escala * (Math.abs(Math.cos(ang)) > 0.5 ? 1 : 0.78),
      curva: entre(rng, 0.5, 0.8) * (0.55 + Math.abs(Math.cos(ang)) * 0.7),
      fase: rng() * 6,
    });
  }
  // de tras (apontando para cima) para a frente (caidas)
  frondes.sort((a, b) => Math.sin(a.ang) - Math.sin(b.ang));
  const lado2 = Math.ceil(26 * escala) + 4;
  const w = lado2 * 2 + 1;
  const h = Math.ceil(lado2 * 1.6);
  const cx = lado2;
  const cy = Math.round(lado2 * 0.55);
  const quadros = [];
  for (let q = 0; q < 8; q++) {
    const R = criarRaster(w, h);
    const fase = (q / 8) * Math.PI * 2;
    frondes.forEach((fr, idx) => {
      const tras = idx < 3;
      const flex = 0.08 * (0.4 + Math.abs(Math.cos(fr.ang)));
      const a = fr.ang + Math.sin(fase + fr.fase * 0.35) * flex + lado * 0.03;
      const curva = fr.curva + Math.sin(fase + fr.fase * 0.35 + 1) * 0.06;
      const passos = Math.ceil(fr.comp * 1.4);
      for (let i = 1; i <= passos; i++) {
        const s = i / passos;
        const px = cx + Math.cos(a) * s * fr.comp;
        const py = cy + Math.sin(a) * s * fr.comp + curva * s * s * fr.comp;
        let tx = Math.cos(a);
        let ty = Math.sin(a) + 2 * curva * s;
        const tl = Math.hypot(tx, ty);
        tx /= tl;
        ty /= tl;
        // normal que aponta para baixo: os foliolos pendem
        let nx = -ty;
        let ny = tx;
        if (ny < 0) {
          nx = -nx;
          ny = -ny;
        }
        const ton = tras ? 1 : 0;
        const comp = Math.max(1, Math.round((1 - s * 0.6) * 4.6 * escala));
        if (s > 0.1 && i % 1 === 0) {
          for (let j = 1; j <= comp; j++) {
            const qx = px + (nx * 0.9 - tx * 0.45) * j;
            const qy = py + (ny * 0.9 - ty * 0.45) * j + j * 0.25;
            R.set(qx, qy, FRONDE[Math.min(4, ton + (j === 1 ? 1 : j < comp ? 2 : 3))]);
          }
          const cima = Math.max(1, Math.round(comp * 0.5));
          for (let j = 1; j <= cima; j++) {
            R.set(px - nx * 0.8 * j - tx * 0.5 * j, py - ny * 0.8 * j - ty * 0.5 * j, FRONDE[ton]);
          }
        }
        R.set(px, py, FRONDE[ton + 1]);
      }
    });
    // cocos
    for (const [dx, dy] of [[-2, 2], [1, 2], [-1, 4]]) {
      R.set(cx + dx, cy + dy, '#6a4a22');
      R.set(cx + dx + 1, cy + dy, '#4a3218');
      R.set(cx + dx, cy + dy + 1, '#4a3218');
      R.set(cx + dx + 1, cy + dy + 1, '#3a2614');
    }
    R.set(cx - 1, cy + 1, '#8a6a3a');
    quadros.push(R.canvas());
  }
  return { quadros, cx, cy };
}

// ------------------------------------------------------------------ ilhota com farol

export function ilhaFarol(rng) {
  const w = 30;
  const h = 20;
  const forma = ruido1D(rng, 16);
  const pico = Math.round(w * entre(rng, 0.4, 0.6));
  const topo = (x) => {
    const u = Math.abs(x - pico) / (w * 0.55);
    return Math.round(h - 2 - Math.max(0, 1 - u * u) * 9 - forma(x / 4) * 2);
  };
  const ROCHA = ['#a6b0c4', '#8e9ab0', '#78849c', '#66708a'];
  const c = pintarPixels(w, h, (x, y) => {
    const tp = topo(x);
    if (y < tp || y > h - 1) return null;
    if (y < tp + 2 && Math.abs(x - pico) < 9) return y === tp ? '#9ab890' : '#7ea47a';
    const incl = topo(x + 1) - topo(x - 1);
    return tom(0.3 + incl * 0.25 + (y - tp) / 14, x, y, ROCHA);
  });
  const ctx = c.getContext('2d');
  // farol: torre branca com faixas vermelhas, lanterna em cima
  const fx = pico - 1;
  const base = topo(pico) + 1;
  const alt = 11;
  for (let i = 0; i < alt; i++) {
    const y = base - i;
    const faixa = i >= 3 && i <= 4 ? true : i >= 7 && i <= 8;
    const larg = i < 4 ? 4 : 3;
    for (let j = 0; j < larg; j++) {
      const sombra = j === larg - 1;
      ctx.fillStyle = faixa ? (sombra ? '#a83a30' : '#d84a3c') : (sombra ? '#c8ccd8' : '#f4f6fa');
      ctx.fillRect(fx + j - (larg === 4 ? 1 : 0), y, 1, 1);
    }
  }
  ctx.fillStyle = '#3a3a44';
  ctx.fillRect(fx - 1, base - alt, 5, 1);
  ctx.fillStyle = '#ffe9a0';
  ctx.fillRect(fx, base - alt - 1, 3, 1);
  ctx.fillStyle = '#3a3a44';
  ctx.fillRect(fx, base - alt - 2, 3, 1);
  ctx.fillRect(fx + 1, base - alt - 3, 1, 1);
  return { canvas: c, luz: { x: fx + 1, y: base - alt - 1 } };
}

// ------------------------------------------------------------------ barcos

const BARCOS = {
  veleiro: {
    mapa: [
      '.....m......',
      '.....mw.....',
      '....jmww....',
      '....jmww....',
      '...jjmwww...',
      '...jjmwwww..',
      '..jjjmwwww..',
      '.jjjjmwwwww.',
      '.....m......',
      'hhhhhhhhhhhh',
      '.HHHHHHHHHH.',
    ],
    cores: { m: '#5a4a3a', w: '#fbfaf4', j: '#e8e2d4', h: '#2c4a7a', H: '#1e3458' },
  },
  escuna: {
    mapa: [
      '...m....m.....',
      '...mw...mw....',
      '...mww..mww...',
      '..jmww.jmwww..',
      '..jmwww.mwww..',
      '.jjmwww.mwwww.',
      '.jjmwwwjmwwww.',
      '...m....m.....',
      'hhhhhhhhhhhhhh',
      '.HHHHHHHHHHHH.',
    ],
    cores: { m: '#5a3a2a', w: '#f6efe0', j: '#e2d8c4', h: '#8a3a2a', H: '#5e2a20' },
  },
  jangada: {
    mapa: [
      '...m.......',
      '...mS......',
      '...mSS.....',
      '...mSSs....',
      '...mSSSs...',
      '...mSSSSs..',
      '...mSSSSSs.',
      '...mrrrrrr.',
      '...m.......',
      'bbbbbbbbbbb',
      '.BBBBBBBBB.',
    ],
    cores: { m: '#6a4a2a', S: '#fbf4e2', s: '#e4dac4', r: '#e85a3c', b: '#b88a54', B: '#8a6438' },
  },
};

export function spriteBarco(tipo) {
  const b = BARCOS[tipo];
  const dir = sprite(b.mapa, b.cores, null);
  // coluna do mastro no sprite virado para a direita (onde vai a luz a noite)
  return { 1: dir, [-1]: espelhado(dir), mastroX: b.mapa[0].indexOf('m') };
}

// ------------------------------------------------------------------ bichos

export function spritesGaivota() {
  const cores = { w: '#fbfbf6', g: '#b8bec8', k: '#3a3e48', b: '#f0b040' };
  const cima = sprite(['k.......k', '.gw...wg.', '..ww.ww..', '....wb...'], cores, null);
  const meio = sprite(['.........', 'kgwwwwwgk', '....wb...', '.........'], cores, null);
  const baixo = sprite(['.........', '...wwwb..', '.gw...wg.', 'k.......k'], cores, null);
  return [cima, meio, baixo, meio];
}

export function spritesCaranguejo() {
  const cores = { r: '#e05a3a', R: '#f78a5e', c: '#d04830', e: '#1e1414', s: '#c04030', l: '#a83a26' };
  const contorno = '#5a1c12';
  const corpo = [
    '..e.....e..',
    '..s.....s..',
    'cc.rrrrr.cc',
    'c.rRRRrrr.c',
    '..rrrrrrr..',
  ];
  const a = sprite([...corpo, '.l.l...l.l.'], cores, contorno);
  const b = sprite([...corpo, 'l.l.....l.l'], cores, contorno);
  const garras = sprite([
    'c.e.....e.c',
    'cc.s...s.cc',
    '.c.rrrrr.c.',
    '..rRRRrrr..',
    '..rrrrrrr..',
    '.l.l...l.l.',
  ], cores, contorno);
  return { a, b, garras };
}

export function spriteGarrafa() {
  return sprite([
    '.hhgggg...',
    'gwwwwwggkk',
    'gwwwwwggkk',
    '.gggggg...',
  ], { h: '#c8f4d4', g: '#3aa86a', w: '#e4eccc', k: '#b07a48' }, '#1e5a3a');
}

export function spriteBilhete() {
  const texto = '5 min';
  const w = larguraTexto(texto) + 8;
  const h = 9;
  const c = pintarPixels(w, h, (x, y) => {
    if (x === 0 || x === w - 1) return y > 0 && y < h - 1 ? '#b8a27a' : null;
    if (x === 1 || x === w - 2) return '#dcc89e';
    if (y === 0) return '#e8d8b4';
    if (y === h - 1) return '#c8b48a';
    return '#f8f0da';
  });
  escrever(c.getContext('2d'), texto, 4, 2, '#7a3a28');
  return c;
}
