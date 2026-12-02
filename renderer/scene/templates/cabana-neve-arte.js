// Pintura estatica da CABANA NA NEVE: montanhas nevadas, terreno (campo + encosta), pinheiros
// carregados de neve, a cabana de troncos (fachada da empena de frente e parede lateral recuando
// em perspectiva obliqua, vetor de profundidade (1, -1/2)), cerca, boneco de neve, caixa de
// correio e os sprites dos bichos (raposa, cervo e o pisco do alerta).
import { limiar, hexRgb } from '../cor.js';
import { novoCanvas, pintarPixels, sprite, espelhado, silhueta } from '../sprites.js';
import { entre, inteiro, fbm, ruido1D } from '../sorteio.js';

// neve do mais claro ao mais azulado (sombra)
export const NEVE = ['#ffffff', '#eef3fc', '#dde6f6', '#c9d5ec', '#b2c1e1', '#9aabd4'];
const TRONCO = ['#7a5238', '#5c3c28', '#3e281a'];

// escolhe entre tons vizinhos com pontilhado: v em [0, 1] percorre a lista
export function tom(v, x, y, tons) {
  const f = Math.max(0, Math.min(0.9999, v)) * (tons.length - 1);
  const lo = Math.floor(f);
  return f - lo > limiar(x, y) ? tons[lo + 1] : tons[lo];
}

// raster simples: pinta por cima, sabe o que ja foi pintado
const EH_NEVE = new Set(NEVE);

export class Tela {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.img = new ImageData(w, h);
    this.neve = new Uint8Array(w * h);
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
    this.neve[y * this.w + x] = EH_NEVE.has(hex) ? 1 : 0;
  }

  // contorno de 1 px em volta da neve que encosta no vazio (por cima e dos lados), para o
  // branco do telhado nao sumir contra a neve do fundo
  contornarNeve(cor) {
    const marcas = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (!this.neve[y * this.w + x]) continue;
        for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0]]) {
          if (!this.pintado(x + dx, y + dy) && y + dy >= 0) marcas.push([x + dx, y + dy]);
        }
      }
    }
    for (const [x, y] of marcas) this.set(x, y, cor);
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

// ------------------------------------------------------------------ pinheiro nevado

// pinheiro em saias; a neve assenta onde a saia aparece para o ceu (o "ombro" de cada camada que
// passa da camada de cima) e no topo. carga: 0 (sem neve) a 1 (carregado)
export function pinheiroNevado(altura, verdes, neves, rng, carga = 1) {
  const grande = altura > 26;
  const altTronco = grande ? Math.max(2, Math.round(altura * 0.06)) : 1;
  const copa = altura - altTronco;
  const larg = Math.max(5, Math.round(altura * (grande ? 0.5 : 0.62))) | 1;
  const meio = (larg - 1) / 2;
  const n = Math.max(2, Math.round(copa / (grande ? 7 : 4.5)));
  const camadas = Array.from({ length: n }, (_, i) => ({
    topo: Math.round(((copa * i) / n) * 0.78),
    base: Math.round((copa * (i + 1)) / n) - 1,
    raio: meio * (0.3 + (0.7 * (i + 1)) / n),
  }));
  const N = larg * altura;
  const camada = new Int8Array(N).fill(-1);
  const kf = new Float32Array(N);
  const rf = new Float32Array(N);
  const bf = new Int16Array(N);
  for (let y = 0; y < copa; y++) {
    for (let x = 0; x < larg; x++) {
      const dx = x - meio;
      camadas.forEach((c, i) => {
        if (y < c.topo || y > c.base) return;
        const k = (y - c.topo) / Math.max(1, c.base - c.topo);
        const raio = c.raio * (0.12 + 0.88 * k) + 0.5;
        if (y === c.base && Math.abs(dx) > 1 && (x + y) % 2 === 0) return;
        if (Math.abs(dx) <= raio) {
          const j = y * larg + x;
          camada[j] = i;
          kf[j] = k;
          rf[j] = raio;
          bf[j] = c.base;
        }
      });
    }
  }
  const esp = grande ? 3 : 2;
  const caroco = Array.from({ length: larg }, () => (rng() < 0.4 ? 1 : 0));
  return pintarPixels(larg, altura, (x, y) => {
    const dx = x - meio;
    if (y >= copa) {
      if (Math.abs(dx) > (grande ? 1.5 : 0.5)) return null;
      return dx < 0 ? TRONCO[0] : TRONCO[1];
    }
    const j = y * larg + x;
    if (camada[j] < 0) return null;
    let d = 0;
    while (d <= esp + 1 && y - d - 1 >= 0 && camada[(y - d - 1) * larg + x] >= 0) d++;
    const lado = dx / rf[j] + (limiar(x, y) - 0.5) * 0.2;
    const neve = () => (lado < -0.25 ? neves[0] : lado < 0.45 ? neves[1] : neves[2]);
    if (d < Math.round((esp + caroco[x]) * carga)) return neve();
    // prateleira: a neve assentada na ponta dos galhos, logo acima da barra da saia
    const acima = bf[j] - y;
    if (carga > 0.5 && (acima === 1 || (acima === 2 && grande)) && Math.abs(dx) > rf[j] * 0.42 && (x * 5 + bf[j]) % 7 !== 0) return neve();
    let t = lado < -0.4 ? 0 : lado < 0.2 ? 1 : lado < 0.65 ? 2 : 3;
    if (kf[j] > 0.8) t += 1;
    if (lado < -0.1 && limiar(x * 3 + 1, y * 2 + x) < 0.06 * carga) return neves[1];
    return verdes[Math.min(verdes.length - 1, t)];
  });
}

