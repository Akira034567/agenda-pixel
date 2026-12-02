// Template PRAIA: mar ate o horizonte refletindo o ceu, com o rastro de brilho do sol (ou o
// prateado da lua) tremulando na agua; ondas chegando, quebrando e espumando na areia, a agua
// subindo e voltando e deixando a areia molhada; coqueiros balancando, veleiro no horizonte,
// gaivotas, caranguejo andando de lado, guarda-sol, canga e conchas. A noite o farol da ilhota
// pisca devagar e o barco acende a luz do mastro.
// Variacoes sorteadas por dia: cores do guarda-sol, tipo de barco, coqueiros de um ou dos dois
// lados, mare alta ou baixa, castelinho de areia.
// Alerta (5 min): uma garrafa chega boiando, a onda a deixa na areia e abre-se um bilhete "5 min".
import { criarCeu, horaDecimal, NASCER, POR } from '../sky.js';
import { limiar, misturar, hexRgb, rgbHex } from '../cor.js';
import { novoCanvas, pintarPixels } from '../sprites.js';
import { entre, inteiro, escolher, ruido1D } from '../sorteio.js';
import {
  GUARDA_SOIS, gerarAreia, pegadas, conchas, canga, sombra, guardaSol, castelo, balde, bola,
  troncoCoqueiro, copasCoqueiro, ilhaFarol, spriteBarco, spritesGaivota, spritesCaranguejo,
  spriteGarrafa, spriteBilhete,
} from './praia-pintura.js';

// do horizonte (fundo, azul profundo) ate a beira (turquesa)
const MAR = ['#1a4a86', '#22609c', '#2a7aae', '#3494b8', '#44aebe', '#66c6c2'];
const TA = 2.4; // onda se aproximando
const TB = 1.5; // agua subindo na areia
const TC = 2.4; // agua voltando
const TD = 3.4; // areia molhada secando

function corMar(f) {
  const x = Math.max(0, Math.min(0.9999, f)) * (MAR.length - 1);
  const i = Math.floor(x);
  return misturar(MAR[i], MAR[i + 1], x - i);
}

// tinge uma cor como o motor tinge o mundo (multiplica)
function tingir(hex, tinta) {
  const a = hexRgb(hex);
  const b = hexRgb(tinta);
  return rgbHex(a.map((v, i) => (v * b[i]) / 255));
}

// cor do degrade do ceu na linha s (mesma conta do sky.js)
function corCeuEm(e, s, horizonte) {
  const f = Math.min(1, Math.max(0, s / horizonte));
  return f < 0.55 ? misturar(e.topo, e.meio, f / 0.55) : misturar(e.meio, e.horiz, (f - 0.55) / 0.45);
}

function arcoCeu(W, horizonte, f) {
  const g = Math.max(0, Math.min(1, f));
  return { x: Math.round(W * 0.08 + f * W * 0.84), y: Math.round(horizonte + 3 - Math.sin(Math.PI * g) * (horizonte - 22)) };
}

function astros(W, horizonte, hora) {
  const r = [];
  if (hora >= NASCER - 0.4 && hora <= POR + 0.4) {
    const f = (hora - NASCER) / (POR - NASCER);
    r.push({ sol: true, altura: Math.sin(Math.PI * Math.max(0, Math.min(1, f))), ...arcoCeu(W, horizonte, f) });
  }
  const dur = 24 - (POR - NASCER);
  let k = hora - POR;
  if (k < 0) k += 24;
  if (k / dur <= 1.05) r.push({ sol: false, altura: Math.sin(Math.PI * Math.max(0, Math.min(1, k / dur))), ...arcoCeu(W, horizonte, k / dur) });
  return r;
}

const hash = (n) => {
  const v = Math.sin(n * 12.9898) * 43758.5453;
  return v - Math.floor(v);
};
const suave = (k) => k * k * (3 - 2 * k);

// junta colunas vizinhas iguais num fillRect so' (as ondas desenham coluna a coluna)
function corrida(ctx) {
  let rx = 0;
  let ry = 0;
  let rh = 0;
  let rw = 0;
  return {
    add(x, y, h = 1) {
      if (rw && y === ry && h === rh && x === rx + rw) {
        rw++;
        return;
      }
      if (rw) ctx.fillRect(rx, ry, rw, rh);
      rx = x;
      ry = y;
      rh = h;
      rw = 1;
    },
    fim() {
      if (rw) ctx.fillRect(rx, ry, rw, rh);
      rw = 0;
    },
  };
}

