// Pintura estatica do template CEREJEIRAS: monte nevado e serra ao fundo, colinas com cerejeiras
// e pinheiros ao longe (e as vezes um pagode), o lago com o riacho que vem do horizonte, margens
// de grama e musgo, a cerejeira grande (tronco retorcido + copa em tufos), a ponte em arco, a
// lanterna de pedra, pedras da margem, azaleias, iris e as vitorias-regias.
import { limiar, misturar, clarear, escurecer } from '../cor.js';
import { novoCanvas, pintarPixels, sprite } from '../sprites.js';
import { entre, inteiro, fbm, ruido1D } from '../sorteio.js';

// tons do claro para o escuro; petalas: cores das que caem
export const FLORES = {
  rosa: { tons: ['#fff2f6', '#ffd4e3', '#f9aac6', '#e07ca2', '#a8527a'], petalas: ['#ffe0eb', '#f9b4cc', '#ffc8da'] },
  branco: { tons: ['#ffffff', '#fbf0f4', '#f0d8e4', '#d2acc2', '#9a7690'], petalas: ['#ffffff', '#fbe6ee', '#f2d4e2'] },
  'rosa-escuro': { tons: ['#ffd0e2', '#f79cbe', '#e26892', '#b8486e', '#7c2e4e'], petalas: ['#f9aac8', '#ef84aa', '#ffc0d8'] },
};

export const PONTES = {
  vermelha: { corrimao: '#f06a54', viga: '#cc4232', escuro: '#902c26', sombra: '#5c1c1e', piso: '#c09474', ponta: '#f0c860', pedra: '#9a958c' },
  madeira: { corrimao: '#e2b880', viga: '#b8884f', escuro: '#835a30', sombra: '#553a22', piso: '#d0aa78', ponta: '#e8c060', pedra: '#9a958c' },
};

const TRONCO = ['#8a6c6c', '#62484a', '#46303a', '#2e1f28'];
const GRAMA = ['#c6dc98', '#a9c980', '#8db36a', '#749c5a', '#5d844c', '#496c42'];
const CASCALHO = ['#ece2cc', '#d8ccb2', '#c0b296', '#a29478'];
const MONTE = ['#d4d2f0', '#bab8e0', '#a09ecd', '#8886b9'];
const NEVE = ['#ffffff', '#ebeaf9', '#d0cfea'];
const SERRA = ['#cacaea', '#b6b6dc'];
const COLINA = ['#a2c492', '#88ae7e', '#719870', '#5c825e', '#4a6e50'];
const NEVOA = '#dadaf2';
const PEDRA = ['#dcd8cc', '#bab6aa', '#98948a', '#76726a', '#55524c'];
const MUSGO = ['#94bc5e', '#729c4a', '#587e3c'];
const FOLHA = ['#6aa452', '#4f8a42', '#3c6e36', '#2c542a'];
const VITORIA = ['#9ccc6a', '#74ae52', '#558e42', '#3a6a34'];

// escolhe entre tons vizinhos com pontilhado: v em [0, 1] percorre a lista
export function tom(v, x, y, tons) {
  const f = Math.max(0, Math.min(0.9999, v)) * (tons.length - 1);
  const lo = Math.floor(f);
  return f - lo > limiar(x, y) ? tons[lo + 1] : tons[lo];
}

// como tom(), mas com faixas limpas: so' pontilha numa fresta estreita entre dois tons
export function tomLimpo(v, x, y, tons, fresta = 0.34) {
  const f = Math.max(0, Math.min(0.9999, v)) * (tons.length - 1);
  const lo = Math.floor(f);
  const fr = f - lo;
  const a = 0.5 - fresta / 2;
  if (fr <= a) return tons[lo];
  if (fr >= a + fresta) return tons[Math.min(tons.length - 1, lo + 1)];
  return (fr - a) / fresta > limiar(x, y) ? tons[lo + 1] : tons[lo];
}

export function criarRaster(w, h) {
  const cores = new Array(w * h).fill(null);
  return {
    w,
    h,
    set(x, y, cor) {
      const xi = Math.round(x);
      const yi = Math.round(y);
      if (xi < 0 || yi < 0 || xi >= w || yi >= h) return;
      cores[yi * w + xi] = cor;
    },
    get(x, y) {
      if (x < 0 || y < 0 || x >= w || y >= h) return null;
      return cores[y * w + x];
    },
    canvas() {
      return pintarPixels(w, h, (x, y) => cores[y * w + x]);
    },
  };
}

// ------------------------------------------------------------------ agua

