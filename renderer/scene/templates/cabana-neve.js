// Template CABANA NA NEVE: cabana de troncos numa encosta nevada, janelas acesas, fumaca subindo
// da chamine em espiral, neve caindo em tres camadas (parallax), pinheiros carregados de neve,
// cerca, caixa de correio, boneco de neve, pegadas ate a porta e, a noite, aurora boreal.
// Variacoes sorteadas por dia: lado e posicao da cabana, montanhas, cores e forca da aurora, boneco
// de neve (e a cor do cachecol), guirlanda na porta, intensidade e vento da neve, e que bicho pode
// passar (raposa, que as vezes mergulha de cabeca na neve, ou cervo, que para e pasta).
// Alerta: a bandeirinha da caixa de correio sobe e um pisco pousa nela.
// Depuracao (reaproveita a flag --bioma): raposa, cervo (o bicho entra logo), nevasca.
import { criarCeu, horaDecimal } from '../sky.js';
import { limiar, misturar, hexRgb, rgbHex } from '../cor.js';
import { novoCanvas, espelhado } from '../sprites.js';
import { entre, inteiro, escolher } from '../sorteio.js';
import {
  NEVE, fileiraDistante, pinheiroNevado, gerarMontanhas, gerarTerreno, pintarCabana, pintarBonecoDeNeve,
  spriteCaixaCorreio, spritesBichos, spriteMontinho,
} from './cabana-neve-arte.js';

const MONT_LONGE = ['#eef2fb', '#d2dcf0', '#b4c2e2', '#8e9cc6', '#d8e0f2'];
const MONT_PERTO = ['#f4f7fd', '#d6e0f2', '#aebde0', '#7a88b6', '#dfe6f5'];
const VERDE_LONGE = ['#5e7890', '#506a84', '#435c76', '#384f68', '#2e4460'];
const NEVE_LONGE = ['#f2f5fc', '#d8e0f2', '#bcc8e4'];
const VERDE = ['#4c8268', '#3a6e58', '#2d5c4a', '#22493c', '#183a30'];
const VERDE_ESCURO = ['#3e7260', '#2f6050', '#244e42', '#1a3e34', '#122e26'];
const NEVE_ARVORE = ['#ffffff', '#e4ebf8', '#bfcbe6'];

// cores da aurora (borda de baixo, meio, alto, topo); somadas ao ceu
const AURORAS = [
  ['#b8ffd8', '#46e89a', '#2aa88e', '#4a5ab8'],
  ['#c8ffe0', '#52f0a8', '#36b8a8', '#9a5ae0'],
  ['#d8fff8', '#56dce8', '#4a8ae0', '#c858c0'],
  ['#e0ffc8', '#7cf08c', '#3ac4a0', '#e0609a'],
];

const multiplicar = (a, b) => {
  const A = hexRgb(a);
  const B = hexRgb(b);
  return rgbHex(A.map((v, i) => (v * B[i]) / 255));
};

// ------------------------------------------------------------------ aurora

function criarAurora(W, y0, y1, rng) {
  const paleta = escolher(rng, AURORAS).map(hexRgb);
  const forcaDia = entre(rng, 0.8, 1.15);
  const alt = y1 - y0;
  const canvas = novoCanvas(W, alt);
  const actx = canvas.getContext('2d');
  const img = actx.createImageData(W, alt);
  const u32 = new Uint32Array(img.data.buffer);
  const empacotar = ([r, g, b], k) => ((255 << 24) | (Math.round(b * k) << 16) | (Math.round(g * k) << 8) | Math.round(r * k)) >>> 0;
  // 4 cores (da borda de baixo ao topo) x 5 niveis de intensidade
  const NIV = 5;
  const cores = paleta.map((c, i) => Array.from({ length: NIV + 1 }, (_, lv) => empacotar(c, ([1, 0.85, 0.72, 0.66][i] * lv) / NIV)));
  const fita = (base, largura, forca, x0, x1) => ({
    base: alt * base,
    amp: entre(rng, 3.5, 6.5),
    k1: entre(rng, 0.025, 0.045),
    k2: entre(rng, 0.07, 0.11),
    w1: entre(rng, 0.12, 0.22) * (rng() < 0.5 ? 1 : -1),
    w2: entre(rng, 0.08, 0.16),
    altura: alt * largura,
    fase: rng() * 6.28,
    forca,
    x0,
    x1,
  });
  const fitas = [
    fita(entre(rng, 0.36, 0.46), entre(rng, 0.32, 0.42), 0.75, W * entre(rng, -0.2, 0.3), W * entre(rng, 0.7, 1.2)),
    fita(entre(rng, 0.56, 0.66), entre(rng, 0.45, 0.6), 1, -30, W + 30),
  ];

  function pintar(t, forca) {
    u32.fill(0);
    for (const f of fitas) {
      for (let x = 0; x < W; x++) {
        const env = Math.min(1, (x - f.x0) / 36, (f.x1 - x) / 36);
        if (env <= 0) continue;
        const yb = f.base + Math.sin(x * f.k1 + t * f.w1 + f.fase) * f.amp + Math.sin(x * f.k2 - t * f.w2 + f.fase * 2) * f.amp * 0.45;
        const raio = 0.5 + 0.5 * Math.sin(x * 0.29 + t * 0.5 + f.fase) * Math.sin(x * 0.113 - t * 0.27);
        const pulso = 0.7 + 0.3 * Math.sin(x * 0.021 - t * 0.35 + f.fase);
        const altura = f.altura * (0.6 + 0.4 * Math.sin(x * 0.043 + t * 0.15 + f.fase));
        const b = forca * f.forca * env * pulso * (0.45 + 0.55 * raio);
        const yTopo = Math.max(0, Math.floor(yb - altura));
        const yBase = Math.min(alt - 1, Math.ceil(yb + 2));
        for (let y = yTopo; y <= yBase; y++) {
          const fr = (yb - y) / altura;
          if (fr > 1) continue;
          const v = (fr < 0 ? 1 + fr * 3 : (1 - fr) ** 1.25) * b;
          if (v <= 0) continue;
          const lm = limiar(x, y + y0);
          const lv = Math.min(NIV, Math.floor(v * NIV + lm * 0.9));
          if (lv <= 0) continue;
          const ci = Math.max(0, Math.min(3, Math.floor(fr * 3.6 + (lm - 0.5) * 0.8)));
          u32[y * W + x] = cores[fr < 0.06 ? 0 : ci][lv];
        }
      }
    }
    actx.putImageData(img, 0, 0);
  }

  return {
    desenhar(ctx, t, forca) {
      if (forca <= 0.01) return;
      pintar(t, Math.min(1.1, forca * forcaDia));
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(canvas, 0, y0);
      ctx.globalCompositeOperation = 'source-over';
    },
  };
}

