// Template JANELA DO TREM: o interior aconchegante de um vagao visto de frente para a janela
// grande. La' fora a paisagem passa em parallax (montanhas lentas, campos em perspectiva, postes
// com fios correndo perto) e de vez em quando vem uma ponte sobre um rio, uma vila ou um tunel
// curto que escurece a janela. Dentro: mesinha com cha fumegando, a cortina presa, a arandela
// acesa e o vagao batendo 1 px no ritmo dos trilhos.
// O ceu segue a hora real. A paisagem e' tingida aqui mesmo (azul a noite) e o vagao tem tinta
// propria: de dia a luz da janela, a noite e no tunel so' a luz quente da arandela.
// Variacoes sorteadas por dia: paisagem (campos, litoral, montanhas nevadas), madeira, estofado,
// papel de parede, cortina e o lado dela, e o que esta na mesinha.
// Depuracao: --bioma=campos|litoral|neve e tunel|ponte|vila (adianta o evento), separados por virgula.
import { criarCeu, horaDecimal } from '../sky.js';
import { limiar, misturar, clarear } from '../cor.js';
import { novoCanvas } from '../sprites.js';
import { entre, inteiro, escolher, embaralhar } from '../sorteio.js';
import { escrever } from '../fonte.js';
import { criarPaisagem, TIPOS } from './trem-paisagem.js';
import { layoutVagao, pintarVagao, MADEIRAS, ESTOFADOS, PAREDES, CORTINAS } from './trem-vagao.js';

const TINTA_LAMPADA = '#b89078';
const TRILHO = 88;

function gerarNuvem(rng) {
  const w = inteiro(rng, 16, 32);
  const h = inteiro(rng, 6, 10);
  const bolhas = Array.from({ length: inteiro(rng, 3, 5) }, () => {
    const r = entre(rng, h * 0.45, h * 0.95);
    return { x: entre(rng, r, w - r), y: h - r * entre(rng, 0.7, 1), r };
  });
  const niveis = new Int8Array(w * h).fill(-1);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!bolhas.some((b) => (x + 0.5 - b.x) ** 2 + (y + 0.5 - b.y) ** 2 <= b.r * b.r)) continue;
      const v = y / h + (rng() - 0.5) * 0.15;
      niveis[y * w + x] = v < 0.35 ? 0 : v < 0.75 ? 1 : 2;
    }
  }
  return { w, h, niveis, canvas: null };
}

