// Template CIDADE NA CHUVA: uma rua molhada vista da calcada. Predios em tres planos (o de tras
// some na nevoa), janelas que acendem e apagam devagar, letreiros de neon (um deles tremula de
// leve de vez em quando), lojas com vitrine acesa, chuva em duas camadas, gotas pingando dos
// toldos, pocas com ondinhas e o asfalto refletindo as luzes. De vez em quando passa um carro
// de farol aceso ou alguem de guarda-chuva. Segue a hora real: de dia ceu fechado e poucas luzes;
// no fim da tarde e a noite o neon e as janelas dominam.
// Variacoes do dia: paleta do neon, textos dos letreiros, materiais dos predios, intensidade da
// chuva, lado do poste e a cor do guarda-chuva.
//
// Tecnica: janelas e vitrines sao furos no "mundo" e sao desenhadas no FUNDO (o que passa na
// frente cobre a luz delas). O chao molhado e' semitransparente e o fundo, embaixo dele, tem o
// reflexo invertido dos predios e os riscos de luz.
import { criarCeu, horaDecimal } from '../sky.js';
import { limiar, misturar, clarear, escurecer, rgba, hexRgb, rgbHex } from '../cor.js';
import { novoCanvas } from '../sprites.js';
import { entre, inteiro, escolher, fbm } from '../sorteio.js';
import { escrever, larguraTexto } from '../fonte.js';
import {
  geometria, NEONS, pintarPredios, pintarFios, pintarChao, spritesCarro, CORES_CARRO,
  spritesPedestre, spritePoste, pontosTexto, MARGEM,
} from './cidade-chuva-arte.js';

const CHUVAS = [
  { id: 'leve', longe: 0.55, perto: 0.35 },
  { id: 'media', longe: 0.9, perto: 0.6 },
  { id: 'forte', longe: 1.3, perto: 0.95 },
];

function multiplicar(a, b) {
  const A = hexRgb(a);
  const B = hexRgb(b);
  return rgbHex(A.map((v, i) => (v * B[i]) / 255));
}

const suave = (x) => {
  const k = Math.max(0, Math.min(1, x));
  return k * k * (3 - 2 * k);
};

// ------------------------------------------------------------------ interiores das lojas

const INTERIORES = {
  CAFE: { parede: '#c89668', luz: '#ffe0a8', itens: ['#f4ecdc', '#8a5a3a', '#e8c070'], balcao: '#6a4630', pendentes: true },
  RAMEN: { parede: '#d8885a', luz: '#ffd8a0', itens: ['#f4e8d0', '#c84a3a', '#2a2630'], balcao: '#5a3626', noren: '#c83a3a' },
  SUSHI: { parede: '#e0c8a0', luz: '#fff0d0', itens: ['#f4f0e8', '#e86a5a', '#4a6a5a'], balcao: '#8a6a4a', noren: '#3a4a7a' },
  PIZZA: { parede: '#d8a060', luz: '#ffd090', itens: ['#e84a3a', '#f4d880', '#5a8a4a'], balcao: '#7a4a2e', forno: true },
  BAR: { parede: '#7a3e5a', luz: '#ffb0a0', itens: ['#5ae0c0', '#ffd060', '#e86aa0'], balcao: '#3a2030', pendentes: true },
  OPEN: { parede: '#d8e4ec', luz: '#f4fbff', itens: ['#e85a5a', '#5a9ae8', '#f0c040'], balcao: '#8a9aa8' },
  DINER: { parede: '#e8d0b0', luz: '#fff0c8', itens: ['#d84a5a', '#f4ecdc', '#5ac0c8'], balcao: '#c84a5a', pendentes: true },
};

function pintarInterior(v, rng) {
  const I = INTERIORES[v.tipo] ?? INTERIORES.OPEN;
  const c = novoCanvas(v.w, v.h);
  const ctx = c.getContext('2d');
  // parede do fundo clareando perto do teto (luz)
  for (let y = 0; y < v.h; y++) {
    for (let x = 0; x < v.w; x++) {
      const k = y / v.h;
      ctx.fillStyle = (k * 1.4 - 0.2) > limiar(x, y) ? I.parede : misturar(I.parede, I.luz, 0.5);
      ctx.fillRect(x, y, 1, 1);
    }
  }
  // prateleiras com coisinhas
  const nPrat = v.h > 12 ? 2 : 1;
  for (let p = 0; p < nPrat; p++) {
    const py = 4 + p * 4;
    ctx.fillStyle = escurecer(I.parede, 0.35);
    ctx.fillRect(1, py, v.w - 2, 1);
    for (let x = 2; x < v.w - 2; x += 2) {
      if (rng() < 0.3) continue;
      ctx.fillStyle = escolher(rng, I.itens);
      ctx.fillRect(x, py - 1 - (rng() < 0.3 ? 1 : 0), 1, rng() < 0.3 ? 2 : 1);
    }
  }
  if (I.noren) {
    for (let x = 0; x < v.w; x++) {
      if (x % 4 === 3) continue;
      ctx.fillStyle = x % 8 < 4 ? I.noren : escurecer(I.noren, 0.2);
      ctx.fillRect(x, 0, 1, 3);
    }
  }
  if (I.pendentes) {
    for (let x = 4; x < v.w - 2; x += 8) {
      ctx.fillStyle = '#3a2a2a';
      ctx.fillRect(x, 0, 1, 2);
      ctx.fillStyle = '#fff4d0';
      ctx.fillRect(x - 1, 2, 3, 1);
    }
  }
  if (I.forno) {
    ctx.fillStyle = '#8a4a30';
    ctx.fillRect(v.w - 9, 3, 7, 6);
    ctx.fillStyle = '#ffb040';
    ctx.fillRect(v.w - 8, 6, 5, 2);
  }
  // balcao e uma pessoa atras dele
  const by = v.h - 4;
  if (v.w > 14 && rng() < 0.75) {
    const pxp = inteiro(rng, 3, v.w - 6);
    ctx.fillStyle = '#3a2e3a';
    ctx.fillRect(pxp, by - 5, 3, 5);
    ctx.fillRect(pxp + 1, by - 7, 2, 2);
  }
  ctx.fillStyle = I.balcao;
  ctx.fillRect(0, by, v.w, 4);
  ctx.fillStyle = clarear(I.balcao, 0.25);
  ctx.fillRect(0, by, v.w, 1);
  return { canvas: c, luz: I.luz };
}

