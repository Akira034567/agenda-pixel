// Template ACAMPAMENTO: clareira na floresta com barraca (lampiao aceso dentro fazendo a lona
// brilhar a noite), fogueira sempre acesa com chama procedural e fagulhas, tronco de sentar,
// toco, violao encostado, chaleira, pinheiros em volta. O ceu segue a hora real; a noite, via
// lactea, lua na fase do dia, vaga-lumes, coruja piscando num galho e o brilho da fogueira
// iluminando o chao e a barraca.
// Variacoes sorteadas por dia: lado e cor da barraca, lago ao fundo (ou nao), fase da lua,
// coruja, varal de luzinhas, cor do violao e da chaleira, inclinacao da via lactea.
// Alerta: a agua da chaleira ferve, solta vapor e a tampa pula de leve.
// Depuracao (reaproveita a flag --bioma): lago, sem-lago, cheia (lua cheia), coruja.
import { criarCeu, horaDecimal, NASCER, POR } from '../sky.js';
import { limiar, misturar, clarear, escurecer, hexRgb, rgba } from '../cor.js';
import { novoCanvas, pintarPixels, espelhado } from '../sprites.js';
import { entre, inteiro, escolher, fbm, ruido1D } from '../sorteio.js';
import {
  tom, pinheiro, gerarMontanhas, fileiraFloresta, LONAS, pintarBarraca, pintarTroncoDeitado, pintarToco,
  pintarViolao, CORES_VIOLAO, CHALEIRAS, spritesChaleira, spriteMochila, pedrasDaFogueira, lenhaDaFogueira,
  spritesCoruja,
} from './acampamento-arte.js';

const MONTANHA = ['#8494c0', '#6e7eac', '#5c6a98', '#a0acd0'];
const FLORESTA_LONGE = ['#4a6a6e', '#3a5660', '#6a8a80'];
const PINHO = ['#5a9468', '#3f7a56', '#2f6448', '#234e3a', '#18392c'];
const PINHO_ESCURO = ['#4a8460', '#33694c', '#26563e', '#1c4432', '#123024'];
const GRAMA = ['#8aae64', '#6f9852', '#5a8244', '#486c38', '#38562e'];
const TERRA = ['#b89466', '#9c7a52', '#806244', '#664c36', '#4e3a2a'];
const FOGO = ['#7a1e10', '#c8381a', '#f06a22', '#ffa83a', '#ffd868', '#fff4c8'];
const LUZINHAS = {
  quente: ['#ffe6a0', '#ffd27a', '#ffc060', '#fff2c8'],
  colorida: ['#ff8a6a', '#ffd27a', '#8ad0ff', '#a8f08a', '#ff9ad0'],
};

const empacotar = (hex) => {
  const [r, g, b] = hexRgb(hex);
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
};

// ------------------------------------------------------------------ via lactea

function criarViaLactea(W, Hc, rng) {
  const ang = entre(rng, 0.35, 0.7) * (rng() < 0.5 ? 1 : -1);
  const cx = W * entre(rng, 0.35, 0.65);
  const cy = Hc * 0.42;
  const tx = Math.cos(ang);
  const ty = Math.sin(ang);
  const nx = -ty;
  const ny = tx;
  const larg = entre(rng, 9, 12);
  const nuvem = fbm(rng, 4);
  const fenda = ruido1D(rng, 32);
  const NEB = ['#1a1636', '#2a2450', '#3e366c', '#5a5088'];
  const c = pintarPixels(W, Hc, (x, y) => {
    const dx = x + 0.5 - cx;
    const dy = y + 0.5 - cy;
    const d = dx * nx + dy * ny;
    const s = dx * tx + dy * ty;
    let v = Math.exp(-((d / larg) ** 2)) * (0.3 + 0.9 * nuvem(s / 16 + d / 26 + 20));
    const meio = (fenda(s / 13) - 0.5) * larg * 0.9;
    if (Math.abs(d - meio) < 1.2 + fenda(s / 7 + 9) * 1.6) v *= 0.3;
    v *= Math.min(1, (Hc - y) / 16);
    const lv = Math.floor(v * 4 + limiar(x, y) * 0.9 - 0.25);
    if (lv <= 0) return null;
    return NEB[Math.min(3, lv - 1)];
  });
  const ctx = c.getContext('2d');
  // poeira de estrelas concentrada na faixa
  for (let i = 0; i < W * 2.4; i++) {
    const s = entre(rng, -W, W);
    const d = (rng() + rng() + rng() - 1.5) * larg * 0.9;
    const x = Math.round(cx + s * tx + d * nx);
    const y = Math.round(cy + s * ty + d * ny);
    if (x < 0 || y < 0 || x >= W || y >= Hc - 6) continue;
    const b = rng();
    ctx.fillStyle = b > 0.93 ? '#e8e4ff' : b > 0.7 ? '#9a94c8' : '#5e5890';
    ctx.fillRect(x, y, 1, 1);
  }
  return c;
}

// ------------------------------------------------------------------ chama procedural

