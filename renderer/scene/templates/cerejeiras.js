// Template CEREJEIRAS: jardim japones. A cerejeira grande solta petalas ao vento, que rodopiam,
// se acumulam no chao e pousam no lago (fazendo um anelzinho na agua). No lago: reflexo do ceu,
// do monte e da arvore, carpas nadando vistas de cima (meio submersas), vitorias-regias; o riacho
// vem do horizonte e passa sob a ponte em arco. Lanterna de pedra acesa a noite, vaga-lumes.
// Variacoes sorteadas por dia: cor das flores, quantidade de carpas, cor da ponte, vento forte
// ou calmo, pagode ao longe.
// Alerta (5 min): um barquinho de papel escrito "5 min" sai do riacho e para no meio do lago.
import { criarCeu, horaDecimal, NASCER, POR } from '../sky.js';
import { limiar, rgba, hexRgb, rgbHex } from '../cor.js';
import { novoCanvas, pintarPixels, sprite } from '../sprites.js';
import { entre, inteiro, escolher, embaralhar } from '../sorteio.js';
import { escrever, larguraTexto } from '../fonte.js';
import {
  FLORES, PONTES, gerarAgua, gerarFundo, gerarChao, gerarArvore, gerarPonte, spriteLanterna,
  JANELA_LANTERNA, gerarBordas, vitoriaRegia, gerarBambu, gerarPeDaLanterna,
} from './cerejeiras-pintura.js';

// achatamento do plano do lago (o lago e' visto de cima, mas em angulo)
const FATOR = 0.55;
const MAX_CHAO = 240;
const MAX_BOIANDO = 50;

const KB = '#fff6ec';
const KR = '#f2582c';
const KP = '#2a2430';
const KO = '#f8922c';
const KG = '#ffd060';
const CARPAS = [
  { corpo: [KB, KR, KR, KB, KR, KR, KB, KB, KB], barb: '#ffe2d6' }, // kohaku
  { corpo: [KB, KR, KB, KB, KB, KB, KB, KB, KB], barb: '#ffffff' }, // tancho
  { corpo: [KG, KG, '#ffe48c', KG, KG, '#f2bc44', KG, KG, '#f2bc44'], barb: '#ffeaa8' }, // ogon
  { corpo: [KP, KR, KB, KP, KR, KP, KB, KR, KP], barb: '#e6d6ce' }, // showa
  { corpo: [KO, KO, '#ffa84c', KO, KO, KO, '#e6782a', KO, KO], barb: '#ffc890' }, // laranja
  { corpo: [KB, KR, KB, KP, KR, KB, KP, KB, KB], barb: '#ffffff' }, // sanke
];

const BARCO = [
  '............a.............',
  '...........aab............',
  '..........aaabb...........',
  '.........aaaabbb..........',
  '........aaaaabbbb.........',
  'hhhhhhhhhhhhhhhhhhhhhhhhhh',
  '.pppppppppppppppppppppppp.',
  '.pppppppppppppppppppppppp.',
  '..pppppppppppppppppppppp..',
  '..pppppppppppppppppppppp..',
  '...pppppppppppppppppppp...',
  '....ssssssssssssssssss....',
];

function spriteBarco() {
  const c = sprite(BARCO, { a: '#fffbf4', b: '#e4dacb', h: '#efe4d4', p: '#fbf6ec', s: '#d8ccb8' }, '#8c7e6e');
  const ctx = c.getContext('2d');
  const texto = '5 min';
  escrever(ctx, texto, Math.round((c.width - larguraTexto(texto)) / 2), 7, '#d4486a');
  return c;
}

// posicao do sol e da lua no arco do ceu (mesma conta do sky.js)
function arcoCeu(W, horizonte, f) {
  const g = Math.max(0, Math.min(1, f));
  return { x: Math.round(W * 0.08 + f * W * 0.84), y: Math.round(horizonte + 3 - Math.sin(Math.PI * g) * (horizonte - 22)) };
}

function astros(W, horizonte, hora) {
  const r = [];
  if (hora >= NASCER - 0.4 && hora <= POR + 0.4) r.push({ sol: true, ...arcoCeu(W, horizonte, (hora - NASCER) / (POR - NASCER)) });
  const dur = 24 - (POR - NASCER);
  let k = hora - POR;
  if (k < 0) k += 24;
  if (k / dur <= 1.05) r.push({ sol: false, ...arcoCeu(W, horizonte, k / dur) });
  return r;
}

const suave = (k) => k * k * (3 - 2 * k);
const REFLEXO = 0.55;

// tinge uma cor como o motor tinge o mundo (multiplica)
function tingir(hex, tinta) {
  const a = hexRgb(hex);
  const b = hexRgb(tinta);
  return rgbHex(a.map((v, i) => (v * b[i]) / 255));
}