// fileira de floresta ao longe: silhueta serrilhada continua (picos de pinheiro), com neve nas
// faces iluminadas. base[x]: y onde a fileira encosta no campo. cores: [claro, escuro, neve, neve2]
export function fileiraDistante(W, H, base, rng, cores) {
  const picos = [];
  for (let x = -6; x < W + 6; x += inteiro(rng, 2, 4)) picos.push({ x: x + rng() * 1.5, alt: entre(rng, 4, 11) * (rng() < 0.15 ? 0.5 : 1) });
  const topo = new Float32Array(W);
  const dono = new Int16Array(W);
  for (let x = 0; x < W; x++) {
    let melhor = 0;
    picos.forEach((p, i) => {
      const a = p.alt - Math.abs(x + 0.5 - p.x) * 1.7;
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
    // neve: topo do pico e degraus da face iluminada
    if (prof === 0 && esquerda) return cores[2];
    if (prof === 0) return cores[3];
    if (esquerda && prof <= 2 && (y + Math.round(p.x)) % 3 === 0) return cores[2];
    if (y >= b - 1 && limiar(x, y) < 0.5) return cores[3];
    return esquerda ? cores[0] : cores[1];
  });
}

// ------------------------------------------------------------------ montanhas e terreno

// tons: [neve iluminada, neve, neve na sombra, rocha, nevoa]
export function gerarMontanhas(W, H, horizonte, rng, tons, alturaMax, baseExtra) {
  const forma = fbm(rng, 4, true);
  const escala = entre(rng, 20, 32);
  const desloc = rng() * 50;
  const topo = Array.from({ length: W + 2 }, (_, x) => Math.round(horizonte - baseExtra - forma(x / escala + desloc) ** 1.6 * alturaMax));
  const veio = ruido1D(rng, 64);
  return pintarPixels(W, H, (x, y) => {
    const tp = topo[x + 1];
    if (y < tp || y > horizonte + 2) return null;
    const incl = topo[x + 2] - topo[x];
    const prof = y - tp;
    let cor = incl > 0.6 ? tons[2] : incl < -0.6 ? tons[0] : tons[1];
    // ravinas de rocha nas encostas ingremes, descendo na diagonal
    const r = veio((x + (incl > 0 ? -y : y) * 0.55) * 0.45);
    if (Math.abs(incl) > 0.9 && prof > 4 && r > 0.7 && limiar(x, y) < 0.75) cor = tons[3];
    if (prof === 0) cor = incl <= 0 ? tons[0] : tons[1];
    const n = (y - (horizonte - 16)) / 18;
    if (n > limiar(x, y)) cor = tons[4];
    return cor;
  });
}

// campo ao fundo + encosta que sobe para o lado da cabana. lado -1: sobe para a esquerda
export function gerarTerreno(W, H, horizonte, rng, lado) {
  const ond = fbm(rng, 3);
  const ondE = ruido1D(rng, 32);
  const deriva = fbm(rng, 3);
  const campo = Array.from({ length: W }, (_, x) => Math.round(horizonte + 1 + ond(x / 30) * 3));
  const xe = W * 0.5;
  const alto = Math.round(H * 0.38);
  const encosta = Array.from({ length: W }, (_, x) => {
    const xx = lado < 0 ? x : W - 1 - x;
    if (xx >= xe) return 9999;
    const f = (1 - xx / xe) ** 1.5;
    return Math.round(campo[x] - f * (campo[x] - alto) + (ondE(xx / 7) - 0.5) * 3 * f);
  });
  const topo = campo.map((c, x) => Math.min(c, encosta[x]));
  const canvas = pintarPixels(W, H, (x, y) => {
    const tp = topo[x];
    if (y < tp) return null;
    if (y < campo[x]) {
      const prof = y - tp;
      if (prof === 0) return NEVE[0];
      const v = 0.2 + Math.min(0.2, prof / 50) + (deriva(x / 12 + y / 8) - 0.5) * 0.4;
      return tom(v, x, y, NEVE);
    }
    const prof = y - campo[x];
    const longe = 1 - Math.min(1, prof / 14);
    let v = 0.08 + longe * 0.42 + (deriva(x / 26 + y * 0.11) - 0.5) * 0.28;
    // ondas que o vento faz na neve: faixas finas de sombra azul
    const onda = Math.sin(x * 0.045 + y * 0.6 + deriva(x / 34 + 3) * 7);
    if (prof > 8 && onda > 0.93) v += 0.32;
    if (prof === 0) v = 0.05;
    return tom(v, x, y, NEVE);
  });
  return { canvas, campo, encosta, topo };
}

// ------------------------------------------------------------------ cabana

const LOG_FRENTE = ['#c48a54', '#a46c3e', '#62391f'];
const LOG_LADO = ['#8c5c38', '#74492c', '#4a2c1a'];
const PONTA = ['#dfb274', '#b07a44', '#7a4a26'];
const CAIXILHO = '#3a2216';
const VIDRO = '#e0b060';
const LUZ_VIDRO = ['#fff0b8', '#ffd47a', '#ffb850'];
const CORTINA = ['#b84a3a', '#e8775c'];
const PEDRA = ['#a8a09c', '#8a827e', '#6a6260', '#4a4442'];

// Devolve { canvas, luz, w, h, base (y da base da fachada), chamine {x, y}, janelas [], porta {x, y},
// lanterna {x, y}, chao [] (manchas de luz no chao) }. Coordenadas locais do canvas.
export function pintarCabana(rng, { guirlanda = false } = {}) {
  const Fw = 28;
  const Wh = 16;
  const Gh = 13;
  const D = 24;
  const OV = 2;
  const PAD = 3;
  const LENHA = 9;
  const w = PAD + LENHA + OV + 2 + Fw + D + OV + PAD;
  const h = PAD + 12 + Gh + D / 2 + Wh + 5;
  const X0 = PAD + LENHA + OV + 2;
  const B = h - 4;
  const tela = new Tela(w, h);
  const luz = new Tela(w, h);
  const janelas = [];
  const chao = [];
  const textura = ruido1D(rng, 32);

  const corLog = (tons, v, x) => {
    const r = v % 3;
    let c = r === 0 ? tons[2] : r === 1 ? tons[1] : tons[0];
    if (r === 1 && textura(x * 0.7 + v * 3) > 0.78) c = tons[0];
    if (r === 2 && textura(x * 0.5 + v * 7 + 11) > 0.82) c = tons[1];
    return c;
  };

  // janela num retangulo (em coordenadas de parede u, v); para(u, v) da' o pixel da tela
  function janela(u0, v0, lw, lh, para, comCortina) {
    let sx = 0;
    let sy = 0;
    let n = 0;
    for (let v = v0; v < v0 + lh; v++) {
      for (let u = u0; u < u0 + lw; u++) {
        const [x, y] = para(u, v);
        const borda = u === u0 || u === u0 + lw - 1 || v === v0 || v === v0 + lh - 1;
        const meioU = u0 + Math.floor(lw / 2);
        const meioV = v0 + Math.floor(lh / 2);
        if (borda) {
          tela.set(x, y, CAIXILHO);
          continue;
        }
        if (u === meioU || v === meioV) {
          tela.set(x, y, CAIXILHO);
          continue;
        }
        tela.set(x, y, VIDRO);
        const cortina = comCortina && (u === u0 + 1 || u === u0 + lw - 2) && v > meioV;
        const k = Math.hypot((u - (u0 + lw / 2)) / lw, (v - (v0 + lh / 2)) / lh);
        luz.set(x, y, cortina ? CORTINA[1] : k < 0.3 ? LUZ_VIDRO[0] : k < 0.48 ? LUZ_VIDRO[1] : LUZ_VIDRO[2]);
        sx += x;
        sy += y;
        n++;
      }
    }
    // peitoril com neve
    for (let u = u0 - 1; u <= u0 + lw; u++) {
      const [x, y] = para(u, v0 - 1);
      tela.set(x, y, u === u0 - 1 || u === u0 + lw ? NEVE[2] : NEVE[0]);
    }
    return { x: sx / n, y: sy / n };
  }

  // --- parede lateral (recua para cima-direita)
  const xl = X0 + Fw;
  const yLado = (u, v) => B - v - Math.floor((u + 1) / 2);
  for (let u = 0; u < D; u++) {
    for (let v = 0; v < Wh; v++) {
      let c = corLog(LOG_LADO, v, u);
      if (v >= Wh - 2) c = LOG_LADO[2];
      tela.set(xl + u, yLado(u, v), c);
    }
  }
  const paraLado = (u, v) => [xl + u, yLado(u, v)];
  for (const u0 of [4, 14]) {
    const c = janela(u0, 5, 6, 7, paraLado, false);
    janelas.push({ ...c, r: 11 });
    chao.push({ x: c.x + 5, y: B - Math.floor((u0 + 3) / 2) + 4, rx: 6, ry: 2 });
  }
  // --- fachada (empena) de frente
  const cx = X0 + Fw / 2;
  for (let v = 0; v < Wh + Gh; v++) {
    for (let x = X0; x < X0 + Fw; x++) {
      if (v >= Wh) {
        const meia = (Fw / 2) * (1 - (v - Wh + 0.5) / Gh);
        if (Math.abs(x + 0.5 - cx) > meia) continue;
      }
      tela.set(x, B - v, corLog(LOG_FRENTE, v, x));
    }
  }
  const paraFrente = (u, v) => [X0 + u, B - v];
  for (const u0 of [2, 20]) {
    const c = janela(u0, 5, 6, 7, paraFrente, false);
    janelas.push({ ...c, r: 12 });
    chao.push({ x: c.x, y: B + 4, rx: 6, ry: 2 });
  }
  // janelinha do sotao
  const sot = janela(12, Wh + 2, 4, 5, paraFrente, false);
  janelas.push({ ...sot, r: 8 });

  // porta de tabuas com macaneta
  const porta = { x: X0 + 13.5, y: B };
  for (let v = 0; v < 12; v++) {
    for (let u = 10; u < 18; u++) {
      const x = X0 + u;
      const y = B - v;
      if (u === 10 || u === 17 || v === 11) {
        tela.set(x, y, CAIXILHO);
        continue;
      }
      tela.set(x, y, u % 2 ? '#7a4a2a' : '#6a3e22');
      if (v === 6 && u === 15) tela.set(x, y, '#e8c060');
      if (v === 10) tela.set(x, y, '#5a341c');
    }
  }
  if (guirlanda) {
    const gx = X0 + 13;
    const gy = B - 9;
    const anel = [[0, -1], [1, -1], [2, 0], [2, 1], [1, 2], [0, 2], [-1, 1], [-1, 0]];
    anel.forEach(([dx, dy], i) => tela.set(gx + dx, gy + dy, i % 3 === 0 ? '#3e8a4a' : '#2c6a3a'));
    tela.set(gx, gy + 2, '#d83a3a');
    tela.set(gx + 1, gy + 2, '#d83a3a');
  }
  // lanterna pendurada ao lado da porta
  const lanterna = { x: X0 + 18.5, y: B - 9 };
  {
    const lx = X0 + 18;
    const ly = B - 11;
    tela.set(lx, ly, '#2a1a10');
    tela.set(lx + 1, ly, '#2a1a10');
    tela.set(lx + 1, ly + 1, '#2a1a10');
    for (let k = 0; k < 3; k++) {
      tela.set(lx, ly + 2 + k, '#2a1a10');
      tela.set(lx + 1, ly + 2 + k, '#e0a050');
      tela.set(lx + 2, ly + 2 + k, '#2a1a10');
      luz.set(lx + 1, ly + 2 + k, k === 1 ? '#fff4c0' : '#ffd070');
    }
    tela.set(lx + 1, ly + 5, '#2a1a10');
  }

  // pontas dos troncos nos cantos (encaixe de cabana)
  for (let v = 0; v < Wh; v += 3) {
    for (const [x0, dir] of [[X0 - 1, -1], [X0 + Fw, 1]]) {
      const y = B - v - 1;
      tela.set(x0, y - 1, PONTA[1]);
      tela.set(x0, y, PONTA[0]);
      tela.set(x0, y + 1, PONTA[1]);
      tela.set(x0 + dir, y - 1, PONTA[2]);
      tela.set(x0 + dir, y, PONTA[1]);
      tela.set(x0 + dir, y + 1, PONTA[2]);
    }
  }

  // --- telhado: agua da direita (s: 0 no beiral, 1 na cumeeira; u: profundidade)
  const ex = X0 + Fw;
  const ey = B - Wh;
  const sMin = -2 / Gh;
  const ondaNeve = ruido1D(rng, 16);
  const pontoTelhado = (s, u) => ({ x: ex - (s * Fw) / 2 + u, y: ey - s * Gh - u / 2 });
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const s = (ey - py - (px - ex) / 2) / (Gh + Fw / 4);
      const u = px - ex + (s * Fw) / 2;
      if (s < sMin || s > 1.04 || u < -0.5 || u > D + OV) continue;
      let c = tom(0.36 + (1 - s) * 0.16 + (ondaNeve(u / 3 + s * 6) - 0.5) * 0.3, x, y, NEVE);
      if (s > 0.94) c = NEVE[1];
      if (s < sMin + 0.1) c = NEVE[1];
      tela.set(x, y, c);
    }
  }
  // beiral: tabua escura sob a neve e pingentes de gelo
  for (let u = -1; u <= D + OV; u++) {
    const p = pontoTelhado(sMin, u);
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    tela.set(x, y + 1, '#4a2e1e');
    if ((u * 7 + 3) % 9 < 2 && u > 0) {
      const comp = 1 + ((u * 13) % 3);
      for (let k = 0; k < comp; k++) tela.set(x, y + 2 + k, k === comp - 1 ? '#a8cdee' : '#dcefff');
    }
  }
  // empena: tabua de beirada com neve por cima
  const k = Gh / (Fw / 2);
  const ax = cx;
  const ay = B - Wh - Gh;
  for (let x = X0 - OV; x < X0 + Fw + OV; x++) {
    const yE = Math.round(ay + Math.abs(x + 0.5 - ax) * k);
    tela.set(x, yE + 2, '#4a2e1e');
    tela.set(x, yE + 1, '#5e3a24');
    tela.set(x, yE, NEVE[1]);
    tela.set(x, yE - 1, NEVE[0]);
    tela.set(x, yE - 2, Math.abs(x + 0.5 - ax) < 3 || ondaNeve(x / 2) > 0.45 ? NEVE[0] : null);
    if (x < X0 - 0 && ondaNeve(x) > 0.5) tela.set(x, yE + 3, '#dcefff');
  }
  // cumeeira com neve fofa
  for (let u = 0; u <= D + OV; u++) {
    const p = pontoTelhado(1.04, u);
    tela.set(Math.round(p.x), Math.round(p.y) - 1, NEVE[0]);
    if (ondaNeve(u / 2 + 5) > 0.55) tela.set(Math.round(p.x), Math.round(p.y) - 2, NEVE[1]);
  }

  // --- chamine de pedra
  const pc = pontoTelhado(0.55, D * 0.66);
  const chx = Math.round(pc.x);
  const chy = Math.round(pc.y);
  for (let y = chy - 9; y <= chy + 1; y++) {
    for (let x = chx - 2; x <= chx + 4; x++) {
      const lateral = x > chx + 2;
      const linha = y - (chy - 9);
      const junta = linha % 3 === 2 || (x + (Math.floor(linha / 3) % 2) * 2) % 4 === 0;
      let c = junta ? PEDRA[2] : lateral ? PEDRA[2] : x === chx - 2 ? PEDRA[0] : PEDRA[1];
      if (lateral && junta) c = PEDRA[3];
      if (lateral && y < chy - 9 + (x - chx - 2)) continue;
      tela.set(x, y, c);
    }
  }
  for (let x = chx - 3; x <= chx + 5; x++) {
    tela.set(x, chy - 10, '#3a3434');
    tela.set(x, chy - 11, x === chx - 3 || x === chx + 5 ? null : NEVE[0]);
  }
  for (let x = chx - 1; x <= chx + 3; x++) tela.set(x, chy - 12, x === chx + 3 ? NEVE[1] : NEVE[0]);
  // monte de neve na base da chamine
  for (let x = chx - 3; x <= chx + 5; x++) tela.set(x, chy + 1, NEVE[x < chx + 2 ? 0 : 1]);
  for (let x = chx - 2; x <= chx + 4; x++) tela.set(x, chy, NEVE[x < chx + 1 ? 0 : 2]);

  // --- neve acumulada na base das paredes (menos na frente da porta)
  for (let x = X0 - 3; x <= X0 + Fw + 1; x++) {
    const naPorta = x >= X0 + 10 && x <= X0 + 17;
    const alt = naPorta ? 1 : 2 + (ondaNeve(x / 3 + 20) > 0.5 ? 1 : 0);
    for (let k2 = 0; k2 < alt; k2++) tela.set(x, B - k2 + 1, k2 === alt - 1 ? NEVE[0] : NEVE[1]);
  }
  for (let u = 1; u <= D + 1; u++) {
    const yb = yLado(u, 0);
    const alt = 2 + (ondaNeve(u / 3 + 40) > 0.5 ? 1 : 0);
    for (let k2 = 0; k2 < alt; k2++) tela.set(xl + u, yb - k2 + 1, k2 === alt - 1 ? NEVE[1] : NEVE[2]);
  }
  // pilha de lenha no chao, encostada no canto da fachada
  {
    const lx0 = X0 - LENHA - 1;
    for (let k2 = 0; k2 < 6; k2++) {
      for (let x = lx0; x < lx0 + 8; x++) {
        const y = B - k2;
        const linha = Math.floor(k2 / 2);
        const desl = linha % 2;
        const fase = (x - lx0 + desl) % 2;
        if (k2 >= 4 && (x === lx0 || x === lx0 + 7)) continue;
        tela.set(x, y, fase === 0 && k2 % 2 === 0 ? PONTA[2] : (x + linha) % 3 === 0 ? PONTA[1] : PONTA[0]);
      }
    }
    for (let x = lx0; x < lx0 + 8; x++) tela.set(x, B - 6, x === lx0 || x === lx0 + 7 ? null : NEVE[0]);
    for (let x = lx0 + 1; x < lx0 + 7; x++) tela.set(x, B - 7, x > lx0 + 4 ? NEVE[1] : NEVE[0]);
    tela.set(lx0, B - 4, NEVE[0]);
    tela.set(lx0 + 7, B - 4, NEVE[1]);
    for (let x = lx0 - 1; x < lx0 + 9; x++) tela.set(x, B + 1, NEVE[1]);
  }

  // degrau na porta
  for (let x = X0 + 9; x <= X0 + 18; x++) {
    tela.set(x, B + 1, '#5a3a24');
    tela.set(x, B + 2, '#3e281a');
  }

  tela.contornarNeve('#9aa9d0');

  return {
    canvas: tela.canvas(),
    luz: luz.canvas(),
    w,
    h,
    base: B,
    chamine: { x: chx + 1, y: chy - 13 },
    janelas,
    chao,
    porta,
    lanterna,
    caixa: { x0: X0 - 3, x1: X0 + Fw + D + OV },
  };
}