// ------------------------------------------------------------------ template

export function criar({ W, H, rng, relogio }) {
  const G = geometria(W, H);
  const paleta = escolher(rng, NEONS);
  const chuva = escolher(rng, CHUVAS);
  const ceu = criarCeu({ W, H, horizonte: G.chaoY, rng, quantasNuvens: 5, faixaNuvens: [G.topo + 2, Math.max(G.topo + 4, Math.round(G.chaoY * 0.45))] });
  const P = pintarPredios(G, rng, paleta);
  const chao = pintarChao(G, rng);
  const posteNaDireita = rng() < 0.6;
  const pedestreSpr = spritesPedestre(rng);
  const carros = CORES_CARRO.map((c) => spritesCarro(c));
  const corLed = escolher(rng, ['#7af0c8', '#ff6a5a', '#8ad0ff']);

  // planos: o de tras e o do meio deslizam devagar em relacao a frente (parallax leve).
  // Cada plano tampa os furos do de tras, entao as janelas do meio sao refuradas depois dele, e
  // a area dos predios da frente e' limpa antes de desenha-los (os furos deles continuam furos).
  const fiosCanvas = novoCanvas(W, G.chaoY);
  pintarFios(fiosCanvas.getContext('2d'), G, P.fios);
  const retFrente = P.predios.map((b) => ({ x: b.x0, y: b.topo, w: b.x1 - b.x0, h: G.chaoY - b.topo }));
  const desloc = { longe: 0, meio: 0, frente: 0 };
  function comporPredios(ctx, dL, dM) {
    ctx.drawImage(P.longe.canvas, dL - MARGEM, 0);
    ctx.drawImage(P.meio.canvas, dM - MARGEM, 0);
    for (const j of P.meio.janelas) ctx.clearRect(j.x + dM - MARGEM, j.y, j.w, j.h);
    for (const r of retFrente) ctx.clearRect(r.x, r.y, r.w, r.h);
    ctx.drawImage(P.frente, 0, 0);
    ctx.drawImage(fiosCanvas, 0, 0);
  }
  // copia parada (para o reflexo)
  const predios = novoCanvas(W, G.chaoY);
  comporPredios(predios.getContext('2d'), 0, 0);
  // janelas da frente tampadas por placa de letreiro saem da lista
  const alfaFrente = P.frente.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, G.chaoY).data;
  const janelasFrente = P.registros.janelas.filter((j) => j.x >= 0 && j.x < W && alfaFrente[(j.y * W + j.x) * 4 + 3] === 0);
  const janelas = [
    ...P.longe.janelas.map((j) => ({ ...j, camada: 'longe', cx: j.x, x: j.x - MARGEM, pintado: -1 })),
    ...P.meio.janelas.map((j) => ({ ...j, camada: 'meio', cx: j.x, x: j.x - MARGEM, pintado: -1 })),
    ...janelasFrente.map((j) => ({ ...j, camada: 'frente', cx: j.x, pintado: -1 })),
  ];
  const vitrines = P.registros.vitrines.filter((v) => v.x + v.w > 0 && v.x < W).map((v) => ({ ...v, ...pintarInterior(v, rng) }));
  const letreiros = P.registros.letreiros;
  const relogioLed = P.registros.relogio;
  const goteiras = P.registros.goteiras.filter((g) => g.x >= 0 && g.x < W).map((g) => ({ ...g, espera: Math.random() * g.ritmo, gota: null }));

  // poste na calcada de ca'
  const topoPoste = Math.round(H * 0.27);
  const poste = spritePoste(H - topoPoste, posteNaDireita ? -1 : 1);
  // o poste fica num lugar em que nao passe na frente de letreiro nem da placa de LED
  const placas = [...letreiros, ...(relogioLed ? [relogioLed] : [])].map((p) => ({ x0: p.x - 3, x1: p.x + p.w + 3, y0: p.y - 3, y1: p.y + p.h + 3 }));
  const posteLivre = (x) => {
    const w = poste.canvas.width;
    return !placas.some((p) => x + w > p.x0 && x < p.x1 && H > p.y0 && topoPoste < p.y1);
  };
  // do lugar preferido do dia para fora: o primeiro trecho livre na largura toda
  const preferido = posteNaDireita ? Math.round(W * 0.86) : Math.round(W * 0.03);
  const candidatos = [];
  for (let x = -4; x <= W - 8; x++) candidatos.push(x);
  candidatos.sort((a, b) => Math.abs(a - preferido) - Math.abs(b - preferido));
  const posteX = candidatos.find(posteLivre) ?? preferido;
  const lampada = { x: posteX + poste.lampada.x, y: topoPoste + poste.lampada.y };

  // ---- brilho dos letreiros: tubo aceso e halo pontilhado, pre-renderizados
  for (const s of letreiros) {
    const R = 7;
    const w = s.w + R * 2;
    const h = s.h + R * 2;
    const dist = new Float32Array(w * h).fill(99);
    for (const [x, y] of s.pts) {
      for (let dy = -R; dy <= R; dy++) {
        for (let dx = -R; dx <= R; dx++) {
          const i = (y + R + dy) * w + (x + R + dx);
          const d = Math.hypot(dx, dy);
          if (d < dist[i]) dist[i] = d;
        }
      }
    }
    const halo = novoCanvas(w, h);
    const hctx = halo.getContext('2d');
    const [r, g, b] = hexRgb(s.cor);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const d = dist[y * w + x];
        if (d === 0 || d > R) continue;
        const dentroPlaca = x >= R - 2 && x < R + s.w + 2 && y >= R - 2 && y < R + s.h + 2;
        if (dentroPlaca) {
          if (d > 1.01) continue;
          hctx.fillStyle = `rgba(${r},${g},${b},0.3)`;
          hctx.fillRect(x, y, 1, 1);
          continue;
        }
        const v = 0.6 * (1 - (d - 1) / (R - 1)) ** 1.3;
        if (v > limiar(x + s.x, y + s.y)) {
          hctx.fillStyle = `rgba(${r},${g},${b},${d < 3.5 ? 0.3 : 0.2})`;
          hctx.fillRect(x, y, 1, 1);
        }
      }
    }
    const tubo = novoCanvas(s.w, s.h);
    const tctx = tubo.getContext('2d');
    tctx.fillStyle = clarear(s.cor, 0.35);
    for (const [x, y] of s.pts) tctx.fillRect(x, y, 1, 1);
    s.halo = halo;
    s.tubo = tubo;
    s.R = R;
    s.brilho = 1;
    s.fase = Math.random() * 6;
    s.esperaTremor = entre(Math.random, 5, 14);
    s.tremor = 0;
  }

  // ---- teto de nuvens carregadas (periodico na horizontal, rola devagar)
  const nuvemW = 256;
  const nuvemH = Math.max(20, Math.round(G.chaoY * 0.62));
  const formaNuvem = fbm(rng, 4);
  const manchaNuvem = fbm(rng, 3);
  const niveisNuvem = new Int8Array(nuvemW * nuvemH);
  for (let x = 0; x < nuvemW; x++) {
    const u = (x / nuvemW) * 64;
    const base = Math.round(nuvemH * (0.42 + 0.5 * formaNuvem(u * 0.25)));
    for (let y = 0; y < Math.min(nuvemH, base); y++) {
      let n = y >= base - 2 ? 1 : 2;
      if (n === 2 && manchaNuvem(u * 0.5 + y * 0.09) > 0.55 + (limiar(x, y) - 0.5) * 0.12) n = 3;
      niveisNuvem[y * nuvemW + x] = n;
    }
  }
  const nuvemCanvas = novoCanvas(nuvemW, nuvemH);
  let nuvemHora = -99;
  function garantirNuvem() {
    const e = ceu.estado;
    if (Math.abs(e.hora - nuvemHora) < 1 / 60) return;
    nuvemHora = e.hora;
    const c2 = misturar(misturar(e.meio, e.nuvem, 0.5), '#5e6476', 0.45);
    const cores = [null, misturar(c2, e.horiz, 0.35), c2, escurecer(c2, 0.14)].map((c) => (c ? hexRgb(c) : null));
    const nctx = nuvemCanvas.getContext('2d');
    const img = nctx.createImageData(nuvemW, nuvemH);
    for (let i = 0; i < niveisNuvem.length; i++) {
      const n = niveisNuvem[i];
      if (!n) continue;
      img.data.set([...cores[n], 255], i * 4);
    }
    nctx.putImageData(img, 0, 0);
  }

  // ---- cone de luz do poste: canvas por forca (cache)
  const coneCache = new Map();
  const coneTopo = lampada.y + 1;
  const coneFundo = H;
  const meiaLargura = (y) => 1.5 + (y - coneTopo) * 0.38;
  const noCone = (x, y) => y > coneTopo && y < coneFundo && Math.abs(x - lampada.x) < meiaLargura(y);
  function coneCanvas(forca) {
    const chave = Math.round(forca * 20);
    if (coneCache.has(chave)) return coneCache.get(chave);
    const f = chave / 20;
    const c = novoCanvas(W, H);
    const ctx = c.getContext('2d');
    for (let y = coneTopo; y < coneFundo; y++) {
      const hw = meiaLargura(y);
      const kv = (y - coneTopo) / (coneFundo - coneTopo);
      for (let x = Math.floor(lampada.x - hw); x <= Math.ceil(lampada.x + hw); x++) {
        const kx = Math.abs(x - lampada.x) / hw;
        if (kx > 1) continue;
        const v = (1 - kx) ** 1.2 * (1 - kv) ** 1.5 * f * 0.42;
        if (v > limiar(x, y)) {
          ctx.fillStyle = 'rgba(255,210,150,0.16)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    // poca de luz na calcada de ca'
    const py = Math.round((G.calcadaPerto.y0 + H) / 2) + 1;
    for (let y = G.rua.y1 - 2; y < H; y++) {
      for (let x = lampada.x - 26; x <= lampada.x + 26; x++) {
        const d = Math.hypot((x - lampada.x) / 24, (y - py) / 7);
        if (d >= 1) continue;
        if ((1 - d) * 0.9 * f > limiar(x, y)) {
          ctx.fillStyle = d < 0.5 ? 'rgba(255,214,150,0.2)' : 'rgba(255,196,130,0.13)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    coneCache.set(chave, c);
    return c;
  }

  // ---- reflexo: copia tingida dos predios (refeita quando a tinta muda)
  const prediosTingidos = novoCanvas(W, G.chaoY);
  const ptctx = prediosTingidos.getContext('2d');
  let tintaTingida = null;
  function garantirTingidos(tinta) {
    if (tinta === tintaTingida) return;
    tintaTingida = tinta;
    ptctx.globalCompositeOperation = 'copy';
    ptctx.drawImage(predios, 0, 0);
    ptctx.globalCompositeOperation = 'multiply';
    ptctx.fillStyle = tinta;
    ptctx.fillRect(0, 0, W, G.chaoY);
    ptctx.globalCompositeOperation = 'destination-in';
    ptctx.drawImage(predios, 0, 0);
    ptctx.globalCompositeOperation = 'source-over';
  }

  // ---- chuva, respingos, ondinhas e goteiras
  const aleatorio = Math.random;
  // chuva de longe: textura de riscos curtos que rola na diagonal (poucos drawImage por quadro)
  const gotasLonge = Array.from({ length: Math.round((W * H) / 300 * chuva.longe) }, () => ({ x: inteiro(aleatorio, 0, W - 1), y: inteiro(aleatorio, 0, H - 1) }));
  const chuvaLongeCanvas = novoCanvas(W, H);
  let corChuvaLonge = null;
  function garantirChuvaLonge(cor) {
    if (cor === corChuvaLonge) return;
    corChuvaLonge = cor;
    const c = chuvaLongeCanvas.getContext('2d');
    c.clearRect(0, 0, W, H);
    c.fillStyle = cor;
    for (const g of gotasLonge) c.fillRect(g.x, g.y, 1, 2);
  }
  const gotasPerto = Array.from({ length: Math.round((W * H) / 650 * chuva.perto) }, () => ({ x: entre(aleatorio, -30, W), y: entre(aleatorio, 0, H), vel: entre(aleatorio, 150, 190) }));
  const respingos = [];
  const ondinhas = [];

  // ---- gente e carros
  let carrosNaRua = [];
  let esperaCarro = entre(aleatorio, 2, 6);
  let pedestres = [];
  let esperaPedestre = entre(aleatorio, 1, 5);
  const pistas = [
    { y: G.rua.y0 + 9, dir: -1 },
    { y: G.rua.y1 - 1, dir: 1 },
  ];

  let t = 0;
  let alerta = false;
  let alertaT = 0;
  let tintaAtual = '#ffffff';
  let intensidadeNeon = 1;
  let forcaPoste = 0;

  // ---- atualizacao
  function atualizarChuva(dt) {
    for (const g of gotasPerto) {
      g.y += g.vel * dt;
      g.x += g.vel * 0.24 * dt;
      if (g.y > H) {
        g.y -= H + 8;
        g.x = entre(aleatorio, -30, W);
      }
    }
    // respingos no chao e ondinhas nas pocas
    const taxa = 10 * chuva.perto;
    if (aleatorio() < taxa * dt) {
      const naLonge = aleatorio() < 0.25;
      const y = naLonge ? inteiro(aleatorio, G.calcadaLonge.y0 + 1, G.calcadaLonge.y1 - 1) : inteiro(aleatorio, G.rua.y0 + 1, H - 1);
      respingos.push({ x: inteiro(aleatorio, 0, W - 1), y, vida: 0 });
    }
    if (chao.pocas.length && aleatorio() < 3.5 * chuva.perto * dt) {
      const p = chao.pocas[Math.floor(aleatorio() * chao.pocas.length)];
      const a = aleatorio() * Math.PI * 2;
      const r = Math.sqrt(aleatorio()) * 0.7;
      ondinhas.push({ x: Math.round(p.cx + Math.cos(a) * p.rx * r), y: Math.round(p.cy + Math.sin(a) * p.ry * r), vida: 0 });
    }
    for (const r of respingos) r.vida += dt;
    for (const o of ondinhas) o.vida += dt;
    for (let i = respingos.length - 1; i >= 0; i--) if (respingos[i].vida > 0.24) respingos.splice(i, 1);
    for (let i = ondinhas.length - 1; i >= 0; i--) if (ondinhas[i].vida > 0.8) ondinhas.splice(i, 1);
    for (const g of goteiras) {
      if (g.gota) {
        g.gota.v += 160 * dt;
        g.gota.y += g.gota.v * dt;
        if (g.gota.y >= G.calcadaLonge.y0 + 1) {
          respingos.push({ x: g.x, y: G.calcadaLonge.y0 + 2, vida: 0 });
          g.gota = null;
        }
      } else {
        g.espera -= dt;
        if (g.espera <= 0) {
          g.espera = g.ritmo * entre(aleatorio, 0.7, 1.3);
          g.gota = { y: g.y, v: 0 };
        }
      }
    }
  }

  function atualizarJanelas(dt) {
    const noite = ceu.estado.noite;
    const limite = 0.08 + 0.85 * noite;
    for (const j of janelas) {
      const alvo = j.aceso && limite > j.lim ? 1 : 0;
      j.brilho += Math.sign(alvo - j.brilho) * Math.min(Math.abs(alvo - j.brilho), dt * 0.6);
    }
    // de tempos em tempos alguem acende ou apaga uma luz
    if (aleatorio() < dt * 0.4 && janelas.length) {
      const j = janelas[Math.floor(aleatorio() * janelas.length)];
      j.aceso = !j.aceso;
    }
  }

  function atualizarLetreiros(dt) {
    for (const s of letreiros) {
      if (s.tremula) {
        if (s.tremor > 0) {
          s.tremor -= dt;
          // tremidinha suave: cai a meia forca em pulsos curtos, nunca apaga de vez
          s.brilho = Math.sin(s.tremor * 47) > 0.2 ? 0.5 : 1;
          if (s.tremor <= 0) s.brilho = 1;
        } else {
          s.esperaTremor -= dt;
          if (s.esperaTremor <= 0) {
            s.tremor = entre(aleatorio, 0.35, 0.8);
            s.esperaTremor = entre(aleatorio, 7, 18);
          }
        }
      } else {
        s.brilho = 0.88 + 0.12 * Math.sin(t * 1.1 + s.fase);
      }
    }
  }

  function atualizarTransito(dt) {
    esperaCarro -= dt;
    if (esperaCarro <= 0) {
      esperaCarro = entre(aleatorio, 5, 16);
      const pista = pistas[aleatorio() < 0.5 ? 0 : 1];
      if (!carrosNaRua.some((c) => c.pista === pista && (pista.dir === 1 ? c.x < 40 : c.x > W - 40))) {
        const spr = carros[Math.floor(aleatorio() * carros.length)];
        const img = spr[pista.dir];
        carrosNaRua.push({ spr, pista, x: pista.dir === 1 ? -img.width - 30 : W + 30, vel: entre(aleatorio, 34, 52), spray: [] });
      }
    }
    for (const c of carrosNaRua) {
      c.x += c.pista.dir * c.vel * dt;
      // spray das rodas
      if (aleatorio() < dt * 30) {
        const img = c.spr[c.pista.dir];
        const roda = c.pista.dir === 1 ? c.x + 5 : c.x + img.width - 6;
        c.spray.push({ x: roda, y: c.pista.y - 1, vx: -c.pista.dir * entre(aleatorio, 6, 16), vy: -entre(aleatorio, 8, 20), vida: 0 });
      }
      for (const p of c.spray) {
        p.vida += dt;
        p.vy += 80 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      c.spray = c.spray.filter((p) => p.vida < 0.4);
    }
    carrosNaRua = carrosNaRua.filter((c) => c.x > -80 && c.x < W + 80);

    esperaPedestre -= dt;
    if (esperaPedestre <= 0) {
      esperaPedestre = entre(aleatorio, 14, 34);
      const dir = aleatorio() < 0.5 ? 1 : -1;
      pedestres.push({ dir, x: dir === 1 ? -12 : W + 12, vel: entre(aleatorio, 6.5, 9), t: 0 });
    }
    for (const p of pedestres) {
      p.x += p.dir * p.vel * dt;
      p.t += dt;
    }
    pedestres = pedestres.filter((p) => p.x > -20 && p.x < W + 20);
  }

  // ---- fundo: ceu, janelas, vitrines e o reflexo sob o chao molhado
  let apagadaAtual = '#202430';
  function corApagada(e) {
    return multiplicar(misturar('#2a3044', '#8e9cb4', 0.4 * e.luz), tintaAtual);
  }

  // janelas: um canvas por plano; por quadro so' e' repintada a janela que mudou de brilho
  const planosJanela = {
    longe: novoCanvas(W + MARGEM * 2, G.chaoY),
    meio: novoCanvas(W + MARGEM * 2, G.chaoY),
    frente: novoCanvas(W, G.chaoY),
  };
  const ctxPlano = Object.fromEntries(Object.entries(planosJanela).map(([k, c]) => [k, c.getContext('2d')]));
  let apagadaPintada = null;

  function pintarJanela(j, e) {
    const ctx = ctxPlano[j.camada];
    const x = j.cx;
    const b = j.brilho;
    const apagada = apagadaAtual;
    let cor = b <= 0.01 ? apagada : misturar(apagada, j.cor, b);
    if (j.tv && b > 0.5) cor = misturar(cor, '#9ac0ff', 0.55 + 0.1 * Math.sin(t * 5 + j.lim * 20));
    ctx.clearRect(x, j.y, j.w, j.h);
    ctx.fillStyle = cor;
    ctx.fillRect(x, j.y, j.w, j.h);
    j.pintado = b;
    if (j.longe || j.h < 4 || j.camada !== 'frente') return;
    // reflexo de ceu no vidro apagado, cortina e silhuetas nas acesas
    if (b < 0.5) {
      ctx.fillStyle = rgba('#c8d4e8', 0.12 + 0.12 * e.luz);
      ctx.fillRect(x, j.y, 1, 2);
    }
    if (j.cortina) {
      ctx.fillStyle = misturar(apagada, j.cortina, 0.35 + 0.45 * b);
      ctx.fillRect(x, j.y, j.w, 2);
      ctx.fillRect(x, j.y + 2, 1, j.h - 2);
    }
    if (j.silhueta && b > 0.5) {
      ctx.fillStyle = '#2a2632';
      if (j.silhueta === 'planta') {
        ctx.fillRect(x + 1, j.y + j.h - 2, 2, 2);
        ctx.fillStyle = '#3a5a3a';
        ctx.fillRect(x + 1, j.y + j.h - 4, 1, 2);
        ctx.fillRect(x + 2, j.y + j.h - 3, 1, 1);
      } else if (j.silhueta === 'gato') {
        ctx.fillRect(x + 1, j.y + j.h - 2, 3, 2);
        ctx.fillRect(x + 1, j.y + j.h - 3, 1, 1);
        ctx.fillRect(x + 3, j.y + j.h - 3, 1, 1);
      } else {
        ctx.fillRect(x + 1, j.y + 2, 2, 4);
        ctx.fillRect(x + 1, j.y + 1, 2, 1);
      }
    }
  }

  function desenharJanelas(ctx) {
    const e = ceu.estado;
    const tudo = apagadaAtual !== apagadaPintada;
    apagadaPintada = apagadaAtual;
    for (const j of janelas) {
      const mudou = j.brilho !== j.pintado && (Math.abs(j.brilho - j.pintado) > 0.02 || j.brilho === 0 || j.brilho === 1);
      if (tudo || mudou || (j.tv && j.brilho > 0.5)) pintarJanela(j, e);
    }
    ctx.drawImage(planosJanela.longe, desloc.longe - MARGEM, 0);
    ctx.drawImage(planosJanela.meio, desloc.meio - MARGEM, 0);
    ctx.drawImage(planosJanela.frente, 0, 0);
  }

  // vitrines: interior + vidro + reflexo diagonal montados num canvas, refeito quando a luz muda
  let chaveVitrines = null;
  function garantirVitrines(e) {
    const chave = `${tintaAtual}|${Math.round(e.luz * 40)}`;
    if (chave === chaveVitrines) return;
    chaveVitrines = chave;
    const vidro = multiplicar('#7a869c', tintaAtual);
    for (const v of vitrines) {
      if (!v.pronta) v.pronta = novoCanvas(v.w, v.h);
      const c = v.pronta.getContext('2d');
      c.clearRect(0, 0, v.w, v.h);
      c.drawImage(v.canvas, 0, 0);
      // de dia o vidro reflete o ceu fechado e a loja aparece menos
      c.fillStyle = rgba(vidro, 0.15 + 0.45 * e.luz);
      c.fillRect(0, 0, v.w, v.h);
      c.fillStyle = rgba('#e8eef8', 0.08 + 0.12 * e.luz);
      for (let k = 0; k < v.w + v.h; k += 9) {
        for (let i = 0; i < v.h; i++) {
          const x = k - i;
          if (x >= 0 && x < v.w) c.fillRect(x, i, 1, 1);
        }
      }
      v.corPorta = misturar(apagadaAtual, v.luz, 0.35 + 0.5 * e.noite);
    }
  }

  function desenharVitrines(ctx) {
    garantirVitrines(ceu.estado);
    for (const v of vitrines) {
      ctx.drawImage(v.pronta, v.x, v.y);
      const p = v.porta;
      ctx.fillStyle = v.corPorta;
      ctx.fillRect(p.x, p.y, p.w, p.h - 1);
      ctx.fillStyle = 'rgba(26,24,32,0.6)';
      ctx.fillRect(p.x + Math.floor(p.w / 2), p.y, 1, p.h - 1);
    }
  }

  // retangulos de quem esta' na rua: o risco de luz do chao passa por tras deles
  let ocupados = [];
  const ocupado = (x, y) => ocupados.some((o) => x >= o.x0 && x < o.x1 && y >= o.y0 && y < o.y1);

  function faixaDeLuz(ctx, x0, x1, y0, comprimento, cor, forca, fase) {
    if (forca <= 0.02) return;
    const [r, g, b] = hexRgb(cor);
    const par = Math.round(fase * 7) & 1;
    for (let y = Math.max(y0, G.chaoY + 1); y < Math.min(H, y0 + comprimento); y++) {
      if (y === G.rua.y1 || y === G.rua.y1 + 1 || y === G.calcadaLonge.y1) continue;
      if ((y & 1) !== par) continue;
      const k = (y - y0) / comprimento;
      const a = forca * (1 - k) ** 1.2;
      if (a < 0.05) continue;
      const onda = Math.round(Math.sin(y * 1.3 + t * 2.2 + fase) * (0.5 + k * 1.6));
      const aperto = Math.floor((x1 - x0) * k * 0.3);
      ctx.fillStyle = `rgba(${r},${g},${b},${Math.min(0.85, 0.6 * a)})`;
      // trechos continuos: um fillRect por trecho (ocupado por carro/gente, ou quebrado longe da fonte, corta)
      const xa = x0 + onda + aperto;
      const xb = x1 + onda - aperto;
      let inicio = -1;
      for (let x = xa; x <= xb + 1; x++) {
        const ok = x <= xb && !ocupado(x, y) && !(k > 0.3 && limiar(x, y * 5) < (k - 0.3) * 1.2);
        if (ok && inicio < 0) inicio = x;
        else if (!ok && inicio >= 0) {
          ctx.fillRect(inicio, y, x - inicio, 1);
          inicio = -1;
        }
      }
    }
  }

  function desenharRiscos(ctx) {
    const noite = ceu.estado.noite;
    ocupados = carrosNaRua.map((c) => {
      const img = c.spr[c.pista.dir];
      return { x0: Math.round(c.x), x1: Math.round(c.x) + img.width, y0: c.pista.y - img.height + 1, y1: c.pista.y + 1 };
    });
    for (const p of pedestres) ocupados.push({ x0: Math.round(p.x) - 6, x1: Math.round(p.x) + 6, y0: G.calcadaLonge.y0 - 14, y1: G.calcadaLonge.y0 + 4 });
    ocupados.push({ x0: posteX, x1: posteX + poste.canvas.width, y0: topoPoste, y1: H });
    ctx.globalCompositeOperation = 'lighter';
    for (const s of letreiros) {
      const base = s.y + s.h;
      const y0 = G.chaoY + Math.round((G.chaoY - base) / 1.25);
      faixaDeLuz(ctx, s.x + 1, s.x + s.w - 2, y0, Math.round(s.h / 1.25) + 10, s.cor, intensidadeNeon * s.brilho * 0.8, s.fase);
    }
    for (const v of vitrines) {
      faixaDeLuz(ctx, v.x + 2, v.x + v.w - 3, G.chaoY + 1, 14, v.luz, 0.15 + 0.4 * noite, v.x);
    }
    for (const j of janelas) {
      if (j.camada !== 'frente' || j.brilho < 0.6 || j.y < G.chaoY - 50) continue;
      faixaDeLuz(ctx, j.x, j.x + j.w - 1, G.chaoY + Math.round((G.chaoY - j.y - j.h) / 1.25), 5, j.cor, 0.3 * j.brilho, j.x);
    }
    if (forcaPoste > 0.02) faixaDeLuz(ctx, lampada.x - 1, lampada.x + 1, G.chaoY + Math.round((G.chaoY - lampada.y) / 1.25) - 6, 22, '#ffd8a0', forcaPoste * 0.8, 1.7);
    for (const c of carrosNaRua) {
      const img = c.spr[c.pista.dir];
      const xf = c.pista.dir === 1 ? Math.round(c.x) + img.width - 2 : Math.round(c.x) + 1;
      const xt = c.pista.dir === 1 ? Math.round(c.x) : Math.round(c.x) + img.width - 1;
      faixaDeLuz(ctx, xf, xf + 1, c.pista.y + 1, 12, '#fff0c8', 0.9, 0);
      faixaDeLuz(ctx, xt, xt, c.pista.y + 1, 8, '#ff3a3a', 0.8, 0);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // reflexo dos predios no chao: 12 fases da ondulacao, refeitas quando a tinta (a hora) muda
  const FASES_REFLEXO = 12;
  const altReflexo = H - G.chaoY;
  const reflexos = Array.from({ length: FASES_REFLEXO }, () => ({ canvas: novoCanvas(W, altReflexo), tinta: null }));
  function reflexoDaFase(f) {
    const r = reflexos[f];
    if (r.tinta === tintaAtual) return r.canvas;
    r.tinta = tintaAtual;
    garantirTingidos(tintaAtual);
    const c = r.canvas.getContext('2d');
    const fase = (f / FASES_REFLEXO) * Math.PI * 2;
    c.clearRect(0, 0, W, altReflexo);
    for (let ly = 0; ly < altReflexo; ly++) {
      const src = Math.max(0, G.chaoY - 1 - Math.floor(ly * 1.25));
      const onda = Math.round(Math.sin(ly * 1.1 + fase) * (0.4 + ly * 0.03));
      c.drawImage(ceu.canvas, 0, src, W, 1, onda, ly, W, 1);
      c.drawImage(prediosTingidos, 0, src, W, 1, onda, ly, W, 1);
    }
    c.fillStyle = 'rgba(10,12,22,0.4)';
    c.fillRect(0, 0, W, altReflexo);
    return r.canvas;
  }

  function desenharReflexo(ctx) {
    const f = Math.floor(((t * 2.2) / (Math.PI * 2)) * FASES_REFLEXO) % FASES_REFLEXO;
    ctx.drawImage(reflexoDaFase(f), 0, G.chaoY);
    // pedestres refletidos (fraquinhos)
    ctx.globalAlpha = 0.3;
    for (const p of pedestres) {
      const img = pedestreSpr[p.dir][Math.floor(p.t / 0.18) % 4];
      const x = Math.round(p.x - img.width / 2);
      const yb = G.calcadaLonge.y0 + 3;
      ctx.save();
      ctx.translate(0, 2 * yb + 1);
      ctx.scale(1, -1);
      ctx.drawImage(img, x, yb - img.height);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // ---- mundo: predios, chao molhado, gente, carros e o poste na frente
  const composto = novoCanvas(W, G.chaoY);
  const compostoCtx = composto.getContext('2d');
  let chaveComposto = null;
  function desenharMundo(ctx) {
    const chave = `${desloc.longe}|${desloc.meio}`;
    if (chave !== chaveComposto) {
      chaveComposto = chave;
      compostoCtx.clearRect(0, 0, W, G.chaoY);
      comporPredios(compostoCtx, desloc.longe, desloc.meio);
    }
    ctx.drawImage(composto, 0, 0);
    ctx.drawImage(chao.canvas, 0, 0);
    for (const p of pedestres) {
      const img = pedestreSpr[p.dir][Math.floor(p.t / 0.18) % 4];
      ctx.drawImage(img, Math.round(p.x - img.width / 2), G.calcadaLonge.y0 + 3 - img.height);
    }
    // faixa de la' primeiro, a de ca' passa na frente
    for (const c of carrosNaRua.slice().sort((a, b) => a.pista.y - b.pista.y)) {
      const img = c.spr[c.pista.dir];
      ctx.drawImage(img, Math.round(c.x), c.pista.y - img.height + 1);
    }
    ctx.drawImage(poste.canvas, posteX, topoPoste);
  }

  // ---- luzes (depois do tingimento)
  function desenharLetreiros(ctx) {
    const glow = 0.2 + 0.8 * intensidadeNeon;
    for (const s of letreiros) {
      const k = s.brilho;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, glow * k * (0.25 + 0.75 * ceu.estado.noite + 0.1));
      ctx.drawImage(s.halo, s.x - s.R, s.y - s.R);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.55 + 0.45 * k;
      ctx.drawImage(s.tubo, s.x, s.y);
    }
    ctx.globalAlpha = 1;
  }

  function desenharRelogioLed(ctx) {
    if (!relogioLed) return;
    const r = relogioLed;
    let texto;
    let cor;
    if (alerta) {
      texto = '5 min';
      cor = '#ffb040';
    } else {
      const d = relogio();
      texto = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      cor = corLed;
    }
    const tw = larguraTexto(texto);
    let x = r.x + Math.round((r.w - tw) / 2);
    // no alerta o texto entra rolando da direita uma vez, depois fica parado
    if (alerta && alertaT < 0.8) x += Math.round((1 - suave(alertaT / 0.8)) * (r.w + 2));
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();
    escrever(ctx, texto, x, r.y + 1, cor);
    ctx.restore();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba(cor, 0.1 + 0.1 * ceu.estado.noite);
    ctx.fillRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2);
    ctx.globalCompositeOperation = 'source-over';
  }

  function desenharFarois(ctx) {
    ctx.globalCompositeOperation = 'lighter';
    for (const c of carrosNaRua) {
      const img = c.spr[c.pista.dir];
      const dir = c.pista.dir;
      const x0 = Math.round(c.x);
      const yF = c.pista.y - 4;
      const xF = dir === 1 ? x0 + img.width : x0 - 1;
      // facho do farol: cone baixo e ralo, mais visivel a noite
      const forcaFacho = 0.35 + 0.65 * ceu.estado.noite;
      ctx.fillStyle = 'rgba(255,240,200,0.16)';
      for (let k = 1; k < 30; k++) {
        const abre = 0.6 + k * 0.13;
        const a = (1 - k / 30) ** 1.3 * forcaFacho * 0.75;
        for (let dy = -Math.floor(abre); dy <= Math.ceil(abre * 0.5); dy++) {
          const x = xF + dir * k;
          const y = yF + dy + Math.round(k * 0.06);
          if (a * (1 - Math.abs(dy) / (abre + 1)) <= limiar(x, y)) continue;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      ctx.fillStyle = 'rgba(255,250,230,0.9)';
      ctx.fillRect(dir === 1 ? x0 + img.width - 1 : x0, yF - 1, 1, 2);
      // lanterna traseira
      const xT = dir === 1 ? x0 : x0 + img.width - 1;
      ctx.fillStyle = 'rgba(255,60,60,0.75)';
      ctx.fillRect(xT, yF - 1, 1, 2);
      ctx.fillStyle = 'rgba(255,60,60,0.25)';
      ctx.fillRect(xT - dir * 2, yF - 2, 2, 4);
      // spray
      ctx.fillStyle = 'rgba(200,210,230,0.35)';
      for (const p of c.spray) ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function desenharChuva(ctx) {
    const e = ceu.estado;
    const corChuva = misturar('#9aaccc', '#e4ecf6', e.luz);
    const [r, g, b] = hexRgb(corChuva);
    const quente = forcaPoste > 0.05;
    garantirChuvaLonge(`rgba(${r},${g},${b},${(0.22 + 0.1 * e.luz).toFixed(2)})`);
    const ox = Math.floor(t * 19) % W;
    const oy = Math.floor(t * 95) % H;
    for (const dx of [ox - W, ox]) for (const dy of [oy - H, oy]) ctx.drawImage(chuvaLongeCanvas, dx, dy);
    for (const d of gotasPerto) {
      const x = Math.round(d.x);
      const y = Math.round(d.y);
      const naLuz = quente && noCone(x, y);
      ctx.fillStyle = naLuz ? `rgba(255,226,170,${0.4 + 0.45 * forcaPoste})` : `rgba(${r},${g},${b},${0.36 + 0.12 * e.luz})`;
      ctx.fillRect(x, y, 1, 2);
      ctx.fillRect(x + 1, y + 2, 1, 2);
    }
    // gotas pingando dos toldos e dos ar-condicionados
    ctx.fillStyle = `rgba(${r},${g},${b},0.6)`;
    for (const gt of goteiras) if (gt.gota) ctx.fillRect(gt.x, Math.round(gt.gota.y), 1, 2);
    // respingos: um pontinho e depois dois saltando
    ctx.fillStyle = `rgba(${r},${g},${b},0.55)`;
    for (const s of respingos) {
      if (s.vida < 0.08) ctx.fillRect(s.x, s.y, 1, 1);
      else {
        ctx.fillRect(s.x - 1, s.y - 1, 1, 1);
        ctx.fillRect(s.x + 1, s.y - 1, 1, 1);
      }
    }
    // ondinhas nas pocas
    for (const o of ondinhas) {
      const k = o.vida / 0.8;
      const rr = 1 + k * 4;
      ctx.fillStyle = `rgba(${r},${g},${b},${0.45 * (1 - k)})`;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        ctx.fillRect(Math.round(o.x + Math.cos(a) * rr), Math.round(o.y + Math.sin(a) * rr * 0.35), 1, 1);
      }
    }
  }

  function desenharLuzes(ctx) {
    desenharRiscos(ctx);
    desenharLetreiros(ctx);
    desenharRelogioLed(ctx);
    desenharFarois(ctx);
    if (forcaPoste > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(coneCanvas(forcaPoste), 0, 0);
      ctx.fillStyle = `rgba(255,236,190,${forcaPoste})`;
      ctx.fillRect(lampada.x - 2, lampada.y - 1, 5, 1);
      ctx.globalCompositeOperation = 'source-over';
    }
    desenharChuva(ctx);
  }

  // ---- mini (pilula): letreiro de neon na parede molhada, chuva e o reflexo na poca
  const textoMini = { cor: letreiros[0]?.cor ?? paleta.cores[0] };
  const miniTexto = pontosTexto(escolher(rng, ['BAR', '24H', 'CAFE']), false);
  function desenharMini(ctx, w, h, tm) {
    const e = ceu.estado;
    const tinta = tintaAtual;
    const chaoMini = Math.round(h * 0.68);
    // ceu fechado no alto, parede de tijolo, uma janela acesa
    ctx.fillStyle = misturar(e.topo, '#8a90a4', 0.65);
    ctx.fillRect(0, 0, w, 4);
    ctx.fillStyle = multiplicar('#8c5646', tinta);
    ctx.fillRect(0, 4, w, chaoMini - 4);
    ctx.fillStyle = multiplicar('#5e382e', tinta);
    for (let y = 6; y < chaoMini; y += 3) ctx.fillRect(0, y, w, 1);
    const acesa = e.noite > 0.3 || Math.sin(tm * 0.2) > 0.6;
    ctx.fillStyle = acesa ? '#ffd890' : multiplicar('#2a3044', tinta);
    ctx.fillRect(3, 6, 4, 5);
    // letreiro
    const cor = textoMini.cor;
    const tx = Math.round((w - miniTexto.w) / 2);
    const ty = Math.round(chaoMini * 0.55);
    const pisca = 0.9 + 0.1 * Math.sin(tm * 1.2);
    ctx.fillStyle = '#1e1c26';
    ctx.fillRect(tx - 2, ty - 2, miniTexto.w + 4, 9);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba(cor, 0.22 * pisca);
    ctx.fillRect(tx - 3, ty - 3, miniTexto.w + 6, 11);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = clarear(cor, 0.5);
    for (const [x, y] of miniTexto.pts) ctx.fillRect(tx + x, ty + y, 1, 1);
    // chao molhado com o reflexo tremendo
    ctx.fillStyle = multiplicar('#2c2c38', tinta);
    ctx.fillRect(0, chaoMini, w, h - chaoMini);
    ctx.fillStyle = multiplicar('#8a8898', tinta);
    ctx.fillRect(0, chaoMini, w, 1);
    ctx.fillStyle = rgba(cor, 0.5);
    for (const [x, y] of miniTexto.pts) {
      const ry = chaoMini + 2 + (4 - y);
      const onda = Math.round(Math.sin(ry * 1.3 + tm * 3));
      if (ry < h) ctx.fillRect(tx + x + onda, ry, 1, 1);
    }
    // chuva
    ctx.fillStyle = rgba(misturar('#9aaccc', '#e4ecf6', e.luz), 0.6);
    for (let i = 0; i < 12; i++) {
      const x = Math.round((i * 7.7 + tm * 10) % (w + 8)) - 4;
      const y = Math.round((i * 13.3 + tm * 42) % (h + 6)) - 4;
      ctx.fillRect(x, y, 1, 2);
      ctx.fillRect(x + 1, y + 2, 1, 1);
    }
  }

  return {
    nome: 'Cidade na chuva',
    atualizar(dt) {
      t += dt;
      ceu.atualizar(dt, horaDecimal(relogio()));
      const e = ceu.estado;
      tintaAtual = misturar(e.tinta, '#a4acbe', 0.32);
      apagadaAtual = corApagada(e);
      intensidadeNeon = 0.3 + 0.7 * suave((e.noite - 0.05) / 0.6);
      forcaPoste = suave((e.noite - 0.2) / 0.45);
      const ciclo = Math.sin((t * Math.PI * 2) / 160);
      desloc.longe = Math.round(ciclo * 3);
      desloc.meio = Math.round(ciclo * 1.4);
      atualizarChuva(dt);
      atualizarJanelas(dt);
      atualizarLetreiros(dt);
      atualizarTransito(dt);
      if (alerta) alertaT += dt;
    },
    desenharFundo(ctx) {
      const e = ceu.estado;
      ceu.desenhar(ctx, { nuvens: false });
      // ceu de chuva: fechado, com o teto de nuvens rolando devagar
      ctx.fillStyle = rgba(misturar(e.meio, '#7a8094', 0.55), 0.35 + 0.3 * e.luz);
      ctx.fillRect(0, 0, W, G.chaoY);
      garantirNuvem();
      const desl = Math.floor(t * 1.2) % nuvemW;
      for (let x = -desl; x < W; x += nuvemW) ctx.drawImage(nuvemCanvas, x, 0);
      desenharJanelas(ctx);
      desenharVitrines(ctx);
      desenharReflexo(ctx);
    },
    desenharMundo,
    desenharLuzes,
    tinta() {
      return tintaAtual;
    },
    definirAlerta(ativo) {
      if (ativo && !alerta) alertaT = 0;
      alerta = ativo;
    },
    desenharMini,
    legenda() {
      return null;
    },
  };
}