// lago (elipse de borda irregular) + riacho que nasce no horizonte e desagua no fundo do lago
export function gerarAgua(W, H, horizonte, rng) {
  const topo = Math.round(H * 0.645);
  const base = Math.round(H * 0.895);
  const cx = Math.round(W * 0.545);
  const rx = Math.round(W * 0.37);
  const cy = (topo + base) / 2;
  const ry = (base - topo) / 2;
  const borda = ruido1D(rng, 32);
  const xFoz = Math.round(W * entre(rng, 0.6, 0.66));
  const fase = rng() * 6;
  const desvio = rng() < 0.5 ? -1 : 1;
  const canalX = (y) => {
    const k = Math.max(0, Math.min(1, (y - horizonte) / (topo - horizonte)));
    return xFoz + (Math.sin((y - horizonte) * 0.3 + fase) * 1.6 + desvio * 6) * (1 - k);
  };
  const canalMeia = (y) => {
    const k = Math.max(0, (y - horizonte) / (topo + 3 - horizonte));
    return 0.6 + 9.5 * k ** 2.2;
  };
  const lago = (x, y) => {
    const v = (y + 0.5 - cy) / ry;
    if (Math.abs(v) >= 1) return false;
    const hw = rx * Math.sqrt(1 - v * v) * (0.9 + 0.1 * borda(x / 8 + y * 0.35));
    return Math.abs(x + 0.5 - cx) <= hw;
  };
  const canal = (x, y) => y >= horizonte + 3 && y < cy && Math.abs(x + 0.5 - canalX(y)) <= canalMeia(y);
  // 0 nada (ceu e colinas), 1 chao, 2 agua
  const mascara = new Uint8Array(W * H);
  for (let y = horizonte + 2; y < H; y++) {
    for (let x = 0; x < W; x++) mascara[y * W + x] = lago(x, y) || canal(x, y) ? 2 : 1;
  }
  const tipo = (x, y) => {
    const xi = Math.round(x);
    const yi = Math.round(y);
    if (xi < 0 || yi < 0 || xi >= W || yi >= H) return 0;
    return mascara[yi * W + xi];
  };
  return { topo, base, cx, rx, cy, ry, canalX, canalMeia, lago, mascara, tipo, agua: (x, y) => tipo(x, y) === 2 };
}

// ------------------------------------------------------------------ fundo

const PAGODE = [
  '.....k.....',
  '.....k.....',
  '.....k.....',
  '..k.....k..',
  '...kkkkk...',
  '....www....',
  '.k.......k.',
  '..kkkkkkk..',
  '...wwwww...',
  '...wwwww...',
  'k.........k',
  '.kkkkkkkkk.',
  '...wwwww...',
  '...wwwww...',
  '..ddddddd..',
];

export function gerarFundo(W, H, horizonte, rng, F, comPagode) {
  const fx = W * entre(rng, 0.66, 0.82);
  const fh = Math.round(H * entre(rng, 0.22, 0.27));
  const hw = W * entre(rng, 0.34, 0.42);
  const fTopo = horizonte - fh;
  const recorte = ruido1D(rng, 32);
  const serra = fbm(rng, 4, true);
  const dSerra = rng() * 40;
  const colina = fbm(rng, 3);
  const dCol = rng() * 40;
  const topoFuji = (x) => {
    const u = Math.abs(x + 0.5 - fx) / hw;
    if (u >= 1) return Infinity;
    const uu = Math.max(0, u - 0.04) / 0.96;
    return fTopo + fh * (1 - (1 - uu) ** 1.9);
  };
  const topoSerra = (x) => horizonte - 3 - serra(x / 24 + dSerra) ** 1.4 * H * 0.13;
  const topoColina = (x) => horizonte - Math.round(colina(x / 36 + dCol) * 8);
  const linhaNeve = (x) => fTopo + fh * 0.3 + (recorte(x / 2.3) - 0.5) * 7;

  const c = pintarPixels(W, H, (x, y) => {
    if (y > horizonte + 3) return null;
    const tc = topoColina(x);
    if (y >= tc) {
      const v = 0.1 + (y - tc) / 9 + (horizonte - tc) / 40;
      return tom(v, x, y, COLINA);
    }
    const tf = topoFuji(x);
    if (y >= tf) {
      const dx = (x + 0.5 - fx) / hw;
      if (y < linhaNeve(x)) {
        if (dx < -0.03) return NEVE[0];
        if (dx < 0.06) return limiar(x, y) < 0.5 ? NEVE[0] : NEVE[1];
        return dx < 0.2 ? NEVE[1] : NEVE[2];
      }
      // face esquerda iluminada, direita na sombra, sulcos verticais descendo da neve
      let i = dx < -0.04 ? 0 : dx < 0.05 ? (limiar(x, y) < 0.5 ? 0 : 1) : dx < 0.45 ? 1 : 2;
      if (recorte(x / 2.4 + 9) > 0.76 && y < linhaNeve(x) + fh * 0.22) i = Math.min(3, i + 1);
      let cor = MONTE[i];
      const k = (y - (horizonte - 13)) / 11;
      if (k > 0.7 || (k > 0.25 && (k - 0.25) / 0.45 > limiar(x, y))) cor = NEVOA;
      return cor;
    }
    const ts = topoSerra(x);
    if (y >= ts) {
      const incl = topoSerra(x + 1) - topoSerra(x - 1);
      let cor = incl > 0.4 ? SERRA[1] : SERRA[0];
      const k = (y - (horizonte - 10)) / 9;
      if (k > 0.7 || (k > 0.2 && (k - 0.2) / 0.5 > limiar(x, y))) cor = NEVOA;
      return cor;
    }
    return null;
  });

  const ctx = c.getContext('2d');
  // arvoredo ao longe: cerejeiras (manchas rosadas) e pinheiros escuros na crista das colinas
  const rosaLonge = [misturar(F.tons[1], NEVOA, 0.25), misturar(F.tons[2], COLINA[2], 0.3), misturar(F.tons[3], COLINA[3], 0.35)];
  const verdeLonge = ['#5c8a62', '#4a7454'];
  const itens = [];
  for (let x = -2; x < W + 2; x += inteiro(rng, 2, 5)) {
    if (rng() < 0.3) continue;
    const xi = Math.max(0, Math.min(W - 1, x));
    itens.push({ x, y: topoColina(xi) + inteiro(rng, 0, 3), rosa: rng() < 0.42 });
  }
  itens.sort((a, b) => a.y - b.y);
  for (const it of itens) {
    if (it.rosa) {
      const r = rng() < 0.4 ? 2 : 1;
      for (let dy = -r; dy <= r - 1; dy++) {
        for (let dx = -r - 1; dx <= r; dx++) {
          if (dx * dx * 0.6 + dy * dy > r * r + 0.6) continue;
          ctx.fillStyle = dy < 0 ? rosaLonge[0] : dx > 0 ? rosaLonge[2] : rosaLonge[1];
          ctx.fillRect(it.x + dx, it.y + dy, 1, 1);
        }
      }
    } else {
      const alt = inteiro(rng, 3, 5);
      for (let k = 0; k < alt; k++) {
        const larg = Math.floor(k / 1.6);
        ctx.fillStyle = verdeLonge[0];
        ctx.fillRect(it.x - larg, it.y - alt + k, 1 + larg, 1);
        ctx.fillStyle = verdeLonge[1];
        ctx.fillRect(it.x + 1, it.y - alt + k, larg, 1);
      }
    }
  }
  if (comPagode) {
    const px = Math.round(W * entre(rng, 0.78, 0.85));
    const base = topoColina(Math.min(W - 1, px)) + 3;
    const spr = sprite(PAGODE, { k: '#56566c', w: misturar('#c86a54', NEVOA, 0.25), d: '#6c6c7c' }, null);
    ctx.drawImage(spr, px - Math.floor(spr.width / 2), base - spr.height);
  }
  return c;
}

