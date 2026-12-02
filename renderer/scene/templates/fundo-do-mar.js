// Template FUNDO DO MAR: recife visto de lado. Superficie ondulando no alto, raios de luz
// descendo e balancando, cáusticas na areia, kelp e capim-marinho ao sabor da corrente, corais,
// anemona com peixes-palhaco, cardume, agua-viva pulsando, bolhas, caranguejo, e de vez em quando
// uma tartaruga ou uma arraia passando. A agua segue a hora real: turquesa de dia, dourada no fim
// da tarde e azul profunda a noite, quando corais, plancton e a agua-viva brilham.
// Variacoes sorteadas por dia: tema dos corais, rocha, lado do kelp, especies do cardume, bau ou
// ruina, tartaruga ou arraia, cor da agua-viva e da anemona, cavalo-marinho sim/nao.
// Depuracao: --bioma=tartaruga|arraia|bau|ruina|visita (separados por virgula; "visita" adianta o
// visitante e o caranguejo).
import { horaDecimal } from '../sky.js';
import { limiar, misturar, clarear, escurecer, hexRgb } from '../cor.js';
import { novoCanvas } from '../sprites.js';
import { entre, inteiro, escolher, embaralhar } from '../sorteio.js';
import { escrever, larguraTexto } from '../fonte.js';
import {
  TEMAS_CORAL, BRILHOS, ROCHAS, ESPECIES, CORES_AGUA_VIVA, NADADEIRA,
  construirBichos, sinosAguaViva, spritesOstra, pintarKelp, pintarLeque, formaLonge, pintarRecife, quadrosArraia,
} from './fundo-do-mar-arte.js';

// ------------------------------------------------------------------ a agua pela hora

const CHAVES = [
  { h: 0, sup: '#28468a', topo: '#123474', meio: '#0b2458', fundo: '#061638', tinta: '#5a68aa', raio: '#9ab0ff', forca: 0.22, bio: 1 },
  { h: 4.7, sup: '#2a488c', topo: '#143676', meio: '#0c265a', fundo: '#07183a', tinta: '#5c6aac', raio: '#9ab0ff', forca: 0.2, bio: 1 },
  { h: 5.6, sup: '#9a7ab0', topo: '#355890', meio: '#1c3a6c', fundo: '#10244c', tinta: '#9090bc', raio: '#ffc4d4', forca: 0.4, bio: 0.55 },
  { h: 6.6, sup: '#ffe0b4', topo: '#64b8c0', meio: '#2c84a0', fundo: '#175478', tinta: '#eadccc', raio: '#ffe6c0', forca: 0.75, bio: 0.08 },
  { h: 7.8, sup: '#d6fff6', topo: '#62dad4', meio: '#28aabc', fundo: '#146c9c', tinta: '#ffffff', raio: '#f2fff8', forca: 1, bio: 0 },
  { h: 16.3, sup: '#d6fff6', topo: '#62dad4', meio: '#28aabc', fundo: '#146c9c', tinta: '#ffffff', raio: '#f2fff8', forca: 1, bio: 0 },
  { h: 17.4, sup: '#fff2c0', topo: '#94d2b4', meio: '#3a9ea8', fundo: '#185e88', tinta: '#fff2d8', raio: '#fff0b8', forca: 1, bio: 0 },
  { h: 18.3, sup: '#ffe2a0', topo: '#f0c47a', meio: '#78a8a0', fundo: '#204e78', tinta: '#ffdcac', raio: '#ffd890', forca: 0.95, bio: 0.04 },
  { h: 19.1, sup: '#c47c90', topo: '#56608e', meio: '#26426e', fundo: '#122a50', tinta: '#a894b4', raio: '#ffb4a4', forca: 0.4, bio: 0.45 },
  { h: 20.0, sup: '#2c4888', topo: '#143676', meio: '#0c2558', fundo: '#061638', tinta: '#5a68aa', raio: '#9ab0ff', forca: 0.22, bio: 1 },
  { h: 24, sup: '#28468a', topo: '#123474', meio: '#0b2458', fundo: '#061638', tinta: '#5a68aa', raio: '#9ab0ff', forca: 0.22, bio: 1 },
];

export function estadoMar(hora) {
  const h = ((hora % 24) + 24) % 24;
  let i = 0;
  while (i < CHAVES.length - 2 && CHAVES[i + 1].h <= h) i++;
  const a = CHAVES[i];
  const b = CHAVES[i + 1];
  const t = (h - a.h) / (b.h - a.h);
  const r = { hora: h };
  for (const k of ['sup', 'topo', 'meio', 'fundo', 'tinta', 'raio']) r[k] = misturar(a[k], b[k], t);
  r.forca = a.forca + (b.forca - a.forca) * t;
  r.bio = a.bio + (b.bio - a.bio) * t;
  return r;
}

// cor RGBA empacotada para Uint32Array (little-endian: ABGR)
const empacotar = ([r, g, b], a) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;

const CORES_ANEMONA = [
  { corpo: ['#f4c6a6', '#d89a7c'], tent: '#f6b0c8', ponta: '#b25ad6', brilho: '#ff7ae8' },
  { corpo: ['#b8d890', '#88b064'], tent: '#c4e69a', ponta: '#ff6ab0', brilho: '#7affb8' },
  { corpo: ['#f0d0a0', '#c8a070'], tent: '#ffd8a0', ponta: '#ff8a4a', brilho: '#ffc060' },
];

// ------------------------------------------------------------------ template