// ------------------------------------------------------------------ objetos do quintal

export function pintarBonecoDeNeve(rng, cachecol) {
  const w = 15;
  const h = 21;
  const bolas = [
    { x: 7, y: 15.5, r: 5.2 },
    { x: 7, y: 8, r: 3.6 },
  ];
  const c = pintarPixels(w, h, (x, y) => {
    for (const b of bolas) {
      const dx = x + 0.5 - b.x;
      const dy = y + 0.5 - b.y;
      if (dx * dx + dy * dy > b.r * b.r) continue;
      const v = 0.15 + (dx + dy * 0.6) / (b.r * 2.4) + 0.2;
      return tom(v, x, y, ['#ffffff', '#e8eef9', '#c8d4ec', '#a8b8dc']);
    }
    return null;
  });
  const ctx = c.getContext('2d');
  const p = (x, y, cor) => {
    ctx.fillStyle = cor;
    ctx.fillRect(x, y, 1, 1);
  };
  // chapeu
  ctx.fillStyle = '#2a2630';
  ctx.fillRect(5, 1, 5, 3);
  ctx.fillRect(4, 4, 7, 1);
  p(5, 3, '#8a3a3a');
  p(6, 3, '#8a3a3a');
  p(7, 3, '#8a3a3a');
  p(8, 3, '#8a3a3a');
  p(9, 3, '#8a3a3a');
  // olhos e nariz
  p(6, 7, '#1e1a24');
  p(8, 7, '#1e1a24');
  p(7, 8, '#f08a30');
  p(8, 8, '#f08a30');
  p(9, 8, '#d0661c');
  // cachecol
  ctx.fillStyle = cachecol[0];
  ctx.fillRect(4, 10, 7, 1);
  ctx.fillStyle = cachecol[1];
  ctx.fillRect(5, 11, 5, 1);
  p(9, 12, cachecol[0]);
  p(9, 13, cachecol[1]);
  p(10, 13, cachecol[0]);
  // botoes
  p(7, 14, '#1e1a24');
  p(7, 16, '#1e1a24');
  // bracos de graveto
  const braco = '#5a3a24';
  p(2, 13, braco);
  p(1, 12, braco);
  p(0, 11, braco);
  p(1, 10, braco);
  p(12, 13, braco);
  p(13, 12, braco);
  p(14, 11, braco);
  p(14, 10, braco);
  // gorro de neve no chapeu
  p(6, 0, '#ffffff');
  p(7, 0, '#ffffff');
  p(8, 0, '#e8eef9');
  // contorno azulado: sem ele o corpo some na neve (sobretudo a noite)
  const borda = silhueta(c, '#8e9cc8');
  const out = novoCanvas(w + 2, h + 2);
  const octx = out.getContext('2d');
  for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) octx.drawImage(borda, dx, dy);
  octx.drawImage(c, 1, 1);
  return out;
}

