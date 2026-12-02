// O que passa pela janela do TREM. Tudo e' desenhado num canvas do tamanho da janela, em
// camadas com parallax: montanhas e colinas em faixas periodicas (rolam com drawImage), o chao
// em perspectiva calculado por linha (as divisas dos campos convergem para o centro do horizonte
// e giram enquanto o trem passa, como numa janela de verdade), arvores e casas pousadas nas
// faixas de profundidade, o barranco perto dos trilhos, os postes com fios que sobem e descem e
// os eventos: tunel, ponte sobre um rio e vila.
// Coordenadas: x = cx + (u - pos) * s, onde u e' a posicao ao longo da linha, pos a posicao do
// trem e s o fator de proximidade (1 = beira dos trilhos).
import { limiar, clarear, escurecer, hexRgb } from '../cor.js';
import { novoCanvas, pintarPixels, sprite } from '../sprites.js';
import { entre, inteiro, escolher } from '../sorteio.js';

export const VELOCIDADE = 52;

// ------------------------------------------------------------------ utilitarios

export function hash(a, b = 0) {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const empacotar = (hex) => {
  const [r, g, b] = hexRgb(hex);
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
};

function tom(v, x, y, tons) {
  const f = Math.max(0, Math.min(0.9999, v)) * (tons.length - 1);
  const lo = Math.floor(f);
  return f - lo > limiar(x, y) ? tons[lo + 1] : tons[lo];
}

// ruido suave e periodico: f(x) com x em [0, 1) dando a volta
function ruidoPeriodico(rng, pontos, oitavas = 3, cristas = false) {
  const camadas = Array.from({ length: oitavas }, (_, k) => {
    const n = pontos * 2 ** k;
    return { n, v: Array.from({ length: n }, () => rng()) };
  });
  return (x) => {
    let soma = 0;
    let amp = 1;
    let total = 0;
    for (const c of camadas) {
      const p = (((x % 1) + 1) % 1) * c.n;
      const i = Math.floor(p);
      const f = p - i;
      const a = c.v[i % c.n];
      const b = c.v[(i + 1) % c.n];
      const tt = f * f * (3 - 2 * f);
      let v = a + (b - a) * tt;
      if (cristas) v = 1 - Math.abs(2 * v - 1);
      soma += v * amp;
      total += amp;
      amp *= 0.5;
    }
    return soma / total;
  };
}

// ------------------------------------------------------------------ biomas

export const TIPOS = {
  campos: {
    nome: 'campos',
    montanha: { tons: ['#a8b8dc', '#8e9ec8', '#7686b0'], neve: null, altura: 0.42, cristas: true },
    colina: ['#8cc072', '#74aa62', '#5e9254', '#4a7a46'],
    arvoreColina: ['#5a8e50', '#467a44', '#36663a'],
    culturas: [
      { a: '#e6c46a', b: '#d2a850', listra: 4 },
      { a: '#8ac25c', b: '#78b04e', listra: 0 },
      { a: '#62a04c', b: '#548e42', listra: 0 },
      { a: '#b08254', b: '#946a44', listra: 3 },
      { a: '#a690d6', b: '#74a058', listra: 3 },
      { a: '#dccc92', b: '#c8b474', listra: 5 },
      { a: '#7cb858', b: '#f0d048', listra: 0, flor: 0.12 },
    ],
    cerca: '#4a7a40',
    barranco: ['#8cc864', '#72b250', '#5c9a44', '#46803a', '#36662e'],
    flores: ['#ffffff', '#ffd85a', '#ff8fb0', '#c9a0ff'],
    arvore: ['#7cb85c', '#5e9a4a', '#46803e', '#33642f'],
    casa: true,
  },
  litoral: {
    nome: 'litoral',
    montanha: { tons: ['#b4c0de', '#9eaccc', '#8696ba'], neve: null, altura: 0.16, cristas: false },
    colina: ['#a4b890', '#8aa078', '#748a66', '#5e7454'],
    arvoreColina: ['#6a8a5a', '#56764a', '#44623c'],
    mar: ['#5aa6d0', '#4a92c0', '#3c80b0', '#bfe6f4'],
    culturas: [
      { a: '#f0dcae', b: '#e2c896', listra: 0 },
      { a: '#c8c486', b: '#b0b070', listra: 0 },
      { a: '#a8b878', b: '#94a468', listra: 0 },
    ],
    cerca: '#6a8a58',
    barranco: ['#f2e0b0', '#e2cc96', '#ccb27c', '#a8925e', '#86744a'],
    flores: ['#ffffff', '#f0d0a0', '#c8a0d8'],
    arvore: ['#6e9a5a', '#56804a', '#44683c', '#32502e'],
    casa: true,
  },
  neve: {
    nome: 'neve',
    montanha: { tons: ['#c4d0ec', '#9eaed4', '#8090bc'], neve: ['#ffffff', '#dfe8f8'], altura: 0.78, cristas: true },
    colina: ['#f2f6fc', '#dce4f2', '#c2cee4', '#a6b4cc'],
    arvoreColina: ['#3e5a5a', '#2e4a4c', '#22383c'],
    culturas: [
      { a: '#f4f8fe', b: '#e4ecf6', listra: 0 },
      { a: '#eef2f8', b: '#d8e0ec', listra: 6 },
      { a: '#f0f4fa', b: '#c8d4e4', listra: 0 },
      { a: '#cfe2f2', b: '#b8d0e8', listra: 0, gelo: true },
    ],
    cerca: '#6a7480',
    barranco: ['#ffffff', '#eef2fa', '#d8e0ee', '#bcc8dc', '#9eacc4'],
    flores: [],
    arvore: ['#4a6e62', '#3a5a52', '#2a4642', '#1e3434'],
    pinheiro: true,
    casa: true,
  },
};

// ------------------------------------------------------------------ sprites

const ARVORES = {
  1: ['.g.', 'ggg', '.t.'],
  2: ['.gg.', 'gGgg', 'gggd', '.dd.', '.t..'],
  3: ['..ggg..', '.gGggg.', 'gGgggdg', 'ggggddd', '.gdddd.', '..ddd..', '...t...', '...t...'],
};
const PINHEIROS = {
  1: ['.w.', '.g.', 'ggg', '.t.'],
  2: ['..w..', '.wg..', '.ggw.', 'wgggg', '.ggd.', 'ggggd', '..t..'],
  3: ['...w...', '..wgg..', '..ggw..', '.wgggd.', '..gggd.', '.wggggd', 'wgggggd', '..gggd.', '.gggggd', '...t...', '...t...'],
};
const CASAS = {
  1: { mapa: ['.rr.', 'rrrr', 'wkww'], janelas: [[1, 2]] },
  2: { mapa: ['..rr...', '.rrrr.c', 'rrrrrrc', '.wwwww.', '.wkwdw.', '.wwwdw.'], janelas: [[2, 4]] },
  3: {
    mapa: [
      '....rr...c.',
      '...rrrr..c.',
      '..rrrrrr.c.',
      '.rrRRRRrrr.',
      'rrrrrrrrrrr',
      '.wwwwwwwww.',
      '.wkkwwwddw.',
      '.wkkwwwddw.',
      '.wwwwwwddw.',
    ],
    janelas: [[2, 6], [3, 6], [2, 7], [3, 7]],
  },
};
const IGREJA = {
  mapa: ['...c...', '..ccc..', '...c...', '..rrr..', '..wkw..', '..www..', '.rrrrr.', 'rrrrrrr', '.wwkww.', '.wwkww.', '.wwddw.'],
  janelas: [[3, 4], [3, 8], [3, 9]],
};
const VELEIRO = ['..s..', '..ss.', '.sss.', '.ssss', 'bbbbb', '.bbb.'];
const FAROL = ['.ll.', '.LL.', 'rrrr', '.ww.', '.rr.', '.ww.', '.rr.', '.ww.', 'wwww'];

function coresCasa(rng) {
  return {
    r: escolher(rng, ['#b4503e', '#a0483c', '#4a6a9a', '#7a5a8a', '#b86a3a']),
    R: '#d47a5a',
    w: escolher(rng, ['#f4e6c8', '#eadcc0', '#f6f0e6', '#e8d0b0']),
    k: '#3a3048',
    d: '#6a4a30',
    c: '#8a7a70',
  };
}

// ------------------------------------------------------------------ arvores bem perto

// arvore grande que passa rapido rente aos trilhos: copa redonda (campos), pinheiro nevado
// (neve) ou pinheiro-manso de copa chata (litoral). Base embaixo, no meio.
function arvorePerto(rng, tipo, tons) {
  const TRONCO = ['#7a5a40', '#5a4030', '#3e2a20'];
  if (tipo === 'neve') {
    const alt = inteiro(rng, 34, 42);
    const larg = 23;
    const meio = 11;
    const camadas = 5;
    return pintarPixels(larg, alt, (x, y) => {
      const dx = x - meio;
      if (y >= alt - 6) return Math.abs(dx) <= 1 ? (dx < 1 ? TRONCO[1] : TRONCO[2]) : null;
      const copa = alt - 6;
      const k = (y / copa) * camadas;
      const c = Math.floor(k);
      const f = k - c;
      const raio = (1.5 + (c + 1) * 2) * (0.35 + 0.65 * f);
      if (Math.abs(dx) > raio) return null;
      if (f < 0.3 && Math.abs(dx) < raio * 0.9) return '#ffffff';
      if (f < 0.45 && limiar(x, y) < 0.5) return '#e2eaf6';
      return dx < -raio * 0.3 ? tons[1] : dx < raio * 0.4 ? tons[2] : tons[3];
    });
  }
  if (tipo === 'litoral') {
    const alt = inteiro(rng, 30, 38);
    const larg = 31;
    const cx = 15;
    const bolhas = Array.from({ length: 7 }, (_, i) => ({ x: 4 + i * 3.8 + entre(rng, -1, 1), y: entre(rng, 4, 7), r: entre(rng, 3, 5) }));
    const inclina = entre(rng, -0.12, 0.12);
    return pintarPixels(larg, alt, (x, y) => {
      for (const b of bolhas) {
        const d = (x + 0.5 - b.x) ** 2 + ((y + 0.5 - b.y) * 1.5) ** 2;
        if (d <= b.r * b.r) {
          const v = (y - b.y + b.r) / (2 * b.r) + (x - b.x) / (b.r * 6);
          return tom(v, x, y, tons.slice(1));
        }
      }
      const tx = cx + Math.round((alt - y) * inclina);
      if (y > 7 && Math.abs(x - tx) <= 1) return x - tx < 1 ? TRONCO[0] : TRONCO[1];
      return null;
    });
  }
  const r = inteiro(rng, 9, 12);
  const alt = 2 * r + inteiro(rng, 10, 14);
  const larg = 2 * r + 5;
  const cx = larg / 2;
  const cy = r + 1;
  const bolhas = [{ x: cx, y: cy, r }];
  for (let i = 0; i < 6; i++) {
    const ang = rng() * Math.PI * 2;
    const rr = r * entre(rng, 0.45, 0.65);
    bolhas.push({ x: cx + Math.cos(ang) * (r - rr) * 1.05, y: cy + Math.sin(ang) * (r - rr) * 0.8, r: rr });
  }
  return pintarPixels(larg, alt, (x, y) => {
    let alvo = null;
    for (const b of bolhas) if ((x + 0.5 - b.x) ** 2 + (y + 0.5 - b.y) ** 2 <= b.r * b.r) alvo = b;
    if (alvo) return tom(((x - alvo.x) + (y - alvo.y)) / (alvo.r * 2.4) + 0.5, x, y, tons);
    if (y > cy + r * 0.5 && Math.abs(x + 0.5 - cx) <= 1.5) return x + 0.5 < cx ? TRONCO[0] : TRONCO[1];
    return null;
  });
}

// ------------------------------------------------------------------ paisagem

export function criarPaisagem({ largura: FW, altura: FH, rng, tipo }) {
  const B = TIPOS[tipo];
  const hy = Math.round(FH * 0.5);
  const yPerto = FH - Math.round(FH * 0.2);
  const cx = FW / 2;
  const S_LONGE = 0.075;
  const S_PLANO = 0.7;
  const sDe = (y) => S_LONGE + ((S_PLANO - S_LONGE) * (y - hy)) / (yPerto - hy);
  const LIMITES = tipo === 'litoral' ? [0, 0.42, 0.56, 0.74] : [0, 0.17, 0.4, 0.68];
  const COMP = [420, 300, 210, 150];
  const deslBanda = LIMITES.map(() => rng() * 1000);
  const linhaBanda = LIMITES.map((f) => hy + 1 + Math.round(f * (yPerto - hy - 1)));
  const bandaDe = (y) => {
    let b = 0;
    while (b < LIMITES.length - 1 && y >= linhaBanda[b + 1]) b++;
    return b;
  };

  // ---- montanhas e colinas: faixas periodicas
  const LM = 512;
  const formaM = ruidoPeriodico(rng, 5, 4, B.montanha.cristas);
  const altM = Math.round(hy * B.montanha.altura);
  const topoM = Array.from({ length: LM }, (_, x) => Math.round(hy + 1 - formaM(x / LM) ** 1.6 * altM - 2));
  const linhaNeve = hy - altM * 0.55;
  const montanhas = pintarPixels(LM, hy + 3, (x, y) => {
    const tp = topoM[x];
    if (y < tp) return null;
    // inclinacao suavizada: face que desce para a direita fica na sombra (luz da esquerda)
    const incl = (topoM[(x + 2) % LM] - topoM[(x + LM - 2) % LM]) / 4;
    const prof = y - tp;
    const tons = B.montanha.tons;
    const lado = Math.max(-0.3, Math.min(0.3, incl * 0.45));
    if (B.montanha.neve) {
      const borda = linhaNeve + Math.round(Math.sin(x * 0.31) * 2 + Math.sin(x * 0.13 + 1) * 3);
      if (y < borda && !(y > borda - 3 && limiar(x, y) < 0.4)) {
        return lado + prof * 0.02 > 0.08 ? B.montanha.neve[1] : B.montanha.neve[0];
      }
    }
    let cor = tom(0.35 + lado * 1.4 + prof / (altM * 2.5), x, y, tons);
    if (prof === 0 && lado <= 0) cor = clarear(tons[0], 0.2);
    // nevoa perto do horizonte
    if ((y - (hy - 10)) / 12 > limiar(x, y)) cor = clarear(tons[0], 0.3);
    return cor;
  });

  const LC = 384;
  const formaC = ruidoPeriodico(rng, 4, 3);
  const altC = tipo === 'litoral' ? 0 : Math.round(FH * 0.1);
  const topoC = Array.from({ length: LC }, (_, x) => Math.round(hy + 2 - formaC(x / LC) * altC));
  let farol = null;
  const colinas = pintarPixels(LC, hy + 4, (x, y) => {
    if (altC === 0 || y < topoC[x]) return null;
    const incl = (topoC[(x + 1) % LC] - topoC[(x + LC - 1) % LC]) * 0.3;
    return tom(0.25 + incl + (y - topoC[x]) / 18, x, y, B.colina);
  });
  {
    const ctx = colinas.getContext('2d');
    if (altC > 0) {
      // bosques nas colinas
      for (let x = 0; x < LC; x += inteiro(rng, 2, 5)) {
        if (rng() > (tipo === 'neve' ? 0.75 : 0.45)) continue;
        const h = inteiro(rng, 2, 5);
        const base = topoC[x] + inteiro(rng, 0, 2);
        ctx.fillStyle = escolher(rng, B.arvoreColina);
        if (tipo === 'neve') {
          for (let k = 0; k < h; k++) ctx.fillRect(x - Math.floor(k / 2), base - h + k, 1 + Math.floor(k / 2) * 2, 1);
        } else {
          ctx.fillRect(x - 1, base - h + 1, 3, h - 1);
          ctx.fillRect(x, base - h, 1, 1);
        }
      }
    } else {
      // litoral: um cabo com farol de vez em quando
      const xc = inteiro(rng, 60, LC - 60);
      for (let x = xc - 34; x < xc + 34; x++) {
        const d = Math.abs(x - xc) / 34;
        const h = Math.round((1 - d * d) * 9);
        for (let y = hy + 2 - h; y < hy + 3; y++) {
          ctx.fillStyle = tom(0.2 + (x - xc) / 70 + (y - (hy - h)) / 14, x, y, B.colina);
          ctx.fillRect(x, y, 1, 1);
        }
      }
      const farolSpr = sprite(FAROL, { l: '#ffe08a', L: '#c8a050', r: '#c44a3a', w: '#f4f0e8' }, null);
      ctx.drawImage(farolSpr, xc - 2, hy + 2 - 9 - farolSpr.height + 1);
      farol = { x: xc, y: hy + 2 - 9 - farolSpr.height + 2 };
    }
  }

  // ---- barranco perto dos trilhos (faixa periodica)
  const LB = 384;
  const altB = FH - yPerto + 2;
  const formaB = ruidoPeriodico(rng, 12, 2);
  const topoB = Array.from({ length: LB }, (_, x) => Math.round(formaB(x / LB) * 3));
  const barranco = pintarPixels(LB, altB, (x, y) => {
    if (y < topoB[x]) return null;
    const v = (y - topoB[x]) / altB;
    return y === topoB[x] ? B.barranco[0] : tom(0.15 + v * 0.8 + (hash(x, y) - 0.5) * 0.15, x, y, B.barranco);
  });
  {
    const ctx = barranco.getContext('2d');
    // cerca de madeira em toda a faixa
    const cerca = tipo === 'neve' ? '#7a6a5a' : '#8a6a48';
    for (let x = 3; x < LB; x += 16) {
      ctx.fillStyle = cerca;
      ctx.fillRect(x, topoB[x] - 5, 1, 6);
      ctx.fillStyle = escurecer(cerca, 0.3);
      ctx.fillRect(x + 1, topoB[x] - 4, 1, 5);
      if (tipo === 'neve') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, topoB[x] - 6, 2, 1);
      }
    }
    ctx.fillStyle = escurecer(cerca, 0.1);
    for (let x = 0; x < LB; x++) {
      if ((x - 3) % 16 === 0) continue;
      ctx.fillRect(x, topoB[x] - 4 + Math.round(Math.sin(x * 0.2) * 0.4), 1, 1);
      ctx.fillRect(x, topoB[x] - 2, 1, 1);
    }
    // moitas, flores e pedras
    for (let i = 0; i < LB / 10; i++) {
      const x = inteiro(rng, 0, LB - 4);
      const y = topoB[x] + inteiro(rng, 1, altB - 3);
      const r = rng();
      if (r < 0.35) {
        const tons = B.arvore;
        for (let k = 0; k < 6; k++) {
          ctx.fillStyle = tons[k < 2 ? 0 : k < 4 ? 1 : 2];
          ctx.fillRect(x + (k % 3), y - Math.floor(k / 3) - 1, 1, 1);
        }
        if (tipo === 'neve') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x, y - 2, 2, 1);
        }
      } else if (r < 0.75 && B.flores.length) {
        ctx.fillStyle = escolher(rng, B.flores);
        ctx.fillRect(x, y, 1, 1);
      } else {
        ctx.fillStyle = '#9a96a0';
        ctx.fillRect(x, y, 2, 1);
        ctx.fillStyle = '#c8c4cc';
        ctx.fillRect(x, y - 1, 1, 1);
      }
    }
  }

  // ---- sprites dos objetos por banda (1 longe, 2 meio, 3 perto)
  const arvoreSpr = {};
  for (const b of [1, 2, 3]) {
    const tons = B.arvore;
    const cores = { g: tons[b === 3 ? 1 : 2], G: tons[0], d: tons[b === 1 ? 3 : 2], t: '#6a4a30', w: '#f6f8ff' };
    arvoreSpr[b] = [
      sprite((B.pinheiro ? PINHEIROS : ARVORES)[b], cores, null),
      sprite((B.pinheiro ? PINHEIROS : ARVORES)[b], { ...cores, g: tons[2], G: tons[1] }, null),
    ];
  }
  const casaSpr = {};
  for (const b of [1, 2, 3]) {
    casaSpr[b] = [0, 1, 2].map(() => {
      const c = coresCasa(rng);
      if (tipo === 'neve') c.r = '#f4f8ff';
      return { img: sprite(CASAS[b].mapa, c, b === 3 ? escurecer(c.r, 0.5) : null), janelas: CASAS[b].janelas, pad: b === 3 ? 1 : 0 };
    });
  }
  const igrejaSpr = { img: sprite(IGREJA.mapa, { ...coresCasa(rng), c: '#c8b070', r: tipo === 'neve' ? '#eef2fa' : '#9a4a3a' }, null), janelas: IGREJA.janelas, pad: 0 };
  const veleiroSpr = sprite(VELEIRO, { s: '#fbf8f0', b: '#8a4a3a' }, null);
  const arvoresPerto = [0, 1, 2].map(() => arvorePerto(rng, tipo, B.arvore));
  const S_PERTO = 1.12;
  const PASSO_PERTO = 62;
  const PROB_PERTO = tipo === 'litoral' ? 0.2 : tipo === 'neve' ? 0.34 : 0.28;

  // ---- cores do chao (Uint32 para escrever direto no ImageData)
  const culturas = B.culturas.map((c) => ({ ...c, A: empacotar(c.a), Bc: empacotar(c.b), F: empacotar('#ffffff') }));
  const cercaViva = empacotar(B.cerca);
  const cercaViva2 = empacotar(escurecer(B.cerca, 0.25));
  const marCores = B.mar ? B.mar.map(empacotar) : null;
  const espuma = empacotar('#f4fbff');
  const rioCores = ['#5a9ccc', '#7ab6dc', '#3e7aac'].map(empacotar);
  const margem = empacotar(tipo === 'neve' ? '#b8c4d4' : '#6a8a4a');
  const vale = tipo === 'neve' ? ['#eef2f8', '#d8e0ec'].map(empacotar) : ['#7cb85c', '#6aa64e'].map(empacotar);

  const plano = novoCanvas(FW, FH - hy);
  const pctx = plano.getContext('2d');
  const planoImg = pctx.createImageData(FW, FH - hy);
  const plano32 = new Uint32Array(planoImg.data.buffer);

  // ---- estado
  let pos = rng() * 5000;
  let t = 0;
  let tunel = null;
  let ponte = null;
  let vila = null;
  const barcos = B.mar ? Array.from({ length: 3 }, () => ({ u: pos + entre(rng, -900, 900), y: hy + inteiro(rng, 2, 8), v: entre(rng, -6, 6) })) : [];
  const neve = tipo === 'neve' ? Array.from({ length: 46 }, () => ({ x: rng() * FW, y: rng() * FH, v: entre(rng, 0.7, 1.3) })) : [];
  let luzes = [];
  let escuridao = 0;
  let noPonte = false;

  // eventos: entram pela direita da janela, ja' no lugar certo em u
  function chegando(s, margemExtra = 8) {
    return pos + (FW + margemExtra - cx) / s;
  }

  function iniciar(evento) {
    if (evento === 'tunel') {
      const u0 = chegando(1.3);
      tunel = { u0, u1: u0 + 250 };
    } else if (evento === 'ponte') {
      const u0 = chegando(1.15, 4);
      const meio = u0 + 120;
      ponte = { u0, u1: u0 + 240, rio: meio, largRio: 44, vale0: u0 - 70, vale1: u0 + 310 };
    } else if (evento === 'vila') {
      const banda = escolher(Math.random, [1, 2]);
      const s = sDe(linhaBanda[banda]);
      const u0 = chegando(s, 4);
      const n = inteiro(Math.random, 4, 7);
      const passo = (banda === 1 ? 7 : 11) / s;
      const casas = Array.from({ length: n }, (_, i) => ({
        u: u0 + i * passo + entre(Math.random, -0.25, 0.25) * passo,
        q: i === Math.floor(n / 2) ? 'igreja' : inteiro(Math.random, 0, 2),
        dy: inteiro(Math.random, 0, 1),
      }));
      vila = { banda, casas, fim: u0 + n * passo + 30 / s };
    }
  }

  // ------------------------------------------------------------------ chao em perspectiva

  function corChao(x, y, u, banda) {
    const d = (y - hy) / (yPerto - hy);
    if (ponte && u > ponte.vale0 && u < ponte.vale1) {
      const meio = ponte.rio + Math.sin(d * 5 + ponte.rio * 0.01) * 18 * (1 - d);
      const larg = ponte.largRio * (0.55 + d * 0.45);
      const dr = Math.abs(u - meio);
      if (dr < larg / 2) {
        if (hash(Math.floor(u / 3), y) < 0.05 && Math.sin(t * 4 + u) > 0.3) return rioCores[1];
        return dr > larg / 2 - 2 / Math.max(0.2, sDe(y)) ? rioCores[2] : rioCores[0];
      }
      if (dr < larg / 2 + 2.5 / Math.max(0.2, sDe(y))) return margem;
      return limiar(x, y) < 0.5 ? vale[0] : vale[1];
    }
    if (marCores && banda === 0) {
      if (y === linhaBanda[1] - 1) return espuma;
      const brilho = hash(Math.floor(u / 2.5), y);
      if (brilho < 0.035 && Math.sin(t * 3 + brilho * 300) > 0.4) return marCores[3];
      const v = d / LIMITES[1];
      return v * 0.9 + (Math.sin(u * 0.05 + y * 1.3 + t * 0.6) * 0.12) > limiar(x, y) * 0.9 + 0.2 ? marCores[1] : marCores[0];
    }
    if (y === linhaBanda[banda] && banda > 0 && !marCores) {
      return hash(Math.floor(u / 1.5), banda) > 0.18 ? cercaViva : cercaViva2;
    }
    if (marCores && banda === 1 && y === linhaBanda[1]) return espuma;
    const i = Math.floor((u + deslBanda[banda]) / COMP[banda]);
    const c = culturas[Math.floor(hash(i, banda * 31 + 7) * culturas.length)];
    if (c.listra) return Math.floor(u / c.listra) % 2 ? c.A : c.Bc;
    if (c.flor && hash(Math.floor(u), y) < c.flor) return c.Bc;
    return hash(Math.floor(u * 0.5), y) < 0.25 ? c.Bc : c.A;
  }

  function pintarChao(xPonte0, xPonte1) {
    plano32.fill(0);
    for (let y = hy + 1; y < FH; y++) {
      const perto = y >= yPerto;
      if (perto && xPonte0 >= xPonte1) continue;
      const s = sDe(y);
      const banda = bandaDe(Math.min(y, yPerto - 1));
      const xa = perto ? Math.max(0, xPonte0) : 0;
      const xb = perto ? Math.min(FW, xPonte1) : FW;
      const linha = (y - hy) * FW;
      for (let x = xa; x < xb; x++) {
        const u = pos + (x + 0.5 - cx) / s;
        plano32[linha + x] = corChao(x, y, u, banda);
      }
    }
    pctx.putImageData(planoImg, 0, 0);
  }

  // ------------------------------------------------------------------ objetos nas faixas

  function desenharObjetos(ctx) {
    for (const b of [1, 2, 3]) {
      if (marCores && b === 1) continue;
      const yb = linhaBanda[b];
      const s = sDe(yb);
      const passo = (b === 1 ? 9 : b === 2 ? 13 : 19) / s;
      const uMin = pos + (-12 - cx) / s;
      const uMax = pos + (FW + 12 - cx) / s;
      for (let i = Math.floor(uMin / passo); i <= Math.ceil(uMax / passo); i++) {
        const h = hash(i, b * 101);
        const u = (i + hash(i, b * 7) * 0.6) * passo;
        if (ponte && u > ponte.vale0 && u < ponte.vale1) continue;
        if (vila && vila.banda === b && u > vila.casas[0].u - passo && u < vila.fim) continue;
        const x = Math.round(cx + (u - pos) * s);
        const densa = tipo === 'neve' ? 0.62 : 0.42;
        if (h < densa) {
          const img = arvoreSpr[b][h < densa / 2 ? 0 : 1];
          ctx.drawImage(img, x - Math.floor(img.width / 2), yb + 1 - img.height + (b === 1 ? 0 : 1));
          // bosque: as vezes uma segunda arvore colada
          if (h < 0.12) ctx.drawImage(img, x - Math.floor(img.width / 2) + Math.ceil(img.width * 0.6), yb + 2 - img.height);
        } else if (h > 0.965 && B.casa) {
          desenharCasa(ctx, casaSpr[b][Math.floor(h * 1000) % 3], x, yb + 1);
        }
      }
    }
    if (vila) {
      const s = sDe(linhaBanda[vila.banda]);
      for (const c of vila.casas) {
        const x = Math.round(cx + (c.u - pos) * s);
        if (x < -20 || x > FW + 20) continue;
        const spr = c.q === 'igreja' ? igrejaSpr : casaSpr[vila.banda][c.q];
        desenharCasa(ctx, spr, x, linhaBanda[vila.banda] + 1 + c.dy);
      }
      if (cx + (vila.fim - pos) * s < -20) vila = null;
    }
    for (const bc of barcos) {
      const s = sDe(bc.y);
      const x = Math.round(cx + (bc.u - pos) * s);
      if (x > -8 && x < FW + 8) ctx.drawImage(veleiroSpr, x - 2, bc.y - veleiroSpr.height + 2);
    }
  }

  function desenharCasa(ctx, spr, x, base) {
    const x0 = x - Math.floor(spr.img.width / 2);
    const y0 = base - spr.img.height + 1;
    ctx.drawImage(spr.img, x0, y0);
    for (const [jx, jy] of spr.janelas) luzes.push({ x: x0 + jx + spr.pad, y: y0 + jy + spr.pad, tipo: 'janela' });
  }

  function desenharArvoresPerto(ctx) {
    const uMin = pos + (-40 - cx) / S_PERTO;
    const uMax = pos + (FW + 40 - cx) / S_PERTO;
    for (let i = Math.floor(uMin / PASSO_PERTO); i <= Math.ceil(uMax / PASSO_PERTO); i++) {
      // nunca duas seguidas: a vista nao fica tampada
      if (hash(i, 977) > PROB_PERTO || hash(i - 1, 977) <= PROB_PERTO) continue;
      const u = (i + hash(i, 978) * 0.5) * PASSO_PERTO;
      if (ponte && u > ponte.u0 - 50 && u < ponte.u1 + 50) continue;
      const img = arvoresPerto[Math.floor(hash(i, 979) * 3)];
      const x = Math.round(cx + (u - pos) * S_PERTO);
      ctx.drawImage(img, x - Math.floor(img.width / 2), FH - img.height + 3);
    }
  }

  // ------------------------------------------------------------------ postes e fios

  const POSTE_S = 1.25;
  const POSTE_PASSO = 150;
  const FIOS = [Math.round(FH * 0.12), Math.round(FH * 0.17)];
  function desenharPostes(ctx) {
    const s = POSTE_S;
    const uMin = pos + (-40 - cx) / s;
    const uMax = pos + (FW + 40 - cx) / s;
    const xs = [];
    for (let i = Math.floor(uMin / POSTE_PASSO) - 1; i <= Math.ceil(uMax / POSTE_PASSO) + 1; i++) xs.push(cx + (i * POSTE_PASSO - pos) * s);
    // fios em catenaria entre postes vizinhos
    ctx.fillStyle = '#464856';
    for (let k = 0; k + 1 < xs.length; k++) {
      const a = xs[k];
      const b = xs[k + 1];
      for (let x = Math.max(0, Math.floor(a)); x < Math.min(FW, Math.ceil(b)); x++) {
        const f = (x - a) / (b - a);
        for (let w = 0; w < FIOS.length; w++) {
          const y = FIOS[w] + 1 + Math.round(4 * f * (1 - f) * (7 + w));
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    for (const xp of xs) {
      const x = Math.round(xp);
      if (x < -6 || x > FW + 6) continue;
      ctx.fillStyle = '#5a4030';
      ctx.fillRect(x, FIOS[0] - 3, 2, FH);
      ctx.fillStyle = '#3e2a20';
      ctx.fillRect(x + 1, FIOS[0] - 3, 1, FH);
      ctx.fillStyle = '#4a3428';
      ctx.fillRect(x - 4, FIOS[0], 10, 1);
      ctx.fillRect(x - 3, FIOS[1], 8, 1);
      ctx.fillStyle = '#e8eef4';
      for (const dx of [-4, 0, 4]) ctx.fillRect(x + dx + 1, FIOS[0] - 1, 1, 1);
      for (const dx of [-3, 3]) ctx.fillRect(x + dx + 1, FIOS[1] - 1, 1, 1);
    }
  }

  // ------------------------------------------------------------------ ponte e tunel

  function desenharPonte(ctx) {
    const s = 1.15;
    const xa = cx + (ponte.u0 - pos) * s;
    const xb = cx + (ponte.u1 - pos) * s;
    if (xb < -10) {
      ponte = null;
      return;
    }
    const topo = Math.round(FH * 0.07);
    const base = FH - 3;
    const ferro = '#6a4a3e';
    const ferroEsc = '#4a3028';
    const ferroClaro = '#8a6a5a';
    // banzos de cima e de baixo
    for (let x = Math.max(0, Math.floor(xa)); x < Math.min(FW, Math.ceil(xb)); x++) {
      ctx.fillStyle = ferro;
      ctx.fillRect(x, topo, 1, 2);
      ctx.fillRect(x, base - 1, 1, 3);
      ctx.fillStyle = ferroClaro;
      ctx.fillRect(x, topo, 1, 1);
      ctx.fillRect(x, base - 1, 1, 1);
    }
    // montantes e diagonais (X) a cada modulo
    const mod = 34;
    for (let u = ponte.u0; u <= ponte.u1 + 0.1; u += mod / s) {
      const x0 = cx + (u - pos) * s;
      const x1 = x0 + mod;
      if (x0 > FW + 2 || x0 < -mod - 2) continue;
      ctx.fillStyle = ferroEsc;
      ctx.fillRect(Math.round(x0), topo, 3, base - topo);
      ctx.fillStyle = ferroClaro;
      ctx.fillRect(Math.round(x0), topo, 1, base - topo);
      if (u + mod / s > ponte.u1 + 0.1) continue;
      ctx.fillStyle = ferro;
      for (let k = 0; k <= base - topo; k++) {
        const f = k / (base - topo);
        ctx.fillRect(Math.round(x0 + f * mod), topo + k, 2, 1);
        ctx.fillRect(Math.round(x1 - f * mod), topo + k, 2, 1);
      }
    }
    // rebites
    ctx.fillStyle = '#b08a70';
    for (let x = Math.ceil(xa); x < xb; x += 5) {
      if (x < 0 || x >= FW) continue;
      ctx.fillRect(x, topo + 1, 1, 1);
    }
  }

  // parede do tunel (faixa periodica) e a boca de pedra, pintadas uma vez
  const LT = 96;
  const paredeTunel = pintarPixels(LT, FH, (x, y) => {
    const h = hash(Math.floor(x / 3), Math.floor(y / 2));
    if ((y + Math.floor(x / 9) * 3) % 11 === 0) return '#16120f';
    return h < 0.2 ? '#1a1614' : h < 0.7 ? '#221c1a' : '#2a2320';
  });
  const bocaTunel = pintarPixels(12, FH, (k, y) => {
    const desl = (Math.floor(k / 6) % 2) * 3;
    const junta = (y + desl) % 6 === 0 || k % 6 === 0;
    const bloco = (Math.floor((y + desl) / 6) + Math.floor(k / 6)) % 2;
    if (k === 0 || k === 11) return '#4a423a';
    if (junta) return '#5a5048';
    const v = hash(Math.floor((y + desl) / 6), Math.floor(k / 6) + 50);
    return bloco ? (v < 0.5 ? '#9a8e80' : '#a49888') : v < 0.5 ? '#8a7e70' : '#807464';
  });

  function desenharTunel(ctx) {
    const s = 1.3;
    const xa = cx + (tunel.u0 - pos) * s;
    const xb = cx + (tunel.u1 - pos) * s;
    if (xb < -16) {
      tunel = null;
      return;
    }
    const x0 = Math.max(0, Math.floor(xa));
    const x1 = Math.min(FW, Math.ceil(xb));
    if (x1 > x0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, 0, x1 - x0, FH);
      ctx.clip();
      const off = ((pos * s) % LT + LT) % LT;
      for (let x = -off; x < FW; x += LT) ctx.drawImage(paredeTunel, Math.round(x), 0);
      ctx.restore();
    }
    // luminarias passando dentro do tunel
    for (let u = Math.ceil(tunel.u0 / 70) * 70 + 35; u < tunel.u1 - 20; u += 70) {
      const x = Math.round(cx + (u - pos) * s);
      if (x < -2 || x > FW + 2) continue;
      ctx.fillStyle = '#ffdc8a';
      ctx.fillRect(x, Math.round(FH * 0.3), 4, 2);
      luzes.push({ x: x + 2, y: Math.round(FH * 0.3) + 1, tipo: 'tunel' });
    }
    // bocas de pedra nas duas pontas
    ctx.drawImage(bocaTunel, Math.round(xa), 0);
    ctx.drawImage(bocaTunel, Math.round(xb) - 12, 0);
  }

  // ------------------------------------------------------------------ luzes de longe (noite)

  const cidades = [];
  {
    const L = 900;
    for (let i = 0; i < 7; i++) {
      const c = rng() * L;
      const n = inteiro(rng, 3, 9);
      for (let k = 0; k < n; k++) cidades.push({ u: c + entre(rng, -14, 14), y: hy + inteiro(rng, 0, 2), fase: rng() * 6.28, L });
    }
  }

  // ------------------------------------------------------------------ interface

  return {
    hy,
    get pos() { return pos; },
    get escuridao() { return escuridao; },
    get noPonte() { return noPonte; },
    get eventoAtivo() { return Boolean(tunel || ponte || vila); },
    iniciar,
    atualizar(dt) {
      t += dt;
      pos += VELOCIDADE * dt;
      for (const bc of barcos) {
        bc.u += bc.v * dt;
        const s = sDe(bc.y);
        const x = cx + (bc.u - pos) * s;
        if (x < -30) bc.u = pos + (FW + 20 - cx) / s + Math.random() * 200;
      }
      for (const f of neve) {
        f.x -= (VELOCIDADE * 0.9 + 6) * f.v * dt;
        f.y += 14 * f.v * dt;
        if (f.x < -2) f.x += FW + 4;
        if (f.y > FH) f.y -= FH + 2;
      }
      // escuridao do tunel: quanto da janela ele cobre
      let alvo = 0;
      if (tunel) {
        const xa = cx + (tunel.u0 - pos) * 1.3;
        const xb = cx + (tunel.u1 - pos) * 1.3;
        alvo = Math.max(0, Math.min(FW, xb) - Math.max(0, xa)) / FW;
      }
      escuridao += (alvo - escuridao) * Math.min(1, dt * 6);
      noPonte = Boolean(ponte) && cx + (ponte.u0 - pos) * 1.15 < cx && cx + (ponte.u1 - pos) * 1.15 > cx;
    },
    // desenha tudo (menos o ceu) no ctx do tamanho da janela
    desenhar(ctx) {
      luzes = [];
      ctx.clearRect(0, 0, FW, FH);
      const offM = ((pos * 0.035) % LM + LM) % LM;
      ctx.drawImage(montanhas, -offM, 0);
      ctx.drawImage(montanhas, LM - offM, 0);
      let xp0 = 0;
      let xp1 = 0;
      if (ponte) {
        xp0 = Math.floor(cx + (ponte.u0 - pos) * 1.0);
        xp1 = Math.ceil(cx + (ponte.u1 - pos) * 1.0);
      }
      pintarChao(xp0, xp1);
      ctx.drawImage(plano, 0, hy);
      const offC = ((pos * 0.09) % LC + LC) % LC;
      ctx.drawImage(colinas, -offC, 0);
      ctx.drawImage(colinas, LC - offC, 0);
      if (farol) {
        const xf = farol.x - offC;
        for (const xx of [xf, xf + LC]) if (xx > -4 && xx < FW + 4) luzes.push({ x: Math.round(xx), y: farol.y, tipo: 'farol' });
      }
      desenharObjetos(ctx);
      // barranco, com o vao da ponte recortado
      const offB = ((pos) % LB + LB) % LB;
      if (ponte && xp1 > 0 && xp0 < FW) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, Math.max(0, xp0), FH);
        ctx.rect(Math.min(FW, xp1), 0, FW, FH);
        ctx.clip();
      }
      ctx.drawImage(barranco, -offB, yPerto - 2);
      ctx.drawImage(barranco, LB - offB, yPerto - 2);
      if (ponte && xp1 > 0 && xp0 < FW) ctx.restore();
      desenharArvoresPerto(ctx);
      if (ponte) desenharPonte(ctx);
      if (!ponte || !noPonte) desenharPostes(ctx);
      if (tunel) desenharTunel(ctx);
      if (neve.length) {
        ctx.fillStyle = '#ffffff';
        for (const f of neve) {
          ctx.fillRect(Math.round(f.x), Math.round(f.y), f.v > 1.1 ? 2 : 1, 1);
        }
      }
      // luzes das cidades no horizonte
      const sC = 0.045;
      for (const c of cidades) {
        const x = Math.round(((c.u - pos * sC) % c.L + c.L) % c.L);
        if (x < FW) luzes.push({ x, y: c.y, tipo: 'cidade', fase: c.fase });
      }
    },
    get luzes() { return luzes; },
    // cor do ceu no mini (usada so' pela pilula)
    tipo,
  };
}
