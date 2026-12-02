// Template XADREZ: tabuleiro isometrico numa ilha flutuante sobre um mar de nuvens, repetindo
// partidas historicas lance a lance. A peca salta em arco (o cavalo mais alto), a capturada e'
// arremessada para fora da ilha e cai nas nuvens, o roque move as duas pecas, a promocao brilha,
// o xeque pisca a casa do rei e no mate o rei tomba e caem confetes.
// Variacoes sorteadas por dia: acabamento do tabuleiro, cores das pecas e a ordem das partidas.
import { Chess } from '../../../node_modules/chess.js/dist/esm/chess.js';
import { criarCeu, horaDecimal } from '../sky.js';
import { limiar, misturar } from '../cor.js';
import { escolher, embaralhar, entre, inteiro } from '../sorteio.js';
import { PARTIDAS } from './games.js';
import { construirPecas, PARES } from './pecas.js';
import {
  ACABAMENTOS, ESPESSURA_TABULEIRO, CENTROS_RELOGIO, pintarIlha, pintarTabuleiro, mascaraCasa, ilhota,
  formaMarDeNuvens, colorirMarDeNuvens, spritesRelogio, spriteLanterna,
} from './tabuleiro.js';

const INTERVALO_LANCE = 2.3;
const PAUSA_MATE = 6;
const PT = { K: 'R', Q: 'D', R: 'T', B: 'B', N: 'C' };
const CONFETE = ['#ff6f91', '#ffbf5f', '#5fe1cf', '#8be36b', '#c9a0ff', '#ffffff'];

const casa = (sq) => ({ c: sq.charCodeAt(0) - 97, r: 8 - Number(sq[1]) });
const sanPt = (san) => san.replace(/^[KQRBN]/, (m) => PT[m]).replace(/=([QRBN])/, (_, p) => `=${PT[p]}`);
const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function quique(t) {
  const n = 7.5625;
  const d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
  if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
  return n * (t -= 2.625 / d) * t + 0.984375;
}

