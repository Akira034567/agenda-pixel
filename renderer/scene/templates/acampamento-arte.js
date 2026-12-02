// Pintura estatica do ACAMPAMENTO: montanhas, fileira de floresta ao longe, pinheiros, chao da
// clareira, barraca (fachada triangular de frente e a lona lateral recuando em perspectiva
// obliqua, vetor (1, -1/2)), tronco de sentar, toco, violao inclinado, chaleira, mochila,
// pedras da fogueira e a coruja.
import { limiar, hexRgb, clarear } from '../cor.js';
import { novoCanvas, pintarPixels, sprite } from '../sprites.js';
import { entre, inteiro, fbm, ruido1D } from '../sorteio.js';

export function tom(v, x, y, tons) {
  const f = Math.max(0, Math.min(0.9999, v)) * (tons.length - 1);
  const lo = Math.floor(f);
  return f - lo > limiar(x, y) ? tons[lo + 1] : tons[lo];
}

class Tela {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.img = new ImageData(w, h);
    this.cache = new Map();
  }

  set(x, y, hex) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || !hex) return;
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

// ------------------------------------------------------------------ fundo

const TRONCO = ['#7a5238', '#5c3c28', '#3e281a'];

export function pinheiro(altura, tons) {
  const grande = altura > 30;
  const tronco = grande ? Math.round(altura * 0.07) : 2;
  const copa = altura - tronco;
  const larg = Math.max(3, Math.round(altura * (grande ? 0.48 : 0.55))) | 1;
  const meio = (larg - 1) / 2;
  const n = Math.max(2, Math.round(copa / (grande ? 8 : 4)));
  const camadas = Array.from({ length: n }, (_, i) => ({
    topo: Math.round(((copa * i) / n) * 0.82),
    base: Math.round((copa * (i + 1)) / n) - 1,
    raio: meio * (0.32 + (0.68 * (i + 1)) / n),
  }));
  const ultimo = tons.length - 1;
  return pintarPixels(larg, altura, (x, y) => {
    const dx = x - meio;
    if (y >= copa) {
      if (Math.abs(dx) > (grande ? 1.5 : 0.5)) return null;
      return dx < 0 ? TRONCO[0] : TRONCO[1];
    }
    let alvo = null;
    for (const c of camadas) {
      if (y < c.topo || y > c.base) continue;
      const k = (y - c.topo) / Math.max(1, c.base - c.topo);
      const raio = c.raio * (0.12 + 0.88 * k) + 0.5;
      if (y === c.base && Math.abs(dx) > 1 && (x + y) % 2 === 0) continue;
      if (Math.abs(dx) <= raio) alvo = { k, raio };
    }
    if (!alvo) return null;
    const lado = dx / alvo.raio + (limiar(x, y) - 0.5) * 0.18;
    let i = lado < -0.4 ? 0 : lado < 0.2 ? 1 : lado < 0.65 ? 2 : 3;
    if (alvo.k > 0.82) i += 1;
    return tons[Math.min(ultimo, i)];
  });
}

// tons: [luz, meio, sombra, nevoa]
export function gerarMontanhas(W, H, horizonte, rng, tons, alturaMax, baseExtra) {
  const forma = fbm(rng, 4, true);
  const escala = entre(rng, 22, 34);
  const desloc = rng() * 50;
  const topo = Array.from({ length: W + 2 }, (_, x) => Math.round(horizonte - baseExtra - forma(x / escala + desloc) ** 1.7 * alturaMax));
  return pintarPixels(W, H, (x, y) => {
    const tp = topo[x + 1];
    if (y < tp || y > horizonte + 2) return null;
    const incl = topo[x + 2] - topo[x];
    let cor = incl > 0.6 ? tons[2] : incl < -0.6 ? tons[0] : tons[1];
    if (y === tp && incl <= 0) cor = clarear(tons[0], 0.12);
    const n = (y - (horizonte - 14)) / 16;
    if (n > limiar(x, y)) cor = tons[3];
    return cor;
  });
}