// ------------------------------------------------------------------ chao

export function gerarChao(W, H, horizonte, rng, A, caminhos, sombra) {
  const m = A.mascara;
  const ondas = fbm(rng, 3);
  // caminho de cascalho: distancia de cada pixel ate as curvas do caminho
  const noCaminho = new Float32Array(W * H).fill(99);
  for (const pts of caminhos) {
    for (let i = 0; i <= 240; i++) {
      const p = bez(pts, i / 240);
      const meia = 1.2 + Math.max(0, p.y - horizonte) * 0.07;
      const r = Math.ceil(meia) + 1;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const X = Math.round(p.x) + dx;
          const Y = Math.round(p.y) + dy;
          if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
          const d = Math.hypot(dx, dy * 1.6) / meia;
          if (d < noCaminho[Y * W + X]) noCaminho[Y * W + X] = d;
        }
      }
    }
  }
  const c = pintarPixels(W, H, (x, y) => {
    const i = y * W + x;
    if (m[i] !== 1) return null;
    // barranco da margem de la (a agua logo abaixo) e beirada da margem de ca
    if (y + 1 < H && m[i + W] === 2) return '#4c4030';
    if (y + 2 < H && m[i + 2 * W] === 2) return limiar(x, y) < 0.5 ? '#56663a' : '#665840';
    if (y > 0 && m[i - W] === 2) return '#b4cc86';
    const dc = noCaminho[i];
    if (dc <= 1) {
      if (dc > 0.78) return CASCALHO[3];
      const v = 0.15 + (y - horizonte) / (H - horizonte) * 0.5 + (rng() - 0.5) * 0.5;
      return tom(v, x, y, CASCALHO);
    }
    const prof = (y - horizonte) / (H - horizonte);
    let v = 0.14 + prof * 0.72 + (ondas(x / 26 + y / 8) - 0.5) * 0.22;
    if (dc <= 1.35) v += 0.22;
    if (sombra) {
      const s2 = ((x - sombra.x) / sombra.rx) ** 2 + ((y - sombra.y) / sombra.ry) ** 2;
      if (s2 < 1) v += 0.5 * (1 - s2) ** 0.5;
    }
    return tomLimpo(v, x, y, GRAMA, 0.5);
  });
  const ctx = c.getContext('2d');
  const livre = (x, y) => y >= 0 && y < H && x >= 0 && x < W && m[y * W + x] === 1 && noCaminho[y * W + x] > 1.3
    && !(y + 2 < H && m[(y + 2) * W + x] === 2) && !(y > 0 && m[(y - 1) * W + x] === 2);
  // fios de grama, tufos de musgo
  for (let k = 0; k < W * 1.5; k++) {
    const x = inteiro(rng, 0, W - 1);
    const y = inteiro(rng, horizonte + 4, H - 1);
    if (!livre(x, y)) continue;
    const perto = (y - horizonte) / (H - horizonte);
    ctx.fillStyle = rng() < 0.55 ? escurecer(GRAMA[4], 0.12) : clarear(GRAMA[1], 0.12);
    ctx.fillRect(x, y - (perto > 0.6 ? 1 : 0), 1, perto > 0.6 ? 2 : 1);
  }
  for (let k = 0; k < Math.round(W / 10); k++) {
    const x = inteiro(rng, 2, W - 4);
    const y = inteiro(rng, horizonte + 8, H - 2);
    if (!livre(x, y) || !livre(x + 2, y)) continue;
    ctx.fillStyle = MUSGO[2];
    ctx.fillRect(x, y, 3, 1);
    ctx.fillStyle = MUSGO[0];
    ctx.fillRect(x + 1, y - 1, 1, 1);
  }
  // florzinhas brancas raras
  for (let k = 0; k < Math.round(W / 14); k++) {
    const x = inteiro(rng, 1, W - 2);
    const y = inteiro(rng, horizonte + 6, H - 2);
    if (!livre(x, y)) continue;
    ctx.fillStyle = rng() < 0.7 ? '#fffaf0' : '#ffe27a';
    ctx.fillRect(x, y, 1, 1);
  }
  // pedras de passagem (tobi-ishi) da lanterna ate a beira do lago
  const de = { x: W * 0.16, y: H - 5 };
  const ate = { x: A.cx - A.rx * 0.45, y: A.base + 3 };
  const n = 4;
  for (let k = 0; k < n; k++) {
    const f = k / (n - 1);
    const x = Math.round(de.x + (ate.x - de.x) * f + entre(rng, -2, 2));
    const y = Math.round(de.y + (ate.y - de.y) * f);
    if (y >= H - 1 || y <= A.base) continue;
    const w = Math.round(entre(rng, 7, 10) * (1 - f * 0.3));
    const h = 3;
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const nx = (dx + 0.5 - w / 2) / (w / 2);
        const ny = (dy + 0.5 - h / 2) / (h / 2);
        if (nx * nx + ny * ny > 1.15) continue;
        const borda = dy === h - 1 || nx * nx + ny * ny > 0.75;
        ctx.fillStyle = borda ? (dy === h - 1 ? PEDRA[3] : PEDRA[2]) : (nx < 0.1 ? PEDRA[0] : PEDRA[1]);
        ctx.fillRect(x - Math.floor(w / 2) + dx, y + dy, 1, 1);
      }
    }
    ctx.fillStyle = 'rgba(30,40,20,0.35)';
    ctx.fillRect(x - Math.floor(w / 2) + 1, y + h, w - 2, 1);
  }
  return c;
}