export function criar({ W, H, rng, relogio, depuracao = {} }) {
  const flags = new Set(String(depuracao.bioma ?? '').split(',').map((s) => s.trim()).filter(Boolean));
  const S = Math.round(H * 0.13);
  const yAreia = Math.round(H * 0.8);
  const ladoKelp = rng() < 0.5 ? 'esq' : 'dir';
  const X = (f) => (ladoKelp === 'esq' ? Math.round(f * W) : Math.round((1 - f) * W) - 1);
  const dirMeio = ladoKelp === 'esq' ? 1 : -1;
  const tema = escolher(rng, Object.keys(TEMAS_CORAL));
  const rocha = escolher(rng, Object.keys(ROCHAS));
  let objeto = rng() < 0.6 ? 'bau' : 'ruina';
  if (flags.has('bau')) objeto = 'bau';
  if (flags.has('ruina')) objeto = 'ruina';
  let visitante = rng() < 0.5 ? 'tartaruga' : 'arraia';
  if (flags.has('tartaruga')) visitante = 'tartaruga';
  if (flags.has('arraia')) visitante = 'arraia';
  const especies = embaralhar(rng, Object.keys(ESPECIES));
  const corViva = escolher(rng, CORES_AGUA_VIVA);
  const corAnemona = escolher(rng, CORES_ANEMONA);
  const temCavalo = rng() < 0.55;
  const brilhos = BRILHOS[tema];

  const bichos = construirBichos(rng, especies[0], especies[1]);
  const sinos = sinosAguaViva(corViva);
  const ostraSpr = spritesOstra();
  const arraiaQ = visitante === 'arraia' ? quadrosArraia() : null;

  // ---- pintura estatica
  const recife = pintarRecife({ W, H, S, yAreia, rng, X, tema, rocha, objeto });
  const { areiaTopo, ehAreia } = recife;
  const longe = formaLonge(W, H, S, yAreia, rng);

  const leque = pintarLeque(rng, inteiro(rng, 8, 11), TEMAS_CORAL[tema].lilas);
  const lequeX = X(0.79);
  let lequeBase = recife.rochaTopo + 6;
  {
    const c = recife.canvas.getContext('2d').getImageData(lequeX, 0, 1, H).data;
    for (let y = 0; y < H; y++) {
      if (c[y * 4 + 3] > 0) {
        lequeBase = y + 2;
        break;
      }
    }
  }

  // bioluminescencia: pontos nos corais (do recife e do leque)
  const pontosBio = [
    ...recife.bio,
    ...leque.bio.map((p) => ({ x: lequeX - leque.bx + p.x, y: lequeBase - leque.by + p.y })),
  ].map((p, i) => ({ ...p, fase: (i * 2.39) % 6.28, vel: 0.5 + ((i * 7) % 5) * 0.12, cor: brilhos[i % brilhos.length] }));

  // kelp na frente, do lado sorteado
  const kelps = [];
  const nKelp = inteiro(rng, 3, 4);
  for (let i = 0; i < nKelp; i++) {
    const f = 0.025 + i * entre(rng, 0.05, 0.065);
    const x = X(f);
    const base = Math.min(H - 2, areiaTopo[Math.max(0, Math.min(W - 1, x))] + inteiro(rng, 3, 12));
    const topo = S + inteiro(rng, 1, 16);
    const k = pintarKelp(rng, base - topo);
    kelps.push({ ...k, x, base, topo, fase: rng() * 6, amp: entre(rng, 2.5, 4) });
  }
  kelps.sort((a, b) => a.base - b.base);

  // capim-marinho em touceiras na frente
  const capim = [];
  const CAPIM = ['#2e7a4e', '#46985a', '#66b462', '#98d070'];
  for (const [f0, f1, n] of [[0.12, 0.24, 9], [0.44, 0.5, 5], [0.9, 0.99, 7], [0.62, 0.66, 4]]) {
    const yBase = H - inteiro(rng, 1, 6);
    for (let i = 0; i < n; i++) {
      const x = X(entre(rng, f0, f1));
      capim.push({ x, y: yBase + inteiro(rng, -1, 1), alt: inteiro(rng, 5, 13), fase: rng() * 6, cor: inteiro(rng, 0, 2) });
    }
  }
  capim.sort((a, b) => a.cor - b.cor);

  // ostra na frente (abre no alerta)
  const ostra = { x: X(0.27) - 6, y: H - 12 };

  // ---- agua: degrade + silhuetas ao longe, repintado quando o minuto muda
  const agua = novoCanvas(W, H);
  const actx = agua.getContext('2d');
  let estado = estadoMar(12);
  let horaPintada = -99;

  function pintarAgua() {
    const N = 10;
    const pal = Array.from({ length: N }, (_, i) => {
      const f = i / (N - 1);
      return hexRgb(f < 0.45 ? misturar(estado.topo, estado.meio, f / 0.45) : misturar(estado.meio, estado.fundo, (f - 0.45) / 0.55));
    });
    const obj = hexRgb(escurecer(misturar(estado.fundo, '#1a1030', 0.25), 0.2));
    const sup = hexRgb(estado.sup);
    const supEsc = hexRgb(misturar(estado.sup, estado.topo, 0.45));
    const img = actx.createImageData(W, H);
    const d = img.data;
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    for (let y = 0; y < H; y++) {
      const f = Math.max(0, Math.min(1, (y - S) / (yAreia - S))) * (N - 1);
      const lo = Math.floor(f);
      const fr = f - lo;
      for (let x = 0; x < W; x++) {
        let c;
        if (y < S) c = (S - y) / 6 > limiar(x, y) ? supEsc : sup;
        else c = pal[fr > limiar(x, y) ? Math.min(lo + 1, N - 1) : lo];
        const n = longe[y * W + x];
        if (n && y >= S) {
          const borda = n === 2 && longe[(y - 1) * W + x] !== 2;
          c = mix(obj, c, n === 1 ? 0.66 : borda ? 0.62 : 0.46);
        }
        const i = (y * W + x) * 4;
        d[i] = c[0];
        d[i + 1] = c[1];
        d[i + 2] = c[2];
        d[i + 3] = 255;
      }
    }
    actx.putImageData(img, 0, 0);
  }

  // ---- raios de luz: faixas inclinadas e pontilhadas, recalculadas a cada quadro
  const inclinacao = entre(rng, 0.16, 0.32) * (rng() < 0.5 ? 1 : -1);
  const nRaios = inteiro(rng, 5, 7);
  const raios = Array.from({ length: nRaios }, (_, i) => ({
    x: ((i + 0.2 + rng() * 0.6) * W * 1.3) / nRaios - W * 0.15 - inclinacao * H * 0.4,
    larg: entre(rng, 3, 10),
    comp: entre(rng, 0.55, 1),
    fase: rng() * 6.28,
    vel: entre(rng, 0.07, 0.16),
    forca: entre(rng, 0.55, 1),
  }));
  const raiosCanvas = novoCanvas(W, H);
  const rctx = raiosCanvas.getContext('2d');
  const raiosImg = rctx.createImageData(W, H);
  const raios32 = new Uint32Array(raiosImg.data.buffer);

  // ---- causticas na areia
  const yC0 = Math.min(...areiaTopo);
  const caustCanvas = novoCanvas(W, H - yC0);
  const cctx = caustCanvas.getContext('2d');
  const caustImg = cctx.createImageData(W, H - yC0);
  const caust32 = new Uint32Array(caustImg.data.buffer);

  // ---- bichos
  let t = 0;
  let alerta = false;
  let esperaTexto = 0;
  const aleat = Math.random;

  const yAguaMin = S + 10;
  const yAguaMax = Math.max(yAguaMin + 10, recife.rochaTopo - 4);
  const novoAlvo = () => ({ x: entre(aleat, W * 0.14, W * 0.86), y: entre(aleat, yAguaMin + 4, yAguaMax) });

  const cardume = {
    x: W * 0.5, y: (yAguaMin + yAguaMax) / 2, vx: 9 * dirMeio, vy: 0, alvo: novoAlvo(), hist: [],
    peixes: Array.from({ length: inteiro(rng, 9, 13) }, (_, i) => ({
      atraso: i * 4 + inteiro(rng, 0, 4), oy: entre(rng, -7, 7), ox: entre(rng, -4, 4), fase: rng() * 6.28, dir: dirMeio,
    })),
  };

  let cardume2 = null;
  let espera2 = entre(aleat, 12, 30);

  const anem = { x: recife.anemona.x, y: recife.anemona.y };
  const tentaculos = Array.from({ length: 17 }, (_, i) => ({
    dx: (i - 8) * 0.8, abre: (i - 8) * 0.12, comp: 6 + ((i * 5) % 4) + (Math.abs(i - 8) < 4 ? 2 : 0), fase: i * 0.7,
  }));
  const palhacos = [0, 1].map((i) => ({
    x: anem.x + (i ? 5 : -4), y: anem.y - 8 - i * 2, alvo: null, espera: i * 0.8, dir: i ? -1 : 1, t: i * 0.3, escala: i,
  }));

  const viva = { x: 0, y: 0, fase: 0, vy: 0, alfa: 0, modo: 'esperando', espera: entre(aleat, 1, 6), deriva: 0 };
  function nascerViva() {
    viva.x = entre(aleat, W * 0.3, W * 0.7);
    viva.y = entre(aleat, yAreia - 22, yAreia - 10);
    viva.fase = aleat();
    viva.vy = 0;
    viva.alfa = 0;
    viva.modo = 'subindo';
    viva.deriva = entre(aleat, -1.5, 1.5);
  }
  nascerViva();
  viva.y = entre(aleat, S + 30, yAreia - 30);
  viva.alfa = 1;

  let visita = null;
  let esperaVisita = flags.has('visita') ? 1 : entre(aleat, 14, 40);
  let caranguejo = null;
  let esperaCaranguejo = flags.has('visita') ? 2 : entre(aleat, 8, 25);

  const bolhas = [];
  let esperaBau = entre(aleat, 2, 5);
  let esperaSolta = 1;
  const respingos = [];

  const plancton = Array.from({ length: Math.round(W / 6) }, () => ({
    x: aleat() * W, y: entre(aleat, S + 2, H - 4), fase: aleat() * 6.28, vel: entre(aleat, 0.6, 1.6), brilha: aleat() < 0.55,
  }));

  const cavalo = temCavalo ? { x: X(0.215), y: Math.round(H * entre(rng, 0.5, 0.6)), dir: dirMeio, fase: rng() * 6 } : null;

  // texto de bolhas do alerta: pixels de "5 min" sobem juntos da ostra e se desfazem na superficie
  const pixelsTexto = (() => {
    const w = larguraTexto('5 min');
    const c = novoCanvas(w, 5);
    escrever(c.getContext('2d'), '5 min', 0, 0, '#ffffff');
    const d = c.getContext('2d').getImageData(0, 0, w, 5).data;
    const lista = [];
    for (let y = 0; y < 5; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 0) lista.push({ x: x - Math.floor(w / 2), y, jx: aleat() - 0.5, jy: aleat() - 0.5 });
    return lista;
  })();
  let texto = null;

  function soltarBolha(x, y, r0 = 0) {
    bolhas.push({ x, y, x0: x, r: r0, vy: entre(aleat, 7, 11) + r0 * 2, fase: aleat() * 6.28, cresce: entre(aleat, 18, 40), subiu: 0 });
  }

  // ------------------------------------------------------------------ atualizar

  function atualizarCardume(dt) {
    const c = cardume;
    if (Math.hypot(c.alvo.x - c.x, c.alvo.y - c.y) < 8) c.alvo = novoAlvo();
    const dx = c.alvo.x - c.x;
    const dy = c.alvo.y - c.y;
    const d = Math.hypot(dx, dy) || 1;
    const vel = 10 + Math.sin(t * 0.3) * 2;
    const k = Math.min(1, dt * 0.9);
    c.vx += ((dx / d) * vel - c.vx) * k;
    c.vy += ((dy / d) * vel * 0.6 - c.vy) * k;
    c.x += c.vx * dt;
    c.y += c.vy * dt + Math.sin(t * 0.9) * 2 * dt;
    c.hist.push({ x: c.x, y: c.y, vx: c.vx });
    if (c.hist.length > 90) c.hist.shift();
    for (const p of c.peixes) {
      const h = c.hist[Math.max(0, c.hist.length - 1 - p.atraso)];
      if (Math.abs(h.vx) > 1.2) p.dir = h.vx > 0 ? 1 : -1;
    }
  }

  function atualizarCardume2(dt) {
    if (!cardume2) {
      espera2 -= dt;
      if (espera2 <= 0) {
        const dir = aleat() < 0.5 ? 1 : -1;
        cardume2 = {
          dir, x: dir > 0 ? -20 : W + 20, y: entre(aleat, yAguaMin + 10, yAguaMax + 14), vel: entre(aleat, 12, 16),
          peixes: Array.from({ length: inteiro(aleat, 5, 8) }, (_, i) => ({ ox: -i * 6 - aleat() * 3, oy: entre(aleat, -4, 4), fase: aleat() * 6 })),
        };
      }
      return;
    }
    cardume2.x += cardume2.dir * cardume2.vel * dt;
    if ((cardume2.dir > 0 && cardume2.x > W + 60) || (cardume2.dir < 0 && cardume2.x < -60)) {
      cardume2 = null;
      espera2 = entre(aleat, 25, 60);
    }
  }

  function atualizarPalhacos(dt) {
    for (const p of palhacos) {
      p.t += dt;
      if (!p.alvo) {
        p.espera -= dt;
        if (p.espera <= 0) p.alvo = { x: anem.x + entre(aleat, -8, 8), y: anem.y - entre(aleat, 3, 13) };
        continue;
      }
      const dx = p.alvo.x - p.x;
      const dy = p.alvo.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.6) {
        p.alvo = null;
        p.espera = entre(aleat, 0.4, 2.2);
        continue;
      }
      const v = Math.min(d, 7 * dt);
      p.x += (dx / d) * v;
      p.y += (dy / d) * v;
      if (Math.abs(dx) > 0.5) p.dir = dx > 0 ? 1 : -1;
    }
  }

  function atualizarViva(dt) {
    if (viva.modo === 'esperando') {
      viva.espera -= dt;
      if (viva.espera <= 0) nascerViva();
      return;
    }
    const antes = viva.fase;
    viva.fase = (viva.fase + dt / 2.6) % 1;
    if (antes < 0.1 && viva.fase >= 0.1) viva.vy = -9;
    viva.vy += (0.9 - viva.vy) * Math.min(1, dt * 1.3);
    viva.y += viva.vy * dt;
    viva.x += (viva.deriva + Math.sin(t * 0.2) * 1.2) * dt;
    if (viva.modo === 'subindo') {
      viva.alfa = Math.min(1, viva.alfa + dt / 3);
      if (viva.y < S + 18 || viva.x < -12 || viva.x > W + 12) viva.modo = 'sumindo';
    } else if (viva.modo === 'sumindo') {
      viva.alfa -= dt / 3;
      if (viva.alfa <= 0) {
        viva.modo = 'esperando';
        viva.espera = entre(aleat, 6, 18);
      }
    }
  }

  function atualizarVisita(dt) {
    if (!visita) {
      esperaVisita -= dt;
      if (esperaVisita <= 0) {
        const dir = aleat() < 0.5 ? 1 : -1;
        visita = { dir, x: dir > 0 ? -34 : W + 34, y: entre(aleat, yAguaMin + 6, yAguaMin + 26), t: 0, vel: visitante === 'tartaruga' ? 7 : 9, bolha: 3 };
      }
      return;
    }
    visita.t += dt;
    visita.x += visita.dir * visita.vel * dt;
    visita.y += Math.sin(visita.t * 0.5) * 1.5 * dt;
    if (visitante === 'tartaruga') {
      visita.bolha -= dt;
      if (visita.bolha <= 0) {
        visita.bolha = entre(aleat, 4, 9);
        for (let i = 0; i < 2; i++) soltarBolha(visita.x + visita.dir * 12, visita.y - 2 - i * 2, 0);
      }
    }
    if (visita.x < -40 || visita.x > W + 40) {
      visita = null;
      esperaVisita = entre(aleat, 50, 110);
    }
  }

  function atualizarCaranguejo(dt) {
    if (!caranguejo) {
      esperaCaranguejo -= dt;
      if (esperaCaranguejo <= 0) {
        const dir = aleat() < 0.5 ? 1 : -1;
        caranguejo = { dir, x: dir > 0 ? -10 : W + 10, y: H - inteiro(aleat, 3, 6), parada: entre(aleat, W * 0.3, W * 0.7), pausa: 0, t: 0, parou: false };
      }
      return;
    }
    const c = caranguejo;
    c.t += dt;
    if (!c.parou && Math.abs(c.x - c.parada) < 1) {
      c.parou = true;
      c.pausa = entre(aleat, 2, 4);
    }
    if (c.pausa > 0) {
      c.pausa -= dt;
      return;
    }
    c.x += c.dir * 9 * dt;
    if (c.x < -14 || c.x > W + 14) {
      caranguejo = null;
      esperaCaranguejo = entre(aleat, 25, 60);
    }
  }

  function atualizarBolhas(dt) {
    esperaBau -= dt;
    if (esperaBau <= 0 && recife.fonteBolhas) {
      esperaBau = entre(aleat, 4, 9);
      const n = inteiro(aleat, 3, 6);
      for (let i = 0; i < n; i++) soltarBolha(recife.fonteBolhas.x + entre(aleat, -2, 2), recife.fonteBolhas.y + i * 3, i === 0 ? 1 : 0);
    }
    esperaSolta -= dt;
    if (esperaSolta <= 0) {
      esperaSolta = entre(aleat, 1.5, 4);
      const x = inteiro(aleat, 4, W - 5);
      soltarBolha(x, areiaTopo[x] + 2, 0);
      if (aleat() < 0.25) soltarBolha(anem.x + entre(aleat, -3, 3), anem.y - 6, 0);
    }
    for (const b of bolhas) {
      b.y -= b.vy * dt;
      b.subiu += b.vy * dt;
      b.x = b.x0 + Math.sin(b.subiu * 0.18 + b.fase) * 1.1;
      if (b.subiu > b.cresce && b.r < 2) {
        b.r++;
        b.cresce += entre(aleat, 25, 45);
        b.vy += 1.5;
      }
    }
    for (let i = bolhas.length - 1; i >= 0; i--) {
      if (bolhas[i].y < S + 1) {
        respingos.push({ x: bolhas[i].x, vida: 0 });
        bolhas.splice(i, 1);
      }
    }
    for (const r of respingos) r.vida += dt;
    for (let i = respingos.length - 1; i >= 0; i--) if (respingos[i].vida > 0.35) respingos.splice(i, 1);
    for (const p of plancton) {
      p.y += 0.7 * p.vel * dt;
      p.x += Math.sin(t * 0.3 + p.fase) * 0.8 * dt + 0.5 * dt;
      if (p.y > H - 2) {
        p.y = S + 2;
        p.x = aleat() * W;
      }
      if (p.x > W) p.x -= W;
    }
    if (texto) {
      texto.y -= 5 * dt;
      texto.t += dt;
      if (texto.y < S - 4) texto = null;
    }
    if (alerta) {
      esperaTexto -= dt;
      if (esperaTexto <= 0) soltarTexto();
    }
  }

  function soltarTexto() {
    texto = { x: ostra.x + 6, y: ostra.y - 8, t: 0 };
    esperaTexto = 75;
  }

  // ------------------------------------------------------------------ desenho

  // faixa da superficie (de S-4 a S+3) montada num ImageData pequeno a cada quadro
  const SUP_Y0 = S - 4;
  const SUP_H = 8;
  const supCanvas = novoCanvas(W, SUP_H);
  const sctx = supCanvas.getContext('2d');
  const supImg = sctx.createImageData(W, SUP_H);
  const sup32 = new Uint32Array(supImg.data.buffer);

  function desenharSuperficie(ctx) {
    const cSup = empacotar(hexRgb(estado.sup), 255);
    const cClaro = empacotar(hexRgb(clarear(estado.sup, 0.55)), 255);
    const cMeio = empacotar(hexRgb(misturar(estado.sup, estado.topo, 0.25)), 255);
    const cBranco = empacotar([255, 255, 255], 255);
    sup32.fill(0);
    const fase = Math.floor(t * 2);
    for (let x = 0; x < W; x++) {
      const ys = S + Math.round(Math.sin(x * 0.16 + t * 1.1) * 0.9 + Math.sin(x * 0.05 - t * 0.5 + 1) * 0.9);
      const l = ys - SUP_Y0;
      for (let y = 1; y < l; y++) sup32[y * W + x] = cSup;
      if (l >= 0 && l < SUP_H) sup32[l * W + x] = cClaro;
      if (l + 1 < SUP_H && limiar(x, fase) < 0.4) sup32[(l + 1) * W + x] = cMeio;
      if (l - 1 >= 0 && Math.sin(x * 0.45 + t * 1.6) * Math.sin(x * 0.13 - t * 0.7) > 0.72) sup32[(l - 1) * W + x] = cBranco;
    }
    for (const r of respingos) {
      const k = Math.round(r.vida * 6);
      for (const x of [Math.round(r.x) - k, Math.round(r.x) + k]) if (x >= 0 && x < W) sup32[(S - SUP_Y0) * W + x] = cClaro;
    }
    sctx.putImageData(supImg, 0, 0);
    ctx.drawImage(supCanvas, 0, SUP_Y0);
  }

  let tRaios = -1;
  function desenharRaios(ctx) {
    const forca = estado.forca;
    if (forca < 0.03) return;
    // os raios andam devagar: recalcular a cada ~0,12 s basta
    if (tRaios < 0 || t - tRaios > 0.12 || t < tRaios) {
      tRaios = t;
      calcularRaios(forca);
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(raiosCanvas, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  }

  function calcularRaios(forca) {
    raios32.fill(0);
    const cor = hexRgb(estado.raio);
    const fraco = empacotar(cor, 40);
    const forte = empacotar(cor, 74);
    const yFim = yAreia + 6;
    for (const r of raios) {
      const x0 = r.x + Math.sin(t * r.vel + r.fase) * 7;
      const pulso = 0.72 + 0.28 * Math.sin(t * r.vel * 2.3 + r.fase * 1.7);
      for (let y = S + 1; y < yFim; y++) {
        const d = (y - S) / (yFim - S);
        if (d > r.comp) break;
        const fade = (1 - d / r.comp) ** 1.15;
        const cx = x0 + inclinacao * (y - S);
        const hw = r.larg * 0.5 * (1 + d * 0.9);
        const I = forca * r.forca * pulso * fade;
        const xa = Math.max(0, Math.floor(cx - hw - 1));
        const xb = Math.min(W - 1, Math.ceil(cx + hw + 1));
        for (let x = xa; x <= xb; x++) {
          const p = 1 - Math.abs(x + 0.5 - cx) / (hw + 1);
          if (p <= 0) continue;
          const v = I * Math.min(1, p * 2.2);
          const l = limiar(x, y);
          if (v <= l) continue;
          const i = y * W + x;
          const novo = v > 0.6 + l * 0.4 ? forte : fraco;
          if (novo > raios32[i]) raios32[i] = novo;
        }
      }
    }
    rctx.putImageData(raiosImg, 0, 0);
  }

  let tCaust = -1;
  function desenharCausticas(ctx) {
    const forca = estado.forca;
    if (forca < 0.05) return;
    if (tCaust < 0 || t - tCaust > 0.1 || t < tCaust) {
      tCaust = t;
      calcularCausticas(forca);
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(caustCanvas, 0, yC0);
    ctx.globalCompositeOperation = 'source-over';
  }

  function calcularCausticas(forca) {
    caust32.fill(0);
    const cor = hexRgb(estado.raio);
    const fraco = empacotar(cor, Math.round(36 * forca));
    const forte = empacotar(cor, Math.round(70 * forca));
    const h = H - yC0;
    for (let yy = 0; yy < h; yy++) {
      const y = yy + yC0;
      const prof = 1.4 + (y - yAreia) * 0.04;
      for (let x = 0; x < W; x++) {
        if (!ehAreia[y * W + x]) continue;
        const ys = y * 1.9;
        const v = Math.sin(x * 0.3 / prof + t * 0.7 + Math.sin(ys * 0.28 + t * 0.5) * 1.6)
          + Math.sin(x * 0.17 / prof - t * 0.5 + ys * 0.23 + Math.sin(x * 0.09 + t * 0.35) * 1.3);
        const a = Math.abs(v);
        if (a > 0.36) continue;
        const k = 1 - a / 0.36;
        if (k * 0.9 < limiar(x, y) * 0.8) continue;
        caust32[yy * W + x] = k > 0.6 ? forte : fraco;
      }
    }
    cctx.putImageData(caustImg, 0, 0);
  }

  function desenharCardume(ctx) {
    const c = cardume;
    const n = c.hist.length;
    if (!n) return;
    for (const p of c.peixes) {
      const h = c.hist[Math.max(0, n - 1 - p.atraso)];
      const x = Math.round(h.x + p.ox + Math.sin(t * 1.1 + p.fase) * 0.7);
      const y = Math.round(h.y + p.oy + Math.sin(t * 1.5 + p.fase) * 0.8);
      const q = Math.floor(t * 7 + p.fase) % 2 ? 'a' : 'b';
      const img = bichos.peixe[q][p.dir];
      ctx.drawImage(img, x - 3, y - 1);
    }
  }

  function desenharCardume2(ctx) {
    if (!cardume2) return;
    ctx.globalAlpha = 0.72;
    for (const p of cardume2.peixes) {
      const x = Math.round(cardume2.x + cardume2.dir * p.ox);
      const y = Math.round(cardume2.y + p.oy + Math.sin(t * 1.3 + p.fase + p.ox * 0.2) * 1.5);
      const q = Math.floor(t * 8 + p.fase) % 2 ? 'a' : 'b';
      ctx.drawImage(bichos.peixe2[q][cardume2.dir], x - 3, y - 1);
    }
    ctx.globalAlpha = 1;
  }

  function desenharPalhaco(ctx, p) {
    const q = Math.floor(p.t * 5) % 2 ? 'a' : 'b';
    const img = bichos.palhaco[q][p.dir];
    const y = Math.round(p.y + Math.sin(p.t * 2 + p.escala) * 0.6);
    ctx.drawImage(img, Math.round(p.x - img.width / 2), y - Math.floor(img.height / 2));
  }

  function desenharAnemona(ctx) {
    const { x, y } = anem;
    ctx.fillStyle = corAnemona.corpo[1];
    ctx.fillRect(x - 5, y - 3, 11, 4);
    ctx.fillStyle = corAnemona.corpo[0];
    ctx.fillRect(x - 4, y - 4, 9, 1);
    ctx.fillRect(x - 5, y - 3, 4, 2);
    // peixe escondido fica atras dos tentaculos
    for (const p of palhacos) if (p.y > y - 6) desenharPalhaco(ctx, p);
    for (const tt of tentaculos) {
      for (let k = 0; k <= tt.comp; k++) {
        const px = x + tt.dx + tt.abre * k * 1.6 + Math.sin(t * 1.5 + tt.fase - k * 0.4) * k * 0.2;
        const py = y - 4 - k * 0.9;
        ctx.fillStyle = k === tt.comp ? corAnemona.ponta : k < 2 ? corAnemona.corpo[0] : corAnemona.tent;
        ctx.fillRect(Math.round(px), Math.round(py), 1, 1);
      }
    }
    for (const p of palhacos) if (p.y <= y - 6) desenharPalhaco(ctx, p);
  }

  function pontaTentaculo(tt) {
    const k = tt.comp;
    return {
      x: Math.round(anem.x + tt.dx + tt.abre * k * 1.6 + Math.sin(t * 1.5 + tt.fase - k * 0.4) * k * 0.2),
      y: Math.round(anem.y - 4 - k * 0.9),
    };
  }

  function desenharViva(ctx) {
    if (viva.modo === 'esperando' || viva.alfa <= 0) return;
    const f = viva.fase;
    const q = f < 0.1 ? 3 : f < 0.28 ? 2 : f < 0.45 ? 1 : 0;
    const s = sinos[q];
    const bx = Math.round(viva.x);
    const by = Math.round(viva.y);
    // tentaculos finos abrindo em cone, esmaecendo nas pontas
    ctx.fillStyle = corViva.tentaculo;
    const estica = Math.max(0, -viva.vy) * 0.3;
    const largura = s.w / 2 - 0.5;
    for (let i = 0; i < 6; i++) {
      const off = ((i - 2.5) / 2.5) * largura;
      const comp = 9 + (i % 3) * 3 + estica;
      for (let k = 0; k < comp; k++) {
        const x = bx + off * (1 + k * 0.025) + Math.sin(t * 1.8 - k * 0.35 + i * 1.3) * (0.3 + k * 0.09);
        ctx.globalAlpha = viva.alfa * 0.6 * (1 - k / comp) ** 0.7;
        ctx.fillRect(Math.round(x), by + 1 + k, 1, 1);
      }
    }
    // bracos orais no meio, mais grossos e franjados
    ctx.fillStyle = corViva.miolo;
    for (let i = 0; i < 2; i++) {
      const comp = 6 + i + estica * 0.5;
      for (let k = 0; k < comp; k++) {
        const x = bx + (i ? 0.6 : -1.4) + Math.sin(t * 2.4 - k * 0.6 + i * 2) * (0.6 + k * 0.12);
        ctx.globalAlpha = viva.alfa * 0.75 * (1 - k / (comp + 2));
        ctx.fillRect(Math.round(x), by + 1 + k, k % 3 === 1 ? 2 : 1, 1);
      }
    }
    ctx.globalAlpha = viva.alfa * 0.88;
    ctx.drawImage(s.img, bx - 5, by - s.h);
    ctx.globalAlpha = 1;
  }

  function desenharTartaruga(ctx, v) {
    const img = bichos.tartaruga[v.dir];
    const x0 = Math.round(v.x - img.width / 2);
    const y0 = Math.round(v.y - img.height / 2);
    const espelho = (dx) => (v.dir > 0 ? x0 + dx : x0 + img.width - 1 - dx);
    const remo = Math.sin(v.t * 1.6);
    // nadadeira de tras (atras do corpo)
    const nadadeira = (ax, ay, comp, ang, grossa) => {
      for (let k = 0; k < comp; k++) {
        const dx = -Math.cos(ang) * k;
        const dy = Math.sin(ang) * k;
        const px = espelho(Math.round(ax + dx));
        const py = Math.round(y0 + ay + dy);
        ctx.fillStyle = NADADEIRA.contorno;
        ctx.fillRect(px, py - 1, 1, 1);
        ctx.fillStyle = k < comp - 2 && grossa ? NADADEIRA.escuro : NADADEIRA.claro;
        ctx.fillRect(px, py, 1, 1);
        if (grossa && k < comp - 2) {
          ctx.fillStyle = NADADEIRA.escuro;
          ctx.fillRect(px, py + 1, 1, 1);
          ctx.fillStyle = NADADEIRA.contorno;
          ctx.fillRect(px, py + 2, 1, 1);
        } else {
          ctx.fillStyle = NADADEIRA.contorno;
          ctx.fillRect(px, py + 1, 1, 1);
        }
      }
    };
    nadadeira(4, 7, 4, 0.5 + remo * 0.25, false);
    ctx.drawImage(img, x0, y0);
    nadadeira(16, 7, 9, 0.55 + remo * 0.6, true);
  }

  function desenharArraia(ctx, v) {
    const q = Math.floor(((v.t * 0.45) % 1) * 8);
    const img = arraiaQ[v.dir][q];
    const ox = v.dir > 0 ? arraiaQ.cx : img.width - 1 - arraiaQ.cx;
    ctx.drawImage(img, Math.round(v.x) - ox, Math.round(v.y + Math.sin(v.t * 0.9) * 1.5) - arraiaQ.cy);
  }

  function desenharCaranguejo(ctx) {
    const c = caranguejo;
    if (!c) return;
    const parado = c.pausa > 0;
    const img = parado ? (Math.floor(c.t * 2.5) % 2 ? bichos.caranguejo.pinca : bichos.caranguejo.a) : Math.floor(c.t * 8) % 2 ? bichos.caranguejo.a : bichos.caranguejo.b;
    ctx.fillStyle = 'rgba(60,40,20,0.25)';
    ctx.fillRect(Math.round(c.x - 4), Math.round(c.y) + 1, 9, 1);
    ctx.drawImage(img, Math.round(c.x - img.width / 2), Math.round(c.y - img.height + 1));
  }

  function desenharKelp(ctx) {
    for (const k of kelps) {
      const h = k.base - k.topo;
      for (let r = 0; r < h; r += 2) {
        const frac = (h - r) / h;
        const off = Math.round(k.amp * Math.sin(t * 0.55 + k.fase - (h - r) * 0.025) * frac ** 1.3);
        ctx.drawImage(k.canvas, 0, r, k.larg, 2, k.x - k.meio + off, k.topo + r, k.larg, 2);
      }
      ctx.fillStyle = '#4a4a20';
      ctx.fillRect(k.x - 2, k.base - 1, 5, 2);
      ctx.fillStyle = '#6a6a2c';
      ctx.fillRect(k.x - 1, k.base - 2, 3, 1);
    }
  }

  function desenharCapim(ctx) {
    for (const c of capim) {
      ctx.fillStyle = CAPIM[c.cor];
      for (let k = 0; k < c.alt; k++) {
        const frac = k / c.alt;
        const x = c.x + Math.round(Math.sin(t * 0.9 + c.fase - k * 0.12) * frac * frac * 2.2);
        if (k === c.alt - 1) ctx.fillStyle = CAPIM[c.cor + 1];
        ctx.fillRect(x, c.y - k, 1, 1);
      }
    }
  }

  function desenharLeque(ctx) {
    const img = leque.canvas;
    const x0 = lequeX - leque.bx;
    const y0 = lequeBase - leque.by;
    for (let r = 0; r < img.height; r++) {
      const frac = 1 - r / img.height;
      const off = Math.round(Math.sin(t * 0.7 + 1) * frac * 1.3);
      ctx.drawImage(img, 0, r, img.width, 1, x0 + off, y0 + r, img.width, 1);
    }
  }

  function desenharCavalo(ctx) {
    if (!cavalo) return;
    const img = bichos.cavalo[cavalo.dir];
    const y = Math.round(cavalo.y + Math.sin(t * 1.1 + cavalo.fase) * 1.2);
    ctx.drawImage(img, cavalo.x - Math.floor(img.width / 2), y);
  }

  const bolhaSpr = [
    (() => { const c = novoCanvas(1, 1); const x = c.getContext('2d'); x.fillStyle = 'rgba(230,252,255,0.75)'; x.fillRect(0, 0, 1, 1); return c; })(),
    (() => {
      const c = novoCanvas(2, 2);
      const x = c.getContext('2d');
      x.fillStyle = 'rgba(220,248,255,0.55)';
      x.fillRect(0, 0, 2, 2);
      x.fillStyle = 'rgba(255,255,255,0.95)';
      x.fillRect(0, 0, 1, 1);
      return c;
    })(),
    (() => {
      const c = novoCanvas(3, 3);
      const x = c.getContext('2d');
      x.fillStyle = 'rgba(220,248,255,0.6)';
      x.fillRect(1, 0, 1, 1);
      x.fillRect(0, 1, 1, 1);
      x.fillRect(2, 1, 1, 1);
      x.fillRect(1, 2, 1, 1);
      x.fillStyle = 'rgba(220,248,255,0.18)';
      x.fillRect(1, 1, 1, 1);
      x.fillStyle = 'rgba(255,255,255,1)';
      x.fillRect(0, 0, 1, 1);
      return c;
    })(),
  ];

  function desenharBolhas(ctx) {
    for (const b of bolhas) ctx.drawImage(bolhaSpr[b.r], Math.round(b.x) - (b.r === 2 ? 1 : 0), Math.round(b.y));
    if (texto) {
      const perto = Math.max(0, 1 - (texto.y - S) / 34);
      const balanco = Math.sin(texto.t * 1.3) * 1.2;
      ctx.fillStyle = 'rgba(236,252,255,0.9)';
      for (const p of pixelsTexto) {
        const x = Math.round(texto.x + p.x + balanco + p.jx * perto * 10);
        const y = Math.round(texto.y + p.y + p.jy * perto * 6 + Math.sin(texto.t * 2 + p.x) * perto);
        if (perto > 0.85 && (p.x + p.y) % 3 === 0) continue;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  function desenharPlancton(ctx) {
    ctx.fillStyle = 'rgba(240,255,250,0.35)';
    for (const p of plancton) ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
  }

  // halo pontilhado (somado em 'lighter')
  function halo(ctx, cx, cy, R, cor, forca) {
    ctx.fillStyle = cor;
    for (let dy = -R; dy <= R; dy++) {
      for (let dx = -R; dx <= R; dx++) {
        const d = Math.hypot(dx, dy);
        if (d > R) continue;
        const v = (1 - d / R) ** 1.6 * forca;
        if (v > limiar(cx + dx, cy + dy)) ctx.fillRect(cx + dx, cy + dy, 1, 1);
      }
    }
  }

  function desenharBio(ctx) {
    const b = estado.bio;
    if (b < 0.05) return;
    ctx.globalCompositeOperation = 'lighter';
    for (const p of pontosBio) {
      const v = b * (0.45 + 0.55 * Math.sin(t * p.vel + p.fase));
      if (v < 0.15) continue;
      ctx.globalAlpha = Math.min(1, v);
      ctx.fillStyle = p.cor;
      ctx.fillRect(p.x, p.y, 1, 1);
      if (v > 0.55) {
        ctx.globalAlpha = (v - 0.55) * 0.9;
        ctx.fillRect(p.x - 1, p.y, 1, 1);
        ctx.fillRect(p.x + 1, p.y, 1, 1);
        ctx.fillRect(p.x, p.y - 1, 1, 1);
        ctx.fillRect(p.x, p.y + 1, 1, 1);
      }
    }
    // pontas da anemona
    ctx.globalAlpha = b * 0.8;
    ctx.fillStyle = corAnemona.brilho;
    for (const tt of tentaculos) {
      const p = pontaTentaculo(tt);
      ctx.fillRect(p.x, p.y, 1, 1);
    }
    // plancton aceso
    ctx.fillStyle = '#7affe8';
    for (const p of plancton) {
      if (!p.brilha) continue;
      const v = b * Math.max(0, Math.sin(t * p.vel + p.fase));
      if (v < 0.2) continue;
      ctx.globalAlpha = v;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
      if (v > 0.75) {
        ctx.globalAlpha = (v - 0.75) * 1.2;
        ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y), 3, 1);
        ctx.fillRect(Math.round(p.x), Math.round(p.y) - 1, 1, 3);
      }
    }
    ctx.globalAlpha = 1;
    // agua-viva
    if (viva.modo !== 'esperando' && viva.alfa > 0) {
      const f = 0.6 + 0.4 * Math.sin(viva.fase * Math.PI * 2);
      ctx.globalAlpha = viva.alfa * b;
      halo(ctx, Math.round(viva.x), Math.round(viva.y) - 3, 9, 'rgba(255,255,255,0.22)', 0.75 * f);
      halo(ctx, Math.round(viva.x), Math.round(viva.y) - 3, 5, corViva.brilho, 0.8 * f);
      ctx.globalAlpha = 1;
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function desenharPerola(ctx) {
    if (!alerta) return;
    const px = ostra.x + 6;
    const py = ostra.y + 3;
    const pulso = 0.55 + 0.25 * Math.sin(t * 1.6);
    ctx.globalCompositeOperation = 'lighter';
    halo(ctx, px, py, 7, 'rgba(255,214,150,0.35)', pulso);
    ctx.globalCompositeOperation = 'source-over';
  }

  // ------------------------------------------------------------------ mini (pilula)

  let miniCache = null;
  function spritesMini() {
    const tinta = misturar(estado.tinta, '#ffffff', 0.4);
    if (miniCache && miniCache.tinta === tinta) return miniCache;
    const tingir = (img) => {
      const c = novoCanvas(img.width, img.height);
      const x = c.getContext('2d');
      x.drawImage(img, 0, 0);
      x.globalCompositeOperation = 'multiply';
      x.fillStyle = tinta;
      x.fillRect(0, 0, img.width, img.height);
      x.globalCompositeOperation = 'destination-in';
      x.drawImage(img, 0, 0);
      return c;
    };
    miniCache = { tinta, a: tingir(bichos.palhaco.a[1]), b: tingir(bichos.palhaco.b[1]) };
    return miniCache;
  }

  function desenharMini(ctx, w, h, tm) {
    const e = estado;
    const areia = h - 4;
    const tons = [e.topo, misturar(e.topo, e.meio, 0.5), e.meio, misturar(e.meio, e.fundo, 0.5), e.fundo];
    for (let y = 0; y < h; y++) {
      const f = Math.min(0.999, y / areia) * (tons.length - 1);
      const lo = Math.floor(f);
      for (let x = 0; x < w; x++) {
        ctx.fillStyle = f - lo > limiar(x, y) ? tons[Math.min(lo + 1, tons.length - 1)] : tons[lo];
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = clarear(e.sup, 0.3);
    for (let x = 0; x < w; x++) ctx.fillRect(x, Math.sin(x * 0.5 + tm * 2) > 0.3 ? 0 : 1, 1, 1);
    // dois raios de luz
    if (e.forca > 0.1) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(${hexRgb(e.raio).join(',')},${0.22 * e.forca})`;
      for (let i = 0; i < 2; i++) {
        const x0 = w * (0.25 + i * 0.45) + Math.sin(tm * 0.3 + i * 2) * 2;
        for (let y = 1; y < areia; y++) {
          const cx = x0 + (y * 0.3);
          const hw = 1.2 + y * 0.06;
          for (let x = Math.floor(cx - hw); x <= cx + hw; x++) {
            if ((1 - y / areia) > limiar(x, y) * 1.2) ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    // areia e um capim balancando
    ctx.fillStyle = misturar('#f0daa6', e.tinta, 0.4);
    ctx.fillRect(0, areia, w, h - areia);
    ctx.fillStyle = misturar('#dcc08a', e.tinta, 0.4);
    for (let x = 0; x < w; x += 3) ctx.fillRect(x + (x % 2), areia + 2, 1, 1);
    ctx.fillStyle = misturar('#46985a', e.tinta, 0.35);
    for (const bx of [3, 5, w - 5]) {
      for (let k = 0; k < 7; k++) {
        ctx.fillRect(bx + Math.round(Math.sin(tm * 1.4 + bx - k * 0.3) * k * 0.2), areia - k, 1, 1);
      }
    }
    // peixe-palhaco nadando no lugar, soltando bolhas
    const s = spritesMini();
    const img = Math.floor(tm * 5) % 2 ? s.a : s.b;
    const fx = Math.round(w / 2 - img.width / 2 + Math.sin(tm * 0.8) * 2);
    const fy = Math.round(h * 0.5 - img.height / 2 + Math.sin(tm * 1.6) * 1.5);
    ctx.drawImage(img, fx, fy);
    ctx.fillStyle = 'rgba(236,252,255,0.85)';
    for (let i = 0; i < 3; i++) {
      const k = (tm * 0.6 + i / 3) % 1;
      const by = Math.round(fy + 1 - k * (fy + 2));
      const bx = Math.round(fx + img.width + 1 + Math.sin(k * 9 + i) * 1);
      ctx.fillRect(bx, by, k > 0.5 ? 2 : 1, k > 0.5 ? 2 : 1);
    }
    if (e.bio > 0.3) {
      ctx.fillStyle = '#7affe8';
      for (let i = 0; i < 5; i++) {
        const v = Math.sin(tm * (1 + i * 0.3) + i * 2);
        if (v < 0.3) continue;
        ctx.globalAlpha = v * e.bio;
        ctx.fillRect((i * 11 + 3) % w, (i * 7 + 5) % (areia - 2) + 1, 1, 1);
      }
      ctx.globalAlpha = 1;
    }
  }

  // ------------------------------------------------------------------ contrato

  return {
    nome: 'Fundo do mar',
    atualizar(dt) {
      t += dt;
      const hora = horaDecimal(relogio());
      if (Math.abs(hora - horaPintada) > 1 / 60) {
        estado = estadoMar(hora);
        horaPintada = hora;
        pintarAgua();
        miniCache = null;
      }
      atualizarCardume(dt);
      atualizarCardume2(dt);
      atualizarPalhacos(dt);
      atualizarViva(dt);
      atualizarVisita(dt);
      atualizarCaranguejo(dt);
      atualizarBolhas(dt);
    },
    desenharFundo(ctx) {
      ctx.drawImage(agua, 0, 0);
      desenharSuperficie(ctx);
      desenharRaios(ctx);
    },
    desenharMundo(ctx) {
      desenharCardume2(ctx);
      ctx.drawImage(recife.canvas, 0, 0);
      desenharLeque(ctx);
      if (visita) (visitante === 'tartaruga' ? desenharTartaruga : desenharArraia)(ctx, visita);
      desenharViva(ctx);
      desenharCardume(ctx);
      ctx.drawImage(alerta ? ostraSpr.aberta : ostraSpr.fechada, ostra.x, alerta ? ostra.y - 4 : ostra.y);
      desenharCaranguejo(ctx);
      desenharAnemona(ctx);
      desenharCavalo(ctx);
      desenharCapim(ctx);
      desenharKelp(ctx);
      desenharBolhas(ctx);
      desenharPlancton(ctx);
    },
    desenharLuzes(ctx) {
      desenharCausticas(ctx);
      desenharBio(ctx);
      desenharPerola(ctx);
    },
    tinta() {
      return estado.tinta;
    },
    definirAlerta(ativo) {
      if (ativo && !alerta) soltarTexto();
      alerta = ativo;
    },
    desenharMini,
    legenda() {
      return null;
    },
  };

}