function criarChama(FW, FH, linguas) {
  const canvas = novoCanvas(FW, FH);
  const cctx = canvas.getContext('2d');
  const img = cctx.createImageData(FW, FH);
  const u32 = new Uint32Array(img.data.buffer);
  const pal = FOGO.map(empacotar);
  const L = linguas.map((l) => ({ ...l, r: ruido1D(Math.random, 32), fase: Math.random() * 6.28 }));
  const alturas = new Float32Array(L.length);

  function pintar(t) {
    u32.fill(0);
    L.forEach((l, i) => {
      alturas[i] = l.h * (0.68 + 0.42 * l.r(t * l.vel + l.fase));
    });
    for (let y = 0; y < FH; y++) {
      const alt = FH - 1 - y;
      for (let x = 0; x < FW; x++) {
        let calor = 0;
        for (let i = 0; i < L.length; i++) {
          const l = L[i];
          const h = alturas[i];
          if (alt > h) continue;
          const k = alt / h;
          const centro = FW / 2 + l.dx + Math.sin(t * l.balanco + l.fase + k * 2.4) * k * 1.9;
          const meia = l.w * (1 - k) ** 0.7 * (k < 0.12 ? 0.75 + k * 2 : 1) + 0.25;
          const d = Math.abs(x + 0.5 - centro) / meia;
          if (d >= 1) continue;
          const v = (1 - d * d) * (1 - k * 0.72) * l.forca;
          if (v > calor) calor = v;
        }
        if (calor <= 0) continue;
        const lv = calor * 6 + (limiar(x, y) - 0.5) * 0.9;
        if (lv < 0.45) continue;
        u32[y * FW + x] = pal[Math.max(0, Math.min(5, Math.floor(lv)))];
      }
    }
    cctx.putImageData(img, 0, 0);
  }

  return { canvas, pintar, alturas };
}

// ------------------------------------------------------------------ halos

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

// desenha img multiplicada por uma tinta (rascunho do tamanho da imagem, criado uma vez)
function criarTingidor(img) {
  const c = novoCanvas(img.width, img.height);
  const cctx = c.getContext('2d');
  return (ctx, x, y, tinta) => {
    if (tinta === '#ffffff') {
      ctx.drawImage(img, x, y);
      return;
    }
    cctx.globalCompositeOperation = 'copy';
    cctx.drawImage(img, 0, 0);
    cctx.globalCompositeOperation = 'multiply';
    cctx.fillStyle = tinta;
    cctx.fillRect(0, 0, c.width, c.height);
    cctx.globalCompositeOperation = 'destination-in';
    cctx.drawImage(img, 0, 0);
    cctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(c, x, y);
  };
}

// sopros de fumaca da fogueira: raio 1..4, cheios com a borda pontilhada
function spritesFumaca() {
  return [1, 2, 3, 4].map((r) => pintarPixels(r * 2 + 1, r * 2 + 1, (x, y) => {
    const dx = x - r;
    const dy = y - r;
    const q = (dx * dx + dy * dy) / (r * r + 0.6 * r);
    if (q > 1 || 1 - q * 0.5 <= limiar(x + r * 3, y)) return null;
    return dx + dy < -r * 0.4 ? '#d8d6d4' : dx + dy > r * 0.5 ? '#a8a4a2' : '#c0bcba';
  }));
}

// ------------------------------------------------------------------ template