// ------------------------------------------------------------------ cerejeira

function bez(p, t) {
  const u = 1 - t;
  return {
    x: u * u * u * p[0].x + 3 * u * u * t * p[1].x + 3 * u * t * t * p[2].x + t * t * t * p[3].x,
    y: u * u * u * p[0].y + 3 * u * u * t * p[1].y + 3 * u * t * t * p[2].y + t * t * t * p[3].y,
  };
}

// galho como sequencia de discos ao longo de uma bezier; lado esquerdo iluminado
function galho(R, pts, r0, r1) {
  const comp = Math.hypot(pts[3].x - pts[0].x, pts[3].y - pts[0].y) + 4;
  const passos = Math.ceil(comp * 2.5);
  for (let i = 0; i <= passos; i++) {
    const t = i / passos;
    const p = bez(pts, t);
    const rr = Math.max(0.5, r0 + (r1 - r0) * t);
    const ri = Math.ceil(rr);
    for (let dy = -ri; dy <= ri; dy++) {
      for (let dx = -ri; dx <= ri; dx++) {
        if (dx * dx + dy * dy > rr * rr + 0.3) continue;
        const lado = dx / (rr + 0.5);
        let k = lado < -0.45 ? 0 : lado < 0.15 ? 1 : lado < 0.6 ? 2 : 3;
        if (rr < 1.2) k = lado < 0 ? 1 : 2;
        R.set(Math.round(p.x) + dx, Math.round(p.y) + dy, TRONCO[k]);
      }
    }
  }
}