// fileira de floresta: silhueta serrilhada continua. cores: [claro, escuro, ponta]
export function fileiraFloresta(W, H, base, rng, cores, altMin = 5, altMax = 13) {
  const picos = [];
  for (let x = -6; x < W + 6; x += inteiro(rng, 2, 4)) picos.push({ x: x + rng() * 1.5, alt: entre(rng, altMin, altMax) });
  const topo = new Float32Array(W);
  const dono = new Int16Array(W);
  for (let x = 0; x < W; x++) {
    let melhor = 0;
    picos.forEach((p, i) => {
      const a = p.alt - Math.abs(x + 0.5 - p.x) * 1.6;
      if (a > melhor) {
        melhor = a;
        dono[x] = i;
      }
    });
    topo[x] = melhor;
  }
  return pintarPixels(W, H, (x, y) => {
    const b = base[x];
    const alt = Math.round(topo[x]);
    if (y > b || y < b - alt) return null;
    const p = picos[dono[x]];
    const esquerda = x + 0.5 < p.x;
    const prof = y - (b - alt);
    if (prof === 0) return cores[2];
    if (esquerda && prof <= 3 && (y + Math.round(p.x)) % 3 === 0) return cores[2];
    return esquerda ? cores[0] : cores[1];
  });
}

// ------------------------------------------------------------------ barraca

const LUZ_LONA = ['#2a1408', '#5a3014', '#8a4e20', '#c07030', '#f0a050'];

export const LONAS = [
  ['#f6a868', '#e07a3a', '#b85a2a', '#7e3a1a'],
  ['#94c47a', '#5e9a50', '#457a3c', '#2c5228'],
  ['#80aee6', '#4a7ac0', '#36609a', '#22406a'],
  ['#ec8070', '#c84a4a', '#9a3434', '#682222'],
  ['#f2d27a', '#d8a840', '#b08030', '#765020'],
  ['#f2e6c6', '#d8c49a', '#b09a72', '#766648'],
];

