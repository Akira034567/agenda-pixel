// Bichinhos da paisagem: coelhos, raposa (as vezes perseguindo um coelho), ourico, patos no
// lago, passaros, borboletas de dia, vaga-lumes a noite e o passarinho com a faixa "5 min".
import { sprite, espelhado } from '../sprites.js';
import { escrever, larguraTexto } from '../fonte.js';
import { entre, inteiro, escolher } from '../sorteio.js';

const COELHO = {
  sentado: [
    '....ww....',
    '....wpw...',
    '.....wpw..',
    '.....wwww.',
    '....wwwewn',
    '.twwwwwww.',
    'ttwwwwwws.',
    '.wwwswwss.',
    '..dd...dd.',
  ],
  salto: [
    '..........',
    '.......ww.',
    '......wpw.',
    '.......www',
    '...wwwwwew',
    'twwwwwwwwn',
    '.wwwwwss..',
    'dd.....dd.',
    '..........',
  ],
};
const CORES_COELHO = [
  { w: '#e6d8c4', s: '#b59f88', d: '#7d6655', p: '#f2a6b4', e: '#1d1424', t: '#ffffff', n: '#e8879a' },
  { w: '#a88a6c', s: '#7f664f', d: '#5a4636', p: '#e89aa8', e: '#1d1424', t: '#f4ecdc', n: '#d87888' },
  { w: '#f4f0ea', s: '#cfc6bb', d: '#9a8f84', p: '#f6b0bc', e: '#c2304a', t: '#ffffff', n: '#f08ca0' },
];

const RAPOSA = {
  a: [
    '...........k.k.',
    '..........kfkf.',
    '.........ffffff',
    '.........fffeff',
    'wwff....ffffffk',
    '.wfffffffffww..',
    '..ffgfffffgg...',
    '.k..k.....k..k.',
    'k............k.',
  ],
  b: [
    '...........k.k.',
    '..........kfkf.',
    '.........ffffff',
    'ww.......fffeff',
    '.wff....ffffffk',
    '..ffffffffffww.',
    '...ffgfffgg....',
    '.....kk.kk.....',
    '.....k...k.....',
  ],
};
const CORES_RAPOSA = { f: '#e8783c', g: '#b8552a', w: '#fff4e6', k: '#3a2420', e: '#1a1010' };

const OURICO = {
  a: ['..l.l.l....', '.lslslsff..', 'lssssssfef.', 'sssssssfffn', '.k..k..k.k.'],
  b: ['..l.l.l....', '.lslslsff..', 'lssssssfef.', 'sssssssfffn', '..k.k...kk.'],
};
const CORES_OURICO = { s: '#6a4a30', l: '#b08a64', f: '#e8c8a0', e: '#1a1010', n: '#1a1010', k: '#4a3020' };

const PATO = [
  '......gg.',
  '.....geyy',
  '......g..',
  'w....bbw.',
  'wwssswbw.',
  '.wwwwwww.',
];
const CORES_PATO = { g: '#2f7a4a', e: '#101010', y: '#f0a030', w: '#ece6d6', s: '#9c8a70', b: '#8a4a2a' };

const PASSARO = {
  cima: ['.a.....', '.aa..b.', '..bbbby', '.bbbb..'],
  baixo: ['.......', '.....b.', '.bbbbby', '.aabb..', '..a....'],
};
const CORES_PASSARO = [
  { b: '#3b4a7a', a: '#2a3460', y: '#f0b040' },
  { b: '#5a4436', a: '#3e2e24', y: '#e8a040' },
  { b: '#2e2a3a', a: '#1e1a28', y: '#f0c050' },
];

const MENSAGEIRO = {
  cima: ['.aa......', '..aaa....', '...aabbb.', 'bbbbbbbey', '.bbbbbb..', '..b.b....'],
  baixo: ['.........', '......bb.', '..bbbbbey', 'bbbaaabb.', '..aaa....', '..a.b....'],
};
const CORES_MENSAGEIRO = { b: '#d0503a', a: '#9a3426', e: '#101010', y: '#f0b040' };

const BORBOLETA = {
  aberta: ['w.b.w', 'wwbww', '.w.w.'],
  fechada: ['..w..', '.wbw.', '..b..'],
};
const CORES_BORBOLETA = ['#ff9ec4', '#ffd85a', '#8fd0ff', '#ffffff', '#c9a0ff', '#ff9a52'];

function parDeLados(mapa, cores, contorno) {
  const dir = sprite(mapa, cores, contorno);
  return { 1: dir, [-1]: espelhado(dir) };
}

