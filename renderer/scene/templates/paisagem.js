// Template PAISAGEM: montanhas (longe e perto), colinas com arvores, campo com flores, lago com
// reflexo (no bioma lago), arvore grande em primeiro plano balancando, grama ao vento e bichinhos.
// Variacoes sorteadas por dia: bioma, formato das montanhas, lado da arvore e elenco de bichos.
import { criarCeu, horaDecimal } from '../sky.js';
import { limiar, misturar, clarear, escurecer, rgba } from '../cor.js';
import { novoCanvas, pintarPixels, sprite } from '../sprites.js';
import { entre, inteiro, escolher, fbm, ruido1D } from '../sorteio.js';
import { criarFauna } from './criaturas.js';

const BIOMAS = {
  campo: {
    nome: 'Campo florido',
    longe: ['#a3b2dc', '#8796c6', '#6c7aac'],
    perto: ['#7c8fbe', '#62739f', '#4c5a84'],
    neve: ['#f4f8ff', '#cdd8f2'],
    colina: ['#7dba6e', '#5f9c5c', '#477c4c', '#365f3e'],
    chao: ['#8fcf5e', '#72bb4e', '#5aa243', '#468638', '#376c2e'],
    flores: 0.035,
    coresFlores: ['#ff8fb0', '#ffd85a', '#ffffff', '#c9a0ff', '#ff6a6a'],
    arvoresColina: ['redonda', 'redonda', 'pinheiro'],
    densidade: 0.35,
    grande: 'redonda',
    copa: ['#9ad66a', '#6fb54e', '#4e943e', '#3a7434', '#2a562a'],
    elenco: ['coelho', 'coelho', 'raposa', 'borboleta', 'borboleta', 'passaro', 'ourico'],
  },
  floresta: {
    nome: 'Floresta de pinheiros',
    longe: ['#9aa8d0', '#7f8dbc', '#65729f'],
    perto: ['#6a7fa8', '#536690', '#3f4f76'],
    neve: ['#f4f8ff', '#cad6f0'],
    colina: ['#5f9a6a', '#467e56', '#356446', '#264c36'],
    chao: ['#76b45a', '#5c9c48', '#4a863c', '#3a6e32', '#2c5628'],
    flores: 0.008,
    coresFlores: ['#ffffff', '#ffd85a', '#c9a0ff'],
    arvoresColina: ['pinheiro'],
    densidade: 0.9,
    grande: 'pinheiro',
    copa: ['#5fa070', '#3f8458', '#2f6a48', '#225238', '#173c2a'],
    cogumelos: true,
    elenco: ['coelho', 'ourico', 'ourico', 'raposa', 'passaro'],
  },
  lago: {
    nome: 'Beira do lago',
    longe: ['#a8b6de', '#8b99c8', '#7080b0'],
    perto: ['#7f92c0', '#6476a2', '#4e5c88'],
    neve: ['#f4f8ff', '#cdd8f2'],
    colina: ['#78b46c', '#5c985a', '#457a4a', '#345e3c'],
    chao: ['#8acb5c', '#6eb74c', '#589e42', '#468438', '#366a2e'],
    flores: 0.015,
    coresFlores: ['#ffffff', '#ffd85a', '#ff8fb0'],
    arvoresColina: ['redonda', 'pinheiro'],
    densidade: 0.5,
    grande: 'redonda',
    copa: ['#a2d870', '#78bc54', '#569c44', '#3e7c38', '#2c5c2c'],
    lago: true,
    elenco: ['pato', 'pato', 'coelho', 'passaro', 'borboleta'],
  },
};

const TRONCO = ['#8a6444', '#6a4a32', '#4a3222'];

// escolhe entre tons vizinhos com pontilhado: v em [0, 1] percorre a lista
function tom(v, x, y, tons) {
  const f = Math.max(0, Math.min(0.9999, v)) * (tons.length - 1);
  const lo = Math.floor(f);
  return f - lo > limiar(x, y) ? tons[lo + 1] : tons[lo];
}