export function gerarArvore(W, H, base, rng, F) {
  const ex = W / 192;
  const ey = H / 136;
  const { x: bx, y: by } = base;
  const topoCopa = Math.round(H * 0.075);
  const hT = by - topoCopa;
  const T = criarRaster(W, by + 3);
  const fork = { x: bx + 3 * ex, y: by - hT * 0.42 };

  galho(T, [{ x: bx, y: by }, { x: bx - 6 * ex, y: by - hT * 0.13 }, { x: bx + 7 * ex, y: by - hT * 0.27 }, fork], 4.4 * ex, 2.8 * ex);
  // raizes abertas no chao
  galho(T, [{ x: bx - 1, y: by - 2 }, { x: bx - 4, y: by - 1 }, { x: bx - 7, y: by }, { x: bx - 10, y: by + 1 }], 1.7, 0.5);
  galho(T, [{ x: bx + 1, y: by - 2 }, { x: bx + 4, y: by - 1 }, { x: bx + 7, y: by + 0.5 }, { x: bx + 9, y: by + 1 }], 1.5, 0.5);

  const ramos = [
    [fork, { x: fork.x + 9 * ex, y: fork.y - 3 * ey }, { x: fork.x + 28 * ex, y: fork.y - 6 * ey }, { x: fork.x + 50 * ex, y: fork.y - 15 * ey }],
    [fork, { x: fork.x - 3 * ex, y: fork.y - 9 * ey }, { x: fork.x - 16 * ex, y: fork.y - 11 * ey }, { x: fork.x - 34 * ex, y: fork.y - 21 * ey }],
    [fork, { x: fork.x + 1 * ex, y: fork.y - 12 * ey }, { x: fork.x + 9 * ex, y: fork.y - 22 * ey }, { x: fork.x + 13 * ex, y: fork.y - 36 * ey }],
    [fork, { x: fork.x - 1 * ex, y: fork.y - 10 * ey }, { x: fork.x - 6 * ex, y: fork.y - 24 * ey }, { x: fork.x - 12 * ex, y: fork.y - 34 * ey }],
  ];
  const grossura = [2.5, 2.3, 2.1, 1.7];
  const galhinhos = [];
  ramos.forEach((pts, i) => {
    galho(T, pts, grossura[i] * ex, 0.6);
    const nG = inteiro(rng, 2, 3);
    for (let k = 0; k < nG; k++) {
      const t0 = entre(rng, 0.35, 0.85);
      const p0 = bez(pts, t0);
      const sentido = p0.x >= fork.x ? 1 : -1;
      const comp = entre(rng, 8, 14) * ex;
      const ang = -Math.PI / 2 + sentido * entre(rng, 0.5, 1.2);
      const p3 = { x: p0.x + Math.cos(ang) * comp, y: p0.y + Math.sin(ang) * comp * 0.8 };
      const g = [p0, { x: p0.x + (p3.x - p0.x) * 0.3, y: p0.y + (p3.y - p0.y) * 0.5 - 1 }, { x: p0.x + (p3.x - p0.x) * 0.7, y: p3.y + 1 }, p3];
      galho(T, g, 1.1, 0.5);
      galhinhos.push(g);
    }
  });
  // lenticelas: riscos horizontais claros na casca
  for (let y = Math.round(fork.y); y < by - 1; y++) {
    if (y % 3 !== 0) continue;
    for (let x = bx - 8; x < bx + 10; x++) {
      const c = T.get(x, y);
      if ((c === TRONCO[1] || c === TRONCO[2]) && rng() < 0.4) T.set(x, y, '#977c7c');
    }
  }
  const tronco = T.canvas();

  // tufos da copa: ao longo dos galhos e nas pontas, mais alguns enchendo o miolo
  const tufos = [];
  const tufo = (x, y, r) => {
    tufos.push({ x, y, r, f1: rng() * 6, f2: rng() * 6 });
  };
  for (const pts of ramos) {
    for (const t of [0.42, 0.58, 0.74, 0.88, 1]) {
      const p = bez(pts, t);
      tufo(p.x + entre(rng, -3, 3) * ex, p.y + entre(rng, -6, -1) * ey, entre(rng, 4.6, 7.6) * ex);
    }
  }
  for (const g of galhinhos) {
    tufo(g[3].x + entre(rng, -2, 2), g[3].y - entre(rng, 0, 3), entre(rng, 4.2, 6.5) * ex);
  }
  for (let k = 0; k < 10; k++) {
    tufo(fork.x + entre(rng, -26, 34) * ex, fork.y - entre(rng, 16, 34) * ey, entre(rng, 5, 8) * ex);
  }
  // cachos pendentes na borda de baixo
  for (let k = 0; k < 4; k++) {
    const pts = ramos[k % 2];
    const p = bez(pts, entre(rng, 0.55, 0.95));
    tufo(p.x, p.y + entre(rng, 1, 4), entre(rng, 3.2, 4.6) * ex);
  }
  tufos.sort((a, b) => a.y - b.y);

  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const tf of tufos) {
    x0 = Math.min(x0, tf.x - tf.r * 1.25);
    y0 = Math.min(y0, tf.y - tf.r * 1.25);
    x1 = Math.max(x1, tf.x + tf.r * 1.25);
    y1 = Math.max(y1, tf.y + tf.r * 1.25);
  }
  x0 = Math.floor(x0);
  y0 = Math.max(0, Math.floor(y0));
  const cw = Math.ceil(x1) - x0 + 1;
  const ch = Math.ceil(y1) - y0 + 1;
  const C = criarRaster(cw, ch);
  const alturaCopa = y1 - y0;
  const tons = F.tons;
  for (const tf of tufos) {
    const ri = Math.ceil(tf.r * 1.25);
    for (let dy = -ri; dy <= ri; dy++) {
      for (let dx = -ri; dx <= ri; dx++) {
        const X = Math.round(tf.x) + dx;
        const Y = Math.round(tf.y) + dy;
        const ang = Math.atan2(dy, dx);
        const rEf = tf.r * (1 + 0.13 * Math.sin(ang * 3 + tf.f1) + 0.09 * Math.sin(ang * 5 + tf.f2));
        const d = Math.hypot(dx, dy);
        if (d > rEf) continue;
        const nx = dx / rEf;
        const ny = dy / rEf;
        const glob = (Y - y0) / alturaCopa - 0.5;
        let v = 0.4 + (nx * 0.32 + ny * 0.8) * 0.42 + glob * 0.3;
        if (d > rEf - 1.3 && ny > 0.15) v += 0.24;
        if (ny < -0.5 && nx < 0.3) v -= 0.12;
        const lx = X - x0;
        const ly = Y - y0;
        let cor = tomLimpo(v, lx, ly, tons, 0.4);
        if (v < 0.36 && rng() < 0.09) cor = rng() < 0.5 ? '#ffffff' : tons[0];
        else if (v > 0.55 && v < 0.8 && rng() < 0.05) cor = tons[1];
        C.set(lx, ly, cor);
      }
    }
  }
  const copa = C.canvas();
  // pontos de onde as petalas se soltam (coordenadas da cena)
  const pontos = [];
  for (let y = Math.round(ch * 0.25); y < ch; y++) {
    for (let x = 0; x < cw; x++) if (C.get(x, y)) pontos.push(x + x0, y + y0);
  }
  // copia parada (tronco + copa) para o reflexo
  const ref = novoCanvas(W, by + 3);
  const rctx = ref.getContext('2d');
  rctx.drawImage(tronco, 0, 0);
  rctx.drawImage(copa, x0, y0);
  return { tronco, copa, copaX: x0, copaY: y0, pontos, base: { x: bx, y: by }, ref, fork };
}

