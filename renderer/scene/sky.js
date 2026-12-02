// Ceu pela hora real: degrade pontilhado, sol e lua em arco, estrelas, estrela cadente e nuvens.
// Compartilhado pelos templates. Repinta o degrade so quando o minuto muda.
import { misturar, clarear, limiar, hexRgb, rgba } from './cor.js';
import { novoCanvas } from './sprites.js';
import { entre, inteiro, escolher } from './sorteio.js';

export const NASCER = 5.3;
export const POR = 18.7;

const CHAVES = [
  { h: 0, topo: '#070a1f', meio: '#10163a', horiz: '#1f2a58', nuvem: '#2a3260', tinta: '#5660a2', luz: 0 },
  { h: 4.6, topo: '#0a0d28', meio: '#161c46', horiz: '#2b3468', nuvem: '#333a6c', tinta: '#5a64a4', luz: 0 },
  { h: 5.3, topo: '#1b2052', meio: '#4a3e7c', horiz: '#c0768a', nuvem: '#8a6f98', tinta: '#8f80b0', luz: 0.35 },
  { h: 6.2, topo: '#3a58a0', meio: '#8f88c4', horiz: '#ffb48a', nuvem: '#ffd6bc', tinta: '#f0cab8', luz: 0.75 },
  { h: 7.6, topo: '#3f86d6', meio: '#80bdee', horiz: '#cdeaf8', nuvem: '#ffffff', tinta: '#ffffff', luz: 1 },
  { h: 16.6, topo: '#3d82d0', meio: '#84bcea', horiz: '#d9eef6', nuvem: '#ffffff', tinta: '#ffffff', luz: 1 },
  { h: 17.6, topo: '#4568b8', meio: '#c597b8', horiz: '#ffc48a', nuvem: '#ffe2c2', tinta: '#ffdcb8', luz: 0.85 },
  { h: 18.5, topo: '#2e3a7a', meio: '#b0608a', horiz: '#ff8c58', nuvem: '#ea9c8a', tinta: '#e6a694', luz: 0.6 },
  { h: 19.2, topo: '#1a1e4e', meio: '#47386c', horiz: '#9e566c', nuvem: '#5e4a74', tinta: '#8070a8', luz: 0.3 },
  { h: 20.1, topo: '#0c1030', meio: '#171c44', horiz: '#283060', nuvem: '#2c3262', tinta: '#5862a4', luz: 0 },
  { h: 24, topo: '#070a1f', meio: '#10163a', horiz: '#1f2a58', nuvem: '#2a3260', tinta: '#5660a2', luz: 0 },
];

export function horaDecimal(d) {
  return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
}

export function estadoCeu(hora) {
  const h = ((hora % 24) + 24) % 24;
  let i = 0;
  while (i < CHAVES.length - 2 && CHAVES[i + 1].h <= h) i++;
  const a = CHAVES[i];
  const b = CHAVES[i + 1];
  const t = (h - a.h) / (b.h - a.h);
  const r = { hora: h };
  for (const k of ['topo', 'meio', 'horiz', 'nuvem', 'tinta']) r[k] = misturar(a[k], b[k], t);
  r.luz = a.luz + (b.luz - a.luz) * t;
  r.noite = 1 - r.luz;
  return r;
}

function gerarNuvem(rng) {
  const w = inteiro(rng, 18, 38);
  const h = inteiro(rng, 7, 12);
  const bolhas = [];
  const n = inteiro(rng, 3, 5);
  for (let i = 0; i < n; i++) {
    const r = entre(rng, h * 0.45, h * 0.95);
    bolhas.push({ x: entre(rng, r, w - r), y: h - r * entre(rng, 0.7, 1), r });
  }
  // nivel: 0 claro, 1 base, 2 sombra
  const niveis = new Int8Array(w * h).fill(-1);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dentro = bolhas.some((b) => (x + 0.5 - b.x) ** 2 + (y + 0.5 - b.y) ** 2 <= b.r * b.r);
      if (!dentro) continue;
      const v = y / h + (rng() - 0.5) * 0.15;
      niveis[y * w + x] = v < 0.35 ? 0 : v < 0.75 ? 1 : 2;
    }
  }
  return { w, h, niveis, canvas: null };
}