export function criar({ W, H, rng, relogio, depuracao = {} }) {
  const acab = ACABAMENTOS[escolher(rng, Object.keys(ACABAMENTOS))];
  const [nomeBrancas, nomePretas] = escolher(rng, PARES);
  const spr = construirPecas(nomeBrancas, nomePretas);
  let fila = embaralhar(rng, PARTIDAS);
  const forcada = fila.findIndex((p) => p.id === depuracao.partida);
  if (forcada > 0) fila = [...fila.slice(forcada), ...fila.slice(0, forcada)];

  const geo = { cx: Math.floor(W / 2), y0: Math.round(H * 0.2) };
  const horizonte = Math.round(H * 0.62);
  const ceu = criarCeu({ W, H, horizonte, rng, quantasNuvens: 3, faixaNuvens: [10, Math.round(H * 0.32)] });

  const ilha = pintarIlha(W, H, geo, rng);
  const tabuleiro = pintarTabuleiro(W, H, geo, acab, rng);
  const marcaLance = mascaraCasa('#ffe27a');
  const marcaXeque = mascaraCasa('#ff3a4a');
  const relogioSpr = spritesRelogio();
  const pedraRelogio = ilhota(rng, 26);
  const lanterna = spriteLanterna();
  // nas pontas esquerda e direita do gramado da ilha, fora da moldura
  const postes = [
    { x: geo.cx - 78, y: geo.y0 + ESPESSURA_TABULEIRO + 38 },
    { x: geo.cx + 77, y: geo.y0 + ESPESSURA_TABULEIRO + 38 },
  ];
  const ilhotas = [
    { img: ilhota(rng, inteiro(rng, 10, 14)), x: entre(rng, 4, 20), y: Math.round(H * 0.42), fase: rng() * 6, vel: 0.35 },
    { img: ilhota(rng, inteiro(rng, 7, 10)), x: entre(rng, W * 0.55, W * 0.7), y: Math.round(H * 0.12), fase: rng() * 6, vel: 0.5 },
  ];
  const marCostas = formaMarDeNuvens(rng, W + 64, 26);
  const marFrente = formaMarDeNuvens(rng, W + 64, 18);
  let marCores = null;
  let marEstadoHora = -99;

  const posTela = (c, r) => ({ x: geo.cx + (c - r) * 8, y: geo.y0 + (c + r + 1) * 4 });

  // ------------------------------------------------------------------ estado da partida

  let pecas = [];
  let caindo = [];
  let particulas = [];
  let partida = null;
  let lances = [];
  let indice = 0;
  let fase = 'entrando';
  let espera = 0;
  let ultimo = null;
  let xeque = null;
  let animando = 0;
  let t = 0;
  let alerta = false;
  let indicePartida = 0;

  function montarPosicaoInicial() {
    const jogo = new Chess();
    pecas = [];
    jogo.board().forEach((linha, r) => linha.forEach((p, c) => {
      if (!p) return;
      pecas.push({ tipo: p.type, cor: p.color, c, r, anim: null, caido: false, clarao: 0, entrada: { t: -((7 - r) * 0.06 + c * 0.02) - (p.color === 'b' ? 0.25 : 0) } });
    }));
  }

  function carregarPartida() {
    partida = fila[indicePartida % fila.length];
    indicePartida++;
    const jogo = new Chess();
    jogo.loadPgn(partida.pgn.replace(/\s+/g, ' ').trim());
    lances = jogo.history({ verbose: true });
    indice = 0;
    ultimo = null;
    xeque = null;
    montarPosicaoInicial();
    fase = 'entrando';
    espera = 2.2;
  }

  const pecaEm = (c, r) => pecas.find((p) => p.c === c && p.r === r && !p.saindo);

  function iniciarAnim(peca, de, para, dur, arco) {
    peca.anim = { de, para, t: 0, dur, arco };
    animando++;
  }

  function aplicarLance(m) {
    const de = casa(m.from);
    const para = casa(m.to);
    const peca = pecaEm(de.c, de.r);
    if (!peca) return;
    let vitima = null;
    if (m.flags.includes('e')) vitima = pecaEm(para.c, de.r);
    else if (m.captured) vitima = pecaEm(para.c, para.r);
    const cavalo = m.piece === 'n';
    iniciarAnim(peca, de, para, cavalo ? 0.75 : 0.6, cavalo ? 13 : vitima ? 8 : 5);
    peca.anim.vitima = vitima;
    peca.anim.promocao = m.promotion ?? null;
    peca.anim.lance = m;
    if (m.flags.includes('k') || m.flags.includes('q')) {
      const curto = m.flags.includes('k');
      const torre = pecaEm(curto ? 7 : 0, de.r);
      if (torre) iniciarAnim(torre, { c: torre.c, r: torre.r }, { c: curto ? 5 : 3, r: de.r }, 0.75, 12);
    }
    xeque = null;
    ultimo = { de, para, numero: Math.floor(indice / 2) + 1, brancas: m.color === 'w', san: m.san };
  }

  function soltarParticulas(x, y, n, cores, opcoes = {}) {
    for (let i = 0; i < n; i++) {
      particulas.push({
        x, y,
        vx: entre(Math.random, -1, 1) * (opcoes.forca ?? 18),
        vy: -entre(Math.random, 0.3, 1) * (opcoes.subida ?? 22),
        g: opcoes.gravidade ?? 60,
        vida: 0,
        dur: entre(Math.random, 0.4, opcoes.dur ?? 0.9),
        cor: cores[i % cores.length],
      });
    }
  }

  function arremessar(v) {
    const p = posTela(v.c, v.r);
    const sentido = p.x >= geo.cx ? 1 : -1;
    caindo.push({
      giros: spr[v.cor][v.tipo].giros,
      x: p.x, y: p.y + 2,
      vx: sentido * entre(Math.random, 30, 48),
      vy: -entre(Math.random, 60, 85),
      t: 0,
      bateuNuvem: false,
    });
    pecas = pecas.filter((q) => q !== v);
  }

  function aoPousar(peca) {
    const a = peca.anim;
    peca.c = a.para.c;
    peca.r = a.para.r;
    peca.anim = null;
    animando--;
    const p = posTela(peca.c, peca.r);
    soltarParticulas(p.x, p.y + 2, 4, ['#d8c8a8', '#b8a888'], { forca: 14, subida: 10, dur: 0.5 });
    if (a.vitima) arremessar(a.vitima);
    if (a.promocao) {
      peca.tipo = a.promocao;
      peca.clarao = 0.3;
      soltarParticulas(p.x, p.y - 8, 14, ['#fff6a0', '#ffd040', '#ffffff'], { forca: 22, subida: 40, gravidade: 20, dur: 1.2 });
    }
    const m = a.lance;
    if (!m) return;
    const outro = m.color === 'w' ? 'b' : 'w';
    const rei = pecas.find((q) => q.tipo === 'k' && q.cor === outro);
    if (m.san.includes('#') && rei) {
      rei.caido = true;
      fase = 'mate';
      espera = PAUSA_MATE;
      for (let i = 0; i < 70; i++) {
        particulas.push({
          x: entre(Math.random, 0, W), y: -entre(Math.random, 0, 40), vx: entre(Math.random, -6, 6), vy: entre(Math.random, 14, 30),
          g: 0, vida: 0, dur: 6, cor: CONFETE[i % CONFETE.length], confete: true, fase: Math.random() * 6,
        });
      }
    } else if (m.san.includes('+') && rei) {
      xeque = rei;
    }
  }

  function atualizarPartida(dt) {
    for (const p of pecas) {
      if (p.entrada) {
        p.entrada.t += dt;
        if (p.entrada.t >= 0.55) p.entrada = null;
      }
      if (p.saindo) p.saindo.t += dt;
      if (p.clarao > 0) p.clarao -= dt;
      if (p.anim) {
        p.anim.t += dt;
        if (p.anim.t >= p.anim.dur) aoPousar(p);
      }
    }

    if (fase === 'entrando') {
      espera -= dt;
      if (espera <= 0) {
        fase = 'jogando';
        espera = 0.8;
      }
    } else if (fase === 'jogando') {
      if (animando > 0) return;
      espera -= dt;
      if (espera > 0) return;
      if (indice >= lances.length) {
        fase = 'mate';
        espera = PAUSA_MATE;
        return;
      }
      aplicarLance(lances[indice]);
      indice++;
      espera = INTERVALO_LANCE;
    } else if (fase === 'mate') {
      espera -= dt;
      if (espera <= 0) {
        fase = 'saindo';
        espera = 1.6;
        pecas.forEach((p) => { p.saindo = { t: -((p.c + p.r) * 0.025) }; });
        xeque = null;
        ultimo = null;
      }
    } else if (fase === 'saindo') {
      espera -= dt;
      if (espera <= 0) carregarPartida();
    }
  }

  function atualizarFisica(dt) {
    const topoNuvem = H - 22;
    for (const q of caindo) {
      q.t += dt;
      q.vy += 240 * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      if (!q.bateuNuvem && q.y > topoNuvem && q.vy > 0 && q.t > 0.5) {
        q.bateuNuvem = true;
        soltarParticulas(q.x, topoNuvem, 8, ['#ffffff', '#e8eefc'], { forca: 16, subida: 16, gravidade: 30, dur: 0.8 });
      }
    }
    caindo = caindo.filter((q) => q.y < H + 24);
    for (const p of particulas) {
      p.vida += dt;
      if (p.confete) {
        p.x += (p.vx + Math.sin(p.vida * 4 + p.fase) * 10) * dt;
        p.y += p.vy * dt;
      } else {
        p.vy += p.g * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }
    particulas = particulas.filter((p) => p.vida < p.dur && p.y < H + 4);
  }

  // ------------------------------------------------------------------ desenho

  function posicaoPeca(p) {
    if (p.anim) {
      const k = suave(Math.min(1, p.anim.t / p.anim.dur));
      const c = p.anim.de.c + (p.anim.para.c - p.anim.de.c) * k;
      const r = p.anim.de.r + (p.anim.para.r - p.anim.de.r) * k;
      const s = posTela(c, r);
      return { ...s, z: Math.sin(Math.PI * k) * p.anim.arco, prof: c + r + 0.01 };
    }
    const s = posTela(p.c, p.r);
    let z = 0;
    let alfa = 1;
    if (p.entrada) {
      const k = Math.max(0, p.entrada.t) / 0.55;
      z = p.entrada.t < 0 ? 999 : (1 - quique(Math.min(1, k))) * 46;
    }
    if (p.saindo) {
      const k = Math.max(0, Math.min(1, p.saindo.t / 0.6));
      z = k * k * 40;
      alfa = 1 - k;
    }
    return { ...s, z, alfa, prof: p.c + p.r };
  }

  function desenharSombra(ctx, x, y, alfa) {
    ctx.globalAlpha = 0.3 * alfa;
    ctx.fillStyle = '#1a1020';
    ctx.fillRect(x - 3, y + 1, 7, 1);
    ctx.fillRect(x - 4, y + 2, 9, 1);
    ctx.fillRect(x - 3, y + 3, 7, 1);
    ctx.globalAlpha = 1;
  }

  function desenharPecas(ctx) {
    const lista = pecas.map((p) => ({ p, pos: posicaoPeca(p) })).filter((e) => e.pos.z < 900);
    lista.sort((a, b) => a.pos.prof - b.pos.prof || a.pos.x - b.pos.x);
    for (const { pos } of lista) {
      desenharSombra(ctx, pos.x, pos.y, (pos.alfa ?? 1) * Math.max(0.3, 1 - pos.z / 40));
    }
    for (const { p, pos } of lista) {
      const s = spr[p.cor][p.tipo];
      ctx.globalAlpha = pos.alfa ?? 1;
      if (p.caido) {
        const img = s.giros[1];
        ctx.drawImage(img, Math.round(pos.x - img.width / 2 + 2), Math.round(pos.y + 3 - img.height));
      } else {
        const img = p.clarao > 0 && Math.floor(p.clarao * 20) % 2 ? s.clarao : s.img;
        ctx.drawImage(img, Math.round(pos.x - (img.width - 1) / 2), Math.round(pos.y + 3 - img.height - pos.z));
      }
      ctx.globalAlpha = 1;
    }
  }

  function desenharMarcas(ctx) {
    if (ultimo) {
      ctx.globalAlpha = 0.32;
      for (const q of [ultimo.de, ultimo.para]) {
        const p = posTela(q.c, q.r);
        ctx.drawImage(marcaLance, p.x - 8, p.y - 4);
      }
      ctx.globalAlpha = 1;
    }
    if (xeque && !xeque.anim) {
      ctx.globalAlpha = 0.25 + 0.25 * (0.5 + 0.5 * Math.sin(t * 6));
      const p = posTela(xeque.c, xeque.r);
      ctx.drawImage(marcaXeque, p.x - 8, p.y - 4);
      ctx.globalAlpha = 1;
    }
  }

  function desenharRelogio(ctx) {
    const bx = W - pedraRelogio.width - 3;
    const by = Math.round(H * 0.17 + Math.sin(t * 0.9) * 1.2);
    ctx.drawImage(pedraRelogio, bx, by);
    const img = alerta ? relogioSpr.alerta : relogioSpr.normal;
    const rx = bx + Math.round((pedraRelogio.width - img.width) / 2);
    const ry = by - img.height + 2;
    ctx.drawImage(img, rx, ry);
    // ponteiros: o do lado que joga gira
    const vez = indice % 2 === 0 ? 0 : 1;
    const giro = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
    ctx.fillStyle = '#2a1a10';
    CENTROS_RELOGIO.forEach((c, lado) => {
      const [dx, dy] = lado === vez && fase === 'jogando' ? giro[Math.floor(t * 3) % 8] : giro[0];
      ctx.fillRect(rx + c.x, ry + c.y, 1, 1);
      ctx.fillRect(rx + c.x + dx, ry + c.y + dy, 1, 1);
    });
    if (alerta) {
      // bandeirinha levantada sobre o mostrador da direita
      ctx.fillStyle = '#3a2418';
      ctx.fillRect(rx + 13, ry - 4, 1, 5);
      ctx.fillStyle = '#ff4a4a';
      ctx.fillRect(rx + 14, ry - 4, 3, 2);
    }
  }

  function desenharPostes(ctx) {
    for (const p of postes) ctx.drawImage(lanterna, p.x - 1, p.y - lanterna.height + 1);
  }

  // luz das lanternas a noite: halo pontilhado somado por cima de tudo, tremulando
  function desenharLuzLanternas(ctx) {
    const n = ceu.estado.noite;
    if (n < 0.35) return;
    const forca = (n - 0.35) / 0.65;
    ctx.globalCompositeOperation = 'lighter';
    postes.forEach((p, i) => {
      const brilho = forca * (0.85 + 0.15 * Math.sin(t * 11 + i * 2) * Math.sin(t * 7.3 + i));
      const lx = p.x;
      const ly = p.y - 7;
      const R = 20;
      for (let dy = -R; dy <= R; dy++) {
        for (let dx = -R; dx <= R; dx++) {
          const d = Math.hypot(dx, dy * 1.4);
          if (d > R) continue;
          const v = ((1 - d / R) ** 1.3) * brilho;
          if (v <= limiar(lx + dx, ly + dy) * 0.85) continue;
          ctx.fillStyle = d < 6 ? 'rgba(255,205,130,0.42)' : 'rgba(255,160,70,0.3)';
          ctx.fillRect(lx + dx, ly + dy, 1, 1);
        }
      }
      ctx.fillStyle = 'rgba(255,240,180,1)';
      ctx.fillRect(lx, ly, 1, 2);
    });
    ctx.globalCompositeOperation = 'source-over';
  }

  function desenharMar(ctx, forma, canvas, y, vel) {
    const desl = Math.floor((t * vel) % 64);
    ctx.drawImage(canvas, -desl, y);
  }

  function garantirCoresMar() {
    const e = ceu.estado;
    if (marCores && Math.abs(e.hora - marEstadoHora) < 1 / 60) return;
    marEstadoHora = e.hora;
    marCores = { costas: colorirMarDeNuvens(marCostas, e), frente: colorirMarDeNuvens(marFrente, e) };
  }

  function desenharParticulas(ctx) {
    for (const p of particulas) {
      const fim = p.confete ? Math.min(1, (p.dur - p.vida) / 1.5) : 1 - p.vida / p.dur;
      ctx.globalAlpha = Math.max(0, fim);
      ctx.fillStyle = p.cor;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, p.confete && Math.sin(p.vida * 9 + p.fase) > 0 ? 2 : 1);
    }
    ctx.globalAlpha = 1;
  }

  // mini (pilula): cavalo saltando de casa em casa numa faixa de tabuleiro
  function desenharMini(ctx, w, h, tm) {
    const e = ceu.estado;
    const chaoY = h - 8;
    for (let y = 0; y < chaoY; y++) {
      for (let x = 0; x < w; x++) {
        ctx.fillStyle = (y / chaoY) > limiar(x, y) ? e.horiz : e.topo;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const ciclo = 0.9;
    const k = (tm % ciclo) / ciclo;
    const passo = Math.floor(tm / ciclo);
    const desl = Math.round((passo + suave(k)) * 4) % 8;
    for (let i = -1; i < w / 4 + 2; i++) {
      for (let j = 0; j < 2; j++) {
        const clara = (i + j + Math.floor(((passo + suave(k)) * 4) / 4)) % 2 === 0;
        ctx.fillStyle = misturar(clara ? acab.claro[1] : acab.escuro[1], e.tinta, 0.3);
        ctx.fillRect(i * 4 - (desl % 4), chaoY + j * 4, 4, 4);
      }
    }
    const img = spr.w.n.img;
    const z = Math.round(Math.sin(Math.PI * k) * 6);
    ctx.drawImage(img, Math.round(w / 2 - img.width / 2), chaoY + 3 - img.height - z);
  }

  carregarPartida();

  return {
    nome: 'Xadrez',
    atualizar(dt) {
      t += dt;
      ceu.atualizar(dt, horaDecimal(relogio()));
      atualizarPartida(dt);
      atualizarFisica(dt);
      for (const il of ilhotas) il.x = (il.x + il.vel * dt + W + 20) % (W + 20) - 10;
    },
    desenharFundo(ctx) {
      ceu.desenhar(ctx);
      garantirCoresMar();
      desenharMar(ctx, marCostas, marCores.costas, H - 26, 3);
    },
    desenharMundo(ctx) {
      for (const il of ilhotas) ctx.drawImage(il.img, Math.round(il.x), Math.round(il.y + Math.sin(t * 0.8 + il.fase) * 1.5));
      desenharRelogio(ctx);
      ctx.drawImage(ilha, 0, 0);
      desenharPostes(ctx);
      ctx.drawImage(tabuleiro, 0, 0);
      desenharMarcas(ctx);
      desenharPecas(ctx);
      for (const q of caindo) {
        const img = q.giros[Math.floor(q.t / 0.11) % 4];
        ctx.drawImage(img, Math.round(q.x - img.width / 2), Math.round(q.y - img.height / 2));
      }
    },
    desenharLuzes(ctx) {
      desenharLuzLanternas(ctx);
      desenharMar(ctx, marFrente, marCores.frente, H - 12, 6);
      desenharParticulas(ctx);
    },
    tinta() {
      return ceu.estado.tinta;
    },
    definirAlerta(ativo) {
      alerta = ativo;
    },
    desenharMini,
    legenda() {
      if (!partida) return null;
      let lance = '';
      if (fase === 'mate' && ultimo?.san.includes('#')) lance = `${sanPt(ultimo.san)} · mate!`;
      else if (ultimo) lance = `${ultimo.numero}${ultimo.brancas ? '.' : '...'} ${sanPt(ultimo.san)}`;
      return { titulo: `${partida.apelido} · ${partida.legenda}`, lance };
    },
  };
}