export function construirSprites(rng) {
  const coresCoelho = escolher(rng, CORES_COELHO);
  return {
    coelho: {
      sentado: parDeLados(COELHO.sentado, coresCoelho, '#3b2a2a'),
      salto: parDeLados(COELHO.salto, coresCoelho, '#3b2a2a'),
    },
    raposa: { a: parDeLados(RAPOSA.a, CORES_RAPOSA, '#2a1810'), b: parDeLados(RAPOSA.b, CORES_RAPOSA, '#2a1810') },
    ourico: { a: parDeLados(OURICO.a, CORES_OURICO, '#2a1a10'), b: parDeLados(OURICO.b, CORES_OURICO, '#2a1a10') },
    pato: parDeLados(PATO, CORES_PATO, '#2a2420'),
    passaro: CORES_PASSARO.map((c) => ({ cima: parDeLados(PASSARO.cima, c, null), baixo: parDeLados(PASSARO.baixo, c, null) })),
    mensageiro: { cima: sprite(MENSAGEIRO.cima, CORES_MENSAGEIRO, null), baixo: sprite(MENSAGEIRO.baixo, CORES_MENSAGEIRO, null) },
    borboleta: CORES_BORBOLETA.map((w) => ({
      aberta: sprite(BORBOLETA.aberta, { w, b: '#2a2030' }, null),
      fechada: sprite(BORBOLETA.fechada, { w, b: '#2a2030' }, null),
    })),
  };
}