// ------------------------------------------------------------------ ponte

export function gerarPonte(L, P) {
  const A = Math.max(5, Math.round(L * 0.2));
  const alt = A + 9;
  const R = criarRaster(L, alt);
  const deck = (x) => 4 + Math.round(A - A * Math.sin((Math.PI * x) / (L - 1)));
  const pilares = [Math.round(L * 0.26), L - 2 - Math.round(L * 0.26)];
  for (const px of pilares) {
    for (let y = deck(px) + 3; y < alt; y++) {
      R.set(px, y, P.escuro);
      R.set(px + 1, y, P.sombra);
    }
  }
  for (let x = 2; x < L - 2; x++) R.set(x, deck(x) + 3, P.sombra);
  for (let x = 0; x < L; x++) {
    R.set(x, deck(x), P.piso);
    R.set(x, deck(x) + 1, P.viga);
    R.set(x, deck(x) + 2, P.escuro);
  }
  // cabeceiras de pedra
  for (const x0 of [0, L - 3]) {
    for (let x = x0; x < x0 + 3; x++) {
      for (let y = deck(x) + 3; y < alt; y++) R.set(x, y, y === alt - 1 ? escurecer(P.pedra, 0.25) : P.pedra);
    }
  }
  // corrimao: barra de cima e barra do meio, postes a cada 4 px
  for (let x = 1; x < L - 1; x++) {
    R.set(x, deck(x) - 4, P.corrimao);
    R.set(x, deck(x) - 2, P.escuro);
  }
  for (let x = 1; x < L - 1; x += 4) {
    for (let y = deck(x) - 3; y < deck(x); y++) R.set(x, y, P.viga);
  }
  for (const x of [1, L - 2]) {
    for (let y = deck(x) - 3; y < deck(x); y++) R.set(x, y, P.viga);
    // giboshi: o pomo dourado no alto dos postes das pontas
    R.set(x, deck(x) - 5, P.ponta);
    R.set(x, deck(x) - 6, clarear(P.ponta, 0.4));
  }
  return { canvas: R.canvas(), alt, A };
}

// ------------------------------------------------------------------ lanterna, pedras, plantas

const LANTERNA = [
  '.....L.....',
  '....LMD....',
  '...LLMMD...',
  '..mLLMMDD..',
  'LmmLLMMMMDD',
  '.EEEEEEEEE.',
  '..LMMMMMD..',
  '..LMwwwMD..',
  '..LMwwwMD..',
  '..LMwwwMD..',
  '..LLMMMDD..',
  '.LLLMMMMDD.',
  '..EEEEEEE..',
  '....LMD....',
  '....LMD....',
  '....LMm....',
  '....LMD....',
  '...LLMDD...',
  '..LLLMMDD..',
  '.mLLLMMMDD.',
  '.EEEEEEEEE.',
];
// janela da lanterna (coordenadas do sprite com contorno)
export const JANELA_LANTERNA = { x: 5, y: 8, w: 3, h: 3 };

export function spriteLanterna() {
  return sprite(LANTERNA, {
    L: PEDRA[0], M: PEDRA[1], D: PEDRA[2], E: PEDRA[3], w: '#2a2422', m: MUSGO[1],
  }, '#3c3934');
}

export function pedra(w, h, rng, musgo) {
  const cx = (w - 1) / 2;
  const fase = rng() * 6;
  return pintarPixels(w, h, (x, y) => {
    const nx = (x - cx) / (w / 2);
    const ny = (h - 1 - y) / h;
    const bossa = 1 + 0.1 * Math.sin(nx * 4 + fase);
    if (nx * nx + ny * ny * 1.05 > bossa) return null;
    if (y === h - 1) return PEDRA[4];
    let v = 0.22 + nx * 0.32 + (y / h) * 0.45;
    if (musgo && ny > 0.55 && limiar(x, y) < 0.7) return nx < 0 ? MUSGO[0] : MUSGO[1];
    return tom(v, x, y, PEDRA);
  });
}

// arbusto podado (karikomi), com ou sem flores de azaleia
export function arbusto(w, h, rng, flores) {
  const bolhas = [];
  for (let k = 0; k < 5; k++) {
    const r = entre(rng, h * 0.35, h * 0.55);
    bolhas.push({ x: entre(rng, r, w - r), y: h - r * entre(rng, 0.75, 1.1), r });
  }
  bolhas.push({ x: w / 2, y: h * 0.55, r: h * 0.5 });
  bolhas.sort((a, b) => a.y - b.y);
  return pintarPixels(w, h, (x, y) => {
    let alvo = null;
    for (const b of bolhas) if ((x + 0.5 - b.x) ** 2 + (y + 0.5 - b.y) ** 2 * 1.3 <= b.r * b.r) alvo = b;
    if (!alvo) return null;
    const v = ((x - alvo.x) * 0.5 + (y - alvo.y)) / (alvo.r * 2) + 0.45;
    if (flores && v < 0.55 && rng() < 0.32) return rng() < 0.6 ? flores[0] : flores[1];
    return tom(v, x, y, FOLHA);
  });
}