// Devolve { canvas, luz (lona brilhando por dentro), w, h, base, lampiao {x,y}, mastro {x,y},
// porta {x0,x1,y} }. Coordenadas locais.
export function pintarBarraca(rng, lona) {
  const Tw = 28;
  const Th = 19;
  const D = 22;
  const PAD = 4;
  const w = PAD + Tw + D + PAD + 2;
  const h = PAD + 3 + Th + D / 2 + 4;
  const X0 = PAD;
  const B = h - 3;
  const tela = new Tela(w, h);
  const luz = new Tela(w, h);
  const luzPorta = new Tela(w, h);
  const cx = X0 + Tw / 2;
  const ay = B - Th;

  // lado: agua direita da lona (s: 0 no chao, 1 na cumeeira; u: profundidade)
  const ex = X0 + Tw;
  const ey = B;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const s = (ey - py - (px - ex) / 2) / (Th + Tw / 4);
      const u = px - ex + (s * Tw) / 2;
      if (s < 0 || s > 1 || u < 0 || u > D) continue;
      // faixas: clara perto da cumeeira, media, escura junto do chao; costuras na profundidade
      const lm = (limiar(x, y) - 0.5) * 0.08;
      let i = s + lm > 0.76 ? 0 : s + lm > 0.22 ? 1 : 2;
      if (Math.abs(u - D / 2) < 0.6 || Math.abs(u - D * 0.82) < 0.6) i += 1;
      let c = lona[Math.min(3, i)];
      if (s > 0.94) c = clarear(lona[0], 0.15);
      if (s < 0.06) c = lona[3];
      tela.set(x, y, c);
      // a lona deixa passar a luz do lampiao: mais forte perto da porta e embaixo
      const brilho = 1 - Math.hypot((u - D * 0.25) / (D * 0.9), (s - 0.3) / 0.9);
      luz.set(x, y, tom(Math.max(0, brilho), x, y, LUZ_LONA));
    }
  }

  // fachada triangular
  for (let y = ay; y <= B; y++) {
    const k = (y - ay) / Th;
    const meia = (Tw / 2) * k;
    for (let x = X0; x < X0 + Tw; x++) {
      const dx = x + 0.5 - cx;
      if (Math.abs(dx) > meia + 0.3) continue;
      let c = dx < -meia + 1.2 ? clarear(lona[0], 0.1) : dx > meia - 1.2 ? lona[2] : lona[1];
      tela.set(x, y, c);
      luz.set(x, y, tom(0.85 - k * 0.2 - Math.abs(dx) / Tw, x, y, LUZ_LONA));
    }
  }
  // porta aberta: abas amarradas para os lados e o interior escuro (aceso a noite, na luz)
  const pTopo = ay + Math.round(Th * 0.28);
  for (let y = pTopo; y <= B; y++) {
    const k = (y - pTopo) / (B - pTopo);
    const meia = 1 + k * (Tw * 0.26);
    for (let x = X0; x < X0 + Tw; x++) {
      const dx = x + 0.5 - cx;
      if (Math.abs(dx) > meia) continue;
      const fundo = k > 0.75 ? '#2a1a20' : '#3a2428';
      tela.set(x, y, Math.abs(dx) > meia - 1 ? lona[3] : fundo);
      // saco de dormir no fundo, e a luz de dentro
      const saco = y >= B - 2 && dx > -meia + 2 && dx < meia - 2;
      if (saco) tela.set(x, y, '#5a7aa0');
      const dl = Math.hypot(dx / (meia + 1), (y - (B - 5)) / 8);
      if (Math.abs(dx) <= meia - 1) luzPorta.set(x, y, saco ? '#d8a070' : dl < 0.35 ? '#fff2c0' : dl < 0.7 ? '#ffc878' : '#d88a50');
    }
  }
  // abas enroladas
  for (let y = pTopo + 2; y <= B - 1; y++) {
    const k = (y - pTopo) / (B - pTopo);
    const meia = 1 + k * (Tw * 0.26);
    for (const lado of [-1, 1]) {
      const x = Math.round(cx + lado * (meia + 0.5) - 0.5);
      if (k > 0.35 && k < 0.7) tela.set(x + lado, y, lado < 0 ? clarear(lona[0], 0.2) : lona[1]);
    }
  }
  // laço das abas
  tela.set(Math.round(cx - Tw * 0.18), pTopo + Math.round((B - pTopo) * 0.5), '#e8dcc0');
  tela.set(Math.round(cx + Tw * 0.18) - 1, pTopo + Math.round((B - pTopo) * 0.5), '#e8dcc0');
  // bainha escura na base e mastro na ponta
  for (let x = X0; x < X0 + Tw; x++) if (tela.pintado(x, B)) tela.set(x, B, lona[3]);
  const mastro = { x: Math.round(cx) - 1, y: ay - 2 };
  tela.set(mastro.x, ay - 1, '#5a3a24');
  tela.set(mastro.x, ay - 2, '#7a5238');
  // estacas e cordas da frente
  const corda = '#d8ccb0';
  const linha = (x0, y0, x1, y1) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) tela.set(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), corda);
  };
  linha(mastro.x - 1, ay, X0 - 3, B);
  tela.set(X0 - 3, B + 1, '#5a3a24');
  tela.set(X0 - 3, B, '#7a5238');
  // corda de tras
  const tras = { x: ex + D - Tw / 2, y: ay - D / 2 };
  linha(Math.round(tras.x) + 1, Math.round(tras.y) + 1, Math.round(tras.x) + 5, Math.round(tras.y) + 9);

  return {
    canvas: tela.canvas(),
    luz: luz.canvas(),
    luzPorta: luzPorta.canvas(),
    w,
    h,
    base: B,
    lampiao: { x: cx, y: B - 5 },
    mastro,
    porta: { x: cx, y: B },
  };
}

// ------------------------------------------------------------------ objetos

// tronco deitado para sentar: casca com textura e o corte (aneis) na ponta da direita
export function pintarTroncoDeitado(rng, comp) {
  const h = 7;
  const w = comp + 2;
  const casca = ['#8a6040', '#6e4a30', '#523422', '#3a2416'];
  const textura = ruido1D(rng, 32);
  const tela = new Tela(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < comp; x++) {
      if ((y === 0 || y === h - 1) && (x === 0)) continue;
      let v = y === 0 ? 0 : y < 2 ? 0.25 : y < 5 ? 0.5 : 0.85;
      if (textura(x * 0.8 + y * 5) > 0.72) v += 0.25;
      tela.set(x, y, tom(v, x, y, casca));
    }
  }
  // corte na ponta: elipse de aneis
  const aneis = ['#e0b47a', '#c8945a', '#a8743e'];
  for (let y = 0; y < h; y++) {
    for (let x = comp - 3; x < w; x++) {
      const d = Math.hypot((x + 0.5 - (comp - 0.5)) / 2.2, (y + 0.5 - h / 2) / (h / 2));
      if (d > 1) continue;
      tela.set(x, y, d > 0.8 ? casca[2] : aneis[Math.floor(d * 3.2) % 3]);
    }
  }
  return tela.canvas();
}