// caixa de correio sobre um poste; a bandeirinha e' desenhada a parte (sobe no alerta)
export function spriteCaixaCorreio() {
  return sprite([
    '..nnnn..',
    '.nnnnnn.',
    '.gGGGGd.',
    'gGGGGGGd',
    'gGGGGGGd',
    '.ddddddd',
    '....p...',
    '....p...',
    '....p...',
    '....p...',
    '....p...',
  ], { n: '#ffffff', g: '#5a8a6a', G: '#3e6a52', d: '#2a4a3a', p: '#5a3a24' }, null);
}

// ------------------------------------------------------------------ bichos

const RAPOSA = {
  a: [
    '............k.k.',
    '...........kfkf.',
    '..........ffffff',
    '..........fffeff',
    'ww.......fwwfffk',
    'wfff...ffffww...',
    '.ffffffffffw....',
    '...gffgggfg.....',
    '..k.k....k.k....',
    '.k...k..k...k...',
  ],
  b: [
    '............k.k.',
    '...........kfkf.',
    '..........ffffff',
    '..........fffeff',
    'ww.......fwwfffk',
    'wfff...ffffww...',
    '.ffffffffffw....',
    '...gffgggfg.....',
    '....kk...kk.....',
    '....k.k..k.k....',
  ],
  atenta: [
    '............k.k.',
    '...........kfkf.',
    '...........kfkf.',
    '..........ffffff',
    '..........fffeff',
    'w........fwwfffk',
    'ww.....ffffww...',
    'wfffffffffffw...',
    '.ffgffgggfg.....',
    '...k.k...k.k....',
  ],
  agachada: [
    '................',
    '............k.k.',
    '...........kfkf.',
    '..........ffffff',
    '..........fffeff',
    '.........fwwfffk',
    'w.....fffffww...',
    'wwffffffffffw...',
    '.wffgggffgg.....',
    '...kk.....kk....',
  ],
  salto: [
    '.............k.k',
    '............kfkf',
    '...........fffff',
    '..........ffefff',
    '.........fwwfffk',
    '.......fffffw...',
    '.....ffffffw....',
    '...ffffgffk.....',
    '.wfff..k........',
    'ww..............',
  ],
  mergulho: [
    'ww..............',
    '.wff............',
    '...fff..k.......',
    '....fffffk......',
    '......fffffff...',
    '........gfffff..',
    '..........fwwff.',
    '...........fwffk',
    '............kffk',
    '.............kk.',
  ],
  enterrada: [
    '.w......',
    'ww......',
    '.wff....',
    '..fff...',
    '...ffff.',
    '...gfffk',
    '....ffff',
  ],
};
const CORES_RAPOSA = { f: '#e2733a', g: '#b4522a', w: '#fff4e6', k: '#2e1c18', e: '#140c0c' };