export function gerarBordas(W, H, rng, A, evitar) {
  const c = novoCanvas(W, H);
  const ctx = c.getContext('2d');
  const itens = [];
  const n = Math.round(W / 7);
  for (let k = 0; k < n; k++) {
    const ang = rng() * Math.PI * 2;
    let x = A.cx + Math.cos(ang) * A.rx * 0.96;
    let y = A.cy + Math.sin(ang) * A.ry * 0.96;
    // assenta na borda real (a elipse tem a borda irregular)
    const passo = Math.sin(ang) > 0 ? 1 : -1;
    for (let i = 0; i < 6 && A.lago(Math.round(x), Math.round(y)); i++) y += passo;
    if (evitar(x, y)) continue;
    const perto = Math.sin(ang);
    const w = Math.max(3, Math.round(entre(rng, 4, 7) + perto * 2.2));
    const h = Math.max(2, Math.round(w * entre(rng, 0.55, 0.75)));
    itens.push({ img: pedra(w, h, rng, rng() < 0.6), x: Math.round(x - w / 2), y: Math.round(y - h + (perto > 0 ? 2 : 1)), ord: y });
  }
  // azaleias na margem direita e arbustos podados na margem de tras
  const xr = A.cx + A.rx;
  const rosas = ['#f25c9a', '#ff9cc6'];
  itens.push({ img: arbusto(17, 10, rng, rosas), x: Math.round(Math.min(W - 17, xr - 6)), y: Math.round(A.cy - 9), ord: A.cy });
  itens.push({ img: arbusto(15, 9, rng, rosas), x: Math.round(Math.min(W - 12, xr + 6)), y: Math.round(A.cy + 1), ord: A.cy + 9 });
  const nTras = inteiro(rng, 2, 3);
  for (let k = 0; k < nTras; k++) {
    const x = Math.round(entre(rng, A.cx + A.rx * 0.25, A.cx + A.rx * 0.95));
    if (Math.abs(x - A.canalX(A.topo - 4)) < 12) continue;
    const y = Math.round(A.topo - entre(rng, 2, 6));
    itens.push({ img: arbusto(inteiro(rng, 8, 11), inteiro(rng, 5, 6), rng, null), x: x - 5, y: y - 5, ord: y });
  }
  itens.sort((a, b) => a.ord - b.ord);
  for (const it of itens) ctx.drawImage(it.img, it.x, it.y);

  // iris na beira de ca
  for (const fx of [0.18, 0.78]) {
    const x0 = Math.round(A.cx + (fx - 0.5) * 2 * A.rx * 0.8);
    let y0 = Math.round(A.base);
    while (y0 < H - 1 && A.lago(x0, y0)) y0++;
    if (evitar(x0, y0)) continue;
    for (let k = 0; k < 5; k++) {
      const x = x0 + k - 2;
      const alt = inteiro(rng, 4, 7);
      const incl = (k - 2) * 0.25;
      for (let j = 0; j < alt; j++) {
        ctx.fillStyle = j > alt * 0.5 ? FOLHA[1] : FOLHA[0];
        ctx.fillRect(Math.round(x + incl * j), y0 - j, 1, 1);
      }
      if (k === 1 || k === 3) {
        const tx = Math.round(x + incl * alt);
        ctx.fillStyle = '#8a6ad8';
        ctx.fillRect(tx - 1, y0 - alt, 3, 1);
        ctx.fillStyle = '#5c42a8';
        ctx.fillRect(tx, y0 - alt + 1, 1, 1);
        ctx.fillStyle = '#ffe070';
        ctx.fillRect(tx, y0 - alt, 1, 1);
      }
    }
  }
  return c;
}

// vitoria-regia vista em perspectiva, com o corte em cunha; as vezes com flor
export function vitoriaRegia(w, h, rng, flor) {
  const corte = rng() * Math.PI * 2;
  const cx = (w - 1) / 2;
  const cy = (h - 1) / 2 + (flor ? 1 : 0);
  const alt = h + (flor ? 1 : 0);
  const R = criarRaster(w, alt);
  for (let y = 0; y < alt; y++) {
    for (let x = 0; x < w; x++) {
      const nx = (x - cx) / (w / 2);
      const ny = (y - cy) / (h / 2);
      const d = nx * nx + ny * ny;
      if (d > 1.02) continue;
      let a = Math.atan2(ny, nx) - corte;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      if (Math.abs(a) < 0.38 && d > 0.08) continue;
      const borda = d > 0.55 && ny > 0.3;
      R.set(x, y, borda ? VITORIA[3] : ny < -0.25 && nx < 0.3 ? VITORIA[0] : d > 0.5 && nx > 0.4 ? VITORIA[2] : VITORIA[1]);
    }
  }
  if (flor) {
    const fx = Math.round(cx);
    R.set(fx - 1, 1, flor[1]);
    R.set(fx + 1, 1, flor[1]);
    R.set(fx, 0, flor[0]);
    R.set(fx, 1, '#ffe27a');
  }
  return R.canvas();
}

// ------------------------------------------------------------------ bambuzal