// ------------------------------------------------------------------ halos pre-renderizados

// fontes: { x, y, rx, ry, forca, perto, longe }. Devolve um canvas por nivel de intensidade.
// Pinta direto num ImageData (composicao source-over feita a mao): fillRect por pixel custava
// ~100 ms na criacao da cena.
function preRenderHalos(W, H, fontes, niveis) {
  const cache = new Map();
  const rgbaDe = (txt) => {
    let c = cache.get(txt);
    if (!c) {
      const m = /rgba\((\d+),(\d+),(\d+),([\d.]+)\)/.exec(txt.replace(/\s/g, ''));
      c = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
      cache.set(txt, c);
    }
    return c;
  };
  // so' a caixa que as fontes ocupam (canvas menores criam e sobem para a GPU mais rapido)
  const bx0 = Math.max(0, Math.floor(Math.min(...fontes.map((f) => f.x - f.rx))) - 1);
  const by0 = Math.max(0, Math.floor(Math.min(...fontes.map((f) => f.y - f.ry))) - 1);
  const bx1 = Math.min(W, Math.ceil(Math.max(...fontes.map((f) => f.x + f.rx))) + 2);
  const by1 = Math.min(H, Math.ceil(Math.max(...fontes.map((f) => f.y + f.ry))) + 2);
  const bw = Math.max(1, bx1 - bx0);
  const bh = Math.max(1, by1 - by0);
  const lista = Array.from({ length: niveis }, (_, nv) => {
    const forca = (nv + 1) / niveis;
    const img = new ImageData(bw, bh);
    const px = img.data;
    for (const f of fontes) {
      const rx = Math.ceil(f.rx);
      const ry = Math.ceil(f.ry);
      for (let dy = -ry; dy <= ry; dy++) {
        for (let dx = -rx; dx <= rx; dx++) {
          const d = Math.hypot(dx / f.rx, dy / f.ry);
          if (d > 1) continue;
          const x = Math.round(f.x + dx);
          const y = Math.round(f.y + dy);
          if (x < bx0 || y < by0 || x >= bx0 + bw || y >= by0 + bh) continue;
          const v = (1 - d) ** (f.expoente ?? 1.3) * forca * f.forca;
          if (v <= limiar(x, y) * 0.9) continue;
          const [r, g, b, a1] = rgbaDe(d < (f.nucleo ?? 0.35) ? f.perto : f.longe);
          const i = ((y - by0) * bw + (x - bx0)) * 4;
          const a0 = px[i + 3] / 255;
          const ao = a1 + a0 * (1 - a1);
          px[i] = (r * a1 + px[i] * a0 * (1 - a1)) / ao;
          px[i + 1] = (g * a1 + px[i + 1] * a0 * (1 - a1)) / ao;
          px[i + 2] = (b * a1 + px[i + 2] * a0 * (1 - a1)) / ao;
          px[i + 3] = ao * 255;
        }
      }
    }
    const c = novoCanvas(bw, bh);
    c.getContext('2d').putImageData(img, 0, 0);
    return c;
  });
  return { niveis: lista, x: bx0, y: by0 };
}

// sopros de fumaca: [raio 1..6][densidade 1..4]
function spritesFumaca() {
  const out = [];
  for (let r = 1; r <= 6; r++) {
    const linha = [];
    for (let d = 1; d <= 4; d++) {
      const lado = r * 2 + 1;
      const c = novoCanvas(lado, lado);
      const ctx = c.getContext('2d');
      for (let y = 0; y < lado; y++) {
        for (let x = 0; x < lado; x++) {
          const dx = x - r;
          const dy = y - r;
          const q = (dx * dx + dy * dy) / (r * r + 0.6 * r);
          if (q > 1) continue;
          const v = (d / 4) * (1 - q * 0.5);
          if (v <= limiar(x + r * 3, y + d * 2)) continue;
          ctx.fillStyle = dx + dy < -r * 0.4 ? '#f6f7fb' : dx + dy > r * 0.5 ? '#c6cad8' : '#e2e5ee';
          ctx.fillRect(x, y, 1, 1);
        }
      }
      linha.push(c);
    }
    out.push(linha);
  }
  return out;
}

// ------------------------------------------------------------------ template