export function criar({ W, H, rng, relogio }) {
  const coresSol = escolher(rng, GUARDA_SOIS);
  const tipoBarco = escolher(rng, ['veleiro', 'veleiro', 'escuna', 'jangada']);
  const ladoCoqueiros = escolher(rng, ['esquerda', 'direita', 'ambos', 'ambos']);
  const mare = escolher(rng, [-1, 0, 1]);
  const comCastelo = rng() < 0.5;

  const horizonte = Math.round(H * 0.5);
  const ceu = criarCeu({ W, H, horizonte, rng, quantasNuvens: inteiro(rng, 2, 5), faixaNuvens: [14, Math.max(16, horizonte - 20)] });

  // linha d'agua: mare alta traz o mar para perto (mais baixo na tela)
  const base = Math.round(H * (0.69 + mare * 0.035));
  const forma = ruido1D(rng, 16);
  const inclina = entre(rng, -0.03, 0.03);
  const linha = Array.from({ length: W }, (_, x) => Math.round(base + (forma(x / 22) - 0.5) * 4 + inclina * (x - W / 2)));
  const RUNUP = Math.max(5, Math.round(H * 0.06));
  const molhado = RUNUP + 1;

  const temEsq = ladoCoqueiros !== 'direita';
  const temDir = ladoCoqueiros !== 'esquerda';

  // guarda-sol, canga e castelinho
  const solX = Math.round(W * entre(rng, 0.56, 0.66));
  const solBase = Math.round(H * 0.93);
  const solIncl = inteiro(rng, -3, 3);
  const cangaP = { x: solX - 21, y: solBase - 9, w: 20, h: 6 };
  const casteloSpr = comCastelo ? castelo() : null;
  const casteloP = comCastelo ? { x: Math.round(W * (temEsq ? 0.3 : 0.18)), y: Math.round(H * 0.87) } : null;
  const baldeSpr = balde(coresSol[0] === '#fff4e6' ? '#e8483c' : coresSol[0]);
  const livre = (x, y) => !(x > cangaP.x - 4 && x < cangaP.x + cangaP.w + 6 && y > cangaP.y - 4 && y < solBase + 4)
    && !(casteloP && Math.abs(x - casteloP.x) < 10 && y > casteloP.y - 12 && y < casteloP.y + 4);

  const areia = gerarAreia(W, H, linha, molhado, rng, [
    (ctx) => pegadas(ctx, { x: solX - 4, y: solBase - 10 }, { x: solX - 30, y: base + molhado + 2 }, rng),
    (ctx) => conchas(ctx, W, H, linha, molhado, rng, livre),
    (ctx) => canga(ctx, cangaP.x, cangaP.y, cangaP.w, cangaP.h, rng),
    (ctx) => sombra(ctx, solX + solIncl + 1, solBase - 4, 15, 4, 0.9),
    (ctx) => casteloP && sombra(ctx, casteloP.x + 2, casteloP.y + 1, 7, 2, 0.6),
  ]);

  // primeiro plano parado: guarda-sol, castelinho, balde, troncos dos coqueiros
  const frente = novoCanvas(W, H);
  const fctx = frente.getContext('2d');
  if (casteloP) {
    fctx.drawImage(casteloSpr, casteloP.x - Math.floor(casteloSpr.width / 2), casteloP.y - casteloSpr.height + 1);
    fctx.drawImage(baldeSpr, casteloP.x + 8, casteloP.y - baldeSpr.height + 1);
  }
  if (!casteloP) {
    // sem castelinho, uma bola de praia perto da canga
    const b = bola();
    const bx = cangaP.x - 9;
    const by = solBase - 3;
    fctx.fillStyle = 'rgba(120,76,40,0.3)';
    fctx.fillRect(bx + 1, by + 1, b.width - 1, 1);
    fctx.drawImage(b, bx, by - b.height + 1);
  }
  guardaSol(fctx, solX, solBase, coresSol, solIncl);
  const coqueiros = [];
  if (temEsq) coqueiros.push({ base: { x: Math.round(W * 0.05), y: H + 2 }, topo: { x: Math.round(W * 0.19), y: Math.round(H * 0.21) }, escala: 1, lado: -1 });
  if (temDir) coqueiros.push({ base: { x: W + 3, y: H + 2 }, topo: { x: Math.round(W * 0.945), y: Math.round(H * 0.17) }, escala: temEsq ? 0.92 : 1, lado: 1 });
  for (const c of coqueiros) {
    troncoCoqueiro(fctx, c.base, c.topo, (c.topo.x - c.base.x) * 5);
    c.copa = copasCoqueiro(rng, c.escala, c.lado);
    c.fase = rng() * 8;
  }

  // ilhota com farol no horizonte
  const ilha = ilhaFarol(rng);
  const ilhaX = Math.round(W * (temEsq ? 0.31 : 0.1) - ilha.canvas.width / 2);
  const ilhaY = horizonte + 3 - ilha.canvas.height;

  // beirada da agua (linha clara onde o mar encontra a areia)
  const beira = pintarPixels(W, H, (x, y) => (y === linha[x] - 1 ? (hash(x * 3.3) < 0.6 ? '#9adcd4' : '#c8ece4') : null));

  // ------------------------------------------------------------------ mar (fundo, por minuto)

  const altMar = H - horizonte;
  let marBase = null;
  let estadoMar = null;
  function garantirMar() {
    const e = ceu.estado;
    if (e === estadoMar) return;
    estadoMar = e;
    const NIV = 10;
    const pal = Array.from({ length: NIV }, (_, i) => {
      const f = i / (NIV - 1);
      const corpo = tingir(corMar(f), e.tinta);
      const s = horizonte - 1 - f * (horizonte - 10) * 0.85;
      const refl = corCeuEm(e, s, horizonte);
      const k = 0.6 * (1 - f) ** 1.5 + 0.1;
      return misturar(corpo, refl, k);
    });
    marBase = pintarPixels(W, altMar, (x, y) => {
      const f = Math.min(1, y / Math.max(1, base - horizonte)) * (NIV - 1);
      const lo = Math.floor(f);
      return f - lo > limiar(x, y) ? pal[Math.min(NIV - 1, lo + 1)] : pal[lo];
    });
  }

  // ------------------------------------------------------------------ ondas

  let ondas = [];
  let proxOnda = 0;
  function novaOnda(forca = 1, t0 = 0) {
    const r1 = ruido1D(Math.random, 32);
    const r2 = ruido1D(Math.random, 32);
    const amp = RUNUP * entre(Math.random, 0.65, 1.05) * forca;
    const desl = Math.random() * 50;
    const R = new Float32Array(W);
    // n: ruido suave (a crista aparece em trechos); n2, n3: ruido solto (espuma, bolhas)
    const n = new Float32Array(W);
    const n2 = new Float32Array(W);
    const n3 = new Float32Array(W);
    const r3 = ruido1D(Math.random, 32);
    for (let x = 0; x < W; x++) {
      R[x] = Math.min(molhado + 2, amp * (0.6 + 0.5 * r1(x / 18 + desl) + 0.2 * r2(x / 6 + desl)));
      n[x] = r3(x / 9 + desl) * 0.85 + Math.random() * 0.15;
      n2[x] = Math.random();
      n3[x] = Math.random();
    }
    const o = { t: t0, R, n, n2, n3, semente: Math.floor(Math.random() * 8) };
    ondas.push(o);
    return o;
  }
  novaOnda(1, TA + TB + TC * 0.5);
  novaOnda(1, TA * 0.6);
  proxOnda = 2.5;

  function desenharOnda(ctx, o) {
    const tt = o.t;
    const c = corrida(ctx);
    if (tt < TA) {
      const k = tt / TA;
      const dist = (x) => (3 + o.R[x] * 0.9) * (1 - k) ** 1.2;
      // a crista aparece em trechos que crescem ate virar uma linha so' quando quebra
      const limite = 0.3 + k * 0.9;
      ctx.fillStyle = `rgba(26,92,108,${(0.12 + 0.26 * k).toFixed(3)})`;
      for (let x = 0; x < W; x++) {
        if (o.n[x] > limite) continue;
        c.add(x, Math.round(linha[x] - dist(x)), k > 0.45 ? 2 : 1);
      }
      c.fim();
      ctx.fillStyle = k > 0.72 ? 'rgba(255,255,255,0.92)' : `rgba(225,248,244,${(0.3 + 0.55 * k).toFixed(3)})`;
      for (let x = 0; x < W; x++) {
        if (o.n[x] > limite) continue;
        c.add(x, Math.round(linha[x] - 1 - dist(x)));
      }
      c.fim();
      if (k > 0.72) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        for (let x = 0; x < W; x++) {
          if (o.n2[x] < (k - 0.72) * 2.4) c.add(x, Math.round(linha[x] - 2 - dist(x)));
        }
        c.fim();
      }
      return;
    }
    const tb = tt - TA;
    // areia molhada e a renda de espuma no ponto mais alto, secando
    if (tb > TB) {
      const k = Math.min(1, (tb - TB) / (TC + TD));
      ctx.fillStyle = `rgba(110,74,36,${(0.12 * (1 - k)).toFixed(3)})`;
      for (let x = 0; x < W; x++) {
        const h = Math.round(o.R[x]);
        if (h > 0) c.add(x, linha[x], h);
      }
      c.fim();
      ctx.fillStyle = `rgba(255,255,255,${(0.6 * (1 - k) ** 1.5).toFixed(3)})`;
      for (let x = 0; x < W; x++) {
        if (o.n3[x] < 0.6 * (1 - k * 0.6)) c.add(x, linha[x] + Math.round(o.R[x]));
      }
      c.fim();
    }
    if (tb >= TB + TC) return;
    let frente;
    let alfa;
    let espuma;
    if (tb < TB) {
      const k = tb / TB;
      frente = 1 - (1 - k) ** 2;
      alfa = 0.55;
      espuma = 1;
    } else {
      const k = (tb - TB) / TC;
      frente = 1 - k * k;
      alfa = 0.5 * (1 - k);
      espuma = 1 - k;
    }
    // lamina d'agua subindo na areia
    ctx.fillStyle = `rgba(168,238,230,${alfa.toFixed(3)})`;
    for (let x = 0; x < W; x++) {
      const h = Math.round(o.R[x] * frente);
      if (h > 0) c.add(x, linha[x], h);
    }
    c.fim();
    // espuma na ponta e bolhinhas atras
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    for (let x = 0; x < W; x++) {
      if (o.n2[x] < espuma * 0.92) c.add(x, linha[x] + Math.round(o.R[x] * frente) - 1);
    }
    c.fim();
    for (let x = 0; x < W; x++) {
      if (o.n3[x] < espuma * 0.55) c.add(x, linha[x] + Math.round(o.R[x] * frente) - 2);
    }
    c.fim();
    ctx.fillStyle = `rgba(255,255,255,${(0.45 * espuma).toFixed(3)})`;
    for (let x = 0; x < W; x++) {
      const h = Math.round(o.R[x] * frente) - 3;
      if (h <= 0 || o.n2[(x * 7) % W] > 0.4) continue;
      ctx.fillRect(x, linha[x] + Math.floor(o.n3[(x * 5) % W] * h), 1, 1);
    }
  }

  // marulho: tracinhos claros que vem do horizonte ate a praia
  const NLINHAS = 18;
  function desenharMarulho(ctx) {
    const y0 = horizonte + 1;
    const y1 = base - 4;
    for (let k = 0; k < NLINHAS; k++) {
      const u = ((k + t * 0.05) % NLINHAS) / NLINHAS;
      const y = Math.round(y0 + u ** 1.6 * (y1 - y0));
      const fade = Math.min(1, u * 6, (1 - u) * 4);
      if (fade <= 0) continue;
      const alfa = (0.08 + u * 0.18) * fade;
      const n = 2 + Math.round(u * 3);
      for (let j = 0; j < n; j++) {
        const sentido = j % 2 ? 1 : -1;
        const len = 1 + Math.round(u * (2 + hash(k * 13 + j) * 6));
        const x = ((((j * 97 + k * 41) * 1.618) % W + t * (0.5 + u * 1.8) * sentido) % (W + 20) + W + 20) % (W + 20) - 10;
        ctx.fillStyle = `rgba(255,255,255,${alfa.toFixed(3)})`;
        ctx.fillRect(Math.round(x), y, len, 1);
        if (u > 0.45) {
          ctx.fillStyle = `rgba(10,40,70,${(alfa * 0.45).toFixed(3)})`;
          ctx.fillRect(Math.round(x) + 1, y + 1, Math.max(1, len - 1), 1);
        }
      }
    }
  }

  // ------------------------------------------------------------------ barco

  const barcoSpr = spriteBarco(tipoBarco);
  const barco = {
    dir: rng() < 0.5 ? 1 : -1,
    x: entre(rng, W * 0.15, W * 0.75),
    vel: entre(rng, 1.1, 1.8),
    espera: 0,
  };
  function atualizarBarco(dt) {
    if (barco.espera > 0) {
      barco.espera -= dt;
      if (barco.espera <= 0) {
        barco.dir = Math.random() < 0.5 ? 1 : -1;
        barco.x = barco.dir === 1 ? -16 : W + 4;
      }
      return;
    }
    barco.x += barco.dir * barco.vel * dt;
    if (barco.x > W + 6 || barco.x < -18) barco.espera = entre(Math.random, 15, 45);
  }
  function posBarco() {
    const img = barcoSpr[barco.dir];
    const bob = Math.sin(t * 1.3) > 0.2 ? 1 : 0;
    return { img, x: Math.round(barco.x), y: horizonte + 2 - img.height + bob };
  }
  function desenharBarco(ctx) {
    if (barco.espera > 0) return;
    const { img, x, y } = posBarco();
    ctx.drawImage(img, x, y);
    // reflexo: a vela tremida logo abaixo do casco
    ctx.globalAlpha = 0.22;
    for (let k = 0; k < 4; k++) {
      const off = Math.round(Math.sin(t * 3 + k) * 0.7);
      ctx.drawImage(img, 0, img.height - 3 - k * 2, img.width, 1, x + off, y + img.height + k, img.width, 1);
    }
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------------ gaivotas

  const gaivotaSpr = spritesGaivota();
  const gaivotas = [];
  let esperaGaivota = entre(rng, 2, 6);
  function atualizarGaivotas(dt) {
    esperaGaivota -= dt;
    if (esperaGaivota <= 0) {
      esperaGaivota = entre(Math.random, 9, 22);
      if (ceu.estado.luz > 0.35 && gaivotas.length < 4) {
        const dir = Math.random() < 0.5 ? 1 : -1;
        const n = inteiro(Math.random, 1, 3);
        const y = entre(Math.random, 18, horizonte - 16);
        for (let i = 0; i < n; i++) {
          gaivotas.push({
            dir, x: dir === 1 ? -10 - i * 12 : W + 10 + i * 12, y: y + i * 4 - (i ? 6 : 0),
            vel: entre(Math.random, 13, 20), t: Math.random() * 3, fase: Math.random() * 6, plana: 0,
          });
        }
      }
    }
    for (const g of gaivotas) {
      g.t += dt;
      g.x += g.dir * g.vel * dt;
      g.plana -= dt;
      if (g.plana <= -1.4) g.plana = entre(Math.random, 1, 2.5);
    }
    for (let i = gaivotas.length - 1; i >= 0; i--) if (gaivotas[i].x < -20 || gaivotas[i].x > W + 20) gaivotas.splice(i, 1);
  }
  function desenharGaivotas(ctx) {
    for (const g of gaivotas) {
      const q = g.plana > 0 ? 1 : Math.floor(g.t / 0.13) % 4;
      const img = gaivotaSpr[q];
      ctx.drawImage(img, Math.round(g.x - img.width / 2), Math.round(g.y + Math.sin(g.t * 1.6 + g.fase) * 2));
    }
  }

  // ------------------------------------------------------------------ caranguejo

  const carSpr = spritesCaranguejo();
  let caranguejo = null;
  let esperaCaranguejo = entre(rng, 4, 12);
  const yAreiaMolhada = (x) => linha[Math.max(0, Math.min(W - 1, Math.round(x)))] + molhado + 3;
  function atualizarCaranguejo(dt) {
    if (!caranguejo) {
      esperaCaranguejo -= dt;
      if (esperaCaranguejo <= 0) {
        const dir = Math.random() < 0.5 ? 1 : -1;
        caranguejo = { dir, x: dir === 1 ? -8 : W + 8, dy: inteiro(Math.random, 0, 6), t: 0, andar: entre(Math.random, 18, 40), pausa: 0, garras: false };
      }
      return;
    }
    const c = caranguejo;
    c.t += dt;
    if (c.pausa > 0) {
      c.pausa -= dt;
      if (c.pausa <= 0) c.andar = entre(Math.random, 14, 36);
      return;
    }
    const v = 9;
    c.x += c.dir * v * dt;
    c.andar -= v * dt;
    if (c.andar <= 0) {
      c.pausa = entre(Math.random, 0.8, 2.4);
      c.garras = Math.random() < 0.5;
      if (Math.random() < 0.2) c.dir = -c.dir;
    }
    if (c.x < -12 || c.x > W + 12) {
      caranguejo = null;
      esperaCaranguejo = entre(Math.random, 18, 40);
    }
  }
  function desenharCaranguejo(ctx) {
    const c = caranguejo;
    if (!c) return;
    const img = c.pausa > 0 ? (c.garras && Math.floor(c.t * 3) % 2 ? carSpr.garras : carSpr.a) : Math.floor(c.t / 0.1) % 2 ? carSpr.a : carSpr.b;
    const x = Math.round(c.x - img.width / 2);
    const y = yAreiaMolhada(c.x) + c.dy - img.height + 1;
    ctx.fillStyle = 'rgba(110,70,40,0.3)';
    ctx.fillRect(x + 2, y + img.height - 1, img.width - 4, 1);
    ctx.drawImage(img, x, y);
  }

  // ------------------------------------------------------------------ alerta: garrafa com bilhete

  const garrafaSpr = spriteGarrafa();
  const bilheteSpr = spriteBilhete();
  let alerta = false;
  let garrafa = null;
  const xGarrafa = Math.round(W * (temEsq ? 0.42 : 0.34));

  function atualizarGarrafa(dt) {
    if (!garrafa) return;
    const g = garrafa;
    g.t += dt;
    const yl = linha[Math.max(0, Math.min(W - 1, xGarrafa))];
    if (g.fase === 'boiando') {
      const k = Math.min(1, g.t / 7);
      g.y = yl - 13 + 11 * suave(k);
      g.x = xGarrafa - 6 + 6 * k;
      g.alfa = Math.min(1, g.t / 1.5);
      if (k >= 1) {
        g.fase = 'chegando';
        g.t = 0;
        // uma onda mais forte vem buscar a garrafa
        novaOnda(1.1, TA * 0.9);
      }
    } else if (g.fase === 'chegando') {
      const k = Math.min(1, g.t / 1.6);
      g.y = yl - 2 + (RUNUP * 0.6 + 2) * (1 - (1 - k) ** 2);
      if (k >= 1) {
        g.fase = 'na-areia';
        g.t = 0;
      }
    } else if (g.fase === 'na-areia') {
      g.bilhete = Math.min(1, Math.max(0, (g.t - 0.8) / 0.8));
    } else if (g.fase === 'indo') {
      g.bilhete = Math.max(0, g.bilhete - dt * 1.5);
      g.alfa = Math.max(0, 1 - g.t / 2.5);
      if (g.alfa <= 0) garrafa = null;
    }
  }

  function desenharGarrafa(ctx) {
    const g = garrafa;
    if (!g) return;
    ctx.globalAlpha = g.alfa;
    const balanco = g.fase === 'boiando' ? Math.round(Math.sin(t * 2.2) * 1) : 0;
    const x = Math.round(g.x - garrafaSpr.width / 2);
    const y = Math.round(g.y) - garrafaSpr.height + 1 + balanco;
    if (g.fase !== 'boiando') {
      ctx.fillStyle = 'rgba(110,70,40,0.3)';
      ctx.fillRect(x + 1, y + garrafaSpr.height, garrafaSpr.width - 2, 1);
    }
    ctx.drawImage(garrafaSpr, x, y);
    if (g.fase === 'boiando') {
      ctx.fillStyle = 'rgba(52,150,180,0.55)';
      ctx.fillRect(x, y + garrafaSpr.height - 2, garrafaSpr.width, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillRect(x - 2, y + garrafaSpr.height - 2, 2, 1);
      ctx.fillRect(x + garrafaSpr.width, y + garrafaSpr.height - 2, 2, 1);
    }
    if (g.bilhete > 0) {
      const w = Math.max(4, Math.round(bilheteSpr.width * g.bilhete));
      const bx = x + garrafaSpr.width + 2;
      const by = y - bilheteSpr.height + 2;
      ctx.fillStyle = 'rgba(110,70,40,0.3)';
      ctx.fillRect(bx + 1, by + bilheteSpr.height, w - 1, 1);
      const meio = Math.floor((bilheteSpr.width - w) / 2);
      ctx.drawImage(bilheteSpr, meio, 0, w, bilheteSpr.height, bx, by, w, bilheteSpr.height);
    }
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------------ desenho

  let t = 0;

  function desenharCoqueiros(ctx) {
    for (const c of coqueiros) {
      const q = Math.floor(t * 2.2 + c.fase) % 8;
      const img = c.copa.quadros[q];
      ctx.drawImage(img, c.topo.x - c.copa.cx, c.topo.y - c.copa.cy);
    }
  }

  function desenharMundo(ctx) {
    ctx.drawImage(ilha.canvas, ilhaX, ilhaY);
    desenharMarulho(ctx);
    desenharBarco(ctx);
    ctx.drawImage(areia, 0, 0);
    ctx.drawImage(beira, 0, 0);
    for (const o of ondas) desenharOnda(ctx, o);
    desenharCaranguejo(ctx);
    desenharGarrafa(ctx);
    ctx.drawImage(frente, 0, 0);
    desenharCoqueiros(ctx);
    desenharGaivotas(ctx);
  }

  // ------------------------------------------------------------------ luzes

  function desenharBrilho(ctx) {
    const e = ceu.estado;
    const hora = horaDecimal(relogio());
    const passo = Math.floor(t * 4);
    for (const a of astros(W, horizonte, hora)) {
      const forca = a.sol ? e.luz * (0.3 + 0.85 * (1 - a.altura)) : e.noite * 0.75 * Math.min(1, a.altura * 3 + 0.3);
      if (forca < 0.06 || a.x < -8 || a.x > W + 8) continue;
      const cor = a.sol ? hexRgb(misturar('#ffb45c', '#fff4cc', a.altura)).join(',') : '214,226,255';
      for (let y = horizonte + 1; y < base - 1; y++) {
        const prof = (y - horizonte) / (base - horizonte);
        const meia = 2 + prof * W * (a.sol ? 0.075 : 0.055);
        const n = 2 + Math.round(prof * 4);
        for (let j = 0; j < n; j++) {
          const h1 = hash(y * 7.1 + j * 131 + passo * 17.3);
          const h2 = hash(y * 13.7 + j * 71 + passo * 29.1 + 5);
          const dx = (h1 - 0.5) * 2 * meia;
          const v = forca * (1 - Math.abs(dx) / meia) * (0.45 + h2 * 0.8);
          if (v < 0.1) continue;
          const len = 1 + Math.floor(h2 * (1.5 + prof * 3));
          ctx.fillStyle = `rgba(${cor},${Math.min(0.9, v).toFixed(3)})`;
          ctx.fillRect(Math.round(a.x + dx - len / 2), y, len, 1);
        }
      }
      // astro encostado no horizonte: reflexo largo logo abaixo
      if (a.y > horizonte - 14) {
        const larg = 9;
        for (let k = 0; k < 4; k++) {
          const w = larg - k * 2 + (Math.sin(t * 2.3 + k) > 0 ? 1 : 0);
          ctx.fillStyle = `rgba(${cor},${(forca * (0.9 - k * 0.18)).toFixed(3)})`;
          ctx.fillRect(Math.round(a.x - w / 2 + Math.sin(t * 1.7 + k * 2) * 0.8), horizonte + 1 + k * 2, w, 1);
        }
      }
    }
  }

  function desenharFarol(ctx) {
    const e = ceu.estado;
    if (e.noite < 0.35) return;
    const f = Math.min(1, (e.noite - 0.35) / 0.5);
    const fase = (t % 6) / 6;
    const pulso = Math.max(0, Math.sin(fase * Math.PI * 2)) ** 2;
    const lx = ilhaX + ilha.luz.x;
    const ly = ilhaY + ilha.luz.y;
    ctx.globalCompositeOperation = 'lighter';
    const R = 3 + Math.round(pulso * 5);
    for (let dy = -R; dy <= R; dy++) {
      for (let dx = -R; dx <= R; dx++) {
        const d = Math.hypot(dx, dy * 1.3);
        if (d > R) continue;
        const v = (1 - d / R) * f * (0.35 + 0.65 * pulso);
        if (v <= limiar(lx + dx, ly + dy) * 0.9) continue;
        ctx.fillStyle = 'rgba(255,220,140,0.35)';
        ctx.fillRect(lx + dx, ly + dy, 1, 1);
      }
    }
    // facho varrendo para os lados, e o reflexo no mar
    ctx.fillStyle = `rgba(255,230,160,${(0.3 * f * pulso).toFixed(3)})`;
    const alcance = Math.round(6 + pulso * 16);
    for (let i = 3; i < alcance; i += 2) {
      ctx.fillRect(lx - i, ly, 1, 1);
      ctx.fillRect(lx + 2 + i, ly, 1, 1);
    }
    ctx.fillStyle = `rgba(255,220,150,${(0.35 * f * pulso).toFixed(3)})`;
    for (let y = horizonte + 2; y < horizonte + 12; y += 2) ctx.fillRect(lx + Math.round(Math.sin(t * 2 + y) * 0.7), y, 1 + (y % 4 === 0 ? 1 : 0), 1);
    ctx.fillStyle = `rgba(255,246,200,${(f * (0.55 + 0.45 * pulso)).toFixed(3)})`;
    ctx.fillRect(lx - 1, ly, 3, 1);
    // luz no mastro do barco
    if (barco.espera <= 0) {
      const { img, x, y } = posBarco();
      const mx = x + (barco.dir === 1 ? barcoSpr.mastroX : img.width - 1 - barcoSpr.mastroX);
      ctx.fillStyle = `rgba(255,226,150,${(0.25 * f).toFixed(3)})`;
      ctx.fillRect(mx - 1, y - 1, 3, 3);
      ctx.fillStyle = `rgba(255,240,190,${(0.9 * f).toFixed(3)})`;
      ctx.fillRect(mx, y, 1, 1);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // ------------------------------------------------------------------ mini (pilula)

  // coqueiro na areia, o mar com o brilho do sol e uma onda indo e vindo
  // ceu, mar e areia da mini: pintados so' quando o ceu muda (uma vez por minuto)
  let miniFundo = null;
  let miniEstado = null;
  function fundoMini(w, h, hz, praia) {
    const e = ceu.estado;
    if (miniFundo && miniEstado === e && miniFundo.width === w && miniFundo.height === h) return miniFundo;
    miniEstado = e;
    const mar = Array.from({ length: 6 }, (_, i) => tingir(corMar(0.1 + (i / 5) * 0.9), e.tinta));
    const areia = ['#dcc092', '#ecd6a6', '#f4e2b8'].map((c) => tingir(c, e.tinta));
    miniFundo = pintarPixels(w, h, (x, y) => {
      if (y < hz) return y / hz > limiar(x, y) * 0.9 + 0.1 ? e.horiz : y / hz > limiar(x, y) * 0.5 ? e.meio : e.topo;
      if (y < praia) {
        const f = (y - hz) / (praia - hz) + (limiar(x, y) - 0.5) * 0.3;
        return mar[Math.max(0, Math.min(5, Math.round(f * 5)))];
      }
      return y === praia ? areia[0] : limiar(x, y) < 0.3 ? areia[1] : areia[2];
    });
    return miniFundo;
  }

  function desenharMini(ctx, w, h, tm) {
    const e = ceu.estado;
    const hz = Math.round(h * 0.42);
    const praia = Math.round(h * 0.68);
    ctx.drawImage(fundoMini(w, h, hz, praia), 0, 0);
    const noite = e.noite > 0.5;
    ctx.fillStyle = noite ? '#f1ecd6' : misturar('#ff9a4a', '#fff3b8', e.luz);
    const sx = w - 9;
    const sy = noite ? 4 : Math.round(hz - 3 - e.luz * 4);
    ctx.fillRect(sx - 1, sy - 2, 3, 5);
    ctx.fillRect(sx - 2, sy - 1, 5, 3);
    if (noite) {
      // lua crescente: uma mordida da cor do ceu
      ctx.fillStyle = e.topo;
      ctx.fillRect(sx + 1, sy - 2, 2, 3);
      ctx.fillRect(sx + 2, sy + 1, 1, 1);
    }
    // o mar cobre a metade de baixo do sol quando ele encosta no horizonte
    ctx.drawImage(miniFundo, 0, hz, w, praia - hz, 0, hz, w, praia - hz);
    // rastro de brilho
    const cor = noite ? 'rgba(214,226,255,0.7)' : 'rgba(255,236,180,0.75)';
    ctx.fillStyle = cor;
    for (let y = hz + 1; y < praia - 1; y++) {
      const hh = hash(y * 3 + Math.floor(tm * 4) * 7);
      if (hh < 0.5) ctx.fillRect(Math.round(sx - 1 + (hh - 0.25) * 6), y, 1 + (y % 2), 1);
    }
    // onda subindo e voltando
    const k = (Math.sin(tm * 1.2) + 1) / 2;
    const alcance = Math.round(1 + k * 4);
    ctx.fillStyle = tingir('#96e2d8', e.tinta);
    ctx.fillRect(0, praia, w, alcance);
    ctx.fillStyle = tingir('#ffffff', e.tinta);
    for (let x = 0; x < w; x++) ctx.fillRect(x, praia + alcance + (Math.sin(x * 0.9 + tm * 3) > 0.6 ? -1 : 0), 1, 1);
    // coqueiro
    const tronco = tingir('#9a7a4e', e.tinta);
    const folha = [tingir('#62ae4a', e.tinta), tingir('#2c6e38', e.tinta)];
    const bx = 4;
    const by = h - 2;
    const topoX = 9;
    const topoY = 7;
    ctx.fillStyle = tronco;
    for (let i = 0; i <= 18; i++) {
      const s = i / 18;
      const x = Math.round(bx + (topoX - bx) * (1 - (1 - s) * (1 - s)));
      const y = Math.round(by + (topoY - by) * s);
      ctx.fillRect(x, y, 2, 1);
    }
    const bal = Math.round(Math.sin(tm * 1.8) * 1);
    const frondes = [[-6, 1], [-5, -2], [-1, -4], [4, -3], [6, 0], [5, 3], [-4, 3]];
    for (const [dx, dy] of frondes) {
      for (let i = 1; i <= 5; i++) {
        const s = i / 5;
        const x = Math.round(topoX + dx * s + (Math.abs(dx) > 3 ? bal * s : 0));
        const y = Math.round(topoY + dy * s + s * s * 2);
        ctx.fillStyle = folha[0];
        ctx.fillRect(x, y, 1, 1);
        ctx.fillStyle = folha[1];
        ctx.fillRect(x, y + 1, 1, 1);
      }
    }
    ctx.fillStyle = tingir('#5a3a1a', e.tinta);
    ctx.fillRect(topoX, topoY + 1, 2, 2);
  }

  return {
    nome: 'Praia',
    atualizar(dt) {
      t += dt;
      ceu.atualizar(dt, horaDecimal(relogio()));
      garantirMar();
      proxOnda -= dt;
      if (proxOnda <= 0) {
        novaOnda();
        proxOnda = entre(Math.random, 3.8, 5.4);
      }
      for (const o of ondas) o.t += dt;
      ondas = ondas.filter((o) => o.t < TA + TB + TC + TD);
      atualizarBarco(dt);
      atualizarGaivotas(dt);
      atualizarCaranguejo(dt);
      atualizarGarrafa(dt);
    },
    desenharFundo(ctx) {
      ceu.desenhar(ctx);
      garantirMar();
      ctx.drawImage(marBase, 0, horizonte);
    },
    desenharMundo,
    desenharLuzes(ctx) {
      ctx.globalCompositeOperation = 'lighter';
      desenharBrilho(ctx);
      ctx.globalCompositeOperation = 'source-over';
      desenharFarol(ctx);
    },
    tinta() {
      return ceu.estado.tinta;
    },
    definirAlerta(ativo) {
      if (ativo && !alerta) {
        garrafa = { fase: 'boiando', t: 0, x: xGarrafa - 6, y: base - 13, alfa: 0, bilhete: 0 };
      } else if (!ativo && alerta && garrafa) {
        garrafa.fase = 'indo';
        garrafa.t = 0;
      }
      alerta = ativo;
    },
    desenharMini,
    legenda() {
      return null;
    },
  };
}