const CERVO = {
  a: [
    '........a...a..',
    '........aa.aa..',
    '.........aaa...',
    '........obbb...',
    '.........bkbbn.',
    '.........bbb...',
    '.........bb....',
    '.t.......bb....',
    '.tbbbbbbbbb....',
    '.bbbbbbbbbb....',
    '..cbbbbbbbc....',
    '..l.l....l.l...',
    '..l.l....l.l...',
    '..l.l....l.l...',
    '..h.h....h.h...',
  ],
  b: [
    '........a...a..',
    '........aa.aa..',
    '.........aaa...',
    '........obbb...',
    '.........bkbbn.',
    '.........bbb...',
    '.........bb....',
    '.t.......bb....',
    '.tbbbbbbbbb....',
    '.bbbbbbbbbb....',
    '..cbbbbbbbc....',
    '...ll....ll....',
    '...ll....ll....',
    '..l..l..l..l...',
    '..h..h..h..h...',
  ],
  pastando: [
    '...............',
    '...............',
    '...............',
    '...............',
    '...............',
    '...............',
    '...............',
    '.t...........a.',
    '.tbbbbbbbbb.aa.',
    '.bbbbbbbbbbb.a.',
    '..cbbbbbbbbbo..',
    '..l.l....l.bbb.',
    '..l.l....l.lbkb',
    '..l.l....l.l.bn',
    '..h.h....h.h...',
  ],
};
const CORES_CERVO = { b: '#9a6a44', c: '#d4b080', t: '#fff8ee', a: '#e6d6b0', o: '#7a5034', k: '#140c0c', n: '#2a1a14', l: '#7a5034', h: '#2a1a14' };