function colorirNuvem(nuvem, estado) {
  const cores = [clarear(estado.nuvem, 0.35), estado.nuvem, misturar(estado.nuvem, estado.topo, 0.35)].map(hexRgb);
  const c = novoCanvas(nuvem.w, nuvem.h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(nuvem.w, nuvem.h);
  for (let y = 0; y < nuvem.h; y++) {
    for (let x = 0; x < nuvem.w; x++) {
      let n = nuvem.niveis[y * nuvem.w + x];
      if (n < 0) continue;
      // transicao pontilhada entre os niveis
      if (n === 1 && y > 0 && nuvem.niveis[(y - 1) * nuvem.w + x] === 0 && limiar(x, y) < 0.5) n = 0;
      const [r, g, b] = cores[n];
      const i = (y * nuvem.w + x) * 4;
      img.data.set([r, g, b, 255], i);
    }
  }
  ctx.putImageData(img, 0, 0);
  nuvem.canvas = c;
}

export function criarCeu({ W, H, horizonte, rng, quantasNuvens = 4, faixaNuvens = null }) {
  const fundo = novoCanvas(W, H);
  const fctx = fundo.getContext('2d');
  let estado = estadoCeu(12);
  let horaPintada = -99;
  let hora = 12;
  let t = 0;

  const estrelas = Array.from({ length: Math.round((W * horizonte) / 150) }, () => ({
    x: inteiro(rng, 0, W - 1),
    y: inteiro(rng, 0, Math.max(1, horizonte - 10)),
    brilho: entre(rng, 0.35, 1),
    fase: rng() * Math.PI * 2,
    vel: entre(rng, 0.6, 2.4),
    grande: rng() < 0.1,
    cor: escolher(rng, ['#ffffff', '#fff1c4', '#c4d6ff']),
  }));

  const [nuvemMin, nuvemMax] = faixaNuvens ?? [16, Math.max(20, horizonte - 22)];
  const nuvens = Array.from({ length: quantasNuvens }, () => {
    const n = gerarNuvem(rng);
    n.x = entre(rng, -n.w, W);
    n.y = inteiro(rng, nuvemMin, nuvemMax);
    n.vel = entre(rng, 1.2, 3.6) * (n.w / 38);
    return n;
  });

  let cadente = null;
  let esperaCadente = entre(rng, 20, 60);

  function pintarGradiente() {
    const NIVEIS = 9;
    const pal = Array.from({ length: NIVEIS }, (_, i) => {
      const f = i / (NIVEIS - 1);
      return hexRgb(f < 0.55 ? misturar(estado.topo, estado.meio, f / 0.55) : misturar(estado.meio, estado.horiz, (f - 0.55) / 0.45));
    });
    const img = fctx.createImageData(W, H);
    for (let y = 0; y < H; y++) {
      const f = Math.min(1, y / horizonte) * (NIVEIS - 1);
      const lo = Math.floor(f);
      const fr = f - lo;
      for (let x = 0; x < W; x++) {
        const idx = fr > limiar(x, y) ? Math.min(lo + 1, NIVEIS - 1) : lo;
        img.data.set(pal[idx], (y * W + x) * 4);
        img.data[(y * W + x) * 4 + 3] = 255;
      }
    }
    fctx.putImageData(img, 0, 0);
    for (const n of nuvens) colorirNuvem(n, estado);
  }

  function arco(f) {
    const g = Math.max(0, Math.min(1, f));
    return {
      x: Math.round(W * 0.08 + f * W * 0.84),
      y: Math.round(horizonte + 3 - Math.sin(Math.PI * g) * (horizonte - 22)),
    };
  }

  function posSol() {
    if (hora < NASCER - 0.4 || hora > POR + 0.4) return null;
    return arco((hora - NASCER) / (POR - NASCER));
  }

  function posLua() {
    const dur = 24 - (POR - NASCER);
    let k = hora - POR;
    if (k < 0) k += 24;
    const f = k / dur;
    if (f > 1.05) return null;
    return arco(f);
  }

  function disco(ctx, cx, cy, r, cor, dentro = () => true) {
    ctx.fillStyle = cor;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy <= r * r + r * 0.6 && dentro(dx, dy)) ctx.fillRect(cx + dx, cy + dy, 1, 1);
      }
    }
  }

  function halo(ctx, cx, cy, r0, r1, cor, forca) {
    ctx.fillStyle = cor;
    for (let dy = -r1; dy <= r1; dy++) {
      for (let dx = -r1; dx <= r1; dx++) {
        const d = Math.hypot(dx, dy);
        if (d <= r0 || d > r1) continue;
        if (limiar(cx + dx, cy + dy) < ((r1 - d) / (r1 - r0)) * forca) ctx.fillRect(cx + dx, cy + dy, 1, 1);
      }
    }
  }

  function desenharSol(ctx) {
    const p = posSol();
    if (!p) return;
    const altura = Math.sin(Math.PI * Math.max(0, Math.min(1, (hora - NASCER) / (POR - NASCER))));
    const cor = misturar('#ff8a3c', '#fff3b8', Math.min(1, altura * 2.2));
    halo(ctx, p.x, p.y, 5, 9, rgba(cor, 0.45), 0.8);
    disco(ctx, p.x, p.y, 5, cor);
    disco(ctx, p.x - 1, p.y - 1, 3, clarear(cor, 0.55));
  }

  function desenharLua(ctx) {
    const p = posLua();
    if (!p) return;
    halo(ctx, p.x, p.y, 4, 8, rgba('#dfe6ff', 0.25), 0.6);
    disco(ctx, p.x, p.y, 4, '#f1ecd6', (dx, dy) => (dx - 2.4) ** 2 + (dy + 1.2) ** 2 > 14);
    ctx.fillStyle = '#d4cdb0';
    ctx.fillRect(p.x - 2, p.y + 1, 1, 1);
    ctx.fillRect(p.x - 1, p.y - 2, 1, 1);
  }

  function desenharEstrelas(ctx) {
    if (estado.noite < 0.2) return;
    for (const e of estrelas) {
      const pisca = 0.5 + 0.5 * Math.sin(t * e.vel + e.fase);
      ctx.globalAlpha = Math.min(1, estado.noite * e.brilho * (0.35 + 0.65 * pisca));
      ctx.fillStyle = e.cor;
      ctx.fillRect(e.x, e.y, 1, 1);
      if (e.grande && pisca > 0.7) {
        ctx.globalAlpha *= 0.5;
        ctx.fillRect(e.x - 1, e.y, 1, 1);
        ctx.fillRect(e.x + 1, e.y, 1, 1);
        ctx.fillRect(e.x, e.y - 1, 1, 1);
        ctx.fillRect(e.x, e.y + 1, 1, 1);
      }
    }
    ctx.globalAlpha = 1;
    if (cadente) {
      for (let k = 0; k < 6; k++) {
        ctx.globalAlpha = Math.max(0, (1 - k / 6) * (1 - cadente.vida / cadente.dur) * estado.noite);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(cadente.x - k * cadente.vx * 0.012), Math.round(cadente.y - k * cadente.vy * 0.012), 1, 1);
      }
      ctx.globalAlpha = 1;
    }
  }

  return {
    get estado() { return estado; },
    get canvas() { return fundo; },
    get horizonte() { return horizonte; },

    atualizar(dt, novaHora) {
      t += dt;
      hora = novaHora;
      if (Math.abs(hora - horaPintada) > 1 / 60) {
        estado = estadoCeu(hora);
        horaPintada = hora;
        pintarGradiente();
      }
      for (const n of nuvens) {
        n.x += n.vel * dt;
        if (n.x > W + 2) n.x = -n.w - 2;
      }
      if (estado.noite > 0.6) {
        esperaCadente -= dt;
        if (!cadente && esperaCadente <= 0) {
          cadente = { x: entre(Math.random, W * 0.2, W * 0.9), y: entre(Math.random, 4, horizonte * 0.4), vx: -70, vy: 38, vida: 0, dur: 0.7 };
          esperaCadente = 40 + Math.random() * 70;
        }
      }
      if (cadente) {
        cadente.vida += dt;
        cadente.x += cadente.vx * dt;
        cadente.y += cadente.vy * dt;
        if (cadente.vida > cadente.dur) cadente = null;
      }
    },

    desenhar(ctx, { nuvens: comNuvens = true } = {}) {
      ctx.drawImage(fundo, 0, 0);
      desenharEstrelas(ctx);
      desenharLua(ctx);
      desenharSol(ctx);
      if (comNuvens) {
        ctx.globalAlpha = 0.55 + 0.45 * estado.luz;
        for (const n of nuvens) ctx.drawImage(n.canvas, Math.round(n.x), n.y);
        ctx.globalAlpha = 1;
      }
    },
  };
}