export function criar({ W, H, rng, relogio }) {
  const florId = escolher(rng, Object.keys(FLORES));
  const F = FLORES[florId];
  const P = PONTES[rng() < 0.62 ? 'vermelha' : 'madeira'];
  const ventoForte = rng() < 0.4;
  const nCarpas = inteiro(rng, 3, 6);
  const comPagode = rng() < 0.55;

  const horizonte = Math.round(H * 0.45);
  const ceu = criarCeu({ W, H, horizonte, rng, quantasNuvens: inteiro(rng, 2, 4), faixaNuvens: [14, Math.max(16, horizonte - 26)] });
  const A = gerarAgua(W, H, horizonte, rng);
  const fundo = gerarFundo(W, H, horizonte, rng, F, comPagode);

  // a arvore assenta na margem de tras, do lado esquerdo do lago: o lago reflete o tronco
  const ax = Math.round(W * 0.25);
  let ay = Math.round(A.cy);
  for (let y = A.topo; y <= A.base; y++) {
    if (A.agua(ax, y) || A.agua(ax - 2, y) || A.agua(ax + 2, y)) {
      ay = y;
      break;
    }
  }

  // ponte sobre o riacho
  const L = Math.round(W * 0.17) | 1;
  const ponte = gerarPonte(L, P);
  const yAguaPonte = Math.round(horizonte + (A.topo - horizonte) * 0.5);
  const ponteX = Math.round(A.canalX(yAguaPonte) - (L - 1) / 2);
  const ponteY = yAguaPonte + 1 - ponte.alt;

  // caminho de cascalho: sai das cabeceiras da ponte, um lado passa atras da arvore
  const ye = yAguaPonte - 1;
  const caminhos = [
    [{ x: ponteX + 1, y: ye }, { x: ponteX - 14, y: ye + 3 }, { x: ax + 22, y: ay - 14 }, { x: -6, y: ay - 13 }],
    [{ x: ponteX + L - 2, y: ye }, { x: ponteX + L + 12, y: ye + 2 }, { x: W * 0.9, y: ye - 2 }, { x: W + 6, y: ye + 2 }],
  ];
  const chao = gerarChao(W, H, horizonte, rng, A, caminhos, { x: ax + 4, y: ay - 1, rx: W * 0.16, ry: 5 });
  const arv = gerarArvore(W, H, { x: ax, y: ay - 2 }, rng, F);

  // lanterna de pedra no primeiro plano, a esquerda
  const lanterna = spriteLanterna();
  const lanX = Math.round(W * 0.075 - lanterna.width / 2);
  const lanY = H - 2 - lanterna.height;
  const peLanterna = gerarPeDaLanterna(rng);
  const bambu = gerarBambu(W, H, rng, Math.round(A.topo + 2));

  // onde o barquinho do alerta para
  const repouso = { x: Math.round(A.cx + A.rx * 0.28), y: Math.round(A.cy + 3) };

  const evitarBorda = (x, y) => (Math.abs(x - arv.base.x) < 7 && y < A.cy)
    || (Math.abs(x - A.canalX(A.topo)) < A.canalMeia(A.topo) + 4 && y < A.cy);
  const bordas = gerarBordas(W, H, rng, A, evitarBorda);

  // vitorias-regias
  const flores = [['#ffffff', '#ffd0e0'], ['#ffd8e8', '#f48cb4']];
  const vitorias = [];
  const nVit = inteiro(rng, 4, 7);
  for (let tent = 0; tent < 80 && vitorias.length < nVit; tent++) {
    const x = Math.round(entre(rng, A.cx - A.rx * 0.85, A.cx + A.rx * 0.85));
    const y = Math.round(entre(rng, A.topo + 4, A.base - 3));
    if (!A.lago(x - 5, y) || !A.lago(x + 5, y) || !A.lago(x, y - 3) || !A.lago(x, y + 3)) continue;
    if (Math.abs(x - repouso.x) < 17 && Math.abs(y - repouso.y) < 8) continue;
    if (Math.abs(x - A.canalX(A.topo)) < 14 && y < A.cy) continue;
    if (vitorias.some((v) => Math.abs(v.x - x) < 9 && Math.abs(v.y - y) < 5)) continue;
    const w = inteiro(rng, 5, 8);
    const h = Math.max(3, Math.round(w * 0.5));
    const img = vitoriaRegia(w, h, rng, rng() < 0.4 ? escolher(rng, flores) : null);
    vitorias.push({ x, y, img });
  }

  // ------------------------------------------------------------------ agua (canvas por quadro)

  const y0 = horizonte;
  const altAgua = A.base - y0 + 3;
  const aguaCanvas = novoCanvas(W, altAgua);
  const actx = aguaCanvas.getContext('2d');
  const mascaraAgua = pintarPixels(W, altAgua, (x, y) => (A.mascara[(y + y0) * W + x] === 2 ? '#ffffff' : null));
  // beira da agua: sombra do barranco no fundo, agua rasa e clara na beira de ca
  const beira = pintarPixels(W, altAgua, (x, y) => {
    const Y = y + y0;
    if (A.mascara[Y * W + x] !== 2) return null;
    const terra = (dx, dy) => A.tipo(x + dx, Y + dy) === 1;
    if (terra(0, -1) || terra(0, -2)) return '#163848';
    if (terra(0, 1) || terra(-1, 0) || terra(1, 0) || terra(0, 2)) return '#a8dcd4';
    if ((terra(-2, 0) || terra(2, 0) || terra(0, 3)) && limiar(x, y) < 0.5) return '#a8dcd4';
    return null;
  });
  const linhasAgua = [];
  for (let y = y0; y < y0 + altAgua && y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (A.mascara[y * W + x] === 2) {
        linhasAgua.push(y);
        break;
      }
    }
  }
  // espelho: linha y da agua mostra a linha s do ceu/fundo (longe claro, perto escuro)
  const espelho = (y) => Math.max(0, Math.round(horizonte - 1 - (y - horizonte) * REFLEXO));

  // ------------------------------------------------------------------ carpas

  const dentroPlano = (x, z, f) => ((x - A.cx) / (A.rx * f)) ** 2 + ((z * FATOR) / (A.ry * f)) ** 2 < 1;
  const padroes = embaralhar(rng, CARPAS);
  const carpas = Array.from({ length: nCarpas }, (_, i) => {
    let x = A.cx;
    let z = 0;
    for (let k = 0; k < 30; k++) {
      x = entre(rng, A.cx - A.rx * 0.6, A.cx + A.rx * 0.6);
      z = entre(rng, -A.ry / FATOR * 0.5, A.ry / FATOR * 0.5);
      if (dentroPlano(x, z, 0.55)) break;
    }
    const ang = rng() * Math.PI * 2;
    const trilha = [];
    for (let k = 0; k < 14; k++) trilha.push({ x: x - Math.cos(ang) * k, z: z - Math.sin(ang) * k });
    return {
      x, z, ang, trilha,
      vel: entre(rng, 3, 4.8),
      fase: rng() * 6,
      comp: rng() < 0.35 ? 10 : 9,
      padrao: padroes[i % padroes.length],
      bolha: entre(rng, 4, 18),
    };
  });

  function amostrar(trilha, comp) {
    const pts = [{ x: trilha[0].x, z: trilha[0].z }];
    let alvo = 1;
    let acum = 0;
    for (let i = 1; i < trilha.length && pts.length <= comp; i++) {
      const a = trilha[i - 1];
      const b = trilha[i];
      const seg = Math.hypot(b.x - a.x, b.z - a.z);
      while (seg > 0 && acum + seg >= alvo && pts.length <= comp) {
        const f = (alvo - acum) / seg;
        pts.push({ x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f });
        alvo++;
      }
      acum += seg;
    }
    while (pts.length <= comp) pts.push({ ...pts[pts.length - 1] });
    return pts;
  }

  function atualizarCarpas(dt) {
    for (const c of carpas) {
      c.ang += (Math.sin(t * 0.37 + c.fase) * 0.55 + (Math.random() - 0.5) * 0.7) * dt;
      const e = ((c.x - A.cx) / (A.rx * 0.8)) ** 2 + ((c.z * FATOR) / (A.ry * 0.66)) ** 2;
      if (e > 0.7) {
        const alvo = Math.atan2(-c.z, A.cx - c.x);
        let d = alvo - c.ang;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        c.ang += Math.sign(d) * Math.min(Math.abs(d), (e - 0.55) * 2.4 * dt);
      }
      const v = c.vel * (0.7 + 0.3 * Math.sin(t * 0.45 + c.fase));
      c.x += Math.cos(c.ang) * v * dt;
      c.z += Math.sin(c.ang) * v * dt;
      const ult = c.trilha[0];
      if (Math.hypot(c.x - ult.x, c.z - ult.z) >= 0.5) {
        c.trilha.unshift({ x: c.x, z: c.z });
        if (c.trilha.length > 40) c.trilha.pop();
      }
      c.bolha -= dt;
      if (c.bolha <= 0) {
        c.bolha = entre(Math.random, 8, 22);
        const sy = A.cy + c.z * FATOR;
        if (!vitorias.some((vr) => Math.abs(vr.x - c.x) < 5 && Math.abs(vr.y - sy) < 3)) {
          ondas.push({ x: c.x + Math.cos(c.ang) * 1.5, y: sy, t: 0, dur: 1.6, r: 4 });
        }
      }
    }
  }

  function corpoCarpa(c) {
    const pts = amostrar(c.trilha, c.comp);
    const n = pts.length;
    const out = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(n - 1, i + 1)];
      let dx = a.x - b.x;
      let dz = a.z - b.z;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      const k = i / (n - 1);
      const w = Math.sin(t * 6.5 + c.fase - i * 0.75) * 0.55 * k ** 1.4;
      out.push({ x: pts[i].x - dz * w, z: pts[i].z + dx * w, px: -dz, pz: dx, k });
    }
    return out;
  }

  function desenharCarpas(g) {
    const corpos = carpas.map((c) => ({ c, pts: corpoCarpa(c) }));
    const sy = (z) => Math.round(A.cy + z * FATOR) - y0;
    // sombra no fundo do lago
    g.fillStyle = 'rgba(14,40,56,0.32)';
    for (const { pts } of corpos) {
      for (let i = 1; i < pts.length - 3; i++) {
        g.fillRect(Math.round(pts[i].x), sy(pts[i].z) + 3, 2, 1);
      }
    }
    g.globalAlpha = 0.9;
    for (const { c, pts } of corpos) {
      const n = pts.length;
      const perfil = (i) => Math.round((i / (n - 1)) * 8);
      // barbatana do rabo e peitorais
      const cauda = pts[n - 1];
      g.fillStyle = c.padrao.barb;
      for (const s of [-1.3, 1.3]) {
        g.fillRect(Math.round(cauda.x + cauda.px * s), sy(cauda.z + cauda.pz * s), 1, 1);
      }
      const peito = pts[2];
      g.globalAlpha = 0.6;
      for (const s of [-1.8, 1.8]) {
        g.fillRect(Math.round(peito.x + peito.px * s), sy(peito.z + peito.pz * s), 1, 1);
      }
      g.globalAlpha = 0.9;
      for (let i = n - 2; i >= 0; i--) {
        const p = pts[i];
        const ip = perfil(i);
        const x = Math.round(p.x);
        const y = sy(p.z);
        g.fillStyle = c.padrao.corpo[Math.min(8, ip)];
        if (ip >= 1 && ip <= 4) {
          g.fillRect(x - 1, y, 3, 1);
          g.fillRect(x, y - 1, 1, 1);
        } else {
          g.fillRect(x, y, 1, 1);
        }
      }
      // olhinhos
      const cab = pts[1];
      g.fillStyle = '#20181c';
      g.fillRect(Math.round(cab.x + cab.px), sy(cab.z + cab.pz), 1, 1);
    }
    g.globalAlpha = 1;
  }

  // ------------------------------------------------------------------ petalas

  const ventoBase = ventoForte ? entre(rng, 7.5, 10) : entre(rng, 2.2, 3.6);
  const vento = (tt) => ventoBase * (0.72 + 0.3 * Math.sin(tt * 0.21) + 0.18 * Math.sin(tt * 0.57 + 1.3));
  const taxa = ventoForte ? 3.2 : 1.5;
  const caindo = [];
  const noChao = [];
  const boiando = [];
  const ondas = [];
  let acumulado = 0;

  function soltarPetala(pre = false) {
    const fora = ventoForte && Math.random() < 0.18;
    let x;
    let y;
    if (fora) {
      x = -3;
      y = entre(Math.random, 16, A.topo);
    } else {
      const i = Math.floor(Math.random() * (arv.pontos.length / 2)) * 2;
      x = arv.pontos[i];
      y = arv.pontos[i + 1];
    }
    const p = {
      x, y,
      vx: vento(t) * 0.5,
      queda: entre(Math.random, 5, 9),
      osc: entre(Math.random, 2, 5),
      fw: entre(Math.random, 1.2, 2.6),
      fase: Math.random() * 6.28,
      giro: Math.random() * 4,
      vg: entre(Math.random, 3, 7),
      cor: Math.floor(Math.random() * F.petalas.length),
      yAlvo: entre(Math.random, A.topo - 6, H - 1),
    };
    if (pre) p.y = entre(Math.random, y, p.yAlvo - 2);
    caindo.push(p);
  }

  function pousar(p) {
    const tp = A.tipo(p.x, p.yAlvo);
    const x = Math.round(p.x);
    const y = Math.round(p.yAlvo);
    if (tp === 2) {
      boiando.push({ x: p.x, y: p.yAlvo, cor: p.cor, vida: 0, dur: entre(Math.random, 40, 80), fase: Math.random() * 6 });
      if (boiando.length > MAX_BOIANDO) boiando.shift();
      ondas.push({ x, y, t: 0, dur: 1.3, r: 3.5 });
    } else if (tp === 1) {
      noChao.push({ x, y, cor: p.cor });
      if (noChao.length > MAX_CHAO) noChao.splice(Math.floor(Math.random() * 40), 1);
    }
  }

  // o jardim ja amanhece com petalas no chao e na agua
  for (let k = 0; k < MAX_CHAO * 0.6; k++) {
    const x = Math.round(arv.base.x + (Math.random() + Math.random() + Math.random() - 1.2) * W * 0.28);
    const y = Math.round(entre(Math.random, A.topo - 8, H - 1));
    if (A.tipo(x, y) === 1) noChao.push({ x, y, cor: Math.floor(Math.random() * F.petalas.length) });
  }
  for (let k = 0; k < 40 && boiando.length < 14; k++) {
    const x = entre(Math.random, A.cx - A.rx, A.cx + A.rx * 0.3);
    const y = entre(Math.random, A.topo, A.base);
    if (A.lago(Math.round(x), Math.round(y))) {
      boiando.push({ x, y, cor: Math.floor(Math.random() * F.petalas.length), vida: entre(Math.random, 0, 30), dur: entre(Math.random, 40, 80), fase: Math.random() * 6 });
    }
  }

  function atualizarPetalas(dt) {
    acumulado += dt * taxa;
    while (acumulado >= 1) {
      acumulado -= 1;
      if (caindo.length < 60) soltarPetala();
    }
    const v = vento(t);
    for (const p of caindo) {
      const alvoVx = v + Math.sin(t * p.fw + p.fase) * p.osc;
      p.vx += (alvoVx - p.vx) * Math.min(1, dt * 1.6);
      p.x += p.vx * dt;
      p.y += (p.queda + Math.sin(t * p.fw * 1.3 + p.fase) * 2) * dt;
      p.giro += p.vg * dt;
    }
    for (let i = caindo.length - 1; i >= 0; i--) {
      const p = caindo[i];
      if (p.y >= p.yAlvo) {
        pousar(p);
        caindo.splice(i, 1);
      } else if (p.x > W + 4 || p.x < -6) {
        caindo.splice(i, 1);
      }
    }
    for (const b of boiando) {
      b.vida += dt;
      const nx = b.x + (v * 0.1 + Math.sin(t * 0.5 + b.fase) * 0.4) * dt;
      const ny = b.y + Math.sin(t * 0.35 + b.fase) * 0.25 * dt;
      if (A.agua(nx, ny)) {
        b.x = nx;
        b.y = ny;
      }
    }
    for (let i = boiando.length - 1; i >= 0; i--) if (boiando[i].vida > boiando[i].dur) boiando.splice(i, 1);
    for (const o of ondas) o.t += dt;
    for (let i = ondas.length - 1; i >= 0; i--) if (ondas[i].t > ondas[i].dur) ondas.splice(i, 1);
  }

  function desenharPetala(ctx, x, y, giro, cor) {
    const c = F.petalas;
    const q = Math.floor(giro) % 4;
    ctx.fillStyle = c[cor];
    ctx.fillRect(x, y, 1, 1);
    if (q === 1) {
      ctx.fillStyle = c[(cor + 1) % c.length];
      ctx.fillRect(x + 1, y, 1, 1);
    } else if (q === 3) {
      ctx.fillStyle = c[(cor + 1) % c.length];
      ctx.fillRect(x + 1, y + 1, 1, 1);
    }
  }

  // ------------------------------------------------------------------ vaga-lumes

  const vagalumes = [];
  function atualizarVagalumes(dt) {
    const alvo = ceu.estado.noite > 0.55 ? Math.round(W / 18) : 0;
    while (vagalumes.length < alvo) {
      vagalumes.push({ x: entre(Math.random, 0, W), y: entre(Math.random, A.topo - 14, H - 6), vx: 0, vy: 0, fase: Math.random() * 6.28, vel: entre(Math.random, 0.7, 1.6) });
    }
    if (vagalumes.length > alvo) vagalumes.length = alvo;
    for (const v of vagalumes) {
      v.vx = (v.vx + (Math.random() - 0.5) * 10 * dt) * 0.98;
      v.vy = (v.vy + (Math.random() - 0.5) * 10 * dt) * 0.98;
      v.x = (v.x + v.vx * dt + W) % W;
      v.y = Math.max(A.topo - 20, Math.min(H - 4, v.y + v.vy * dt));
      v.brilho = Math.max(0, Math.sin(t * v.vel + v.fase));
    }
  }

  // estrelas refletidas no lago (a noite)
  const estrelasLago = [];
  for (let k = 0; k < 40 && estrelasLago.length < 10; k++) {
    const x = Math.round(entre(rng, A.cx - A.rx, A.cx + A.rx));
    const y = Math.round(entre(rng, A.topo + 2, A.base - 2));
    if (!A.lago(x - 2, y) || !A.lago(x + 2, y) || !A.lago(x, y + 2) || !A.lago(x, y - 2)) continue;
    if (vitorias.some((v) => Math.abs(v.x - x) < 6 && Math.abs(v.y - y) < 4)) continue;
    estrelasLago.push({ x, y, fase: rng() * 6, vel: entre(rng, 0.8, 2) });
  }

  // ------------------------------------------------------------------ alerta: barquinho de papel

  const barcoSpr = spriteBarco();
  let alerta = false;
  let barco = null;

  function atualizarBarco(dt) {
    if (!barco) return;
    barco.t += dt;
    if (barco.fase === 'chegando') {
      const k = Math.min(1, barco.t / 18);
      const s = suave(k);
      barco.x = barco.de.x + (repouso.x - barco.de.x) * s;
      barco.y = barco.de.y + (repouso.y - barco.de.y) * s;
      barco.alfa = Math.min(1, barco.t / 2.5);
      if (k >= 1) {
        barco.fase = 'parado';
        barco.t = 0;
      }
    } else if (barco.fase === 'parado') {
      barco.x = repouso.x + Math.sin(barco.t * 0.25) * 1.5;
    } else if (barco.fase === 'indo') {
      barco.x += 1.6 * dt;
      barco.alfa = Math.max(0, 1 - barco.t / 5);
      if (barco.alfa <= 0) barco = null;
    }
  }

  function desenharBarco(ctx) {
    if (!barco) return;
    const bx = Math.round(barco.x - barcoSpr.width / 2);
    const balanco = Math.sin(t * 1.4) > 0.3 ? 1 : 0;
    const by = Math.round(barco.y) - barcoSpr.height + 2 + balanco;
    ctx.globalAlpha = barco.alfa;
    // reflexo claro e marolinha
    ctx.fillStyle = 'rgba(255,250,240,0.35)';
    ctx.fillRect(bx + 4, by + barcoSpr.height, barcoSpr.width - 8, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    const m = Math.floor(t * 2) % 3;
    ctx.fillRect(bx - 1 - m, by + barcoSpr.height - 1, 2, 1);
    ctx.fillRect(bx + barcoSpr.width - 1 + m, by + barcoSpr.height - 1, 2, 1);
    ctx.drawImage(barcoSpr, bx, by);
    // a ultima linha fica dentro da agua
    ctx.fillStyle = 'rgba(46,110,132,0.45)';
    ctx.fillRect(bx + 4, by + barcoSpr.height - 2, barcoSpr.width - 8, 2);
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------------ desenho do mundo

  let t = 0;

  function desenharAgua(ctx) {
    actx.globalCompositeOperation = 'source-over';
    actx.globalAlpha = 1;
    actx.clearRect(0, 0, W, altAgua);
    for (const y of linhasAgua) {
      const s = espelho(y);
      const onda = Math.round(Math.sin(y * 1.3 + t * 1.4) * 0.7);
      actx.drawImage(ceu.canvas, 0, s, W, 1, onda, y - y0, W, 1);
      actx.drawImage(fundo, 0, s, W, 1, onda, y - y0, W, 1);
    }
    // reflexo da arvore (achatado) e da ponte, ondulando
    actx.globalAlpha = 0.6;
    const bArv = arv.base.y;
    for (let y = bArv + 1; y <= A.base; y++) {
      const s = Math.round(bArv - (y - bArv) / 0.62);
      if (s < 0) break;
      const onda = Math.round(Math.sin(y * 0.9 + t * 1.8) * 1.1);
      actx.drawImage(arv.ref, 0, s, W, 1, onda, y - y0, W, 1);
    }
    for (let y = yAguaPonte + 1; y < yAguaPonte + ponte.alt * 0.7; y++) {
      const s = Math.round(yAguaPonte - (y - yAguaPonte) / 0.7) - ponteY;
      if (s < 0) break;
      const onda = Math.round(Math.sin(y * 1.1 + t * 2) * 0.8);
      actx.drawImage(ponte.canvas, 0, s, L, 1, ponteX + onda, y - y0, L, 1);
    }
    actx.globalAlpha = 1;
    actx.fillStyle = rgba('#2a6c84', 0.36);
    actx.fillRect(0, 0, W, altAgua);
    desenharCarpas(actx);
    actx.globalAlpha = 0.35;
    actx.drawImage(beira, 0, 0);
    actx.globalAlpha = 1;
    // pelicula da superficie por cima das carpas
    actx.fillStyle = rgba('#5c9cb2', 0.14);
    actx.fillRect(0, 0, W, altAgua);
    // brilhos andando devagar
    actx.fillStyle = 'rgba(255,255,255,0.32)';
    for (let k = 0; k < 10; k++) {
      const y = A.topo - y0 + ((k * 7 + 3) % Math.max(1, A.base - A.topo));
      const x = Math.round((k * 53 + t * (2 + (k % 3))) % (W + 10)) - 5;
      actx.fillRect(x, y, 2 + (k % 3), 1);
    }
    actx.globalCompositeOperation = 'destination-in';
    actx.drawImage(mascaraAgua, 0, 0);
    actx.globalCompositeOperation = 'source-over';
    ctx.drawImage(aguaCanvas, 0, y0);
  }

  function desenharSuperficie(ctx) {
    for (const v of vitorias) {
      const bob = Math.sin(t * 0.7 + v.x) > 0.85 ? 1 : 0;
      ctx.drawImage(v.img, Math.round(v.x - v.img.width / 2), Math.round(v.y - v.img.height / 2) + bob);
    }
    for (const b of boiando) {
      const fim = Math.min(1, (b.dur - b.vida) / 6);
      ctx.globalAlpha = Math.max(0, fim);
      ctx.fillStyle = F.petalas[b.cor];
      ctx.fillRect(Math.round(b.x), Math.round(b.y), Math.sin(b.fase) > 0 ? 2 : 1, 1);
    }
    ctx.globalAlpha = 1;
    for (const o of ondas) {
      const k = o.t / o.dur;
      const r = 1 + k * o.r;
      ctx.fillStyle = `rgba(255,255,255,${(0.55 * (1 - k)).toFixed(3)})`;
      const passos = Math.max(8, Math.round(r * 6));
      for (let i = 0; i < passos; i++) {
        const a = (i / passos) * Math.PI * 2;
        const x = Math.round(o.x + Math.cos(a) * r);
        const y = Math.round(o.y + Math.sin(a) * r * 0.45);
        if (A.agua(x, y)) ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  function desenharArvore(ctx) {
    ctx.drawImage(arv.tronco, 0, 0);
    const img = arv.copa;
    const fatias = 5;
    const altF = Math.ceil(img.height / fatias);
    const forca = (ventoForte ? 1.5 : 0.85) * (vento(t) / ventoBase);
    for (let i = 0; i < fatias; i++) {
      const dx = Math.round(Math.sin(t * (ventoForte ? 1.4 : 0.9) + i * 0.45) * forca * ((fatias - i) / fatias) + forca * 0.35 * ((fatias - i) / fatias));
      ctx.drawImage(img, 0, i * altF, img.width, altF, arv.copaX + dx, arv.copaY + i * altF, img.width, altF);
    }
  }

  function desenharMundo(ctx) {
    ctx.drawImage(fundo, 0, 0);
    ctx.drawImage(chao, 0, 0);
    desenharAgua(ctx);
    desenharSuperficie(ctx);
    const q = Math.max(0, Math.min(4, Math.round(Math.sin(t * (ventoForte ? 1.3 : 0.8)) * 1.6 * (vento(t) / ventoBase) + 2)));
    ctx.drawImage(bambu.quadros[q], bambu.x, 0);
    ctx.drawImage(bordas, 0, 0);
    ctx.drawImage(ponte.canvas, ponteX, ponteY);
    desenharBarco(ctx);
    for (let c = 0; c < F.petalas.length; c++) {
      ctx.fillStyle = F.petalas[c];
      for (const p of noChao) if (p.cor === c) ctx.fillRect(p.x, p.y, 1, 1);
    }
    desenharArvore(ctx);
    ctx.drawImage(peLanterna, Math.round(lanX + lanterna.width / 2 - peLanterna.width / 2), H - peLanterna.height + 1);
    ctx.drawImage(lanterna, lanX, lanY);
    for (const p of caindo) desenharPetala(ctx, Math.round(p.x), Math.round(p.y), p.giro, p.cor);
  }

  // ------------------------------------------------------------------ luzes (depois do tingimento)

  function halo(ctx, cx, cy, R, forca, perto, longe, achatar = 1.4) {
    for (let dy = -R; dy <= R; dy++) {
      for (let dx = -R; dx <= R; dx++) {
        const d = Math.hypot(dx, dy * achatar);
        if (d > R) continue;
        const v = ((1 - d / R) ** 1.3) * forca;
        if (v <= limiar(cx + dx, cy + dy) * 0.85) continue;
        ctx.fillStyle = d < R * 0.3 ? perto : longe;
        ctx.fillRect(cx + dx, cy + dy, 1, 1);
      }
    }
  }

  function desenharLuzes(ctx) {
    const e = ceu.estado;
    if (e.noite > 0.4) {
      for (const s of estrelasLago) {
        const pisca = 0.5 + 0.5 * Math.sin(t * s.vel + s.fase);
        ctx.fillStyle = `rgba(230,236,255,${((e.noite - 0.4) * 0.8 * pisca).toFixed(3)})`;
        ctx.fillRect(s.x + Math.round(Math.sin(t * 1.3 + s.y) * 0.6), s.y, 1, 1);
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    // brilho do sol / da lua na agua
    for (const a of astros(W, horizonte, horaDecimal(relogio()))) {
      const yr = Math.round(horizonte + (horizonte - 1 - a.y) / REFLEXO);
      if (!A.agua(a.x, yr)) continue;
      const forca = a.sol ? 0.5 * e.luz : 0.55 * e.noite;
      if (forca < 0.08) continue;
      const cor = a.sol ? `rgba(255,236,190,${forca.toFixed(3)})` : `rgba(210,222,255,${forca.toFixed(3)})`;
      ctx.fillStyle = cor;
      const larg = [3, 5, 3, 2];
      for (let k = 0; k < larg.length; k++) {
        const y = yr - 1 + k;
        const w = larg[k] + (Math.sin(t * 3 + k * 1.7) > 0.4 ? 1 : 0);
        const x = a.x - Math.floor(w / 2) + Math.round(Math.sin(t * 1.7 + k) * 0.8);
        for (let i = 0; i < w; i++) if (A.agua(x + i, y)) ctx.fillRect(x + i, y, 1, 1);
      }
    }
    // lanterna acesa
    if (e.noite > 0.3) {
      const f = Math.min(1, (e.noite - 0.3) / 0.5);
      const brilho = f * (0.88 + 0.12 * Math.sin(t * 9) * Math.sin(t * 5.3));
      const jx = lanX + JANELA_LANTERNA.x;
      const jy = lanY + JANELA_LANTERNA.y;
      halo(ctx, jx + 1, jy + 1, 17, brilho, 'rgba(255,205,130,0.4)', 'rgba(255,160,70,0.26)');
      ctx.fillStyle = `rgba(255,214,140,${(0.95 * f).toFixed(3)})`;
      ctx.fillRect(jx, jy, JANELA_LANTERNA.w, JANELA_LANTERNA.h);
      ctx.fillStyle = `rgba(255,250,210,${(0.9 * f).toFixed(3)})`;
      ctx.fillRect(jx + 1, jy + 1, 1, 1);
    }
    ctx.globalCompositeOperation = 'source-over';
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
  }

  // ------------------------------------------------------------------ mini (pilula)

  // lago visto de cima: carpa nadando em roda, petalas caindo e pousando, galho florido no canto
  const miniPetalas = Array.from({ length: 5 }, (_, i) => ({ fase: i / 5, x0: 0.15 + ((i * 0.37) % 0.8), y0: 0.1 + ((i * 0.53) % 0.7) }));
  const padraoMini = padroes[0];
  function desenharMini(ctx, w, h, tm) {
    const e = ceu.estado;
    const tinta = e.tinta;
    const agua = [tingir('#4fa6b8', tinta), tingir('#3a88a4', tinta), tingir('#2a6a8a', tinta)];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const v = (x + y) / (w + h) + Math.sin((y + tm * 3) * 0.9 + x * 0.2) * 0.08;
        ctx.fillStyle = v > 0.62 + limiar(x, y) * 0.2 ? agua[2] : v > 0.3 + limiar(x, y) * 0.2 ? agua[1] : agua[0];
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // brilhos
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let k = 0; k < 3; k++) ctx.fillRect(Math.round((k * 11 + tm * 2) % (w + 4)) - 2, 6 + k * 8, 2, 1);
    // vitoria-regia
    const vx = w - 8;
    const vy = h - 6;
    ctx.fillStyle = tingir('#4f8a42', tinta);
    ctx.fillRect(vx - 2, vy, 6, 3);
    ctx.fillRect(vx - 1, vy - 1, 4, 5);
    ctx.fillStyle = tingir('#8cc466', tinta);
    ctx.fillRect(vx - 1, vy, 2, 1);
    ctx.fillStyle = agua[1];
    ctx.fillRect(vx + 2, vy + 1, 2, 1);
    ctx.fillStyle = tingir('#ffd0e0', tinta);
    ctx.fillRect(vx, vy + 1, 1, 1);
    // carpa em roda
    const cx = w / 2 - 1;
    const cy = h / 2 + 1;
    const R = Math.min(w, h) * 0.27;
    const a0 = tm * 0.9;
    const n = 8;
    ctx.fillStyle = 'rgba(14,40,56,0.3)';
    for (let i = 1; i < n - 2; i++) {
      const a = a0 - i * 0.16;
      ctx.fillRect(Math.round(cx + Math.cos(a) * R) + 1, Math.round(cy + Math.sin(a) * R) + 2, 2, 1);
    }
    for (let i = n - 1; i >= 0; i--) {
      const a = a0 - i * 0.16;
      const onda = Math.sin(tm * 6 - i * 0.8) * 0.5 * (i / n);
      const x = Math.round(cx + Math.cos(a) * (R + onda));
      const y = Math.round(cy + Math.sin(a) * (R + onda));
      if (i === n - 1) {
        ctx.fillStyle = padraoMini.barb;
        ctx.fillRect(x - 1, y, 3, 1);
        continue;
      }
      ctx.fillStyle = padraoMini.corpo[Math.min(8, i)];
      if (i >= 1 && i <= 4) {
        ctx.fillRect(x - 1, y, 3, 1);
        ctx.fillRect(x, y - 1, 1, 3);
      } else {
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // petalas caindo na agua e o anel que fazem ao pousar
    for (const p of miniPetalas) {
      const k = (tm * 0.22 + p.fase) % 1;
      const px = Math.round((p.x0 + k * 0.25) * w + Math.sin(tm * 2 + p.fase * 6) * 1.2);
      const py = Math.round((p.y0 + k * 0.25) * h);
      if (k < 0.55) {
        ctx.fillStyle = tingir(F.petalas[0], tinta);
        ctx.fillRect(px, py, Math.floor(tm * 4 + p.fase * 8) % 2 ? 2 : 1, 1);
      } else {
        const r = 1 + (k - 0.55) * 7;
        ctx.fillStyle = `rgba(255,255,255,${(0.6 * (1 - (k - 0.55) / 0.45)).toFixed(3)})`;
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          ctx.fillRect(Math.round(px + Math.cos(a) * r), Math.round(py + Math.sin(a) * r * 0.6), 1, 1);
        }
        ctx.fillStyle = tingir(F.petalas[1], tinta);
        ctx.fillRect(px, py, 1, 1);
      }
    }
    // galho florido no canto de cima
    ctx.fillStyle = tingir('#3e2a30', tinta);
    for (let i = 0; i < 12; i++) ctx.fillRect(i, Math.round(i * 0.35), 1, 1);
    const flor = F.tons.map((c) => tingir(c, tinta));
    for (const [fx, fy] of [[2, 1], [7, 3], [11, 4]]) {
      ctx.fillStyle = flor[2];
      ctx.fillRect(fx - 1, fy - 1, 3, 3);
      ctx.fillStyle = flor[0];
      ctx.fillRect(fx, fy - 1, 1, 1);
      ctx.fillRect(fx - 1, fy, 1, 1);
      ctx.fillStyle = flor[3];
      ctx.fillRect(fx + 1, fy + 1, 1, 1);
    }
  }

  for (let k = 0; k < 14; k++) soltarPetala(true);

  return {
    nome: 'Cerejeiras',
    atualizar(dt) {
      t += dt;
      ceu.atualizar(dt, horaDecimal(relogio()));
      atualizarCarpas(dt);
      atualizarPetalas(dt);
      atualizarVagalumes(dt);
      atualizarBarco(dt);
    },
    desenharFundo(ctx) {
      ceu.desenhar(ctx);
    },
    desenharMundo,
    desenharLuzes,
    tinta() {
      return ceu.estado.tinta;
    },
    definirAlerta(ativo) {
      if (ativo && !alerta) {
        const de = { x: A.canalX(A.topo) + 2, y: A.topo + 3 };
        barco = { fase: 'chegando', t: 0, de, x: de.x, y: de.y, alfa: 0 };
      } else if (!ativo && alerta && barco) {
        barco.fase = 'indo';
        barco.t = 0;
      }
      alerta = ativo;
    },
    desenharMini,
    legenda() {
      return null;
    },
  };
}