// ------------------------------------------------------------------ arvores

// pinheiro em camadas ("saias"): cada camada abre para baixo, a de baixo cobre a de cima,
// lado esquerdo iluminado, direito na sombra, e a barra de cada saia mais escura e serrilhada
function pinheiro(altura, tons) {
  const grande = altura > 30;
  const tronco = grande ? Math.round(altura * 0.07) : 2;
  const copa = altura - tronco;
  const larg = Math.max(3, Math.round(altura * (grande ? 0.5 : 0.55))) | 1;
  const meio = (larg - 1) / 2;
  const n = Math.max(2, Math.round(copa / (grande ? 8 : 4)));
  const camadas = Array.from({ length: n }, (_, i) => ({
    topo: Math.round((copa * i) / n * 0.82),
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

function copaRedonda(r, tons, rng, bolhasExtras = 3) {
  const bolhas = [{ x: r, y: r, r }];
  for (let i = 0; i < bolhasExtras; i++) {
    const ang = rng() * Math.PI * 2;
    const rr = r * entre(rng, 0.45, 0.7);
    bolhas.push({ x: r + Math.cos(ang) * (r - rr) * 0.9, y: r + Math.sin(ang) * (r - rr) * 0.7, r: rr });
  }
  const lado = 2 * r + 1;
  return pintarPixels(lado, lado, (x, y) => {
    let alvo = null;
    for (const b of bolhas) if ((x + 0.5 - b.x) ** 2 + (y + 0.5 - b.y) ** 2 <= b.r * b.r) alvo = b;
    if (!alvo) return null;
    // cada bolha e' uma esfera iluminada de cima-esquerda: tufos de folha
    const v = ((x - alvo.x) + (y - alvo.y)) / (alvo.r * 2.4) + 0.5;
    return tom(v, x, y, tons);
  });
}

function arvoreRedonda(r, tons, rng) {
  const copa = copaRedonda(r, tons, rng, 2);
  const c = novoCanvas(copa.width, copa.height + 3);
  const ctx = c.getContext('2d');
  ctx.fillStyle = TRONCO[1];
  ctx.fillRect(r, copa.height - 2, r > 3 ? 2 : 1, 5);
  ctx.drawImage(copa, 0, 0);
  return c;
}

// ------------------------------------------------------------------ camadas estaticas

function gerarMontanhas(W, H, horizonte, rng, tons, neve, alturaMax, baseExtra) {
  const forma = fbm(rng, 4, true);
  const escala = entre(rng, 18, 32);
  const desloc = rng() * 50;
  const topo = Array.from({ length: W + 2 }, (_, x) => Math.round(horizonte - baseExtra - forma(x / escala + desloc) ** 1.7 * alturaMax));
  const linhaNeve = horizonte - baseExtra - alturaMax * 0.6;
  const nevoa = clarear(tons[0], 0.25);
  return pintarPixels(W, H, (x, y) => {
    const tp = topo[x + 1];
    if (y < tp || y > horizonte + 4) return null;
    const incl = topo[x + 2] - topo[x];
    const prof = y - tp;
    const profNeve = Math.max(0, (linhaNeve - tp) * 0.8);
    if (prof < profNeve && !(prof > profNeve - 2 && limiar(x, y) < 0.5)) {
      return incl > 0 ? neve[1] : neve[0];
    }
    let cor = incl > 0.6 ? tons[2] : incl < -0.6 ? tons[0] : tons[1];
    if (prof === 0 && incl <= 0) cor = clarear(tons[0], 0.2);
    const n = (y - (horizonte - 16)) / 20;
    if (n > limiar(x, y)) cor = nevoa;
    return cor;
  });
}

function gerarColinas(W, H, horizonte, rng, B) {
  const forma = fbm(rng, 3);
  const desloc = rng() * 50;
  const topo = Array.from({ length: W }, (_, x) => Math.round(horizonte - 2 - forma(x / 42 + desloc) * 13));
  const c = pintarPixels(W, H, (x, y) => {
    if (y < topo[x] || y > horizonte + 14) return null;
    const incl = (topo[Math.min(W - 1, x + 1)] - topo[Math.max(0, x - 1)]) * 0.25;
    const v = 0.3 + incl + (y - topo[x]) / 40;
    return tom(v, x, y, B.colina);
  });
  const ctx = c.getContext('2d');
  // fileira de arvores no alto das colinas
  const arvores = [];
  for (let x = -3; x < W + 3; x += Math.max(2, Math.round(entre(rng, 3, 9) * (1 - B.densidade * 0.6)))) {
    if (rng() > B.densidade + 0.25) continue;
    const tipo = escolher(rng, B.arvoresColina);
    const base = topo[Math.max(0, Math.min(W - 1, x))] + inteiro(rng, 1, 4);
    const tons = B.colina.map((t) => escurecer(t, 0.12));
    const img = tipo === 'pinheiro' ? pinheiro(inteiro(rng, 7, 13), tons) : arvoreRedonda(inteiro(rng, 2, 4), tons, rng);
    arvores.push({ img, x, base });
  }
  arvores.sort((a, b) => a.base - b.base);
  for (const a of arvores) ctx.drawImage(a.img, Math.round(a.x - a.img.width / 2), a.base - a.img.height);
  return { canvas: c, topo };
}

function gerarLago(W, horizonte, H, rng) {
  const topo = horizonte + 9;
  const base = Math.min(H - 26, topo + Math.round(H * 0.15));
  const cx = Math.round(W * entre(rng, 0.38, 0.62));
  const meia = Math.round(W * entre(rng, 0.3, 0.4));
  const borda = ruido1D(rng, 32);
  const cy = (topo + base) / 2;
  const mAlt = (base - topo) / 2;
  const dentro = (x, y) => {
    const v = (y + 0.5 - cy) / mAlt;
    if (Math.abs(v) >= 1) return false;
    const hw = meia * Math.sqrt(1 - v * v) * (0.88 + 0.12 * borda(x / 9 + y));
    return Math.abs(x + 0.5 - cx) <= hw;
  };
  return { topo, base, cx, meia, dentro };
}

function gerarChao(W, H, horizonte, rng, B, lago) {
  const forma = fbm(rng, 3);
  const topo = Array.from({ length: W }, (_, x) => Math.round(horizonte + 5 + forma(x / 60) * 5));
  const areia = ['#d8c898', '#b8a474', '#8a7a58'];
  const c = pintarPixels(W, H, (x, y) => {
    if (y < topo[x]) return null;
    if (lago) {
      if (lago.dentro(x, y)) return null;
      const praia = lago.dentro(x, y - 1) || lago.dentro(x - 1, y) || lago.dentro(x + 1, y) || lago.dentro(x, y + 1);
      if (praia) return lago.dentro(x, y - 1) ? areia[2] : areia[1];
      if (lago.dentro(x, y - 2) || lago.dentro(x - 2, y) || lago.dentro(x + 2, y)) return areia[0];
    }
    if (y === topo[x]) return clarear(B.chao[0], 0.15);
    const prof = (y - topo[x]) / (H - topo[x]);
    let v = prof * 0.95 + (rng() - 0.5) * 0.18;
    return tom(v, x, y, B.chao);
  });
  const ctx = c.getContext('2d');
  // fios de grama
  for (let i = 0; i < W * 1.2; i++) {
    const x = inteiro(rng, 0, W - 1);
    const y = inteiro(rng, topo[x] + 3, H - 1);
    if (lago && (lago.dentro(x, y) || lago.dentro(x, y - 1))) continue;
    const perto = (y - topo[x]) / (H - topo[x]);
    ctx.fillStyle = rng() < 0.5 ? escurecer(B.chao[3], 0.1) : clarear(B.chao[1], 0.15);
    ctx.fillRect(x, y - (perto > 0.5 ? 1 : 0), 1, perto > 0.5 ? 2 : 1);
  }
  // flores
  const nFlores = Math.round(W * (H - horizonte) * B.flores);
  for (let i = 0; i < nFlores; i++) {
    const x = inteiro(rng, 1, W - 2);
    const y = inteiro(rng, topo[x] + 2, H - 2);
    if (lago && (lago.dentro(x, y) || lago.dentro(x, y + 1) || lago.dentro(x, y - 2))) continue;
    const cor = escolher(rng, B.coresFlores);
    const perto = (y - topo[x]) / (H - topo[x]);
    ctx.fillStyle = escurecer(B.chao[3], 0.2);
    ctx.fillRect(x, y + 1, 1, 1);
    ctx.fillStyle = cor;
    if (perto > 0.55 && rng() < 0.6) {
      ctx.fillRect(x - 1, y, 3, 1);
      ctx.fillRect(x, y - 1, 1, 3);
      ctx.fillStyle = '#ffe070';
      ctx.fillRect(x, y, 1, 1);
    } else {
      ctx.fillRect(x, y, 1, 1);
    }
  }
  // cogumelos e pedras
  if (B.cogumelos) {
    const cog = sprite(['.rr.', 'rwrr', '.tt.'], { r: '#d8403a', w: '#ffffff', t: '#f0e6d0' }, '#3a1a1a');
    for (let i = 0; i < Math.round(W / 24); i++) {
      const x = inteiro(rng, 4, W - 8);
      ctx.drawImage(cog, x, inteiro(rng, topo[x] + 6, H - 8));
    }
  }
  const pedra = sprite(['.lb.', 'lbbs', 'bbss'], { l: '#b8b4c0', b: '#8e8a98', s: '#66626e' }, '#3a3640');
  for (let i = 0; i < Math.round(W / 40); i++) {
    const x = inteiro(rng, 4, W - 8);
    const y = inteiro(rng, topo[x] + 8, H - 6);
    if (lago && (lago.dentro(x, y) || lago.dentro(x + 4, y + 3))) continue;
    ctx.drawImage(pedra, x, y);
  }
  // juncos na beira do lago
  if (lago) {
    for (let i = 0; i < 26; i++) {
      const lado = rng() < 0.5 ? -1 : 1;
      const x = Math.round(lago.cx + lado * lago.meia * entre(rng, 0.55, 1.02));
      const y = Math.round(entre(rng, lago.topo + 2, lago.base + 2));
      const alt = inteiro(rng, 3, 7);
      ctx.fillStyle = '#4f7f34';
      ctx.fillRect(x, y - alt, 1, alt);
      if (rng() < 0.5) {
        ctx.fillStyle = '#6a4a2a';
        ctx.fillRect(x, y - alt - 2, 1, 2);
      }
    }
  }
  return { canvas: c, topo };
}

function gerarArvoreGrande(W, H, B, rng) {
  const esquerda = rng() < 0.5;
  if (B.grande === 'pinheiro') {
    const alt = Math.round(H * entre(rng, 0.78, 0.92));
    const img = pinheiro(alt, B.copa);
    const x = esquerda ? Math.round(entre(rng, -img.width * 0.25, 4)) : Math.round(W - img.width + entre(rng, -4, img.width * 0.25));
    return { copa: img, x, y: H - img.height + 2, tronco: null };
  }
  const r = inteiro(rng, 19, 25);
  const copa = copaRedonda(r, B.copa, rng, 9);
  const cx = esquerda ? inteiro(rng, -6, 6) : W - inteiro(rng, -6, 6);
  const cy = Math.round(H * entre(rng, 0.2, 0.3));
  const larg = 6;
  const tronco = pintarPixels(larg + 2, H - cy, (x, y) => {
    const curva = Math.round(Math.sin(y / 18) * 1);
    const xx = x - curva;
    if (xx < 0 || xx >= larg) return null;
    const v = xx / larg + (y % 7 === 0 && xx > 1 ? 0.25 : 0);
    return tom(v, x, y, TRONCO);
  });
  return { copa, x: cx - r, y: cy - r, tronco, troncoX: cx - larg / 2, troncoY: cy };
}

const TUFOS = [
  ['..g..', '.g.g.', 'g.gg.', '.ggg.'],
  ['...g.', '..g.g', '.g.gg', '.ggg.'],
];

// ------------------------------------------------------------------ template

export function criar({ W, H, rng, relogio, depuracao = {} }) {
  const sorteado = escolher(rng, Object.keys(BIOMAS));
  const biomaId = BIOMAS[depuracao.bioma] ? depuracao.bioma : sorteado;
  const B = BIOMAS[biomaId];
  const horizonte = Math.round(H * 0.56);
  const ceu = criarCeu({ W, H, horizonte, rng, quantasNuvens: inteiro(rng, 3, 5) });

  const longe = gerarMontanhas(W, H, horizonte, rng, B.longe, B.neve, entre(rng, 28, horizonte - 22), 6);
  const perto = gerarMontanhas(W, H, horizonte, rng, B.perto, B.neve, entre(rng, 10, 20), 1);
  const colinas = gerarColinas(W, H, horizonte, rng, B);
  const lago = B.lago ? gerarLago(W, horizonte, H, rng) : null;
  const chao = gerarChao(W, H, horizonte, rng, B, lago);
  const grande = gerarArvoreGrande(W, H, B, rng);

  const tufoSpr = TUFOS.map((m) => sprite(m, { g: B.chao[3] }, null));
  const tufos = Array.from({ length: Math.round(W / 9) }, () => ({ x: inteiro(rng, -2, W - 3), y: H - inteiro(rng, 3, 6) }));

  const yMinChao = lago ? lago.base + 5 : Math.max(...chao.topo) + 6;
  const fauna = criarFauna({
    W, H, rng, elenco: B.elenco, lago,
    chao: { yMin: Math.min(yMinChao, H - 10), yMax: H - 5 },
    ceuMax: horizonte - 26,
  });

  let lagoCanvas = null;
  let lagoMascara = null;
  if (lago) {
    const alt = lago.base - lago.topo + 2;
    lagoCanvas = novoCanvas(W, alt);
    lagoMascara = pintarPixels(W, alt, (x, y) => (lago.dentro(x, y + lago.topo) ? '#ffffff' : null));
  }

  let t = 0;
  let alerta = false;

  function desenharLago(ctx) {
    const lctx = lagoCanvas.getContext('2d');
    const alt = lagoCanvas.height;
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, W, alt);
    for (let ly = 0; ly < alt; ly++) {
      const fonte = Math.max(0, horizonte - 1 - Math.floor(ly * 1.5));
      const onda = Math.round(Math.sin(ly * 1.7 + t * 1.6) * 0.8);
      lctx.drawImage(ceu.canvas, 0, fonte, W, 1, onda, ly, W, 1);
      lctx.drawImage(longe, 0, fonte, W, 1, onda, ly, W, 1);
      lctx.drawImage(perto, 0, fonte, W, 1, onda, ly, W, 1);
      lctx.drawImage(colinas.canvas, 0, fonte, W, 1, onda, ly, W, 1);
    }
    lctx.fillStyle = rgba('#1d4f7a', 0.32);
    lctx.fillRect(0, 0, W, alt);
    // brilhos andando na agua
    lctx.fillStyle = 'rgba(255,255,255,0.4)';
    for (let k = 0; k < 9; k++) {
      const y = (k * 5 + 2) % alt;
      const x = Math.round((k * 47 + t * (4 + (k % 3) * 2)) % (W + 10)) - 5;
      lctx.fillRect(x, y, 2 + (k % 3), 1);
    }
    lctx.globalCompositeOperation = 'destination-in';
    lctx.drawImage(lagoMascara, 0, 0);
    lctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(lagoCanvas, 0, lago.topo);
  }

  function desenharArvoreGrande(ctx) {
    const balanco = (fase) => Math.round(Math.sin(t * 1.1 + fase) * 1.15);
    if (grande.tronco) ctx.drawImage(grande.tronco, Math.round(grande.troncoX), grande.troncoY);
    const img = grande.copa;
    const fatias = 4;
    const altFatia = Math.ceil(img.height / fatias);
    for (let i = 0; i < fatias; i++) {
      const dx = balanco(i * 0.5) * ((fatias - i) / fatias);
      ctx.drawImage(img, 0, i * altFatia, img.width, altFatia, grande.x + dx, grande.y + i * altFatia, img.width, altFatia);
    }
  }

  function desenharTufos(ctx) {
    for (const tf of tufos) {
      const q = Math.sin(t * 2.2 - tf.x * 0.06) > 0.2 ? 1 : 0;
      ctx.drawImage(tufoSpr[q], tf.x, tf.y);
    }
  }

  // mini (pilula): coelho saltando sobre a grama que corre
  function desenharMini(ctx, w, h, tm) {
    const e = ceu.estado;
    const chaoY = h - Math.round(h * 0.28);
    for (let y = 0; y < chaoY; y++) {
      for (let x = 0; x < w; x++) {
        ctx.fillStyle = (y / chaoY) > limiar(x, y) ? e.horiz : e.topo;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    if (e.noite > 0.5) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(w * 0.2), 3, 1, 1);
      ctx.fillRect(Math.round(w * 0.55), 6, 1, 1);
      ctx.fillStyle = '#f1ecd6';
      ctx.fillRect(w - 7, 3, 3, 3);
    }
    const tinta = e.tinta;
    ctx.fillStyle = misturar(B.chao[1], tinta, 0.35);
    ctx.fillRect(0, chaoY, w, h - chaoY);
    ctx.fillStyle = misturar(B.chao[3], tinta, 0.35);
    for (let i = 0; i < 6; i++) {
      const x = Math.round(((i * 9 - tm * 18) % (w + 9) + w + 9) % (w + 9)) - 4;
      ctx.fillRect(x, chaoY - 1, 1, 2);
      ctx.fillRect(x + 2, chaoY, 1, 1);
    }
    const fase = (tm * 1.7) % 1;
    const pulo = Math.round(Math.sin(fase * Math.PI) * 5);
    const s = fauna.sprites.coelho;
    const img = fase < 0.75 ? s.salto[1] : s.sentado[1];
    ctx.drawImage(img, Math.round(w / 2 - img.width / 2), chaoY - img.height + 2 - pulo);
  }

  return {
    nome: B.nome,
    atualizar(dt) {
      t += dt;
      ceu.atualizar(dt, horaDecimal(relogio()));
      fauna.atualizar(dt, ceu.estado, t);
    },
    desenharFundo(ctx) {
      ceu.desenhar(ctx);
    },
    desenharMundo(ctx) {
      ctx.drawImage(longe, 0, 0);
      ctx.drawImage(perto, 0, 0);
      ctx.drawImage(colinas.canvas, 0, 0);
      if (lago) desenharLago(ctx);
      ctx.drawImage(chao.canvas, 0, 0);
      fauna.desenharTerra(ctx, t);
      desenharTufos(ctx);
      desenharArvoreGrande(ctx);
      fauna.desenharAr(ctx);
    },
    desenharLuzes(ctx) {
      fauna.desenharLuzes(ctx);
    },
    tinta() {
      return ceu.estado.tinta;
    },
    definirAlerta(ativo) {
      if (ativo && !alerta) fauna.soltarMensageiro();
      alerta = ativo;
    },
    desenharMini,
    legenda() {
      return null;
    },
  };
}