export function pintarToco() {
  return sprite([
    '...tttttt...',
    '.ttaaaaaatt.',
    'tTaAAaaAAaTt',
    'tTaaaAAaaaTt',
    '.tTaaaaaaTt.',
    '.cbtttttbbc.',
    '.cbbBbbbBbc.',
    '.cbBbbbbbbc.',
    'ccbbbBbbBbcc',
    'c..........c',
  ], { t: '#c8945a', T: '#a8743e', a: '#e4b87e', A: '#b8844a', b: '#6e4a30', B: '#523422', c: '#3a2416' }, '#2a1a10');
}

// violao inclinado (angulo em radianos a partir da vertical), rasterizado no proprio eixo
export function pintarViolao(angulo, cores) {
  const ax = Math.sin(angulo);
  const ay = -Math.cos(angulo);
  // caixa que cabe o violao inteiro nesse angulo (u de -0.5 a 24.5, v de -4.6 a 4.6)
  let x0 = 0;
  let x1 = 0;
  let y0 = 0;
  let y1 = 0;
  for (const u of [-0.5, 24.5]) {
    for (const v of [-4.6, 4.6]) {
      const px = u * ax + v * -ay;
      const py = u * ay + v * ax;
      x0 = Math.min(x0, px);
      x1 = Math.max(x1, px);
      y0 = Math.min(y0, py);
      y1 = Math.max(y1, py);
    }
  }
  const w = Math.ceil(x1 - x0) + 3;
  const h = Math.ceil(y1 - y0) + 3;
  const ox = -x0 + 1;
  const oy = -y0 + 1;
  const tela = new Tela(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - ox;
      const py = y + 0.5 - oy;
      const u = px * ax + py * ay; // ao longo do braco
      const v = px * -ay + py * ax; // atravessado
      const corpo = Math.hypot(u - 4.2, v) <= 4.3 || Math.hypot(u - 9.6, v) <= 3.3 || (u > 4 && u < 10 && Math.abs(v) < 2.6);
      const braco = u >= 12 && u <= 21 && Math.abs(v) <= 0.85;
      const cabeca = u > 21 && u <= 24 && Math.abs(v) <= 1.35;
      if (corpo) {
        let c = v < -1.5 ? cores[0] : v < 1.6 ? cores[1] : cores[2];
        if (Math.hypot(u - 7.6, v) <= 1.25) c = '#2a1808';
        if (Math.abs(u - 3) < 0.6 && Math.abs(v) < 1.6) c = '#3a2412';
        tela.set(x, y, c);
      } else if (braco) {
        tela.set(x, y, '#6a4426');
      } else if (cabeca) {
        tela.set(x, y, '#4a2c18');
      }
    }
  }
  // cordas: uma linha clara do cavalete ate a cabeca
  for (let k = 3; k <= 22; k++) {
    const x = Math.floor(ox + ax * k);
    const y = Math.floor(oy + ay * k);
    if (tela.pintado(x, y) && (k < 6.5 || k > 8.8)) tela.set(x, y, '#efe6d0');
  }
  // contorno de 1 px (a tela ja' tem 1 px de folga em volta)
  const marcas = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (tela.pintado(x, y)) continue;
      if (tela.pintado(x - 1, y) || tela.pintado(x + 1, y) || tela.pintado(x, y - 1) || tela.pintado(x, y + 1)) marcas.push([x, y]);
    }
  }
  for (const [x, y] of marcas) tela.set(x, y, '#2a1a10');
  return tela.canvas();
}

export const CORES_VIOLAO = [
  ['#f0b870', '#d08a44', '#9a5a26'],
  ['#e8c890', '#c8a060', '#8a6a3a'],
  ['#c86a3a', '#a04a24', '#6a2e16'],
];

export const CHALEIRAS = [
  { C: '#d88a4a', c: '#f4b878', d: '#9a5428', L: '#b86a32' },
  { C: '#4a7ab8', c: '#86b0e4', d: '#2a4470', L: '#3a64a0' },
  { C: '#c84a3e', c: '#f08070', d: '#862a22', L: '#a83a30' },
];