export function criar({ W, H, rng, relogio, depuracao = {} }) {
  const lado = rng() < 0.5 ? -1 : 1; // -1: cabana a esquerda
  const mx = (x) => (lado < 0 ? x : W - 1 - x);
  const horizonte = Math.round(H * 0.53);
  const ceu = criarCeu({ W, H, horizonte, rng, quantasNuvens: inteiro(rng, 1, 3), faixaNuvens: [16, Math.round(H * 0.3)] });
  const aurora = criarAurora(W, 10, horizonte + 2, rng);

  const montLonge = gerarMontanhas(W, H, horizonte, rng, MONT_LONGE, entre(rng, 24, horizonte - 34), 5);
  const montPerto = gerarMontanhas(W, H, horizonte, rng, MONT_PERTO, entre(rng, 12, 20), 0);
  const terreno = gerarTerreno(W, H, horizonte, rng, lado);

  // fileira de floresta onde o campo encontra as montanhas
  const fundo = fileiraDistante(W, H, terreno.campo.map((c) => c + 1), rng, [VERDE_LONGE[1], VERDE_LONGE[3], NEVE_LONGE[0], NEVE_LONGE[2]]);

  // cabana
  const cab = pintarCabana(rng, { guirlanda: rng() < 0.5 });
  const baseCena = Math.round(H * 0.73);
  const cabX = lado < 0 ? Math.round(W * 0.08) + inteiro(rng, 0, 8) : W - cab.w - Math.round(W * 0.08) - inteiro(rng, 0, 8);
  const cabY = baseCena - cab.base;
  const cabCanvas = lado < 0 ? cab.canvas : espelhado(cab.canvas);
  const cabLuz = lado < 0 ? cab.luz : espelhado(cab.luz);
  const pc = (p) => ({ ...p, x: cabX + (lado < 0 ? p.x : cab.w - 1 - p.x), y: cabY + p.y });
  const chamine = pc(cab.chamine);
  const porta = pc(cab.porta);
  const lanterna = pc(cab.lanterna);
  const janelas = cab.janelas.map(pc);
  const manchas = cab.chao.map(pc);

  // pinheiros da encosta e o bosque atras da cabana
  const encosta = novoCanvas(W, H);
  {
    const ctx = encosta.getContext('2d');
    const lista = [];
    for (let i = 0; i < 26; i++) {
      const xx = inteiro(rng, 0, Math.round(W * 0.56));
      const x = mx(xx);
      const topo = terreno.encosta[x];
      if (topo > 900) continue;
      const fundoEncosta = terreno.campo[x];
      if (fundoEncosta - topo < 3) continue;
      const base = inteiro(rng, topo + 2, Math.max(topo + 3, fundoEncosta + 4));
      const alt = Math.round(entre(rng, 12, 22) * (0.8 + (base - topo) / 40));
      lista.push({ img: pinheiroNevado(alt, VERDE, NEVE_ARVORE, rng, 0.9), x, base });
    }
    // bosque escuro atras da cabana: contraste para o telhado branco
    // (a agua do telhado fica do lado da parede lateral: x local de Fw/2 em diante)
    const l0 = lado < 0 ? cabX + cab.w * 0.3 : cabX + 4;
    const l1 = lado < 0 ? cabX + cab.w - 2 : cabX + cab.w * 0.7;
    for (let i = 0; i < 6; i++) {
      const x = Math.round(entre(rng, l0, l1));
      const base = baseCena - inteiro(rng, 9, 18);
      lista.push({ img: pinheiroNevado(inteiro(rng, 34, 46), VERDE_ESCURO, NEVE_ARVORE, rng, 1), x, base });
    }
    lista.sort((a, b) => a.base - b.base);
    for (const a of lista) ctx.drawImage(a.img, Math.round(a.x - a.img.width / 2), a.base - a.img.height + 1);
  }

  // quintal em tres camadas (para os bichos passarem entre elas): trilha no chao; cerca e caixa
  // de correio; boneco de neve
  const quintal = novoCanvas(W, H);
  let qctx = quintal.getContext('2d');
  const cerca = novoCanvas(W, H);
  const bonecoCanvas = novoCanvas(W, H);
  const trilhaFim = porta.x - lado * inteiro(rng, 14, 30);
  const trilha = (y) => {
    const k = (y - porta.y) / (H - porta.y);
    return porta.x + (trilhaFim - porta.x) * k + Math.sin(k * Math.PI) * -lado * 6;
  };
  for (let y = porta.y + 3; y < H; y++) {
    const x = Math.round(trilha(y));
    const larg = 3 + Math.round(((y - porta.y) / (H - porta.y)) * 3);
    for (let k = -Math.floor(larg / 2); k <= Math.ceil(larg / 2); k++) {
      const borda = k === -Math.floor(larg / 2) || k === Math.ceil(larg / 2);
      qctx.fillStyle = borda ? (k < 0 ? NEVE[3] : NEVE[0]) : limiar(x + k, y) < 0.5 ? NEVE[2] : NEVE[1];
      qctx.fillRect(x + k, y, 1, 1);
    }
  }
  for (let y = porta.y + 5, i = 0; y < H; y += 3, i++) {
    const x = Math.round(trilha(y) + (i % 2 ? 1 : -1));
    qctx.fillStyle = NEVE[4];
    qctx.fillRect(x, y, 2, 1);
  }
  // cerca: do lado aberto, um pouco abaixo da cabana
  const cercaY0 = baseCena + inteiro(rng, 11, 15);
  const cercaA = Math.round(trilha(cercaY0) - lado * 7);
  const cercaB = Math.round(mx(Math.round(W * entre(rng, 0.8, 0.95))));
  const caixa = { x: Math.round(trilha(cercaY0) - lado * 3), y: cercaY0 + 1 };
  const caixaSpr = spriteCaixaCorreio();
  qctx = cerca.getContext('2d');
  {
    const xa = Math.min(cercaA, cercaB);
    const xb = Math.max(cercaA, cercaB);
    const yC = (x) => Math.round(cercaY0 + (x - cercaA) * 0.03 * -lado);
    for (let x = xa; x <= xb; x++) {
      const y = yC(x);
      // travessas
      qctx.fillStyle = '#6a4830';
      qctx.fillRect(x, y - 6, 1, 1);
      qctx.fillRect(x, y - 3, 1, 1);
      qctx.fillStyle = NEVE[0];
      qctx.fillRect(x, y - 7, 1, 1);
    }
    for (let x = xa; x <= xb; x += 7) {
      const y = yC(x);
      qctx.fillStyle = '#8a6040';
      qctx.fillRect(x, y - 8, 1, 9);
      qctx.fillStyle = '#5a3c26';
      qctx.fillRect(x + 1, y - 8, 1, 9);
      qctx.fillStyle = NEVE[0];
      qctx.fillRect(x - 1, y - 9, 4, 1);
      qctx.fillRect(x, y - 10, 2, 1);
    }
    // neve amontoada no pe da cerca
    for (let x = xa - 1; x <= xb + 1; x++) {
      qctx.fillStyle = NEVE[1];
      qctx.fillRect(x, yC(x), 1, 1);
      if ((x * 7) % 5 < 2) qctx.fillRect(x, yC(x) - 1, 1, 1);
    }
    qctx.drawImage(caixaSpr, caixa.x - 4, caixa.y - caixaSpr.height + 1);
  }
  const temBoneco = rng() < 0.65;
  qctx = bonecoCanvas.getContext('2d');
  if (temBoneco) {
    const boneco = pintarBonecoDeNeve(rng, escolher(rng, [['#d84a4a', '#a83030'], ['#4a7ad8', '#3058a8'], ['#e8a03a', '#c07820'], ['#4aa86a', '#2e8048']]));
    const bx = Math.round(mx(Math.round(W * entre(rng, 0.52, 0.66))));
    const by = H - inteiro(rng, 4, 8);
    qctx.fillStyle = NEVE[3];
    qctx.fillRect(bx - 6, by, 12, 1);
    qctx.fillRect(bx - 4, by + 1, 9, 1);
    qctx.drawImage(boneco, bx - 8, by - boneco.height + 2);
  }
  // pinheiro grande na frente, do lado aberto, e um menor no canto da cabana
  const frente = novoCanvas(W, H);
  {
    const ctx = frente.getContext('2d');
    const g = pinheiroNevado(Math.round(H * entre(rng, 0.6, 0.72)), VERDE, NEVE_ARVORE, rng, 1);
    const gx = Math.round(mx(W - inteiro(rng, 6, 16)));
    ctx.drawImage(g, gx - Math.floor(g.width / 2), H + 2 - g.height);
    const p = pinheiroNevado(inteiro(rng, 22, 30), VERDE, NEVE_ARVORE, rng, 1);
    const px = Math.round(mx(inteiro(rng, -2, 6)));
    ctx.drawImage(p, px - Math.floor(p.width / 2), H + 2 - p.height);
  }

  // luzes
  const NIVEIS = 8;
  const halosJanelas = preRenderHalos(W, H, [
    ...janelas.map((j) => ({ x: j.x, y: j.y, rx: j.r, ry: j.r * 0.85, forca: 0.75, perto: 'rgba(255,200,120,0.34)', longe: 'rgba(255,160,80,0.2)' })),
    ...manchas.map((m) => ({ x: m.x, y: m.y, rx: m.rx, ry: m.ry, forca: 0.9, expoente: 0.9, nucleo: 0.45, perto: 'rgba(255,150,60,0.34)', longe: 'rgba(230,120,50,0.2)' })),
  ], NIVEIS);
  const halosLanterna = preRenderHalos(W, H, [
    { x: lanterna.x, y: lanterna.y, rx: 15, ry: 13, forca: 0.9, perto: 'rgba(255,210,130,0.4)', longe: 'rgba(255,160,70,0.24)' },
    { x: lanterna.x, y: baseCena + 3, rx: 7, ry: 2, forca: 0.8, expoente: 0.9, nucleo: 0.45, perto: 'rgba(255,150,60,0.32)', longe: 'rgba(230,120,50,0.2)' },
  ], NIVEIS);
  const fumacaSpr = spritesFumaca();
  const bichosSpr = spritesBichos();
  const montinho = spriteMontinho();

  // brilhos na neve do primeiro plano
  const brilhos = Array.from({ length: 22 }, () => {
    const x = inteiro(rng, 2, W - 3);
    return { x, y: inteiro(rng, baseCena + 6, H - 2), fase: rng() * 100, vel: entre(rng, 0.6, 1.4) };
  });

  // neve caindo: tres camadas
  const intensidade = depuracao.bioma === 'nevasca' ? 1.6 : escolher(rng, [0.45, 0.7, 1, 1, 1.3]);
  const vento = entre(rng, -5, 5);
  const camadas = [
    { n: 70, vy: [4, 7], amp: 2, tam: 1, cor: '#e6ecf8', vento: 0.5 },
    { n: 40, vy: [9, 13], amp: 3, tam: 1, cor: '#ffffff', vento: 0.8 },
    { n: 12, vy: [17, 24], amp: 5, tam: 2, cor: '#ffffff', vento: 1.2 },
  ].map((c) => ({
    ...c,
    flocos: Array.from({ length: Math.round(c.n * intensidade) }, () => ({
      x: entre(rng, 0, W), y: entre(rng, 0, H), vy: entre(rng, c.vy[0], c.vy[1]), fase: rng() * 6.28, freq: entre(rng, 0.6, 1.6),
    })),
  }));

  // bichos do dia
  const especies = depuracao.bioma === 'raposa' ? ['raposa'] : depuracao.bioma === 'cervo' ? ['cervo'] : (() => {
    const r = rng();
    return r < 0.3 ? ['raposa'] : r < 0.55 ? ['cervo'] : r < 0.85 ? ['raposa', 'cervo'] : [];
  })();

  // rascunho onde o alerta e' pintado e tingido pela metade (a lanterna o ilumina a noite)
  const rascunho = novoCanvas(W, H);
  const rctx = rascunho.getContext('2d');
  const tingido = novoCanvas(W, H);
  const tctx = tingido.getContext('2d');

  let t = 0;
  let alerta = false;
  let bandeira = 0;
  let pisco = null;
  const fumaca = [];
  let esperaFumaca = 0;
  let bicho = null;
  let esperaBicho = depuracao.bioma === 'raposa' || depuracao.bioma === 'cervo' ? 0.5 : entre(Math.random, 10, 30);
  const rastros = [];
  const poeira = [];

  // ------------------------------------------------------------------ dinamica

  function atualizarFumaca(dt) {
    esperaFumaca -= dt;
    if (esperaFumaca <= 0) {
      esperaFumaca = 0.22 + Math.random() * 0.12;
      fumaca.push({ idade: 0, vida: entre(Math.random, 7.5, 10), fase: Math.random() * 6.28, sobe: entre(Math.random, 4.6, 5.8) });
    }
    for (const p of fumaca) p.idade += dt;
    while (fumaca.length && fumaca[0].idade > fumaca[0].vida) fumaca.shift();
  }

  function desenharFumaca(ctx) {
    const sopro = vento * 0.35 + Math.sin(t * 0.11) * 1.2;
    for (const p of fumaca) {
      const k = p.idade / p.vida;
      const r = Math.min(6, 1 + Math.floor(k * 6.5));
      // o sopro fica cheio (borda pontilhada) e desbota por alfa: pontilhado esparso vira grade
      const d = k < 0.5 ? 3 : 2;
      const a = p.idade;
      ctx.globalAlpha = Math.min(1, (1 - k) ** 1.3 * 1.15);
      // espiral que abre com a altura + deriva do vento
      const x = chamine.x + sopro * a ** 1.3 + Math.sin(a * 0.85 + p.fase + t * 0.2) * (0.3 + a * 0.6);
      const y = chamine.y - p.sobe * a + 0.13 * a * a;
      ctx.drawImage(fumacaSpr[r - 1][d], Math.round(x - r), Math.round(y - r));
    }
    ctx.globalAlpha = 1;
  }

  function atualizarNeve(dt) {
    for (const c of camadas) {
      for (const f of c.flocos) {
        f.y += f.vy * dt;
        f.x += (vento * c.vento + Math.cos(t * f.freq + f.fase) * c.amp) * dt;
        if (f.y > H + 2) {
          f.y = -2;
          f.x = Math.random() * W;
        }
        if (f.x < -3) f.x += W + 6;
        else if (f.x > W + 3) f.x -= W + 6;
      }
    }
  }

  function desenharNeve(ctx, i, tinta = '#ffffff') {
    const c = camadas[i];
    ctx.fillStyle = tinta === '#ffffff' ? c.cor : misturar(c.cor, tinta, 0.42);
    const sombra = misturar('#d4def2', tinta, 0.42);
    const branco = misturar('#ffffff', tinta, 0.42);
    for (const f of c.flocos) {
      const x = Math.round(f.x);
      const y = Math.round(f.y);
      if (c.tam === 1) {
        ctx.fillRect(x, y, 1, 1);
      } else {
        ctx.fillStyle = branco;
        ctx.fillRect(x, y, 2, 2);
        ctx.fillStyle = sombra;
        ctx.fillRect(x + 1, y + 1, 1, 1);
      }
    }
  }

  function novoBicho() {
    const tipo = escolher(Math.random, especies);
    const dir = Math.random() < 0.5 ? 1 : -1;
    const y = Math.min(H - 8, cercaY0 + inteiro(Math.random, 6, 10));
    const x = dir > 0 ? -18 : W + 18;
    if (tipo === 'raposa') {
      return { tipo, dir, x, y, vel: 24, estado: 'andando', te: 0, t: 0, passo: 0, xCaca: W * entre(Math.random, 0.3, 0.7), cacou: Math.random() < 0.35, z: 0 };
    }
    return { tipo, dir, x, y, vel: 8.5, estado: 'andando', te: 0, t: 0, passo: 0, pausas: 0 };
  }

  function soltarPoeira(x, y, n) {
    for (let i = 0; i < n; i++) {
      poeira.push({ x, y, vx: entre(Math.random, -14, 14), vy: -entre(Math.random, 8, 22), vida: 0, dur: entre(Math.random, 0.5, 0.9) });
    }
  }

  function atualizarBicho(dt) {
    for (const r of rastros) r.idade += dt;
    while (rastros.length && rastros[0].idade > 70) rastros.shift();
    for (const p of poeira) {
      p.vida += dt;
      p.vy += 60 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = poeira.length - 1; i >= 0; i--) if (poeira[i].vida > poeira[i].dur) poeira.splice(i, 1);

    if (!bicho) {
      if (!especies.length) return;
      esperaBicho -= dt;
      if (esperaBicho <= 0) {
        bicho = novoBicho();
        esperaBicho = entre(Math.random, 45, 120);
      }
      return;
    }
    const b = bicho;
    b.t += dt;
    b.te += dt;
    const andar = (vel) => {
      b.x += b.dir * vel * dt;
      b.passo += vel * dt;
      if (b.passo >= (b.tipo === 'raposa' ? 4 : 5)) {
        b.passo = 0;
        rastros.push({ x: Math.round(b.x), y: b.y + (rastros.length % 2), idade: 0 });
      }
    };
    if (b.tipo === 'raposa') {
      if (b.estado === 'andando') {
        andar(b.vel);
        if (!b.cacou && (b.dir > 0 ? b.x > b.xCaca : b.x < b.xCaca)) {
          b.cacou = true;
          b.estado = 'atenta';
          b.te = 0;
        }
      } else if (b.estado === 'atenta' && b.te > 1.4) {
        b.estado = 'agachada';
        b.te = 0;
      } else if (b.estado === 'agachada' && b.te > 0.7) {
        b.estado = 'salto';
        b.te = 0;
        b.x0 = b.x;
      } else if (b.estado === 'salto') {
        const k = Math.min(1, b.te / 0.6);
        b.x = b.x0 + b.dir * 13 * k;
        b.z = Math.sin(Math.PI * k) * 10;
        if (k >= 1) {
          b.estado = 'enterrada';
          b.te = 0;
          b.z = 0;
          soltarPoeira(b.x + b.dir * 4, b.y, 10);
        }
      } else if (b.estado === 'enterrada' && b.te > 1.8) {
        b.estado = 'andando';
        b.te = 0;
        soltarPoeira(b.x + b.dir * 4, b.y, 8);
        rastros.push({ x: Math.round(b.x + b.dir * 3), y: b.y, idade: 0, buraco: true });
      }
    } else if (b.estado === 'andando') {
      andar(b.vel);
      if (b.x > 24 && b.x < W - 24 && b.pausas < 2 && Math.random() < 0.12 * dt) {
        b.estado = 'pastando';
        b.te = 0;
        b.dur = entre(Math.random, 3, 6);
        b.pausas++;
      }
    } else if (b.estado === 'pastando' && b.te > b.dur) {
      b.estado = 'andando';
      b.te = 0;
    }
    if ((b.dir > 0 && b.x > W + 24) || (b.dir < 0 && b.x < -24)) bicho = null;
  }

  function desenharRastros(ctx) {
    for (const r of rastros) {
      const a = Math.max(0, 1 - r.idade / 70);
      ctx.globalAlpha = a;
      ctx.fillStyle = r.buraco ? NEVE[5] : NEVE[4];
      ctx.fillRect(r.x, r.y, r.buraco ? 3 : 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  function desenharBicho(ctx) {
    const b = bicho;
    if (!b) return;
    ctx.fillStyle = 'rgba(120,140,190,0.35)';
    if (b.tipo === 'raposa') {
      const s = bichosSpr.raposa;
      let img;
      if (b.estado === 'andando') img = (Math.floor(b.t / 0.11) % 2 ? s.a : s.b)[b.dir];
      else if (b.estado === 'atenta') img = s.atenta[b.dir];
      else if (b.estado === 'agachada') img = s.agachada[b.dir];
      else if (b.estado === 'salto') img = (b.te < 0.3 ? s.salto : s.mergulho)[b.dir];
      else img = s.enterrada[b.dir];
      if (b.estado === 'enterrada') {
        const balanco = Math.floor(b.te / 0.25) % 2;
        const ix = Math.round(b.x - img.width / 2 + (b.dir > 0 ? 2 : -2));
        ctx.drawImage(img, ix + (balanco && b.te < 1.4 ? 1 : 0), Math.round(b.y - img.height + 2));
        ctx.drawImage(montinho, Math.round(b.x - montinho.width / 2 + b.dir * 4), b.y - 1);
        return;
      }
      if (b.estado !== 'salto') ctx.fillRect(Math.round(b.x - 6), b.y + 1, 12, 1);
      ctx.drawImage(img, Math.round(b.x - img.width / 2), Math.round(b.y - img.height + 2 - (b.z ?? 0)));
    } else {
      const s = bichosSpr.cervo;
      const img = b.estado === 'pastando' ? s.pastando[b.dir] : (Math.floor(b.t / 0.32) % 2 ? s.a : s.b)[b.dir];
      ctx.fillRect(Math.round(b.x - 7), b.y + 1, 14, 1);
      ctx.drawImage(img, Math.round(b.x - img.width / 2), Math.round(b.y - img.height + 2));
    }
  }

  function desenharPoeira(ctx) {
    ctx.fillStyle = '#ffffff';
    for (const p of poeira) ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
  }

  // ---------------------------------------------- alerta: bandeirinha e pisco

  function atualizarAlerta(dt) {
    const alvo = alerta ? 1 : 0;
    bandeira += Math.sign(alvo - bandeira) * Math.min(Math.abs(alvo - bandeira), dt * 1.5);
    if (!pisco) return;
    pisco.t += dt;
    if (pisco.estado === 'chegando') {
      const k = Math.min(1, pisco.t / 2.6);
      const e = 1 - (1 - k) ** 2;
      pisco.x = pisco.x0 + (pisco.ax - pisco.x0) * e;
      pisco.y = pisco.y0 + (pisco.ay - pisco.y0) * e - Math.sin(Math.PI * k) * 10;
      if (k >= 1) {
        pisco.estado = 'pousado';
        pisco.t = 0;
        pisco.prox = entre(Math.random, 1.5, 3.5);
      }
    } else if (pisco.estado === 'pousado') {
      pisco.pulo = Math.max(0, (pisco.pulo ?? 0) - dt);
      if (pisco.t > pisco.prox) {
        pisco.t = 0;
        pisco.prox = entre(Math.random, 2, 4.5);
        if (Math.random() < 0.4) pisco.dir *= -1;
        else pisco.pulo = 0.18;
      }
    } else if (pisco.estado === 'saindo') {
      pisco.x += pisco.dir * 30 * dt;
      pisco.y -= 14 * dt;
      if (pisco.x < -20 || pisco.x > W + 20) pisco = null;
    }
  }

  function desenharAlerta(ctx) {
    // bandeirinha vermelha no lado da caixa: deitada (0) ou em pe' (1)
    const fx = caixa.x + 4;
    const fy = caixa.y - 8;
    ctx.fillStyle = '#3a2418';
    if (bandeira < 0.35) {
      ctx.fillRect(fx, fy + 1, 3, 1);
      ctx.fillStyle = '#d8402e';
      ctx.fillRect(fx + 2, fy, 2, 2);
    } else if (bandeira < 0.75) {
      ctx.fillRect(fx, fy, 1, 1);
      ctx.fillRect(fx + 1, fy - 1, 1, 1);
      ctx.fillRect(fx + 2, fy - 2, 1, 1);
      ctx.fillStyle = '#d8402e';
      ctx.fillRect(fx + 2, fy - 4, 2, 2);
    } else {
      ctx.fillRect(fx + 1, fy - 3, 1, 4);
      ctx.fillStyle = '#d8402e';
      ctx.fillRect(fx + 1, fy - 6, 3, 3);
      ctx.fillStyle = '#f06050';
      ctx.fillRect(fx + 1, fy - 6, 1, 1);
    }
    if (!pisco) return;
    const s = bichosSpr.pisco;
    let img;
    if (pisco.estado === 'pousado') img = s.pousado[pisco.dir];
    else img = (Math.floor(pisco.t / 0.09) % 2 ? s.asaA : s.asaB)[pisco.dir];
    const y = Math.round(pisco.y - img.height + 1 - (pisco.pulo > 0 ? 1 : 0));
    ctx.drawImage(img, Math.round(pisco.x - img.width / 2), y);
  }

  // ------------------------------------------------------------------ luzes

  function desenharLuzes(ctx) {
    const e = ceu.estado;
    const n = e.noite;
    // vidros sempre acesos (mais suaves de dia)
    ctx.globalAlpha = 0.55 + 0.45 * n;
    ctx.drawImage(cabLuz, cabX, cabY);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'lighter';
    const lareira = 0.9 + 0.06 * Math.sin(t * 2.3) + 0.04 * Math.sin(t * 7.1);
    const nj = Math.round((0.15 + 0.85 * n) * lareira * (NIVEIS - 1));
    if (n > 0.05 || nj > 1) ctx.drawImage(halosJanelas.niveis[Math.max(0, Math.min(NIVEIS - 1, nj))], halosJanelas.x, halosJanelas.y);
    const chama = 0.86 + 0.1 * Math.sin(t * 9.3) * Math.sin(t * 5.1) + 0.04 * Math.sin(t * 17);
    const nl = Math.round(n * chama * (NIVEIS - 1));
    if (n > 0.2) ctx.drawImage(halosLanterna.niveis[Math.max(0, Math.min(NIVEIS - 1, nl))], halosLanterna.x, halosLanterna.y);
    ctx.globalCompositeOperation = 'source-over';
    // cintilar da neve
    for (const b of brilhos) {
      const s = Math.sin(t * b.vel + b.fase);
      if (s < 0.985) continue;
      ctx.globalAlpha = 0.5 + 0.5 * e.luz * 0.6 + n * 0.2;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(b.x, b.y, 1, 1);
      if (s > 0.997) {
        ctx.globalAlpha *= 0.5;
        ctx.fillRect(b.x - 1, b.y, 3, 1);
        ctx.fillRect(b.x, b.y - 1, 1, 3);
      }
    }
    ctx.globalAlpha = 1;
    if (bandeira > 0 || pisco) {
      rctx.clearRect(0, 0, W, H);
      desenharAlerta(rctx);
      if (e.tinta !== '#ffffff') {
        tctx.globalCompositeOperation = 'copy';
        tctx.drawImage(rascunho, 0, 0);
        tctx.globalCompositeOperation = 'multiply';
        tctx.fillStyle = misturar(e.tinta, '#ffffff', 0.45);
        tctx.fillRect(0, 0, W, H);
        tctx.globalCompositeOperation = 'destination-in';
        tctx.drawImage(rascunho, 0, 0);
        tctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(tingido, 0, 0);
      } else {
        ctx.drawImage(rascunho, 0, 0);
      }
    }
    desenharNeve(ctx, 1, e.tinta);
    desenharNeve(ctx, 2, e.tinta);
  }

  // ------------------------------------------------------------------ mini

  // mini (pilula): janelinha acesa numa parede de troncos, com neve caindo na frente
  const miniFlocos = Array.from({ length: 9 }, (_, i) => ({ x: (i * 37) % 28, y: (i * 53) % 28, vy: 3 + (i % 3) * 2, fase: i * 1.7 }));
  function desenharMini(ctx, w, h, tm) {
    const e = ceu.estado;
    const tinta = e.tinta;
    const logs = ['#b07a48', '#94643a', '#5a3620'].map((c) => multiplicar(c, tinta));
    for (let y = 0; y < h; y++) {
      const r = y % 4;
      ctx.fillStyle = r === 3 ? logs[2] : r === 0 ? logs[0] : logs[1];
      ctx.fillRect(0, y, w, 1);
    }
    // pontas dos troncos na borda esquerda
    ctx.fillStyle = multiplicar('#dfb274', tinta);
    for (let y = 1; y < h; y += 4) ctx.fillRect(0, y, 2, 2);
    const jw = Math.round(w * 0.56) | 0;
    const jh = Math.round(h * 0.56) | 0;
    const jx = Math.round((w - jw) / 2) + 1;
    const jy = Math.round((h - jh) / 2);
    ctx.fillStyle = '#3a2216';
    ctx.fillRect(jx - 1, jy - 1, jw + 2, jh + 2);
    const fogo = 0.85 + 0.1 * Math.sin(tm * 6) * Math.sin(tm * 3.7);
    for (let y = 0; y < jh; y++) {
      for (let x = 0; x < jw; x++) {
        const d = Math.hypot((x - jw / 2 + 0.5) / jw, (y - jh * 0.65) / jh);
        const v = (1 - d * 1.5) * fogo;
        ctx.fillStyle = v > 0.55 + limiar(x, y) * 0.2 ? '#fff0b8' : v > 0.15 + limiar(x, y) * 0.3 ? '#ffd47a' : '#f0a850';
        ctx.fillRect(jx + x, jy + y, 1, 1);
      }
    }
    // cruz do caixilho e cortinas
    ctx.fillStyle = '#3a2216';
    ctx.fillRect(jx + Math.floor(jw / 2), jy, 1, jh);
    ctx.fillRect(jx, jy + Math.floor(jh / 2), jw, 1);
    ctx.fillStyle = '#c85a44';
    ctx.fillRect(jx, jy, 1, jh);
    ctx.fillRect(jx + jw - 1, jy, 1, jh);
    ctx.fillRect(jx + 1, jy, 1, Math.floor(jh / 2));
    ctx.fillRect(jx + jw - 2, jy, 1, Math.floor(jh / 2));
    // vela no peitoril
    const vx = jx + Math.floor(jw / 2) - 2;
    ctx.fillStyle = '#f4ecd8';
    ctx.fillRect(vx, jy + jh - 3, 1, 3);
    ctx.fillStyle = Math.sin(tm * 9) > 0 ? '#ffe070' : '#ffb040';
    ctx.fillRect(vx, jy + jh - 4, 1, 1);
    // neve no peitoril e em cima da janela
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(jx - 2, jy + jh + 1, jw + 4, 1);
    ctx.fillRect(jx - 1, jy - 2, jw + 2, 1);
    ctx.fillStyle = multiplicar('#dde6f6', tinta);
    ctx.fillRect(jx - 2, jy + jh + 2, jw + 4, 1);
    // flocos
    for (const f of miniFlocos) {
      const y = Math.round((f.y + tm * f.vy) % (h + 2)) - 1;
      const x = Math.round((f.x + Math.sin(tm * 1.3 + f.fase) * 1.5 + w) % w);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, 1, 1);
    }
  }

  return {
    nome: 'Cabana na neve',
    atualizar(dt) {
      t += dt;
      ceu.atualizar(dt, horaDecimal(relogio()));
      atualizarFumaca(dt);
      atualizarNeve(dt);
      atualizarBicho(dt);
      atualizarAlerta(dt);
    },
    desenharFundo(ctx) {
      ceu.desenhar(ctx);
      const n = ceu.estado.noite;
      aurora.desenhar(ctx, t, Math.max(0, (n - 0.45) / 0.4));
    },
    desenharMundo(ctx) {
      ctx.drawImage(montLonge, 0, 0);
      ctx.drawImage(montPerto, 0, 0);
      ctx.drawImage(fundo, 0, 0);
      ctx.drawImage(terreno.canvas, 0, 0);
      desenharNeve(ctx, 0);
      ctx.drawImage(encosta, 0, 0);
      ctx.drawImage(cabCanvas, cabX, cabY);
      desenharFumaca(ctx);
      ctx.drawImage(quintal, 0, 0);
      desenharRastros(ctx);
      ctx.drawImage(cerca, 0, 0);
      if (!(bandeira > 0 || pisco)) desenharAlerta(ctx);
      desenharBicho(ctx);
      desenharPoeira(ctx);
      ctx.drawImage(bonecoCanvas, 0, 0);
      ctx.drawImage(frente, 0, 0);
    },
    desenharLuzes,
    tinta() {
      return ceu.estado.tinta;
    },
    definirAlerta(ativo) {
      if (ativo && !alerta) {
        const dir = Math.random() < 0.5 ? 1 : -1;
        pisco = { estado: 'chegando', dir, t: 0, x0: dir > 0 ? -10 : W + 10, y0: Math.round(H * 0.3), x: 0, y: 0, ax: caixa.x - 1, ay: caixa.y - 8, pulo: 0 };
      } else if (!ativo && alerta && pisco) {
        pisco.estado = 'saindo';
        pisco.t = 0;
      }
      alerta = ativo;
    },
    desenharMini,
    legenda() {
      return null;
    },
  };
}
