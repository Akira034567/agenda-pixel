// Arte da CIDADE NA CHUVA: fonte de letreiro, paletas de neon, geracao e pintura dos predios
// (tres planos), da rua molhada e os sprites de carro, pedestre de guarda-chuva e poste.
// Janelas e vitrines ficam como FUROS no canvas dos predios: o template as desenha no fundo,
// para que o que passa na frente (gente, carro) cubra a luz delas.
import { sprite, novoCanvas, espelhado } from '../sprites.js';
import { limiar, clarear, escurecer } from '../cor.js';
import { entre, inteiro, escolher, embaralhar } from '../sorteio.js';

function ret(ctx, x, y, w, h, cor) {
  ctx.fillStyle = cor;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

function px(ctx, x, y, cor) {
  ctx.fillStyle = cor;
  ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
}

export function linha(ctx, x0, y0, x1, y1, cor) {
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

// ------------------------------------------------------------------ fonte de letreiro (tubos de 1 px)

const LETRAS = {
  A: ['010', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  C: ['011', '100', '100', '100', '011'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  F: ['111', '100', '110', '100', '100'],
  H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  J: ['001', '001', '001', '101', '010'],
  K: ['101', '101', '110', '101', '101'],
  L: ['100', '100', '100', '100', '111'],
  M: ['10001', '11011', '10101', '10001', '10001'],
  N: ['1001', '1101', '1011', '1001', '1001'],
  O: ['010', '101', '101', '101', '010'],
  P: ['110', '101', '110', '100', '100'],
  R: ['110', '101', '110', '101', '101'],
  S: ['011', '100', '010', '001', '110'],
  T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '111'],
  Y: ['101', '101', '010', '010', '010'],
  Z: ['111', '001', '010', '100', '111'],
  2: ['110', '001', '010', '100', '111'],
  4: ['101', '101', '111', '001', '001'],
};

const ICONES = {
  xicara: ['.....', '1111.', '1..11', '1..1.', '.11..'],
  tigela: ['.1.1.', '..1.1', '11111', '1...1', '.111.'],
  taca: ['11111', '.1.1.', '..1..', '..1..', '.111.'],
  estrela: ['..1..', '11111', '.111.', '.1.1.', '1...1'],
  coracao: ['.1.1.', '11111', '11111', '.111.', '..1..'],
};

// pontos acesos de um texto: horizontal (letras lado a lado) ou vertical (empilhadas)
export function pontosTexto(texto, vertical) {
  const pts = [];
  let cx = 0;
  let cy = 0;
  let w = 0;
  let h = 0;
  for (const ch of texto) {
    const g = LETRAS[ch] ?? ICONES[ch];
    if (!g) {
      if (vertical) cy += 3; else cx += 2;
      continue;
    }
    const gw = g[0].length;
    const ox = vertical ? Math.floor((5 - gw) / 2) : 0;
    g.forEach((l, y) => {
      for (let x = 0; x < gw; x++) if (l[x] === '1') pts.push([cx + ox + x, cy + y]);
    });
    if (vertical) {
      cy += 6;
      w = Math.max(w, 5);
      h = cy - 1;
    } else {
      cx += gw + 1;
      w = cx - 1;
      h = 5;
    }
  }
  return { pts, w, h };
}

// ------------------------------------------------------------------ paletas

export const NEONS = [
  { id: 'rosa-ciano', cores: ['#ff5fb4', '#46e8ff', '#ffd45a', '#c07cff'] },
  { id: 'ambar-verde', cores: ['#ffb43c', '#5cff9a', '#ff7448', '#fff0a0'] },
  { id: 'roxo-laranja', cores: ['#b878ff', '#ff9248', '#5ad8ff', '#ff6aa0'] },
  { id: 'vermelho-azul', cores: ['#ff4860', '#5a8cff', '#f4f0ff', '#ffb0c0'] },
];

export const TEXTOS_LOJA = ['CAFE', 'RAMEN', 'SUSHI', 'PIZZA', 'BAR', 'OPEN', 'DINER'];
export const TEXTOS_VERTICAIS = ['HOTEL', 'BAR', 'JAZZ', '24H', 'KARAOKE', 'BAR'];
const ICONE_DO_TEXTO = { CAFE: 'xicara', RAMEN: 'tigela', BAR: 'taca', JAZZ: 'estrela', DINER: 'coracao' };

const MATERIAIS = [
  { id: 'tijolo', tons: ['#a46a58', '#8c5646', '#74463a'], junta: '#5e382e' },
  { id: 'concreto', tons: ['#959aa6', '#7f8492', '#696e7c'] },
  { id: 'reboco', tons: ['#bcac94', '#a4957f', '#8a7d6a'] },
  { id: 'azulejo', tons: ['#76968f', '#62807c', '#4f6866'] },
  { id: 'escuro', tons: ['#6a6678', '#575466', '#464454'] },
  { id: 'rosado', tons: ['#c09098', '#a67a82', '#8a646c'] },
];

const TOLDOS = [
  ['#c84a4a', '#f0e6d6'],
  ['#3e7a5e', '#f0e6d6'],
  ['#3a5a8a', '#e8e0d0'],
  ['#d89a3a', '#4a3a2a'],
  ['#8a4a7a', '#f0e0ea'],
  ['#2e6a7a', '#e8dcc8'],
];

export const CORES_JANELA = ['#ffd890', '#ffc878', '#ffe2a8', '#ffd0a0', '#b4d8ff', '#ffb890'];

// ------------------------------------------------------------------ geometria

export function geometria(W, H) {
  const topo = 15;
  const chaoY = Math.round(H * 0.715);
  const calcadaLonge = { y0: chaoY, y1: chaoY + 4 };
  const rua = { y0: chaoY + 5, y1: Math.round(H * 0.895) };
  const calcadaPerto = { y0: rua.y1 + 2, y1: H };
  return { W, H, topo, chaoY, calcadaLonge, rua, calcadaPerto, faixa: Math.round((rua.y0 + rua.y1) / 2) };
}

// ------------------------------------------------------------------ planos de tras (silhuetas com janelinhas)

// devolve { canvas, janelas }: canvas com furos onde ha janela
// o canvas tem MARGEM px a mais de cada lado, para o plano poder deslizar (parallax)
export const MARGEM = 8;
function planoDeTras(G, rng, { topoMin, topoMax, larg, tons, passoJanela, chance, longe }) {
  const { chaoY } = G;
  const W = G.W + MARGEM * 2;
  const c = novoCanvas(W, chaoY);
  const ctx = c.getContext('2d');
  const janelas = [];
  let x = -inteiro(rng, 0, 8);
  while (x < W) {
    const w = inteiro(rng, larg[0], larg[1]);
    const topo = inteiro(rng, topoMin, topoMax);
    for (let yy = topo; yy < chaoY; yy++) {
      for (let xx = x; xx < x + w; xx++) {
        const borda = xx === x ? 0 : xx === x + w - 1 ? 2 : 1;
        ctx.fillStyle = tons[borda];
        ctx.fillRect(xx, yy, 1, 1);
      }
    }
    // coroamento, caixa d'agua ou antena
    const r = rng();
    if (r < 0.3) {
      ret(ctx, x + 1, topo - 1, w - 2, 1, tons[1]);
    } else if (r < 0.5 && w > 8) {
      const cx = x + inteiro(rng, 2, w - 6);
      ret(ctx, cx, topo - 4, 4, 4, tons[2]);
      ret(ctx, cx, topo - 5, 4, 1, tons[0]);
    } else if (r < 0.62) {
      const ax = x + Math.floor(w / 2);
      ret(ctx, ax, topo - 6, 1, 6, tons[2]);
    }
    // janelas (furos)
    const [px0, py0] = passoJanela;
    for (let yy = topo + 3; yy < chaoY - 4; yy += py0) {
      for (let xx = x + 2; xx < x + w - 2; xx += px0) {
        if (rng() > chance) continue;
        const jw = longe ? 1 : 2;
        const jh = longe ? 1 : 2;
        ctx.clearRect(xx, yy, jw, jh);
        janelas.push({ x: xx, y: yy, w: jw, h: jh, longe, lim: rng(), cor: escolher(rng, CORES_JANELA), aceso: rng() < 0.8, brilho: 0 });
      }
    }
    x += w + inteiro(rng, -1, 2);
  }
  return { canvas: c, janelas };
}

// ------------------------------------------------------------------ predios da frente

function texturaFachada(ctx, b, G) {
  const M = b.material;
  for (let y = b.topo; y < G.chaoY; y++) {
    for (let x = b.x0; x < b.x1; x++) {
      let n = 1;
      if (M.id === 'tijolo') {
        const linhaT = (y - b.topo) % 3 === 2;
        const junta = (x + (Math.floor((y - b.topo) / 3) % 2) * 3) % 6 === 0;
        if (linhaT || junta) n = 2;
        else if ((x * 7 + y * 13) % 17 === 0) n = 0;
      } else if (M.id === 'concreto') {
        if ((x - b.x0) % 10 === 0 || (y - b.topo) % 11 === 10) n = 2;
      } else if (M.id === 'azulejo') {
        if ((x - b.x0) % 3 === 0 && (y - b.topo) % 3 === 0) n = 0;
      } else {
        n = limiar(x, y) < 0.08 ? 2 : 1;
      }
      if (x === b.x0) n = 0;
      if (x === b.x1 - 1) n = 2;
      ctx.fillStyle = M.id === 'tijolo' && n === 2 ? M.junta : M.tons[n];
      ctx.fillRect(x, y, 1, 1);
    }
  }
  // cornija
  ret(ctx, b.x0 - 1, b.topo, b.x1 - b.x0 + 2, 2, clarear(M.tons[0], 0.15));
  ret(ctx, b.x0 - 1, b.topo + 2, b.x1 - b.x0 + 2, 1, escurecer(M.tons[2], 0.25));
}

function pintarToldo(ctx, x0, x1, y, cores) {
  const [a, b] = cores;
  for (let x = x0; x < x1; x++) {
    const faixa = Math.floor((x - x0) / 3) % 2 === 0 ? a : b;
    ret(ctx, x, y, 1, 4, faixa);
    px(ctx, x, y, clarear(faixa, 0.2));
    // borda recortada
    if ((x - x0) % 3 !== 1) px(ctx, x, y + 4, escurecer(faixa, 0.15));
  }
  ret(ctx, x0, y + 5, x1 - x0, 1, 'rgba(10,10,20,0.35)');
}

// predio da frente com loja no terreo; registra janelas, vitrine, letreiros e goteiras
function predioFrente(ctx, b, G, rng, paleta, registros) {
  texturaFachada(ctx, b, G);
  const { chaoY } = G;
  const lojaTopo = chaoY - 23;
  const andarAlt = 11;
  // janelas dos andares
  const jw = inteiro(rng, 4, 5);
  const jh = 6;
  const passo = jw + inteiro(rng, 3, 5);
  const nCol = Math.max(1, Math.floor((b.x1 - b.x0 - 4) / passo));
  const sobra = b.x1 - b.x0 - nCol * passo + (passo - jw);
  const xIni = b.x0 + Math.floor(sobra / 2);
  const escada = b.escada;
  for (let yy = lojaTopo - 9; yy > b.topo + 4; yy -= andarAlt) {
    for (let i = 0; i < nCol; i++) {
      const xx = xIni + i * passo;
      // moldura e peitoril
      ret(ctx, xx - 1, yy - 1, jw + 2, jh + 2, escurecer(b.material.tons[2], 0.2));
      ret(ctx, xx - 1, yy + jh + 1, jw + 2, 1, clarear(b.material.tons[0], 0.25));
      ctx.clearRect(xx, yy, jw, jh);
      const estilo = rng();
      registros.janelas.push({
        x: xx, y: yy, w: jw, h: jh, longe: false, lim: rng(), cor: escolher(rng, CORES_JANELA), aceso: rng() < 0.82, brilho: 0,
        cortina: estilo < 0.35 ? escolher(rng, ['#c86a6a', '#6a8ac8', '#e8d8b0', '#8ab07a']) : null,
        silhueta: estilo > 0.9 ? escolher(rng, ['planta', 'gato', 'pessoa']) : null,
        tv: estilo > 0.82 && estilo <= 0.9,
      });
      // ar-condicionado pingando
      if (!escada && rng() < 0.16) {
        ret(ctx, xx, yy + jh + 2, 4, 3, '#b8b8c0');
        ret(ctx, xx, yy + jh + 4, 4, 1, '#88889a');
        px(ctx, xx + 1, yy + jh + 3, '#5a5a6a');
        registros.goteiras.push({ x: xx + 2, y: yy + jh + 5, ritmo: entre(rng, 1.2, 3) });
      }
    }
    if (escada) {
      // escada de incendio: plataforma, grade e escada inclinada
      const ex0 = b.x0 + 2;
      const ex1 = b.x1 - 2;
      const py = yy + jh + 2;
      ret(ctx, ex0, py, ex1 - ex0, 1, '#2a2832');
      for (let x = ex0; x < ex1; x += 2) px(ctx, x, py - 3, '#2a2832');
      ret(ctx, ex0, py - 3, ex1 - ex0, 1, '#34323e');
      ret(ctx, ex0, py - 3, 1, 3, '#2a2832');
      ret(ctx, ex1 - 1, py - 3, 1, 3, '#2a2832');
      if (py + andarAlt < lojaTopo - 2) linha(ctx, ex0 + 3, py, ex0 + 3 + 8, py + andarAlt, '#2a2832');
    }
  }
  // loja: vitrine (furo), porta, toldo e letreiro
  const vx0 = b.x0 + 3;
  const vx1 = b.x1 - 10;
  const vy0 = chaoY - 16;
  const vy1 = chaoY - 2;
  ret(ctx, b.x0, lojaTopo, b.x1 - b.x0, chaoY - lojaTopo, escurecer(b.material.tons[2], 0.35));
  ret(ctx, vx0 - 1, vy0 - 1, vx1 - vx0 + 2, vy1 - vy0 + 2, '#2a2630');
  ret(ctx, vx0 - 1, vy1, vx1 - vx0 + 2, 2, '#4a4652');
  ctx.clearRect(vx0, vy0, vx1 - vx0, vy1 - vy0);
  const porta = { x: b.x1 - 8, y: chaoY - 14, w: 6, h: 14 };
  ret(ctx, porta.x - 1, porta.y - 1, porta.w + 2, porta.h + 1, '#2a2630');
  ctx.clearRect(porta.x, porta.y, porta.w, porta.h - 1);
  ret(ctx, porta.x + porta.w - 2, porta.y + 7, 1, 2, '#c8b878');
  const toldoCores = escolher(rng, TOLDOS);
  pintarToldo(ctx, b.x0 + 1, b.x1 - 1, lojaTopo - 1, toldoCores);
  registros.vitrines.push({ x: vx0, y: vy0, w: vx1 - vx0, h: vy1 - vy0, porta, tipo: b.loja, cor: escolher(rng, CORES_JANELA) });
  for (let k = 0; k < 2; k++) {
    registros.goteiras.push({ x: inteiro(rng, b.x0 + 2, b.x1 - 3), y: lojaTopo + 5, ritmo: entre(rng, 0.5, 1.4) });
  }
  return { lojaTopo };
}

// placa do letreiro (fundo escuro e tubos apagados); o brilho e' desenhado pelo template
function placaLetreiro(ctx, s) {
  ret(ctx, s.x - 2, s.y - 2, s.w + 4, s.h + 4, '#1e1c26');
  ret(ctx, s.x - 2, s.y - 2, s.w + 4, 1, '#3a3846');
  ret(ctx, s.x - 2, s.y + s.h + 1, s.w + 4, 1, '#14121a');
  for (const [x, y] of s.pts) px(ctx, s.x + x, s.y + y, escurecer(s.cor, 0.45));
  if (s.vertical) {
    // bracos de fixacao na parede
    const lado = s.lado;
    const bx = lado < 0 ? s.x + s.w + 2 : s.x - 3;
    ret(ctx, bx, s.y + 1, 1, 1, '#3a3846');
    ret(ctx, bx, s.y + s.h - 2, 1, 1, '#3a3846');
  }
}

// placa de LED do relogio (mostra a hora; no alerta, "5 min")
function placaRelogio(ctx, r) {
  ret(ctx, r.x - 1, r.y - 1, r.w + 2, r.h + 2, '#3a3846');
  ret(ctx, r.x, r.y, r.w, r.h, '#121018');
  ret(ctx, r.x + 2, r.y + r.h + 1, 1, 2, '#3a3846');
  ret(ctx, r.x + r.w - 3, r.y + r.h + 1, 1, 2, '#3a3846');
}

export function pintarPredios(G, rng, paleta) {
  const { W, chaoY } = G;
  const tonsLonge = ['#8a90a8', '#7c829a', '#70768e'];
  const tonsMeio = ['#5e6278', '#53566c', '#484b60'];
  const longe = planoDeTras(G, rng, { topoMin: 18, topoMax: Math.round(chaoY * 0.55), larg: [8, 18], tons: tonsLonge, passoJanela: [2, 3], chance: 0.35, longe: true });
  const meio = planoDeTras(G, rng, { topoMin: Math.round(chaoY * 0.3), topoMax: Math.round(chaoY * 0.62), larg: [12, 24], tons: tonsMeio, passoJanela: [4, 5], chance: 0.55, longe: false });

  const frente = novoCanvas(W, chaoY);
  const ctx = frente.getContext('2d');
  const registros = { janelas: [], vitrines: [], letreiros: [], goteiras: [], relogio: null };

  // fileira de predios com becos entre eles
  const predios = [];
  let x = -inteiro(rng, 2, 10);
  const materiais = embaralhar(rng, MATERIAIS);
  let iMat = 0;
  while (x < W - 6) {
    const w = inteiro(rng, 34, 52);
    const topo = inteiro(rng, 4, Math.round(chaoY * 0.42));
    predios.push({ x0: x, x1: Math.min(x + w, W + 8), topo, material: materiais[iMat++ % materiais.length], escada: false });
    x += w + (rng() < 0.55 ? inteiro(rng, 4, 8) : 0);
  }
  // um deles ganha escada de incendio
  const comEscada = predios.filter((p) => p.x1 - p.x0 > 36 && p.x0 > 0 && p.x1 < W);
  if (comEscada.length) escolher(rng, comEscada).escada = true;

  const textosLoja = embaralhar(rng, TEXTOS_LOJA);
  const textosVert = embaralhar(rng, TEXTOS_VERTICAIS);
  const coresNeon = embaralhar(rng, paleta.cores);
  let iCor = 0;
  const lojas = [];
  predios.forEach((b, i) => {
    b.loja = textosLoja[i % textosLoja.length];
    const { lojaTopo } = predioFrente(ctx, b, G, rng, paleta, registros);
    lojas.push({ b, lojaTopo });
  });

  // letreiros horizontais sobre os toldos (nas lojas visiveis)
  const visiveis = lojas.filter(({ b }) => b.x0 > -10 && b.x1 < W + 6);
  for (const { b, lojaTopo } of visiveis) {
    const texto = b.loja;
    const { pts, w, h } = pontosTexto(texto, false);
    const icone = ICONE_DO_TEXTO[texto];
    let pontos = pts;
    let largura = w;
    if (icone && w + 7 < b.x1 - b.x0 - 6) {
      const ic = [];
      ICONES[icone].forEach((l, y) => { for (let x = 0; x < l.length; x++) if (l[x] === '1') ic.push([x, y]); });
      pontos = [...ic, ...pts.map(([px0, py0]) => [px0 + 7, py0])];
      largura = w + 7;
    }
    const sx = Math.round((b.x0 + b.x1) / 2 - largura / 2);
    const sy = lojaTopo - 10;
    if (sx < b.x0 + 2 || sx + largura > b.x1 - 2) continue;
    registros.letreiros.push({ x: sx, y: sy, w: largura, h, pts: pontos, cor: coresNeon[iCor++ % coresNeon.length], vertical: false });
  }
  // letreiro vertical (placa de bandeira) na quina de um predio alto
  const altos = predios.filter((p) => p.topo < chaoY * 0.35 && p.x0 > 8 && p.x1 < W - 8);
  if (altos.length) {
    const b = escolher(rng, altos);
    const texto = textosVert[0];
    const { pts, w, h } = pontosTexto(texto, true);
    const lado = rng() < 0.5 ? -1 : 1;
    const sx = lado < 0 ? b.x0 - w - 2 : b.x1 + 1;
    const sy = Math.max(G.topo + 4, Math.min(b.topo + 8, chaoY - 30 - h));
    if (sx > 2 && sx + w < W - 2) registros.letreiros.push({ x: sx, y: sy, w, h, pts, cor: coresNeon[iCor++ % coresNeon.length], vertical: true, lado });
  }
  // o letreiro que vai tremular de vez em quando
  if (registros.letreiros.length) escolher(rng, registros.letreiros).tremula = true;

  // placa de LED com a hora, na loja mais larga visivel
  const larga = visiveis.slice().sort((a, b) => (b.b.x1 - b.b.x0) - (a.b.x1 - a.b.x0))[0];
  if (larga) {
    const { b, lojaTopo } = larga;
    const rw = 21;
    const rh = 7;
    const ladoDir = b.x1 - 12 - rw > b.x0 + 2;
    registros.relogio = { x: ladoDir ? b.x1 - rw - 3 : b.x0 + 3, y: lojaTopo - 20 - rh, w: rw, h: rh };
    if (registros.relogio.y < G.topo + 2) registros.relogio.y = lojaTopo - 9 - rh;
  }

  // placas por cima (sem sobrepor o relogio)
  for (const s of registros.letreiros) placaLetreiro(ctx, s);
  if (registros.relogio) placaRelogio(ctx, registros.relogio);

  // fios atravessando a rua
  const fios = [];
  for (let k = 0; k < 1; k++) {
    const y0 = inteiro(rng, G.topo + 3, G.topo + 12);
    const y1 = inteiro(rng, G.topo + 3, G.topo + 12);
    const flecha = inteiro(rng, 5, 9);
    fios.push({ y0, y1, flecha });
  }

  return { longe, meio, frente, registros, predios, fios };
}

export function pintarFios(ctx, G, fios) {
  for (const f of fios) {
    for (let x = 0; x < G.W; x++) {
      const k = x / G.W;
      const y = Math.round(f.y0 + (f.y1 - f.y0) * k + Math.sin(Math.PI * k) * f.flecha);
      px(ctx, x, y, '#2a2834');
    }
  }
}

// ------------------------------------------------------------------ chao (calcadas e rua molhadas)

// devolve canvas do chao com alfa parcial: onde e' molhado o reflexo do fundo aparece
export function pintarChao(G, rng) {
  const { W, H, chaoY, rua, calcadaPerto } = G;
  const pocas = [];
  for (let i = 0; i < inteiro(rng, 3, 5); i++) {
    const naRua = rng() < 0.6;
    const cy = naRua ? inteiro(rng, rua.y0 + 3, rua.y1 - 3) : inteiro(rng, calcadaPerto.y0 + 3, H - 3);
    pocas.push({ cx: inteiro(rng, 10, W - 10), cy, rx: inteiro(rng, 8, 18), ry: naRua ? inteiro(rng, 2, 3) : 2 });
  }
  const naPoca = (x, y) => pocas.some((p) => ((x - p.cx) / p.rx) ** 2 + ((y - p.cy) / p.ry) ** 2 <= 1);
  const c = novoCanvas(W, H);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const por = (x, y, cor, a) => {
    const n = parseInt(cor.slice(1), 16);
    const i = (y * W + x) * 4;
    img.data[i] = (n >> 16) & 255;
    img.data[i + 1] = (n >> 8) & 255;
    img.data[i + 2] = n & 255;
    img.data[i + 3] = Math.round(a * 255);
  };
  for (let y = chaoY; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let cor;
      let a;
      if (y < G.calcadaLonge.y1) {
        // calcada do outro lado: lajotas escuras e molhadas
        cor = x % 14 === 0 ? '#3a3846' : '#42404d';
        a = 0.82;
      } else if (y === G.calcadaLonge.y1) {
        cor = '#7a7888';
        a = 0.95;
      } else if (y < rua.y1) {
        // asfalto: quase liso, com alguns graos; a faixa tracejada no meio
        cor = (x * 37 + y * 101) % 23 === 0 ? '#36363f' : '#262630';
        a = 0.72 + 0.12 * ((y - rua.y0) / (rua.y1 - rua.y0));
        if (y === G.faixa && (x % 16) < 8) { cor = '#c8c0a0'; a = 0.62; }
      } else if (y === rua.y1) {
        cor = '#8a8898';
        a = 0.95;
      } else if (y === rua.y1 + 1) {
        cor = '#4e4c5c';
        a = 1;
      } else {
        // calcada de ca': lajotas grandes, juntas discretas
        const ly = y - calcadaPerto.y0;
        const junta = ly % 6 === 5 || (x + Math.floor(ly / 6) * 8) % 16 === 0;
        cor = junta ? '#46444f' : '#53515e';
        a = 0.82;
      }
      if (naPoca(x, y) && y > G.calcadaLonge.y1 && y !== rua.y1 && y !== rua.y1 + 1) {
        cor = '#1c1c26';
        a = 0.2;
      }
      por(x, y, cor, a);
    }
  }
  ctx.putImageData(img, 0, 0);
  // bueiro na calcada de ca'
  const bx = inteiro(rng, 20, W - 30);
  ret(ctx, bx, rua.y1 + 2, 8, 2, '#24222c');
  for (let i = 0; i < 8; i += 2) px(ctx, bx + i, rua.y1 + 2, '#4a4856');
  return { canvas: c, pocas };
}

// ------------------------------------------------------------------ sprites moveis

const CARRO = [
  '.......lllllllll..........',
  '......lwwwwlwwwwwl........',
  '.....bwwwwwbwwwwwwb.......',
  '.llllbbbbbbbbbbbbbbllllll.',
  'tbbbbbbbbbbbbbbbbbbbbbbbbh',
  'tbbbbbbbmbbbbbbbbmbbbbbbbh',
  'ddddkkkddddddddddddkkkdddd',
  '...kkkkk..........kkkkk...',
  '....kkk............kkk....',
];
const CORES_CARRO = [
  { b: '#c84a4a', l: '#e8786a', d: '#7a2a30' },
  { b: '#3a6aa8', l: '#6a9ad0', d: '#22406a' },
  { b: '#e8c050', l: '#f8e088', d: '#9a7a2a', taxi: true },
  { b: '#d8d8e0', l: '#f4f4fa', d: '#8a8a98' },
  { b: '#3a3a48', l: '#5e5e70', d: '#1e1e28' },
  { b: '#4a8a6a', l: '#7ab894', d: '#2a5440' },
];

export function spritesCarro(corBase) {
  const cores = { ...corBase, w: '#26303e', k: '#141218', t: '#a82a2a', h: '#f0e8c8', m: corBase.d };
  const dir = sprite(CARRO, cores, null);
  if (corBase.taxi) {
    const c = novoCanvas(dir.width, dir.height + 2);
    const ctx = c.getContext('2d');
    ctx.drawImage(dir, 0, 2);
    ret(ctx, 10, 0, 5, 2, '#f8e8a0');
    ret(ctx, 10, 1, 5, 1, '#c8a040');
    return { 1: c, [-1]: espelhado(c), taxi: true };
  }
  return { 1: dir, [-1]: espelhado(dir) };
}
export { CORES_CARRO };

// pedestre de guarda-chuva: 4 quadros de caminhada, virado para a direita
const PEDESTRE_BASE = [
  '...uuuuu...',
  '.uuUuuuUuu.',
  'uuuuuUuuuuu',
  'd.d..h..d.d',
  '.....h.....',
  '....hs.....',
  '....ss.....',
  '...cccc....',
  '...cccc....',
  '...cccc....',
  '...cccc....',
];
const PERNAS = [
  ['...p..p....', '...p..p....', '..ee..ee...'],
  ['....pp.....', '....pp.....', '....eee....'],
  ['...p...p...', '..p....p...', '..e....ee..'],
  ['....pp.....', '....pp.....', '...eee.....'],
];
export const GUARDA_CHUVAS = [
  { u: '#d84a4a', U: '#a8343a', d: '#a8343a' },
  { u: '#f0c040', U: '#c89a28', d: '#c89a28' },
  { u: '#3a4a7a', U: '#2a3458', d: '#2a3458' },
  { u: '#e8eef4', U: '#b8c4d0', d: '#b8c4d0' },
  { u: '#e87aa8', U: '#b8587e', d: '#b8587e' },
  { u: '#4a9a7a', U: '#337058', d: '#337058' },
];
const CASACOS = ['#5a4a6a', '#3a4a5a', '#7a5a3a', '#4a5a4a', '#6a3a3a'];

export function spritesPedestre(rng) {
  const gc = escolher(rng, GUARDA_CHUVAS);
  const cores = { ...gc, h: '#2a2630', s: escolher(rng, ['#e8b890', '#c89070', '#8a5a40', '#f0c8a0']), c: escolher(rng, CASACOS), p: '#2a2834', e: '#18161e' };
  const quadros = PERNAS.map((pernas) => sprite([...PEDESTRE_BASE, ...pernas], cores, null));
  return { 1: quadros, [-1]: quadros.map(espelhado), cor: gc.u };
}

// poste de luz da calcada de ca'
export function spritePoste(alt, ladoBraco) {
  const w = 12;
  const c = novoCanvas(w, alt);
  const ctx = c.getContext('2d');
  const px0 = ladoBraco < 0 ? w - 3 : 1;
  ret(ctx, px0, 4, 2, alt - 4, '#2e2c38');
  ret(ctx, px0, 4, 1, alt - 4, '#4a4858');
  ret(ctx, px0 - 1, alt - 4, 4, 4, '#2e2c38');
  // braco e luminaria
  const bx = ladoBraco < 0 ? 1 : w - 9;
  ret(ctx, Math.min(bx + 2, px0), 3, Math.abs(px0 - bx - 2) + 2, 1, '#2e2c38');
  ret(ctx, bx, 4, 7, 2, '#3e3c4a');
  ret(ctx, bx + 1, 6, 5, 1, '#f4e8c0');
  return { canvas: c, lampada: { x: bx + 3, y: 7 } };
}