export function criar({ W, H, rng, relogio, depuracao = {} }) {
  const flags = new Set(String(depuracao.bioma ?? '').split(',').map((s) => s.trim()).filter(Boolean));
  let tipo = escolher(rng, Object.keys(TIPOS));
  for (const k of Object.keys(TIPOS)) if (flags.has(k)) tipo = k;
  const ladoCortina = rng() < 0.5 ? 'esq' : 'dir';
  const madeira = escolher(rng, Object.keys(MADEIRAS));
  const estofado = escolher(rng, Object.keys(ESTOFADOS));
  const parede = escolher(rng, PAREDES);
  const cortina = escolher(rng, CORTINAS);
  // o livro aberto aparece na maioria dos dias; o outro item varia
  const outros = embaralhar(rng, ['bolo', 'vaso', 'relogio', 'macas']);
  const itens = rng() < 0.65 ? ['livro', outros[0]] : outros.slice(0, 2);

  const L = layoutVagao(W, H);
  const vagao = pintarVagao({ W, H, L, rng, madeira, estofado, parede, cortina, ladoCortina, itens });

  const m = 2;
  const FW = L.jx1 - L.jx0 + 2 * m;
  const FH = L.jy1 - L.jy0 + 2 * m;
  const fx0 = L.jx0 - m;
  const fy0 = L.jy0 - m;
  const paisagem = criarPaisagem({ largura: FW, altura: FH, rng, tipo });
  const horizonte = fy0 + paisagem.hy;
  const ceu = criarCeu({ W, H, horizonte, rng, quantasNuvens: 0 });
  const fora = novoCanvas(FW, FH);
  const fctx = fora.getContext('2d');
  const tingido = novoCanvas(FW, FH);
  const tctx = tingido.getContext('2d');

  // nuvens proprias, indo para a esquerda junto com a paisagem (bem devagar)
  const nuvens = Array.from({ length: inteiro(rng, 3, 4) }, () => {
    const n = gerarNuvem(rng);
    n.x = entre(rng, L.jx0 - n.w, L.jx1);
    n.y = inteiro(rng, L.jy0 + 2, Math.max(L.jy0 + 3, horizonte - 18));
    n.vel = entre(rng, 1.2, 2.6);
    return n;
  });
  let horaNuvens = -99;
  function colorirNuvens() {
    const e = ceu.estado;
    const cores = [clarear(e.nuvem, 0.35), e.nuvem, misturar(e.nuvem, e.topo, 0.35)];
    for (const n of nuvens) {
      const c = n.canvas ?? novoCanvas(n.w, n.h);
      const x = c.getContext('2d');
      x.clearRect(0, 0, n.w, n.h);
      for (let y = 0; y < n.h; y++) {
        for (let xx = 0; xx < n.w; xx++) {
          let v = n.niveis[y * n.w + xx];
          if (v < 0) continue;
          if (v === 1 && y > 0 && n.niveis[(y - 1) * n.w + xx] === 0 && limiar(xx, y) < 0.5) v = 0;
          x.fillStyle = cores[v];
          x.fillRect(xx, y, 1, 1);
        }
      }
      n.canvas = c;
    }
  }

  // ---- estado
  let t = 0;
  let alerta = false;
  let tAlerta = 0;
  let hora = 12;
  const eventos = ['vila', 'ponte', 'tunel'];
  const forcado = eventos.find((e) => flags.has(e));
  let esperaEvento = forcado ? 0.5 : entre(rng, 7, 14);
  const vapor = [];
  let esperaVapor = 0;

  function balanco() {
    const f = (((paisagem.pos % TRILHO) + TRILHO) % TRILHO) / TRILHO;
    return f < 0.05 || (f > 0.2 && f < 0.25) ? 1 : 0;
  }

  function tintaInterior() {
    const e = ceu.estado;
    const luzDia = e.luz * (1 - paisagem.escuridao * 0.9);
    return misturar(TINTA_LAMPADA, misturar(e.tinta, '#ffffff', 0.5), luzDia);
  }

  // forca da arandela: fraca de dia, acesa de verdade a noite e no tunel
  function forcaLampada() {
    const e = ceu.estado;
    return Math.min(1, 0.05 + 0.95 * Math.max(e.noite, paisagem.escuridao) ** 0.8);
  }

  // ------------------------------------------------------------------ desenho

  function desenharVapor(ctx, dy) {
    for (const p of vapor) {
      const k = p.idade / p.vida;
      const x = Math.round(p.x + Math.sin(p.idade * 1.7 + p.fase) * (0.4 + p.idade * 0.7));
      const y = Math.round(p.y - p.idade * 4.2) + dy;
      ctx.globalAlpha = 0.75 * (1 - k) * Math.min(1, p.idade * 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, k < 0.4 ? 2 : 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  function desenharBorla(ctx, dy) {
    const b = vagao.borla;
    const balancou = Math.sin(t * 1.4) * 0.6 + (balanco() ? 0.6 : 0);
    for (let k = 0; k < 6; k++) {
      const x = b.x + Math.round((k / 6) * balancou * b.lado);
      ctx.fillStyle = k < 2 ? '#e0b860' : k < 5 ? '#c89a40' : '#a07a2a';
      ctx.fillRect(x, b.y + k + dy, k >= 2 ? 2 : 1, 1);
    }
  }

  function desenharReflexos(ctx, dy) {
    // dois riscos diagonais de luz no vidro, bem sutis
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    const x0 = L.jx1 - 36;
    for (let k = 0; k < 22; k++) {
      ctx.fillRect(x0 - k, L.jy0 + 4 + k + dy, 3, 1);
      if (k < 12) ctx.fillRect(x0 + 8 - k, L.jy0 + 4 + k + dy, 1, 1);
    }
  }

  function desenharLetreiro(ctx, dy) {
    const l = vagao.letreiro;
    const x0 = l.x + 1;
    const y0 = l.y + 2 + dy;
    if (!alerta) {
      ctx.fillStyle = '#3a2a1c';
      for (let k = 0; k < 3; k++) ctx.fillRect(l.x + 8 + k * 3, l.y + 4 + dy, 1, 1);
      return;
    }
    const desl = Math.max(0, Math.round(20 - tAlerta * 16));
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, y0 - 1, l.w - 2, l.h - 2);
    ctx.clip();
    escrever(ctx, '5 min', x0 + 1 + desl, y0, '#ffb43c');
    ctx.restore();
  }

  function halo(ctx, cx, cy, R, achatar, forca, perto, longe, nucleo) {
    for (let dy = -R; dy <= R; dy++) {
      for (let dx = -R; dx <= R; dx++) {
        const d = Math.hypot(dx, dy * achatar);
        if (d > R) continue;
        const v = (1 - d / R) ** 1.4 * forca;
        if (v <= limiar(cx + dx, cy + dy) * 0.85) continue;
        ctx.fillStyle = d < nucleo ? perto : longe;
        ctx.fillRect(cx + dx, cy + dy, 1, 1);
      }
    }
  }

  function desenharLuzesFora(ctx, dy) {
    const e = ceu.estado;
    const noite = Math.max(0, (e.noite - 0.2) / 0.8);
    ctx.save();
    ctx.beginPath();
    ctx.rect(L.jx0, L.jy0 + dy, L.jx1 - L.jx0, L.jy1 - L.jy0);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    for (const l of paisagem.luzes) {
      const x = fx0 + l.x;
      const y = fy0 + l.y;
      if (l.tipo === 'tunel') {
        halo(ctx, x, y, 5, 1.3, 0.9, 'rgba(255,210,130,0.45)', 'rgba(255,170,80,0.25)', 2);
      } else if (l.tipo === 'janela' && noite > 0) {
        ctx.fillStyle = `rgba(255,214,120,${0.9 * noite})`;
        ctx.fillRect(x, y, 1, 1);
        ctx.fillStyle = `rgba(255,190,90,${0.25 * noite})`;
        ctx.fillRect(x - 1, y, 3, 1);
      } else if (l.tipo === 'cidade' && noite > 0) {
        const pisca = 0.6 + 0.4 * Math.sin(t * 1.3 + l.fase);
        ctx.fillStyle = `rgba(255,220,150,${0.75 * noite * pisca})`;
        ctx.fillRect(x, y, 1, 1);
      } else if (l.tipo === 'farol' && noite > 0) {
        const giro = Math.sin(t * 1.6);
        ctx.fillStyle = `rgba(255,236,170,${noite})`;
        ctx.fillRect(x, y, 1, 1);
        if (giro > 0.2) {
          const dir = Math.sin(t * 0.8) > 0 ? 1 : -1;
          for (let k = 1; k < 18; k++) {
            if ((1 - k / 18) * giro * noite > limiar(x + dir * k, y)) {
              ctx.fillStyle = 'rgba(255,236,170,0.35)';
              ctx.fillRect(x + dir * k, y + Math.round(k * 0.05), 1, 1);
            }
          }
        }
      }
    }
    // reflexo da arandela no vidro (noite ou tunel)
    const reflexo = Math.max(e.noite * 0.5, paisagem.escuridao);
    if (reflexo > 0.05) {
      const lado = vagao.luz.x > W / 2 ? 1 : -1;
      const rx = lado > 0 ? L.jx1 - 14 : L.jx0 + 13;
      halo(ctx, rx, vagao.luz.y + 3 + dy, 9, 1.2, 0.55 * reflexo, 'rgba(255,200,130,0.3)', 'rgba(255,170,100,0.16)', 3);
    }
    ctx.restore();
  }

  function desenharLampada(ctx, dy) {
    const f = forcaLampada();
    const tremor = 0.94 + 0.06 * Math.sin(t * 9.1) * Math.sin(t * 5.3);
    const { x, y } = vagao.luz;
    ctx.globalCompositeOperation = 'lighter';
    halo(ctx, x, y + dy, 26, 1.15, f * tremor, 'rgba(255,200,130,0.26)', 'rgba(255,160,80,0.16)', 9);
    ctx.fillStyle = `rgba(255,240,190,${0.7 * f})`;
    ctx.fillRect(x - 1, y + dy - 1, 3, 2);
    // brilho do letreiro aceso
    if (alerta) {
      const l = vagao.letreiro;
      halo(ctx, l.x + l.w / 2, l.y + l.h / 2 + dy, 14, 1.7, 0.45, 'rgba(255,170,60,0.22)', 'rgba(255,140,40,0.12)', 6);
      const desl = Math.max(0, Math.round(20 - tAlerta * 16));
      ctx.save();
      ctx.beginPath();
      ctx.rect(l.x + 1, l.y + 1 + dy, l.w - 2, l.h - 2);
      ctx.clip();
      escrever(ctx, '5 min', l.x + 2 + desl, l.y + 2 + dy, 'rgba(255,150,40,0.55)');
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // ------------------------------------------------------------------ mini (pilula)

  function desenharMini(ctx, w, h, tm) {
    const e = ceu.estado;
    const tin = tintaInterior();
    const madeiraM = MADEIRAS[madeira].map((c) => misturar(c, tin, 0.15));
    const tinF = e.tinta;
    const B = TIPOS[tipo];
    const x0 = 3;
    const y0 = 3;
    const x1 = w - 3;
    const y1 = h - 8;
    const hz = y1 - 7;
    // ceu em tres tons pontilhados
    for (let y = y0; y < hz; y++) {
      const f = ((y - y0) / (hz - y0)) * 2;
      const lo = Math.floor(f);
      const cores = [e.topo, e.meio, e.horiz];
      for (let x = x0; x < x1; x++) {
        ctx.fillStyle = f - lo > limiar(x, y) ? cores[Math.min(2, lo + 1)] : cores[lo];
        ctx.fillRect(x, y, 1, 1);
      }
    }
    if (e.noite > 0.5) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x0 + 4, y0 + 2, 1, 1);
      ctx.fillRect(x0 + 11, y0 + 5, 1, 1);
      ctx.fillStyle = '#f1ecd6';
      ctx.fillRect(x1 - 6, y0 + 2, 2, 1);
      ctx.fillRect(x1 - 7, y0 + 3, 1, 2);
      ctx.fillRect(x1 - 6, y0 + 5, 2, 1);
    } else if (e.luz > 0.3) {
      ctx.fillStyle = '#fff3b8';
      ctx.fillRect(x1 - 7, y0 + 3, 3, 2);
      ctx.fillRect(x1 - 6, y0 + 2, 1, 4);
    }
    // montanha ao longe, rolando devagar, e o chao do bioma
    const corLonge = misturar(B.montanha.tons[1], tinF, 0.45);
    const chao = tipo === 'litoral' ? B.mar[1] : tipo === 'neve' ? '#e6edf8' : '#7cb858';
    const chao2 = tipo === 'litoral' ? '#f0dcae' : tipo === 'neve' ? '#c8d4e6' : '#5e9a4a';
    for (let x = x0; x < x1; x++) {
      const ym = Math.round(hz - 1 - Math.max(0, Math.sin((x + tm * 2) * 0.32) * 2.5 + Math.sin((x + tm * 2) * 0.13) * 1.5));
      ctx.fillStyle = corLonge;
      ctx.fillRect(x, ym, 1, hz - ym + 1);
      ctx.fillStyle = misturar(chao, tinF, 0.4);
      ctx.fillRect(x, hz, 1, y1 - hz);
      ctx.fillStyle = misturar(chao2, tinF, 0.4);
      ctx.fillRect(x, y1 - 2, 1, 2);
      if ((x + Math.floor(tm * 20)) % 5 === 0) ctx.fillRect(x, y1 - 3, 1, 1);
    }
    // postes passando com fios caidos
    const passo = 17;
    const desl = (tm * 34) % passo;
    const postes = [];
    for (let i = -1; i < (x1 - x0) / passo + 2; i++) postes.push(x0 + i * passo - desl + passo);
    ctx.fillStyle = misturar('#3a3a46', tinF, 0.2);
    for (let k = 0; k + 1 < postes.length; k++) {
      for (let x = Math.max(x0, Math.ceil(postes[k])); x < Math.min(x1, postes[k + 1]); x++) {
        const f = (x - postes[k]) / passo;
        ctx.fillRect(x, y0 + 4 + Math.round(f * (1 - f) * 10), 1, 1);
      }
    }
    ctx.fillStyle = misturar('#5a4030', tinF, 0.2);
    for (const p of postes) {
      const x = Math.round(p);
      if (x < x0 || x >= x1) continue;
      ctx.fillRect(x, y0 + 3, 1, y1 - y0 - 3);
      if (x - 2 >= x0 && x + 2 < x1) ctx.fillRect(x - 2, y0 + 3, 5, 1);
    }
    // moldura de madeira com cantos arredondados
    ctx.fillStyle = madeiraM[1];
    ctx.fillRect(0, 0, w, y0);
    ctx.fillRect(0, y1, w, h - y1);
    ctx.fillRect(0, 0, x0, h);
    ctx.fillRect(x1, 0, w - x1, h);
    for (const [cx, cy] of [[x0, y0], [x1 - 1, y0], [x0, y1 - 1], [x1 - 1, y1 - 1]]) ctx.fillRect(cx, cy, 1, 1);
    ctx.fillStyle = madeiraM[3];
    ctx.fillRect(x0 + 1, y0 - 1, x1 - x0 - 2, 1);
    ctx.fillRect(x0 - 1, y0 + 1, 1, y1 - y0 - 2);
    ctx.fillStyle = madeiraM[0];
    ctx.fillRect(x0 + 1, y1, x1 - x0 - 2, 1);
    // mesinha com a xicara e o vapor
    ctx.fillStyle = madeiraM[0];
    ctx.fillRect(0, h - 5, w, 1);
    ctx.fillStyle = madeiraM[2];
    ctx.fillRect(0, h - 4, w, 4);
    const cx = Math.round(w * 0.6);
    const porcelana = misturar('#f8f4ec', tin, 0.25);
    ctx.fillStyle = porcelana;
    ctx.fillRect(cx, h - 9, 4, 3);
    ctx.fillRect(cx + 4, h - 8, 1, 1);
    ctx.fillRect(cx - 1, h - 6, 6, 1);
    ctx.fillStyle = misturar('#a85a26', tin, 0.25);
    ctx.fillRect(cx, h - 9, 4, 1);
    ctx.fillStyle = misturar('#d8d0c4', tin, 0.25);
    ctx.fillRect(cx, h - 7, 4, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (let i = 0; i < 2; i++) {
      const k = (tm * 0.5 + i * 0.5) % 1;
      ctx.fillRect(cx + 1 + i + Math.round(Math.sin(k * 7 + i) * 0.8), h - 10 - Math.round(k * 6), 1, 1);
    }
  }

  // ------------------------------------------------------------------ contrato

  return {
    nome: 'Janela do trem',
    atualizar(dt) {
      t += dt;
      hora = horaDecimal(relogio());
      ceu.atualizar(dt, hora);
      if (Math.abs(hora - horaNuvens) > 1 / 60) {
        horaNuvens = hora;
        colorirNuvens();
      }
      for (const n of nuvens) {
        n.x -= n.vel * dt;
        if (n.x + n.w < L.jx0 - 4) n.x = L.jx1 + entre(Math.random, 2, 30);
      }
      paisagem.atualizar(dt);
      if (!paisagem.eventoAtivo) {
        esperaEvento -= dt;
        if (esperaEvento <= 0) {
          const ev = forcado && t < 30 ? forcado : escolher(Math.random, ['vila', 'vila', 'ponte', 'tunel', 'ponte', 'tunel', 'vila']);
          paisagem.iniciar(ev);
          esperaEvento = entre(Math.random, 16, 40);
        }
      }
      esperaVapor -= dt;
      if (esperaVapor <= 0) {
        esperaVapor = entre(Math.random, 0.12, 0.22);
        const xc = vagao.xicara;
        vapor.push({ x: xc.x + 1 + Math.random() * (xc.w - 2), y: xc.y, idade: 0, vida: entre(Math.random, 2.2, 3.2), fase: Math.random() * 6 });
      }
      for (const p of vapor) p.idade += dt;
      for (let i = vapor.length - 1; i >= 0; i--) if (vapor[i].idade > vapor[i].vida) vapor.splice(i, 1);
      if (alerta) tAlerta += dt;
    },
    desenharFundo(ctx) {
      ceu.desenhar(ctx, { nuvens: false });
      ctx.globalAlpha = 0.55 + 0.45 * ceu.estado.luz;
      for (const n of nuvens) if (n.canvas) ctx.drawImage(n.canvas, Math.round(n.x), n.y);
      ctx.globalAlpha = 1;
      paisagem.desenhar(fctx);
      tctx.globalCompositeOperation = 'copy';
      tctx.drawImage(fora, 0, 0);
      tctx.globalCompositeOperation = 'multiply';
      tctx.fillStyle = ceu.estado.tinta;
      tctx.fillRect(0, 0, FW, FH);
      tctx.globalCompositeOperation = 'destination-in';
      tctx.drawImage(fora, 0, 0);
      tctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(tingido, fx0, fy0);
    },
    desenharMundo(ctx) {
      const dy = balanco();
      ctx.drawImage(vagao.canvas, 0, dy - 1);
      desenharReflexos(ctx, dy);
      desenharBorla(ctx, dy);
      desenharVapor(ctx, dy);
      desenharLetreiro(ctx, dy);
    },
    desenharLuzes(ctx) {
      const dy = balanco();
      desenharLuzesFora(ctx, dy);
      desenharLampada(ctx, dy);
    },
    tinta() {
      return tintaInterior();
    },
    definirAlerta(ativo) {
      if (ativo && !alerta) tAlerta = 0;
      alerta = ativo;
    },
    desenharMini,
    legenda() {
      return null;
    },
  };

}