// chaleira (sem a tampa) e a tampa separada, para ela pular no alerta
export function spritesChaleira(cores) {
  const corpo = sprite([
    '..h...h..',
    '..h...h..',
    '.cCCCCCd.',
    'cCCCCCCCdss',
    'cCCCCCCCd..',
    'cCCCCCCdd..',
    '.dddddd....',
  ], { ...cores, h: '#3a3440', s: cores.d }, '#2a1a14');
  const tampa = sprite(['..k..', '.hhh.', 'LLLLL'], { k: '#3a3440', h: '#3a3440', L: cores.L }, '#2a1a14');
  const alca = sprite(['.hhhhh.', 'h.....h'], { h: '#3a3440' }, null);
  return { corpo, tampa, alca };
}

export function spriteMochila(cor) {
  return sprite([
    '..hhh..',
    '.MMMMM.',
    'MmMMMMd',
    'MmssMMd',
    'MmMMMMd',
    'MmPPPPd',
    'MmPPPPd',
    '.dddddd',
  ], { M: cor[1], m: cor[0], d: cor[3], s: '#d8c8a0', P: cor[2], h: '#3a3440' }, '#2a1a14');
}

// pedras em volta da fogueira: as de tras (antes da chama) e as da frente (depois)
export function pedrasDaFogueira(rng, rx, ry) {
  const pedra = ['#b0aaa0', '#8a847a', '#666058', '#46423c'];
  const lista = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng() * 0.3;
    lista.push({ x: Math.cos(a) * rx, y: Math.sin(a) * ry, w: inteiro(rng, 3, 4), h: 2 + (rng() < 0.5 ? 1 : 0), frente: Math.sin(a) > 0.05 });
  }
  const desenhar = (frente) => {
    const w = Math.ceil(rx * 2) + 8;
    const h = Math.ceil(ry * 2) + 8;
    const c = novoCanvas(w, h);
    const ctx = c.getContext('2d');
    const ord = lista.filter((p) => p.frente === frente).sort((a, b) => a.y - b.y);
    for (const p of ord) {
      const x0 = Math.round(w / 2 + p.x - p.w / 2);
      const y0 = Math.round(h / 2 + p.y - p.h / 2);
      for (let y = 0; y < p.h; y++) {
        for (let x = 0; x < p.w; x++) {
          const canto = (x === 0 || x === p.w - 1) && (y === 0 || y === p.h - 1);
          if (canto && p.h > 2) continue;
          ctx.fillStyle = y === 0 ? (x < p.w / 2 ? pedra[0] : pedra[1]) : y === p.h - 1 ? pedra[3] : pedra[2];
          ctx.fillRect(x0 + x, y0 + y, 1, 1);
        }
      }
    }
    return c;
  };
  return { tras: desenhar(false), frente: desenhar(true) };
}

// lenha da fogueira: as achas de tras e da frente (as da frente cobrem a base da chama)
export function lenhaDaFogueira() {
  const tras = sprite([
    'bb.........bb',
    '.bbb.....bbb.',
    '...bbb.bbb...',
  ], { b: '#5a3a24' }, null);
  const frente = sprite([
    '...bbB.Bbb...',
    '.bbbB...Bbbb.',
    'bbB.......Bbb',
  ], { b: '#4a2e1c', B: '#6e4a30' }, '#2a1a10');
  return { tras, frente };
}

// ------------------------------------------------------------------ coruja

const CORUJA = {
  aberta: ['.b...b.', '.bbbbb.', 'bfEfEfb', 'bffkffb', 'bbcccbb', 'bbcwcbb', '.bcccb.', '..bbb..', '..t.t..'],
  fechada: ['.b...b.', '.bbbbb.', 'bfdfdfb', 'bffkffb', 'bbcccbb', 'bbcwcbb', '.bcccb.', '..bbb..', '..t.t..'],
  virada: ['.b...b.', '.bbbbb.', 'bbfEfEb', 'bbffkfb', 'bbcccbb', 'bbcwcbb', '.bcccb.', '..bbb..', '..t.t..'],
};
const CORES_CORUJA = { b: '#7a5a3e', f: '#d8c09a', E: '#ffd040', k: '#3a2a20', c: '#c8a878', w: '#8a6a4a', d: '#5a4030', t: '#3a2a20' };

export function spritesCoruja() {
  const out = {};
  for (const [k, m] of Object.entries(CORUJA)) out[k] = sprite(m, CORES_CORUJA, '#2a1a12');
  return out;
}