const PISCO = {
  pousado: ['..bb..', '.bbbey', 'brrbb.', '.rrbb.', '..l.l.'],
  asaA: ['b....b', '.bbbbey', '.rrbb..', '..rb...'],
  asaB: ['......', '.bbbbey', 'brrbbb.', 'b.rb..b'],
};
const CORES_PISCO = { b: '#7a5a44', r: '#e8603a', e: '#101010', y: '#e8a040', l: '#3a2a20' };

function par(mapa, cores, contorno) {
  const dir = sprite(mapa, cores, contorno);
  return { 1: dir, [-1]: espelhado(dir) };
}

export function spritesBichos() {
  const raposa = {};
  for (const [k, m] of Object.entries(RAPOSA)) raposa[k] = par(m, CORES_RAPOSA, '#3a2018');
  const cervo = {};
  for (const [k, m] of Object.entries(CERVO)) cervo[k] = par(m, CORES_CERVO, '#3a2418');
  const pisco = {};
  for (const [k, m] of Object.entries(PISCO)) pisco[k] = par(m, CORES_PISCO, null);
  return { raposa, cervo, pisco };
}

// montinho de neve (cobre a raposa enterrada)
export function spriteMontinho() {
  return sprite(['..wwww..', '.wwwwws.', 'wwwwwsss'], { w: '#ffffff', s: '#dde6f6' }, null);
}