export function criar({ W, H, rng, relogio, depuracao = {} }) {
  const lado = rng() < 0.5 ? -1 : 1; // -1: barraca a esquerda
  const mx = (x) => (lado < 0 ? x : W - 1 - x);
  const esp = (img) => (lado < 0 ? img : espelhado(img));
  const horizonte = Math.round(H * 0.56);
  const ceu = criarCeu({ W, H, horizonte, rng, quantasNuvens: inteiro(rng, 1, 3), faixaNuvens: [16, Math.round(H * 0.32)] });
  const viaLactea = criarViaLactea(W, horizonte + 2, rng);
  const fase = depuracao.bioma === 'cheia' ? 0.5 : escolher(rng, [0.12, 0.25, 0.38, 0.5, 0.5, 0.62, 0.75, 0.88, 0.02]);
  const temLago = depuracao.bioma === 'lago' ? true : depuracao.bioma === 'sem-lago' ? false : rng() < 0.5;
  const temCoruja = depuracao.bioma === 'coruja' ? true : rng() < 0.7;
  const temVaral = rng() < 0.55;
  const coresVaral = rng() < 0.5 ? LUZINHAS.quente : LUZINHAS.colorida;
  const lona = escolher(rng, LONAS);

  const montanhas = gerarMontanhas(W, H, horizonte, rng, MONTANHA, entre(rng, 10, 24), 2);
  const fileira = fileiraFloresta(W, H, Array.from({ length: W }, () => horizonte + 1), rng, FLORESTA_LONGE, 4, 12);

  // lago: faixa logo abaixo da floresta, com margem irregular
  const margem = ruido1D(rng, 32);
  const lago = temLago ? {
    topo: horizonte + 2,
    x0: Math.round(W * entre(rng, -0.1, 0.12)),
    x1: Math.round(W * entre(rng, 0.88, 1.1)),
    fundo: (x) => Math.round(horizonte + 10 + margem(x / 9) * 4),
  } : null;
  const dentroLago = (x, y) => {
    if (!lago || y < lago.topo || y > lago.fundo(x)) return false;
    const borda = Math.min(x - lago.x0, lago.x1 - x);
    if (borda < 0) return false;
    // pontas arredondadas
    const r = 10;
    if (borda < r) return y - lago.topo < Math.sqrt(Math.max(0, r * r - (r - borda) ** 2)) * ((lago.fundo(x) - lago.topo) / r);
    return true;
  };

  // posicoes (escritas para a barraca a esquerda; mx espelha)
  const fogo = { x: mx(Math.round(W * 0.56)), y: Math.round(H * 0.85) };
  const baseBarraca = Math.round(H * 0.775);

  // chao
  const topoChao = Array.from({ length: W }, (_, x) => (lago ? lago.fundo(x) + 1 : horizonte + 2));
  const ruidoChao = fbm(rng, 3);
  const bordaClareira = ruido1D(rng, 32);
  const clareira = { x: fogo.x, y: fogo.y, rx: 29, ry: 10 };
  const chao = pintarPixels(W, H, (x, y) => {
    if (y < horizonte + 2) return null;
    if (dentroLago(x, y)) return null;
    if (lago && y < topoChao[x] && x > lago.x0 && x < lago.x1) return null;
    const k = (y - horizonte) / (H - horizonte);
    const ex = (x - clareira.x) / clareira.rx;
    const ey = (y - clareira.y) / clareira.ry;
    const e = ex * ex + ey * ey;
    const lim = 1 + (bordaClareira(Math.atan2(ey, ex) * 5 + 10) - 0.5) * 0.5;
    if (e < lim) {
      const fuligem = e < 0.12 ? 0.35 : 0;
      return tom(0.15 + e * 0.35 + fuligem + (ruidoChao(x / 7 + y / 3) - 0.5) * 0.3, x, y, TERRA);
    }
    // margem de areia do lago
    if (lago && (dentroLago(x, y - 1) || dentroLago(x, y - 2))) return dentroLago(x, y - 1) ? TERRA[2] : TERRA[1];
    const v = 0.12 + k * 0.62 + (ruidoChao(x / 22 + y / 9) - 0.5) * 0.35;
    return tom(v, x, y, GRAMA);
  });
  {
    const ctx = chao.getContext('2d');
    // tufos de grama, florzinhas e pedrinhas
    for (let i = 0; i < W * 1.3; i++) {
      const x = inteiro(rng, 0, W - 1);
      const y = inteiro(rng, horizonte + 6, H - 1);
      if (dentroLago(x, y) || dentroLago(x, y + 2)) continue;
      const ex = (x - clareira.x) / clareira.rx;
      const ey = (y - clareira.y) / clareira.ry;
      if (ex * ex + ey * ey < 1.1) continue;
      const perto = (y - horizonte) / (H - horizonte);
      ctx.fillStyle = rng() < 0.5 ? GRAMA[4] : clarear(GRAMA[1], 0.12);
      ctx.fillRect(x, y - (perto > 0.55 ? 1 : 0), 1, perto > 0.55 ? 2 : 1);
    }
    for (let i = 0; i < W * 0.12; i++) {
      const x = inteiro(rng, 1, W - 2);
      const y = inteiro(rng, horizonte + 12, H - 2);
      if (dentroLago(x, y) || dentroLago(x, y + 2)) continue;
      const ex = (x - clareira.x) / clareira.rx;
      const ey = (y - clareira.y) / clareira.ry;
      if (ex * ex + ey * ey < 1.3) continue;
      ctx.fillStyle = escolher(rng, ['#ffffff', '#ffe58a', '#e8b8ff']);
      ctx.fillRect(x, y, 1, 1);
      ctx.fillStyle = GRAMA[4];
      ctx.fillRect(x, y + 1, 1, 1);
    }
    // juncos na beira do lago
    if (lago) {
      for (let i = 0; i < 18; i++) {
        const x = inteiro(rng, lago.x0 + 4, lago.x1 - 4);
        const y = lago.fundo(Math.max(0, Math.min(W - 1, x))) + inteiro(rng, 1, 2);
        const alt = inteiro(rng, 3, 6);
        ctx.fillStyle = '#4f7f34';
        ctx.fillRect(x, y - alt, 1, alt);
        if (rng() < 0.4) {
          ctx.fillStyle = '#6a4a2a';
          ctx.fillRect(x, y - alt - 2, 1, 2);
        }
      }
    }
  }

  // pinheiros do fundo da clareira (menos onde o lago aparece) e os grandes das bordas
  const fundoPinhos = novoCanvas(W, H);
  {
    const ctx = fundoPinhos.getContext('2d');
    const lista = [];
    const n = lago ? 7 : 12;
    for (let i = 0; i < n; i++) {
      let x = inteiro(rng, 0, W - 1);
      if (lago && x > W * 0.22 && x < W * 0.78) x = rng() < 0.5 ? inteiro(rng, 0, Math.round(W * 0.2)) : inteiro(rng, Math.round(W * 0.8), W - 1);
      if (Math.abs(x - fogo.x) < 14) continue;
      const base = topoChao[x] + inteiro(rng, 2, 12);
      lista.push({ img: pinheiro(inteiro(rng, 16, 32), PINHO), x, base });
    }
    lista.sort((a, b) => a.base - b.base);
    for (const a of lista) ctx.drawImage(a.img, Math.round(a.x - a.img.width / 2), a.base - a.img.height + 1);
  }
  const pinhoBarraca = pinheiro(Math.round(H * entre(rng, 0.78, 0.9)), PINHO_ESCURO);
  const pinhoOposto = pinheiro(Math.round(H * entre(rng, 0.85, 0.95)), PINHO_ESCURO);
  const xPinhoBarraca = mx(inteiro(rng, -4, 4));
  const xPinhoOposto = mx(W - inteiro(rng, 2, 8));
  const bordas = novoCanvas(W, H);
  const galho = { x: 0, y: 0 };
  {
    const ctx = bordas.getContext('2d');
    ctx.drawImage(pinhoBarraca, Math.round(xPinhoBarraca - pinhoBarraca.width / 2), H + 3 - pinhoBarraca.height);
    ctx.drawImage(pinhoOposto, Math.round(xPinhoOposto - pinhoOposto.width / 2), H + 3 - pinhoOposto.height);
    if (temCoruja) {
      // galho seco saindo do pinheiro oposto para dentro da clareira
      const gy = Math.round(H * entre(rng, 0.36, 0.44));
      const dirG = -lado;
      const x0 = xPinhoOposto;
      const comp = 18;
      for (let i = 0; i <= comp; i++) {
        const x = x0 + dirG * -i;
        const y = gy - Math.floor(i / 6);
        ctx.fillStyle = '#5a3c28';
        ctx.fillRect(x, y, 1, 1);
        ctx.fillStyle = '#3e2818';
        ctx.fillRect(x, y + 1, 1, 1);
        if (i === 12) {
          ctx.fillStyle = '#5a3c28';
          ctx.fillRect(x - dirG * -1, y - 1, 1, 1);
          ctx.fillRect(x - dirG * -2, y - 2, 1, 1);
        }
      }
      galho.x = x0 - dirG * 15;
      galho.y = gy - 2;
    }
  }

  // barraca, mochila, tronco, toco, violao, chaleira, fogueira
  const barraca = pintarBarraca(rng, lona);
  const barX = lado < 0 ? Math.round(W * 0.05) + inteiro(rng, 0, 6) : W - barraca.w - Math.round(W * 0.05) - inteiro(rng, 0, 6);
  const barY = baseBarraca - barraca.base;
  const barCanvas = esp(barraca.canvas);
  const barLuz = esp(barraca.luz);
  const barLuzPorta = esp(barraca.luzPorta);
  const pb = (p) => ({ x: barX + (lado < 0 ? p.x : barraca.w - 1 - p.x), y: barY + p.y });
  const mastro = pb(barraca.mastro);
  const lampiao = pb(barraca.lampiao);
  const mochila = esp(spriteMochila(escolher(rng, LONAS.filter((l) => l !== lona))));

  const tronco = esp(pintarTroncoDeitado(rng, 26));
  const posTronco = { x: lado < 0 ? fogo.x + 13 : fogo.x - 13 - tronco.width, y: fogo.y - 13 };
  const toco = pintarToco();
  const posToco = { x: fogo.x + (lado < 0 ? -30 : 30) - toco.width / 2, y: fogo.y + 4 };
  // violao com o corpo no chao, na frente da ponta do tronco, e o braco apoiado em cima dele
  const violao = esp(pintarViolao(1.05, escolher(rng, CORES_VIOLAO)));
  const posViolao = { x: lado < 0 ? posTronco.x + tronco.width - 13 : posTronco.x + 13 - violao.width, y: posTronco.y + tronco.height + 5 - violao.height };
  const chaleira = spritesChaleira(escolher(rng, CHALEIRAS));
  const posChaleira = { x: fogo.x + (lado < 0 ? -15 : 15) - 5, y: fogo.y - 2 };
  const pedras = pedrasDaFogueira(rng, 9, 3.4);
  const lenha = lenhaDaFogueira();
  const coruja = spritesCoruja();
  const corujaSpr = lado < 0 ? coruja : Object.fromEntries(Object.entries(coruja).map(([k, v]) => [k, espelhado(v)]));

  // varal de luzinhas: do mastro da barraca ate o pinheiro oposto
  const varal = [];
  if (temVaral) {
    const a = { x: mastro.x, y: mastro.y };
    const b = { x: xPinhoOposto - lado * -6, y: Math.round(H * 0.42) };
    const n = Math.round(Math.abs(b.x - a.x));
    const flecha = 9;
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      varal.push({ x: Math.round(a.x + (b.x - a.x) * k), y: Math.round(a.y + (b.y - a.y) * k + Math.sin(Math.PI * k) * flecha) });
    }
  }
  const lampadas = varal.filter((_, i) => i % 5 === 3).map((p, i) => ({ ...p, cor: coresVaral[i % coresVaral.length], fase: Math.random() * 6 }));

  const tingirLenha = criarTingidor(lenha.frente);
  const chaleiraCanvas = novoCanvas(14, 13);
  const chctx = chaleiraCanvas.getContext('2d');
  const tingirChaleira = criarTingidor(chaleiraCanvas);
  const tingirPedras = criarTingidor(pedras.frente);

  // luzes pre-renderizadas
  const NIVEIS = 10;
  const halosFogo = preRenderHalos(W, H, [
    { x: fogo.x, y: fogo.y - 3, rx: 56, ry: 26, forca: 0.62, expoente: 1.5, perto: 'rgba(255,150,60,0.22)', longe: 'rgba(255,110,40,0.15)' },
    { x: fogo.x, y: fogo.y - 4, rx: 20, ry: 10, forca: 0.95, expoente: 1.1, nucleo: 0.4, perto: 'rgba(255,200,110,0.3)', longe: 'rgba(255,140,60,0.22)' },
  ], NIVEIS);
  const halosLampiao = preRenderHalos(W, H, [
    { x: lampiao.x, y: lampiao.y, rx: 18, ry: 10, forca: 0.6, expoente: 1.6, perto: 'rgba(255,200,120,0.22)', longe: 'rgba(255,160,80,0.14)' },
  ], 6);
  const chama = criarChama(20, 24, [
    { dx: -4, w: 2.6, h: 9, vel: 1.9, balanco: 3.1, forca: 0.85 },
    { dx: -1.6, w: 3.4, h: 16, vel: 1.5, balanco: 2.6, forca: 1 },
    { dx: 0.8, w: 3.9, h: 21, vel: 1.3, balanco: 2.2, forca: 1.08 },
    { dx: 3.2, w: 3, h: 14, vel: 1.7, balanco: 2.9, forca: 0.95 },
    { dx: 5, w: 2.2, h: 8, vel: 2.1, balanco: 3.4, forca: 0.8 },
  ]);
  const chamaMini = criarChama(14, 15, [
    { dx: -2.6, w: 2.2, h: 7, vel: 2, balanco: 3.2, forca: 0.85 },
    { dx: 0, w: 3.2, h: 13, vel: 1.6, balanco: 2.5, forca: 1.08 },
    { dx: 2.6, w: 2.2, h: 8, vel: 2.2, balanco: 3.4, forca: 0.85 },
  ]);
  const brasas = Array.from({ length: 6 }, (_, i) => ({ x: fogo.x - 5 + i * 2 + (i % 2), y: fogo.y + (i % 3 === 0 ? 0 : 1), fase: Math.random() * 6 }));

  // estrelas refletidas no lago
  const reflexos = lago ? Array.from({ length: 14 }, () => {
    const x = inteiro(rng, lago.x0 + 6, lago.x1 - 6);
    return { x, y: inteiro(rng, lago.topo + 1, lago.fundo(Math.max(0, Math.min(W - 1, x))) - 1), fase: rng() * 6, vel: entre(rng, 0.8, 2) };
  }).filter((r) => dentroLago(r.x, r.y)) : [];
  let lagoCanvas = null;
  let lagoMascara = null;
  if (lago) {
    const alt = Math.max(...topoChao) - lago.topo + 2;
    lagoCanvas = novoCanvas(W, alt);
    lagoMascara = pintarPixels(W, alt, (x, y) => (dentroLago(x, y + lago.topo) ? '#ffffff' : null));
  }

  const fumacaSpr = spritesFumaca();
  const fumaca = [];
  let esperaFumaca = 0;

  let t = 0;
  let hora = 12;
  let alerta = false;
  const fagulhas = [];
  let esperaFagulha = 0;
  const vagalumes = [];
  const vapor = [];
  let esperaVapor = 0;
  let tampa = 0;
  let esperaTampa = 0;
  let corujaEstado = { pisca: 0, prox: 2, virada: 0 };

  // ------------------------------------------------------------------ lua com fase

  function posLua(hora) {
    const dur = 24 - (POR - NASCER);
    let k = hora - POR;
    if (k < 0) k += 24;
    const f = k / dur;
    if (f > 1.05) return null;
    const g = Math.max(0, Math.min(1, f));
    return { x: Math.round(W * 0.08 + f * W * 0.84), y: Math.round(horizonte + 3 - Math.sin(Math.PI * g) * (horizonte - 22)) };
  }

  // apaga a lua generica do ceu copiando o degrade por cima (antes da via lactea)
  function apagarLuaDoCeu(ctx) {
    const p = posLua(hora);
    if (p) ctx.drawImage(ceu.canvas, p.x - 9, p.y - 9, 19, 19, p.x - 9, p.y - 9, 19, 19);
  }

  // a lua na fase do dia
  function desenharLua(ctx) {
    const p = posLua(hora);
    if (!p) return;
    const q = fase < 0.5 ? fase : 1 - fase;
    const iluminada = (1 - Math.cos(2 * Math.PI * q)) / 2;
    if (iluminada < 0.03) return; // lua nova: nao se ve
    const r = 4;
    if (iluminada > 0.08) {
      ctx.fillStyle = rgba('#dfe6ff', 0.25 * iluminada);
      for (let dy = -8; dy <= 8; dy++) {
        for (let dx = -8; dx <= 8; dx++) {
          const d = Math.hypot(dx, dy);
          if (d <= r || d > 8) continue;
          if (limiar(p.x + dx, p.y + dy) < ((8 - d) / 4) * 0.6) ctx.fillRect(p.x + dx, p.y + dy, 1, 1);
        }
      }
    }
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r + r * 0.6) continue;
        const borda = r * Math.cos(2 * Math.PI * q) * Math.sqrt(Math.max(0, 1 - (dy / (r + 0.5)) ** 2));
        const lado2 = fase < 0.5 ? dx : -dx;
        const acesa = lado2 + 0.5 > borda;
        ctx.fillStyle = acesa ? ((dx === -1 && dy === 1) || (dx === 1 && dy === -2) ? '#d4cdb0' : '#f1ecd6') : '#232a52';
        ctx.fillRect(p.x + dx, p.y + dy, 1, 1);
      }
    }
  }

  // ------------------------------------------------------------------ lago

  function desenharLago(ctx) {
    const lctx = lagoCanvas.getContext('2d');
    const alt = lagoCanvas.height;
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, W, alt);
    const n = ceu.estado.noite;
    for (let ly = 0; ly < alt; ly++) {
      const fonte = Math.max(0, horizonte - Math.floor(ly * 1.6));
      const onda = Math.round(Math.sin(ly * 1.9 + t * 1.4) * 0.8);
      lctx.drawImage(ceu.canvas, 0, fonte, W, 1, onda, ly, W, 1);
      if (n > 0.55) {
        lctx.globalAlpha = Math.min(1, (n - 0.55) / 0.4) * 0.8;
        lctx.drawImage(viaLactea, 0, Math.min(fonte, viaLactea.height - 1), W, 1, onda, ly, W, 1);
        lctx.globalAlpha = 1;
      }
      lctx.drawImage(montanhas, 0, fonte, W, 1, onda, ly, W, 1);
      lctx.drawImage(fileira, 0, fonte, W, 1, onda, ly, W, 1);
    }
    lctx.fillStyle = rgba('#1d3f6a', 0.3);
    lctx.fillRect(0, 0, W, alt);
    lctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let k = 0; k < 7; k++) {
      const y = (k * 3 + 1) % alt;
      const x = Math.round((k * 53 + t * (3 + (k % 3) * 2)) % (W + 10)) - 5;
      lctx.fillRect(x, y, 2 + (k % 3), 1);
    }
    lctx.globalCompositeOperation = 'destination-in';
    lctx.drawImage(lagoMascara, 0, 0);
    lctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(lagoCanvas, 0, lago.topo);
  }

  // ------------------------------------------------------------------ dinamica

  function atualizarFogo(dt) {
    esperaFagulha -= dt;
    while (esperaFagulha <= 0) {
      esperaFagulha += entre(Math.random, 0.08, 0.3);
      fagulhas.push({
        x: fogo.x + entre(Math.random, -3, 3), y: fogo.y - entre(Math.random, 6, 14),
        vx: entre(Math.random, -4, 4), vy: -entre(Math.random, 12, 26), vida: 0, dur: entre(Math.random, 0.8, 2.2),
        fase: Math.random() * 6, cor: escolher(Math.random, ['#ffd060', '#ffa040', '#fff0a0', '#ff7a30']),
      });
    }
    for (const f of fagulhas) {
      f.vida += dt;
      f.vx += Math.sin(t * 3 + f.fase) * 10 * dt;
      f.vy *= 1 - 0.35 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
    }
    for (let i = fagulhas.length - 1; i >= 0; i--) if (fagulhas[i].vida > fagulhas[i].dur) fagulhas.splice(i, 1);
    esperaFumaca -= dt;
    if (esperaFumaca <= 0) {
      esperaFumaca = entre(Math.random, 0.3, 0.5);
      fumaca.push({ idade: 0, vida: entre(Math.random, 4, 6), fase: Math.random() * 6.28, sobe: entre(Math.random, 6, 8) });
    }
    for (const p of fumaca) p.idade += dt;
    while (fumaca.length && fumaca[0].idade > fumaca[0].vida) fumaca.shift();
  }

  function desenharFumaca(ctx) {
    for (const p of fumaca) {
      const k = p.idade / p.vida;
      const r = Math.min(4, 1 + Math.floor(k * 4.2));
      const a = p.idade;
      const x = fogo.x + Math.sin(a * 0.9 + p.fase + t * 0.15) * (0.3 + a * 0.7) + a * a * 0.12;
      const y = fogo.y - 18 - p.sobe * a + 0.2 * a * a;
      ctx.globalAlpha = Math.max(0, (1 - k) ** 1.3 * 0.7);
      ctx.drawImage(fumacaSpr[r - 1], Math.round(x - r), Math.round(y - r));
    }
    ctx.globalAlpha = 1;
  }

  function atualizarVagalumes(dt) {
    const alvo = ceu.estado.noite > 0.55 ? Math.round(W / 14) : 0;
    while (vagalumes.length < alvo) {
      let x = entre(Math.random, 0, W);
      if (Math.abs(x - fogo.x) < 24) x = (x + W / 2) % W;
      vagalumes.push({ x, y: entre(Math.random, horizonte + 4, H - 8), vx: 0, vy: 0, fase: Math.random() * 6.28, vel: entre(Math.random, 0.7, 1.6), brilho: 0 });
    }
    if (vagalumes.length > alvo) vagalumes.length = alvo;
    for (const v of vagalumes) {
      v.vx += (Math.random() - 0.5) * 12 * dt;
      v.vy += (Math.random() - 0.5) * 12 * dt;
      v.vx *= 0.98;
      v.vy *= 0.98;
      v.x = (v.x + v.vx * dt + W) % W;
      v.y = Math.max(horizonte - 10, Math.min(H - 4, v.y + v.vy * dt));
      v.brilho = Math.max(0, Math.sin(t * v.vel + v.fase));
    }
  }

  function atualizarAlerta(dt) {
    if (alerta) {
      esperaVapor -= dt;
      if (esperaVapor <= 0) {
        esperaVapor = entre(Math.random, 0.18, 0.34);
        const bico = posChaleira.x + (lado < 0 ? 0 : 11);
        vapor.push({ x: bico, y: posChaleira.y + 1, vx: lado * entre(Math.random, 2, 5), vy: -entre(Math.random, 6, 9), vida: 0, dur: entre(Math.random, 1.8, 2.8), fase: Math.random() * 6 });
      }
      esperaTampa -= dt;
      if (esperaTampa <= 0) {
        esperaTampa = entre(Math.random, 1.1, 2);
        tampa = 0.16;
      }
    }
    tampa = Math.max(0, tampa - dt);
    for (const v of vapor) {
      v.vida += dt;
      v.x += (v.vx + Math.sin(v.vida * 3 + v.fase) * 2) * dt;
      v.y += v.vy * dt;
    }
    for (let i = vapor.length - 1; i >= 0; i--) if (vapor[i].vida > vapor[i].dur) vapor.splice(i, 1);
  }

  function atualizarCoruja(dt) {
    const c = corujaEstado;
    c.prox -= dt;
    c.pisca = Math.max(0, c.pisca - dt);
    c.virada = Math.max(0, c.virada - dt);
    if (c.prox <= 0) {
      if (Math.random() < 0.3) {
        c.virada = entre(Math.random, 1.5, 3.5);
        c.prox = c.virada + entre(Math.random, 1, 3);
      } else {
        c.pisca = 0.18;
        c.prox = entre(Math.random, 2, 5);
      }
    }
  }

  // ------------------------------------------------------------------ desenho

  // o bico aponta para longe do fogo (o vapor nao some na chama)
  const corpoChaleira = lado < 0 ? espelhado(chaleira.corpo) : chaleira.corpo;
  function desenharChaleira(ctx, tinta) {
    const { tampa: tampaSpr, alca } = chaleira;
    const meio = lado < 0 ? 4 : 2;
    chctx.clearRect(0, 0, 14, 13);
    chctx.drawImage(corpoChaleira, 0, 4);
    chctx.drawImage(alca, meio, 2);
    chctx.drawImage(tampaSpr, meio, 3 - (tampa > 0 ? 1 : 0));
    tingirChaleira(ctx, posChaleira.x - 1, posChaleira.y - 4, tinta);
  }

  function desenharCoruja(ctx) {
    if (!temCoruja) return;
    const noite = ceu.estado.noite > 0.45;
    const c = corujaEstado;
    const img = !noite || c.pisca > 0 ? corujaSpr.fechada : c.virada > 0 ? corujaSpr.virada : corujaSpr.aberta;
    ctx.drawImage(img, Math.round(galho.x - img.width / 2), galho.y - img.height + 2);
  }

  function desenharVaral(ctx) {
    if (!temVaral) return;
    ctx.fillStyle = '#2a2420';
    for (const p of varal) ctx.fillRect(p.x, p.y, 1, 1);
    for (const l of lampadas) {
      ctx.fillStyle = escurecer(l.cor, 0.3);
      ctx.fillRect(l.x, l.y + 1, 1, 1);
    }
  }

  function desenharLuzes(ctx) {
    const e = ceu.estado;
    const n = e.noite;
    const tremor = 0.85 + 0.09 * Math.sin(t * 8.3) * Math.sin(t * 5.1) + 0.06 * Math.sin(t * 13.7);
    ctx.globalCompositeOperation = 'lighter';
    // chao e barraca iluminados pela fogueira (de dia, so' um pouco)
    const nf = Math.round((0.22 + 0.78 * n) * tremor * (NIVEIS - 1));
    ctx.drawImage(halosFogo.niveis[Math.max(0, Math.min(NIVEIS - 1, nf))], halosFogo.x, halosFogo.y);
    // lona acesa por dentro
    if (n > 0.2) {
      const lamp = 0.94 + 0.06 * Math.sin(t * 2.1);
      ctx.globalAlpha = Math.min(1, (n - 0.2) * 1.25) * 0.62 * lamp;
      ctx.drawImage(barLuz, barX, barY);
      ctx.globalAlpha = 1;
      const nl = Math.round(Math.min(1, (n - 0.2) * 1.25) * lamp * 5);
      if (nl > 0) ctx.drawImage(halosLampiao.niveis[nl], halosLampiao.x, halosLampiao.y);
    }
    ctx.globalCompositeOperation = 'source-over';
    // interior da barraca
    if (n > 0.15) {
      ctx.globalAlpha = Math.min(1, (n - 0.15) * 1.4);
      ctx.drawImage(barLuzPorta, barX, barY);
      ctx.globalAlpha = 1;
    }
    // chama, lenha e pedras da frente (iluminadas pelo fogo), brasas
    chama.pintar(t);
    ctx.drawImage(chama.canvas, fogo.x - 10, fogo.y - 25);
    const quente = misturar(e.tinta, '#ffd8a8', 0.55);
    desenharChaleira(ctx, misturar(e.tinta, '#ffd8a8', 0.4));
    tingirLenha(ctx, fogo.x - Math.floor(lenha.frente.width / 2), fogo.y - 3, quente);
    tingirPedras(ctx, fogo.x - Math.floor(pedras.frente.width / 2), fogo.y - Math.floor(pedras.frente.height / 2), quente);
    ctx.globalCompositeOperation = 'lighter';
    for (const b of brasas) {
      const v = 0.5 + 0.5 * Math.sin(t * 2.3 + b.fase);
      ctx.fillStyle = v > 0.6 ? 'rgba(255,140,50,0.9)' : 'rgba(200,60,20,0.8)';
      ctx.fillRect(b.x, b.y, 1, 1);
    }
    // fagulhas
    for (const f of fagulhas) {
      const k = f.vida / f.dur;
      if (Math.sin(f.vida * 18 + f.fase) < -0.6) continue;
      ctx.globalAlpha = Math.max(0, 1 - k);
      ctx.fillStyle = f.cor;
      ctx.fillRect(Math.round(f.x), Math.round(f.y), 1, 1);
    }
    ctx.globalAlpha = 1;
    // luzinhas do varal
    if (temVaral) {
      for (const l of lampadas) {
        const pulso = 0.75 + 0.25 * Math.sin(t * 1.3 + l.fase);
        if (n > 0.25) {
          ctx.globalAlpha = n * 0.28 * pulso;
          ctx.fillStyle = l.cor;
          ctx.fillRect(l.x - 1, l.y, 3, 3);
          ctx.globalAlpha = Math.min(1, 0.3 + n * pulso);
          ctx.fillRect(l.x, l.y + 1, 1, 1);
        }
      }
      ctx.globalAlpha = 1;
    }
    // vaga-lumes
    for (const v of vagalumes) {
      if (v.brilho < 0.15) continue;
      const x = Math.round(v.x);
      const y = Math.round(v.y);
      ctx.globalAlpha = v.brilho * 0.25;
      ctx.fillStyle = '#d8f060';
      ctx.fillRect(x - 1, y - 1, 3, 3);
      ctx.globalAlpha = v.brilho * 0.55;
      ctx.fillRect(x - 1, y, 3, 1);
      ctx.fillRect(x, y - 1, 1, 3);
      ctx.globalAlpha = Math.min(1, v.brilho * 1.2);
      ctx.fillStyle = '#fffbb0';
      ctx.fillRect(x, y, 1, 1);
    }
    ctx.globalAlpha = 1;
    // olhos da coruja refletem o fogo
    if (temCoruja && n > 0.45 && corujaEstado.pisca <= 0) {
      const img = corujaEstado.virada > 0 ? corujaSpr.virada : corujaSpr.aberta;
      const ox = Math.round(galho.x - img.width / 2);
      const oy = galho.y - img.height + 2;
      const olhos = corujaEstado.virada > 0 ? [3, 5] : [2, 4];
      ctx.fillStyle = `rgba(255,220,90,${0.55 * n})`;
      for (const ex of olhos) ctx.fillRect(ox + 1 + (lado < 0 ? ex : img.width - 3 - ex), oy + 3, 1, 1);
    }
    // estrelas tremendo no lago
    if (lago && n > 0.4) {
      ctx.fillStyle = '#d8d4ff';
      for (const r of reflexos) {
        const s = Math.sin(t * r.vel + r.fase);
        if (s < 0.3) continue;
        ctx.globalAlpha = (n - 0.4) * s * 0.8;
        ctx.fillRect(r.x + (Math.sin(t * 2 + r.fase) > 0.6 ? 1 : 0), r.y, 1, 1);
      }
      ctx.globalAlpha = 1;
    }
    ctx.globalCompositeOperation = 'source-over';
    // vapor da chaleira (alerta), meio tingido
    if (vapor.length) {
      const cor = misturar('#f4f6fb', e.tinta, 0.4);
      for (const v of vapor) {
        const k = v.vida / v.dur;
        ctx.globalAlpha = Math.max(0, (1 - k) * 0.9);
        ctx.fillStyle = cor;
        const x = Math.round(v.x);
        const y = Math.round(v.y);
        if (k < 0.25) {
          ctx.fillRect(x, y, 1, 1);
        } else if (k < 0.6) {
          ctx.fillRect(x, y, 2, 2);
        } else {
          ctx.fillRect(x - 1, y, 3, 2);
          ctx.fillRect(x, y - 1, 1, 1);
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  // ------------------------------------------------------------------ mini

  // mini (pilula): a fogueira crepitando com fagulhas
  const miniFagulhas = Array.from({ length: 6 }, (_, i) => ({ fase: i / 6, x: (i * 5) % 9 - 4 }));
  function desenharMini(ctx, w, h, tm) {
    const e = ceu.estado;
    const chaoY = h - 7;
    const faixas = [e.topo, e.meio, e.horiz];
    for (let y = 0; y < chaoY; y++) {
      for (let x = 0; x < w; x++) {
        ctx.fillStyle = tom(y / chaoY, x, y, faixas);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    if (e.noite > 0.5) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(3, 3, 1, 1);
      ctx.fillRect(w - 5, 5, 1, 1);
      ctx.fillRect(Math.round(w * 0.6), 2, 1, 1);
    }
    const tinta = e.tinta;
    const mult = (c) => {
      const A = hexRgb(c);
      const B = hexRgb(tinta);
      return `rgb(${A.map((v, i) => Math.round((v * B[i]) / 255)).join(',')})`;
    };
    // silhueta de pinheiros no horizonte
    ctx.fillStyle = mult(PINHO_ESCURO[3]);
    const picos = [[1, 6], [6, 9], [11, 5], [16, 8], [21, 6], [26, 9]];
    for (let x = 0; x < w; x++) {
      let a = 0;
      for (const [px, ph] of picos) a = Math.max(a, ph - Math.abs(x - (px * w) / 28) * 1.6);
      a = Math.round(a);
      if (a > 0) ctx.fillRect(x, chaoY - a, 1, a);
    }
    ctx.fillStyle = mult(GRAMA[3]);
    ctx.fillRect(0, chaoY, w, h - chaoY);
    // brilho quente no chao
    ctx.fillStyle = 'rgba(255,150,60,0.4)';
    ctx.fillRect(Math.round(w / 2) - 9, chaoY, 18, 2);
    ctx.fillRect(Math.round(w / 2) - 6, chaoY + 2, 12, 2);
    chamaMini.pintar(tm);
    const cx = Math.round(w / 2);
    ctx.drawImage(chamaMini.canvas, cx - 7, chaoY - 13);
    // lenha cruzada e pedras
    ctx.fillStyle = '#4a2e1c';
    ctx.fillRect(cx - 6, chaoY + 1, 4, 1);
    ctx.fillRect(cx + 2, chaoY + 1, 4, 1);
    ctx.fillRect(cx - 4, chaoY, 8, 1);
    ctx.fillStyle = misturar('#8a847a', tinta, 0.3);
    for (const dx of [-9, -6, 5, 8]) ctx.fillRect(cx + dx, chaoY + 1, 2, 2);
    ctx.fillStyle = '#ffa040';
    ctx.fillRect(cx - 1, chaoY, 1, 1);
    for (const f of miniFagulhas) {
      const k = (tm * 0.7 + f.fase) % 1;
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = k < 0.5 ? '#ffd060' : '#ff8a30';
      ctx.fillRect(Math.round(cx + f.x + Math.sin(tm * 3 + f.fase * 6) * 1.5), Math.round(chaoY - 10 - k * 14), 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  return {
    nome: 'Acampamento',
    atualizar(dt) {
      t += dt;
      hora = horaDecimal(relogio());
      ceu.atualizar(dt, hora);
      atualizarFogo(dt);
      atualizarVagalumes(dt);
      atualizarAlerta(dt);
      atualizarCoruja(dt);
    },
    desenharFundo(ctx) {
      ceu.desenhar(ctx);
      apagarLuaDoCeu(ctx);
      const n = ceu.estado.noite;
      if (n > 0.55) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(1, (n - 0.55) / 0.4);
        ctx.drawImage(viaLactea, 0, 0);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
      desenharLua(ctx);
    },
    desenharMundo(ctx) {
      ctx.drawImage(montanhas, 0, 0);
      ctx.drawImage(fileira, 0, 0);
      if (lago) desenharLago(ctx);
      ctx.drawImage(chao, 0, 0);
      ctx.drawImage(fundoPinhos, 0, 0);
      ctx.drawImage(barCanvas, barX, barY);
      ctx.drawImage(mochila, lado < 0 ? barX + barraca.w - 14 : barX + 14 - mochila.width, baseBarraca - mochila.height + 1);
      ctx.drawImage(tronco, posTronco.x, posTronco.y);
      ctx.drawImage(violao, posViolao.x, posViolao.y);
      ctx.drawImage(pedras.tras, fogo.x - Math.floor(pedras.tras.width / 2), fogo.y - Math.floor(pedras.tras.height / 2));
      ctx.drawImage(lenha.tras, fogo.x - Math.floor(lenha.tras.width / 2), fogo.y - 3);
      ctx.drawImage(toco, Math.round(posToco.x), posToco.y);
      desenharFumaca(ctx);
      ctx.drawImage(bordas, 0, 0);
      desenharVaral(ctx);
      desenharCoruja(ctx);
    },
    desenharLuzes,
    tinta() {
      return ceu.estado.tinta;
    },
    definirAlerta(ativo) {
      if (ativo && !alerta) esperaTampa = 0.4;
      alerta = ativo;
    },
    desenharMini,
    legenda() {
      return null;
    },
  };
}