const BAMBU = ['#c4d474', '#9cb858', '#76944a', '#56703a'];
const FOLHA_BAMBU = ['#6aa84e', '#4a8840', '#336834'];

// folha de bambu: lanceolada, grossa no meio, caindo para o lado
function folha(ctx, x, y, lado, comp, queda) {
  for (let i = 0; i < comp; i++) {
    const px = x + lado * i;
    const py = y + Math.round(i * queda);
    ctx.fillStyle = i < 2 ? FOLHA_BAMBU[0] : FOLHA_BAMBU[1];
    ctx.fillRect(px, py, 1, 1);
    if (i >= 1 && i <= comp - 3) {
      ctx.fillStyle = FOLHA_BAMBU[2];
      ctx.fillRect(px, py + 1, 1, 1);
    }
  }
}

// bambuzal no canto direito, pintado em varios quadros de balanco (-1 a 1)
export function gerarBambu(W, H, rng, baseY) {
  const largura = 30;
  const x0 = W - largura + 6;
  const topo = Math.round(H * 0.09);
  const hastes = Array.from({ length: 7 }, (_, i) => ({
    x: 3 + i * 3.6 + inteiro(rng, -1, 1),
    base: baseY + inteiro(rng, -3, 3),
    topo: topo + inteiro(rng, 0, Math.round(H * 0.12)),
    incl: entre(rng, -3, 1),
    grossa: i % 3 !== 1,
    atras: i % 3 === 1,
    nos: inteiro(rng, 5, 7),
    folhas: Array.from({ length: 6 }, () => ({ lado: rng() < 0.5 ? -1 : 1, comp: inteiro(rng, 3, 6), queda: entre(rng, 0.3, 0.8) })),
  }));
  hastes.sort((a, b) => (b.atras ? 1 : 0) - (a.atras ? 1 : 0));
  const quadros = [-1, -0.5, 0, 0.5, 1].map((s) => {
    const c = novoCanvas(largura, H);
    const ctx = c.getContext('2d');
    for (const h of hastes) {
      const len = h.base - h.topo;
      const desloc = (y) => {
        const u = (h.base - y) / len;
        return h.x + h.incl * u + s * 1.8 * u * u;
      };
      const tons = h.atras ? BAMBU.slice(1) : BAMBU;
      for (let y = h.topo; y <= h.base; y++) {
        const x = Math.round(desloc(y));
        const no = (h.base - y) % h.nos === 0;
        ctx.fillStyle = no ? tons[tons.length - 1] : tons[0];
        ctx.fillRect(x, y, 1, 1);
        if (h.grossa) {
          ctx.fillStyle = no ? tons[tons.length - 1] : tons[1];
          ctx.fillRect(x + 1, y, 1, 1);
        }
      }
      // folhas em leque nos nos da parte de cima, caindo para os lados
      let k = 0;
      for (let y = h.base - h.nos; y > h.topo - 2; y -= h.nos) {
        const u = (h.base - y) / len;
        if (u < 0.3) continue;
        const xn = Math.round(desloc(y));
        const vai = Math.round(s * 0.8 * u);
        for (let j = 0; j < 3; j++) {
          const f = h.folhas[k++ % h.folhas.length];
          const lado = j === 2 ? -f.lado : f.lado;
          const queda = j === 0 ? 0.3 : j === 1 ? 0.75 : 0.5;
          folha(ctx, xn + (lado > 0 ? (h.grossa ? 2 : 1) : -1) + vai, y + j, lado, f.comp + (j === 0 ? 1 : 0), queda);
        }
      }
      // leque na ponta
      const xt = Math.round(desloc(h.topo)) + Math.round(s * 0.8);
      folha(ctx, xt - 1, h.topo, -1, 5, 0.45);
      folha(ctx, xt + 1, h.topo, 1, 5, 0.45);
      folha(ctx, xt, h.topo - 1, -1, 4, 0.9);
      folha(ctx, xt + 1, h.topo - 1, 1, 4, 1);
    }
    return c;
  });
  return { quadros, x: x0 };
}

// montinho de musgo com samambaias ao pe da lanterna
export function gerarPeDaLanterna(rng) {
  const w = 26;
  const h = 9;
  const c = pintarPixels(w, h, (x, y) => {
    const nx = (x + 0.5 - w / 2) / (w / 2);
    const ny = (y + 0.5 - (h - 1)) / (h * 0.55);
    if (nx * nx + ny * ny > 1) return null;
    return tom(0.2 + (y / h) * 0.55 + nx * 0.15, x, y, [MUSGO[0], MUSGO[1], MUSGO[2], '#46623a']);
  });
  const ctx = c.getContext('2d');
  const samambaia = (cx, base, lado) => {
    for (let i = 0; i < 6; i++) {
      const x = cx + lado * i;
      const y = base - 5 + Math.round((i * i) / 9);
      ctx.fillStyle = i < 3 ? FOLHA[0] : FOLHA[1];
      ctx.fillRect(x, y, 1, 1);
      if (i % 2 === 1) {
        ctx.fillStyle = FOLHA[1];
        ctx.fillRect(x, y - 1, 1, 1);
        ctx.fillRect(x, y + 1, 1, 1);
      }
    }
  };
  samambaia(5, h - 1, -1);
  samambaia(6, h - 2, 1);
  samambaia(w - 6, h - 1, 1);
  samambaia(w - 7, h - 2, -1);
  return c;
}