// chao: { yMin, yMax } faixa onde os bichos de terra andam; lago: { topo, base, cx, meia } ou null
export function criarFauna({ W, H, rng, elenco, chao, lago, ceuMax }) {
  const spr = construirSprites(rng);
  const terra = [];
  const aves = [];
  const borboletas = [];
  const vagalumes = [];
  let mensageiro = null;
  let espera = 1.5;
  const aleatorio = Math.random;

  const lado = () => (aleatorio() < 0.5 ? 1 : -1);
  const yChao = () => Math.round(entre(aleatorio, chao.yMin, chao.yMax));

  function novoCoelho(dir, x, y, fugindo = false) {
    return {
      tipo: 'coelho', dir, x, y, fase: 0, pausa: fugindo ? 0 : entre(aleatorio, 0, 0.6),
      vel: fugindo ? 46 : entre(aleatorio, 14, 22), dur: fugindo ? 0.26 : entre(aleatorio, 0.32, 0.42),
      altura: fugindo ? 3 : 4, fugindo, pulo: 0,
    };
  }

  function nascer(estado) {
    const dia = estado.luz > 0.55;
    const noite = estado.noite > 0.6;
    const opcoes = elenco.filter((t) => {
      if (t === 'passaro' || t === 'borboleta' || t === 'pato') return dia;
      if (t === 'coelho') return !noite || aleatorio() < 0.3;
      return true;
    });
    if (!opcoes.length) return;
    const tipo = escolher(aleatorio, opcoes);
    const dir = lado();
    const xIni = dir === 1 ? -16 : W + 16;
    if (tipo === 'coelho') {
      const n = aleatorio() < 0.3 ? 2 : 1;
      for (let i = 0; i < n; i++) terra.push(novoCoelho(dir, xIni - dir * i * 14, yChao()));
    } else if (tipo === 'raposa') {
      const y = yChao();
      if (aleatorio() < 0.55 && !noite) {
        // perseguicao: coelho fugindo na frente, raposa atras
        terra.push(novoCoelho(dir, xIni, y, true));
        terra.push({ tipo: 'raposa', dir, x: xIni - dir * 34, y: y + 1, vel: 44, t: 0 });
      } else {
        terra.push({ tipo: 'raposa', dir, x: xIni, y, vel: entre(aleatorio, 26, 36), t: 0 });
      }
    } else if (tipo === 'ourico') {
      terra.push({ tipo: 'ourico', dir, x: xIni, y: yChao(), vel: entre(aleatorio, 5, 8), t: 0 });
    } else if (tipo === 'pato' && lago) {
      const n = inteiro(aleatorio, 1, 3);
      const y = Math.round(entre(aleatorio, lago.topo + 4, lago.base - 2));
      for (let i = 0; i < n; i++) {
        terra.push({ tipo: 'pato', dir, x: lago.cx - dir * (lago.meia + 10 + i * 12), y: y + (i % 2), vel: entre(aleatorio, 3, 5), t: aleatorio() * 6, naAgua: true });
      }
    } else if (tipo === 'passaro') {
      const n = inteiro(aleatorio, 1, 3);
      const y = inteiro(aleatorio, 10, ceuMax);
      const cores = inteiro(aleatorio, 0, spr.passaro.length - 1);
      for (let i = 0; i < n; i++) {
        aves.push({ dir, x: xIni - dir * i * 9, y: y + (i % 2 ? 4 : -2) * Math.min(i, 1), vel: entre(aleatorio, 22, 32), t: aleatorio(), cores });
      }
    } else if (tipo === 'borboleta') {
      const n = inteiro(aleatorio, 1, 2);
      for (let i = 0; i < n; i++) {
        borboletas.push({
          x: entre(aleatorio, 10, W - 10), y: entre(aleatorio, chao.yMin - 6, chao.yMax - 4), alvoX: 0, alvoY: 0,
          troca: 0, vida: entre(aleatorio, 14, 26), t: aleatorio(), cor: inteiro(aleatorio, 0, spr.borboleta.length - 1),
        });
      }
    }
  }

  function atualizarVagalumes(dt, estado, t) {
    const alvo = estado.noite > 0.55 ? Math.round(W / 16) : 0;
    while (vagalumes.length < alvo) {
      vagalumes.push({ x: entre(aleatorio, 0, W), y: entre(aleatorio, chao.yMin - 10, H - 6), vx: 0, vy: 0, fase: aleatorio() * 6.28, vel: entre(aleatorio, 0.8, 1.8) });
    }
    if (vagalumes.length > alvo) vagalumes.length = alvo;
    for (const v of vagalumes) {
      v.vx += (aleatorio() - 0.5) * 12 * dt;
      v.vy += (aleatorio() - 0.5) * 12 * dt;
      v.vx *= 0.98;
      v.vy *= 0.98;
      v.x = (v.x + v.vx * dt + W) % W;
      v.y = Math.max(chao.yMin - 14, Math.min(H - 4, v.y + v.vy * dt));
      v.brilho = Math.max(0, Math.sin(t * v.vel + v.fase));
    }
  }

  function atualizar(dt, estado, t) {
    espera -= dt;
    if (espera <= 0) {
      if (terra.length + aves.length + borboletas.length < 7) nascer(estado);
      espera = entre(aleatorio, 3.5, 9);
    }

    for (const s of terra) {
      if (s.tipo === 'coelho') {
        if (s.pausa > 0) {
          s.pausa -= dt;
          s.pulo = 0;
          continue;
        }
        s.fase += dt / s.dur;
        if (s.fase >= 1) {
          s.fase = 0;
          if (!s.fugindo && aleatorio() < 0.22) s.pausa = entre(aleatorio, 0.6, 2.4);
        }
        s.x += s.dir * s.vel * dt;
        s.pulo = Math.sin(s.fase * Math.PI) * s.altura;
      } else {
        s.t += dt;
        s.x += s.dir * s.vel * dt;
      }
    }
    for (let i = terra.length - 1; i >= 0; i--) {
      const s = terra[i];
      if ((s.dir === 1 && s.x > W + 40) || (s.dir === -1 && s.x < -40)) terra.splice(i, 1);
      else if (s.naAgua && Math.abs(s.x - lago.cx) > lago.meia + 30) terra.splice(i, 1);
    }

    for (const a of aves) {
      a.t += dt;
      a.x += a.dir * a.vel * dt;
    }
    for (let i = aves.length - 1; i >= 0; i--) if (aves[i].x < -30 || aves[i].x > W + 30) aves.splice(i, 1);

    for (const b of borboletas) {
      b.t += dt;
      b.vida -= dt;
      b.troca -= dt;
      if (b.troca <= 0) {
        b.troca = entre(aleatorio, 0.8, 2);
        b.alvoX = b.vida > 0 ? b.x + entre(aleatorio, -24, 24) : b.x + entre(aleatorio, -10, 10);
        b.alvoY = b.vida > 0 ? entre(aleatorio, chao.yMin - 12, chao.yMax - 2) : -20;
      }
      b.x += Math.sign(b.alvoX - b.x) * Math.min(Math.abs(b.alvoX - b.x), 10 * dt);
      b.y += Math.sign(b.alvoY - b.y) * Math.min(Math.abs(b.alvoY - b.y), (b.vida > 0 ? 8 : 18) * dt) + Math.sin(b.t * 9) * 0.25;
    }
    for (let i = borboletas.length - 1; i >= 0; i--) if (borboletas[i].y < -8) borboletas.splice(i, 1);

    atualizarVagalumes(dt, estado, t);

    if (mensageiro) {
      mensageiro.t += dt;
      mensageiro.x += 24 * dt;
      if (mensageiro.x > W + 50) mensageiro = null;
    }
  }

  function desenharTerra(ctx, t) {
    const ordem = terra.slice().sort((a, b) => a.y - b.y);
    for (const s of ordem) {
      if (s.tipo === 'pato') {
        const balanco = Math.sin(s.t * 2.2) > 0 ? 1 : 0;
        const img = spr.pato[s.dir];
        const x = Math.round(s.x - img.width / 2);
        const y = Math.round(s.y - img.height + 2 + balanco);
        ctx.drawImage(img, x, y);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        const onda = Math.floor(s.t * 3) % 2;
        ctx.fillRect(x + (s.dir === 1 ? -2 - onda : img.width + onda), Math.round(s.y) + 1, 2, 1);
        continue;
      }
      // sombra no chao
      ctx.fillStyle = 'rgba(20,30,20,0.28)';
      const largSombra = s.tipo === 'raposa' ? 11 : 7;
      ctx.fillRect(Math.round(s.x - largSombra / 2), Math.round(s.y), largSombra, 1);
      let img;
      let pulo = 0;
      if (s.tipo === 'coelho') {
        img = (s.pausa > 0 || s.fase >= 0.75) ? spr.coelho.sentado[s.dir] : spr.coelho.salto[s.dir];
        pulo = s.pulo;
      } else if (s.tipo === 'raposa') {
        img = (Math.floor(s.t / 0.09) % 2 ? spr.raposa.a : spr.raposa.b)[s.dir];
      } else {
        img = (Math.floor(s.t / 0.25) % 2 ? spr.ourico.a : spr.ourico.b)[s.dir];
      }
      ctx.drawImage(img, Math.round(s.x - img.width / 2), Math.round(s.y - img.height + 1 - pulo));
    }
  }

  function desenharAr(ctx) {
    for (const a of aves) {
      const img = (Math.floor(a.t / 0.14) % 2 ? spr.passaro[a.cores].cima : spr.passaro[a.cores].baixo)[a.dir];
      ctx.drawImage(img, Math.round(a.x - img.width / 2), Math.round(a.y + Math.sin(a.t * 3) * 1.5));
    }
    for (const b of borboletas) {
      const s = spr.borboleta[b.cor];
      const img = Math.floor(b.t / 0.11) % 2 ? s.aberta : s.fechada;
      ctx.drawImage(img, Math.round(b.x - 2), Math.round(b.y));
    }
    if (mensageiro) desenharMensageiro(ctx);
  }

  function desenharMensageiro(ctx) {
    const m = mensageiro;
    const bx = Math.round(m.x);
    const by = Math.round(m.y + Math.sin(m.t * 2.5) * 2);
    const img = Math.floor(m.t / 0.16) % 2 ? spr.mensageiro.cima : spr.mensageiro.baixo;
    // faixa com "5 min", ondulando, puxada por um fio
    const texto = '5 min';
    const largura = larguraTexto(texto) + 6;
    const fx = bx - largura - 10;
    const fy = by + 6;
    ctx.fillStyle = '#4a3a2a';
    for (let i = 0; i < 9; i++) ctx.fillRect(fx + largura + i, fy + 1 + Math.round(i * 0.2), 1, 1);
    for (let x = 0; x < largura; x++) {
      const onda = Math.round(Math.sin(x * 0.55 - m.t * 7) * 1.1);
      ctx.fillStyle = '#b8a888';
      ctx.fillRect(fx + x, fy + onda, 1, 1);
      ctx.fillRect(fx + x, fy + onda + 8, 1, 1);
      ctx.fillStyle = '#f6eedc';
      ctx.fillRect(fx + x, fy + onda + 1, 1, 7);
    }
    // texto acompanha a onda coluna a coluna
    const tmp = new OffscreenCanvas(largura, 7);
    escrever(tmp.getContext('2d'), texto, 3, 1, '#c0502a');
    for (let x = 0; x < largura; x++) {
      const onda = Math.round(Math.sin(x * 0.55 - m.t * 7) * 1.1);
      ctx.drawImage(tmp, x, 0, 1, 7, fx + x, fy + onda + 1, 1, 7);
    }
    ctx.drawImage(img, bx, by);
  }

  function desenharLuzes(ctx) {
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

  return {
    atualizar,
    desenharTerra,
    desenharAr,
    desenharLuzes,
    soltarMensageiro() {
      mensageiro = { x: -20, y: inteiro(aleatorio, 18, Math.max(20, ceuMax - 6)), t: 0 };
    },
    sprites: spr,
  };
}
