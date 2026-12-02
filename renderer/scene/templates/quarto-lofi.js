// Template QUARTO LO-FI: um quarto aconchegante com uma janela grande. La fora o ceu segue a
// hora real, com predios ao longe e janelinhas acendendo a noite; nos dias de chuva a agua
// escorre no vidro. Dentro: escrivaninha com luminaria (a noite ela domina o quarto), caneca
// fumegando, toca-discos girando e soltando notinhas, estante, plantas e um gato dormindo no
// parapeito. Variacoes do dia: cor da parede, chuva ou nuvens, cor do gato, lugar das plantas.
import { criarCeu, horaDecimal } from '../sky.js';
import { limiar, misturar, clarear, escurecer, rgba, hexRgb, rgbHex } from '../cor.js';
import { novoCanvas, pintarPixels, espelhado } from '../sprites.js';
import { entre, inteiro, escolher } from '../sorteio.js';
import { escrever, larguraTexto } from '../fonte.js';
import {
  geometria, dentroVidro, PAREDES, GATOS, LUMINARIAS, CANECAS,
  pintarQuarto, pintarPlantaPendurada, pintarPlantaParapeito, spritesGato, linha,
} from './quarto-lofi-arte.js';

const NOTAS = [
  ['.##.', '.#.#', '.#..', '##..', '##..'],
  ['.####', '.#..#', '.#..#', '##.##', '##.##'],
];
const LUZ_QUENTE = '#ffe6bc';

// multiplica duas cores (como o tingimento do motor), para a mini
function multiplicar(a, b) {
  const A = hexRgb(a);
  const B = hexRgb(b);
  return rgbHex(A.map((v, i) => (v * B[i]) / 255));
}

const suave = (x) => {
  const k = Math.max(0, Math.min(1, x));
  return k * k * (3 - 2 * k);
};

// ------------------------------------------------------------------ vista da janela

// predios ao longe (dois planos) e uma copa de arvore; niveis por pixel, coloridos pela hora
function gerarSkyline(vw, vh, rng) {
  const niveis = new Int8Array(vw * vh);
  const janelas = [];
  let antena = null;
  const por = (x, y, n) => {
    if (x < 0 || x >= vw || y < 0 || y >= vh) return;
    niveis[y * vw + x] = n;
  };
  // plano de tras
  let x = -inteiro(rng, 0, 4);
  let maisAlto = vh;
  while (x < vw) {
    const w = inteiro(rng, 6, 13);
    const topo = vh - inteiro(rng, 12, Math.min(30, vh - 6));
    for (let yy = topo; yy < vh; yy++) for (let xx = x; xx < x + w; xx++) por(xx, yy, xx === x ? 2 : 1);
    if (topo < maisAlto && x > 4 && x + w < vw - 4) {
      maisAlto = topo;
      antena = { x: x + Math.floor(w / 2), y: topo - 5 };
    }
    for (let yy = topo + 2; yy < vh - 1; yy += 3) {
      for (let xx = x + 1; xx < x + w - 1; xx += 2) {
        if (rng() < 0.45) janelas.push({ x: xx, y: yy, longe: true, lim: entre(rng, 0.25, 0.9), cor: rng() < 0.8 ? '#ffd890' : '#a8d4ff', aceso: rng() < 0.7 });
      }
    }
    x += w + inteiro(rng, 0, 2);
  }
  if (antena) {
    for (let k = 1; k <= 5; k++) por(antena.x, antena.y + k, 1);
    por(antena.x - 1, antena.y + 3, 1);
    por(antena.x + 1, antena.y + 3, 1);
  }
  // plano da frente
  x = -inteiro(rng, 0, 6);
  while (x < vw) {
    const w = inteiro(rng, 9, 17);
    const topo = vh - inteiro(rng, 6, 15);
    const arvore = rng() < 0.22;
    if (arvore) {
      const r = inteiro(rng, 4, 6);
      const cx = x + r;
      for (let yy = topo - 2; yy < vh; yy++) {
        for (let xx = cx - r - 1; xx <= cx + r + 1; xx++) {
          const d = Math.hypot(xx - cx, (yy - topo - r * 0.6) * 1.1);
          if (d <= r + (limiar(xx, yy) - 0.5) * 1.5 || (yy > topo + r && Math.abs(xx - cx) < 1)) por(xx, yy, 5);
        }
      }
      x += r * 2 + 2;
      continue;
    }
    for (let yy = topo; yy < vh; yy++) for (let xx = x; xx < x + w; xx++) por(xx, yy, yy === topo || xx === x ? 4 : 3);
    // caixa d'agua ou parapeito no telhado
    if (rng() < 0.4) {
      const cx = x + inteiro(rng, 2, Math.max(2, w - 5));
      for (let yy = topo - 4; yy < topo; yy++) for (let xx = cx; xx < cx + 4; xx++) por(xx, yy, yy === topo - 4 ? 4 : 3);
      por(cx, topo - 1, 0);
      por(cx + 3, topo - 1, 0);
    }
    for (let yy = topo + 2; yy < vh - 1; yy += 3) {
      for (let xx = x + 2; xx < x + w - 2; xx += 3) {
        if (rng() < 0.6) janelas.push({ x: xx, y: yy, w: 2, longe: false, lim: entre(rng, 0.2, 0.85), cor: escolher(rng, ['#ffd890', '#ffe2a8', '#ffc878', '#b0d8ff']), aceso: rng() < 0.75 });
      }
    }
    x += w + inteiro(rng, 0, 3);
  }
  return { niveis, janelas, antena };
}

function colorirSkyline(sky, vw, vh, e, chuva) {
  const nevoa = chuva ? 0.25 : 0;
  const longe = misturar(misturar(e.horiz, '#3e4668', 0.42), '#9aa2b4', nevoa * e.luz);
  const perto = misturar(misturar(e.horiz, '#262a3e', 0.72), '#6a7080', nevoa * e.luz * 0.5);
  const cores = [
    null,
    longe,
    clarear(longe, 0.1),
    perto,
    misturar(perto, e.horiz, 0.2),
    misturar(perto, '#335e40', 0.3 + 0.25 * e.luz),
  ];
  const c = pintarPixels(vw, vh, (x, y) => {
    const n = sky.niveis[y * vw + x];
    return n ? cores[n] : null;
  });
  // janelas apagadas: de dia refletem o ceu, a noite sao so' um tom mais escuro
  const ctx = c.getContext('2d');
  const vidroPerto = misturar(escurecer(perto, 0.2), clarear(e.horiz, 0.15), 0.5 * e.luz);
  const vidroLonge = misturar(escurecer(longe, 0.12), e.horiz, 0.3 * e.luz);
  for (const j of sky.janelas) {
    ctx.fillStyle = j.longe ? vidroLonge : vidroPerto;
    ctx.fillRect(j.x, j.y, j.w ?? 1, 1);
  }
  return c;
}

// ------------------------------------------------------------------ template

export function criar({ W, H, rng, relogio }) {
  const G = geometria(W, H);
  const P = { ...escolher(rng, PAREDES), padrao: escolher(rng, ['liso', 'listras', 'poa', 'liso']) };
  const chuva = rng() < 0.65;
  const gato = escolher(rng, GATOS);
  const corLuminaria = escolher(rng, LUMINARIAS);
  const corCaneca = escolher(rng, CANECAS);
  const coresLampadas = rng() < 0.6 ? ['#ffd890'] : ['#ff9a9a', '#ffd870', '#8fe0b0', '#9ac0ff', '#e8a0ff'];
  const plantaLugar = escolher(rng, ['parede', 'janela-esq', 'janela-dir']);
  const gatoNaDireita = plantaLugar === 'janela-esq' ? true : plantaLugar === 'janela-dir' ? false : rng() < 0.5;

  const arte = pintarQuarto(G, P, rng, {
    quadro: plantaLugar !== 'parede',
    tapete: rng() < 0.7,
    caneca: corCaneca,
    luminaria: corLuminaria,
  });
  const { pos } = arte;

  // ---- vista
  const V = G.vidro;
  const vw = V.x1 - V.x0;
  const vh = V.y1 - V.y0;
  const ceu = criarCeu({ W: vw, H: vh, horizonte: vh - 4, rng, quantasNuvens: chuva ? 5 : 3, faixaNuvens: [1, Math.max(4, Math.round(vh * 0.42))] });
  const sky = gerarSkyline(vw, vh, rng);
  let skyCanvas = null;
  let skyHora = -99;

  // ---- plantas e gato
  const planta = pintarPlantaPendurada(rng, plantaLugar === 'parede' ? inteiro(rng, 34, 44) : inteiro(rng, 24, 32));
  const plantaX = plantaLugar === 'parede' ? W - 14 : plantaLugar === 'janela-esq' ? G.jan.x0 + 12 : G.jan.x1 - 12;
  const plantaY = G.topo - 5;
  const plantaParapeito = pintarPlantaParapeito(rng);
  const sprGatoDir = spritesGato(gato);
  const sprGato = {};
  for (const k of Object.keys(sprGatoDir)) sprGato[k] = gatoNaDireita ? sprGatoDir[k] : espelhado(sprGatoDir[k]);
  const gatoX = gatoNaDireita ? G.jan.x1 - 5 - sprGato.a.width : G.jan.x0 + 5;
  const gatoY = G.parapeito.y - sprGato.a.height + 2;
  const parapeitoPlantaX = gatoNaDireita ? G.jan.x0 + 4 : G.jan.x1 - 4 - plantaParapeito.width;

  // ---- canvases de trabalho
  const meuMundo = novoCanvas(W, H);
  const mctx = meuMundo.getContext('2d');
  const luzCanvas = novoCanvas(W, H);
  const lctx = luzCanvas.getContext('2d');

  // campo de luz da luminaria: cone para baixo-esquerda + brilho em volta da lampada
  const lamp = pos.luminaria;
  const campo = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (dentroVidro(G, x, y)) continue;
      const dx = x - lamp.bx;
      const dy = y - lamp.by;
      const d = Math.hypot(dx, dy * 1.2);
      let cone = 0;
      if (dy >= -1) {
        const ang = Math.atan2(dx + 4, dy + 3) + 0.3;
        const a = 1 - Math.abs(ang) / 0.8;
        if (a > 0) cone = Math.min(1, a * 2.4) * Math.max(0, 1 - (d / 56) ** 2);
      }
      // o feixe acende pouco a parede logo abaixo da cupula e cheio perto do tampo
      const perto = Math.max(0, Math.min(1, (y - lamp.by) / Math.max(1, G.mesa.y - lamp.by)));
      cone *= 0.5 + 0.5 * perto;
      const brilho = Math.max(0, 1 - d / 21) ** 1.3;
      let v = Math.max(cone, brilho * 0.95);
      // a mesa barra a luz: a borda da frente pega um pouco, embaixo dela nada
      if (y > G.mesa.frente) v *= y < G.mesa.base ? 0.5 : 0;
      // poca bem definida, com a borda curta, e um pouco mais fraca longe da lampada
      v = suave((v - 0.1) / 0.45) * (1 - 0.4 * Math.min(1, d / 56));
      campo[y * W + x] = v;
    }
  }
  let mascaras = null;
  let forcaMascaras = -1;
  function montarMascaras(forca) {
    forcaMascaras = forca;
    mascaras = [1, 2, 3].map((nivel) => pintarPixels(W, H, (x, y) => {
      const v = campo[y * W + x] * forca * 3;
      let n = Math.floor(v);
      if (v - n > limiar(x, y)) n++;
      return Math.min(3, n) === nivel ? '#ffffff' : null;
    }));
  }

  // ---- chuva no vidro (coordenadas locais da vista)
  const vidracas = G.vidracas.map((p) => ({ x0: p.x0 - V.x0, y0: p.y0 - V.y0, x1: p.x1 - V.x0, y1: p.y1 - V.y0 }));
  const aleatorio = Math.random;
  const vidracaAleatoria = () => vidracas[Math.floor(aleatorio() * vidracas.length)];
  const gotasFixas = [];
  const escorrendo = [];
  const chuvaFora = [];
  if (chuva) {
    for (let i = 0; i < 48; i++) {
      const p = vidracaAleatoria();
      gotasFixas.push({ x: inteiro(aleatorio, p.x0, p.x1 - 1), y: inteiro(aleatorio, p.y0, p.y1 - 2), vida: entre(aleatorio, 0, 12), dur: entre(aleatorio, 8, 20), grande: aleatorio() < 0.3 });
    }
    const n = Math.round(vw * vh / 55);
    for (let i = 0; i < n; i++) chuvaFora.push({ x: inteiro(aleatorio, 0, vw - 1), y: inteiro(aleatorio, 0, vh - 1), len: aleatorio() < 0.6 ? 3 : 2 });
  }
  let esperaGota = 0.5;
  // trilhas das gotas: canvas que esmaece um pouco a cada 0,25 s (some em ~3 s)
  const trilhaCanvas = novoCanvas(vw, vh);
  const trilhaCtx = trilhaCanvas.getContext('2d');
  let corTrilha = 'rgba(238,246,255,0.3)';
  let esperaEsmaecer = 0;
  const chuvaForaCanvas = novoCanvas(vw, vh);
  let chuvaForaCor = null;
  function garantirChuvaFora(e) {
    const cor = rgba(clarear(e.horiz, 0.5), 0.16 + 0.2 * e.luz);
    if (cor === chuvaForaCor) return;
    chuvaForaCor = cor;
    const c = chuvaForaCanvas.getContext('2d');
    c.clearRect(0, 0, vw, vh);
    c.fillStyle = cor;
    for (const g of chuvaFora) {
      c.fillRect(g.x, g.y, 1, 2);
      if (g.len === 3) c.fillRect((g.x + 1) % vw, (g.y + 2) % vh, 1, 2);
    }
  }

  // ---- animacoes
  let t = 0;
  let alerta = false;
  let alertaT = 0;
  let rabo = 0;
  let esperaRabo = entre(aleatorio, 5, 12);
  const vapor = [];
  let esperaVapor = 0;
  const notas = [];
  let esperaNota = 1.5;
  let esperaJanela = entre(aleatorio, 3, 8);
  let lampadaForca = 0;
  let tintaAtual = '#ffffff';

  function atualizarChuva(dt) {
    for (const g of gotasFixas) {
      g.vida += dt;
      if (g.vida > g.dur) {
        const p = vidracaAleatoria();
        g.x = inteiro(aleatorio, p.x0, p.x1 - 1);
        g.y = inteiro(aleatorio, p.y0, p.y1 - 2);
        g.vida = 0;
        g.dur = entre(aleatorio, 8, 20);
      }
    }
    esperaEsmaecer -= dt;
    if (esperaEsmaecer <= 0) {
      esperaEsmaecer = 0.25;
      trilhaCtx.globalCompositeOperation = 'destination-out';
      trilhaCtx.fillStyle = 'rgba(0,0,0,0.2)';
      trilhaCtx.fillRect(0, 0, vw, vh);
      trilhaCtx.globalCompositeOperation = 'source-over';
    }
    esperaGota -= dt;
    if (esperaGota <= 0 && escorrendo.length < 9) {
      esperaGota = entre(aleatorio, 0.35, 1.1);
      const p = vidracaAleatoria();
      escorrendo.push({ p, x: inteiro(aleatorio, p.x0 + 1, p.x1 - 2), y: entre(aleatorio, p.y0, p.y0 + (p.y1 - p.y0) * 0.5), vel: entre(aleatorio, 6, 16), pausa: entre(aleatorio, 0.3, 1.5), ultimoY: -1, fim: false, tFim: 0 });
    }
    for (const g of escorrendo) {
      if (g.fim) {
        g.tFim += dt;
        continue;
      }
      if (g.pausa > 0) {
        g.pausa -= dt;
        continue;
      }
      g.y += g.vel * dt;
      if (aleatorio() < dt * 0.7) g.pausa = entre(aleatorio, 0.2, 1.1);
      if (aleatorio() < dt * 0.5) g.x = Math.max(g.p.x0, Math.min(g.p.x1 - 1, g.x + (aleatorio() < 0.5 ? -1 : 1)));
      const yi = Math.floor(g.y);
      if (yi !== g.ultimoY) {
        trilhaCtx.fillStyle = corTrilha;
        trilhaCtx.fillRect(g.x, yi, 1, 1);
        g.ultimoY = yi;
      }
      if (g.y >= g.p.y1 - 1) g.fim = true;
    }
    for (let i = escorrendo.length - 1; i >= 0; i--) {
      if (escorrendo[i].fim) escorrendo.splice(i, 1);
    }
  }

  function atualizarJanelas(dt) {
    esperaJanela -= dt;
    if (esperaJanela > 0) return;
    esperaJanela = entre(aleatorio, 2.5, 7);
    const j = sky.janelas[Math.floor(aleatorio() * sky.janelas.length)];
    if (j) {
      j.aceso = !j.aceso;
      skySujo = true;
    }
  }

  function atualizarParticulas(dt) {
    esperaVapor -= dt;
    if (esperaVapor <= 0) {
      esperaVapor = entre(aleatorio, 0.25, 0.45);
      vapor.push({ x0: pos.caneca.x + inteiro(aleatorio, -1, 1), y: pos.caneca.y, vida: 0, dur: entre(aleatorio, 2.2, 3.4), fase: aleatorio() * 6, vel: entre(aleatorio, 3.5, 5.5) });
    }
    for (const p of vapor) {
      p.vida += dt;
      p.y -= p.vel * dt;
    }
    for (let i = vapor.length - 1; i >= 0; i--) if (vapor[i].vida > vapor[i].dur) vapor.splice(i, 1);

    esperaNota -= dt;
    if (esperaNota <= 0) {
      esperaNota = entre(aleatorio, 2.4, 4.6);
      notas.push({ x0: pos.disco.cx + inteiro(aleatorio, -4, 4), y: pos.disco.cy - 4, vida: 0, dur: entre(aleatorio, 3.2, 4.4), fase: aleatorio() * 6, tipo: aleatorio() < 0.6 ? 0 : 1 });
    }
    for (const n of notas) {
      n.vida += dt;
      n.y -= 4.2 * dt;
    }
    for (let i = notas.length - 1; i >= 0; i--) if (notas[i].vida > notas[i].dur) notas.splice(i, 1);
  }

  function tintaInterior() {
    const e = ceu.estado;
    const dia = chuva ? '#dcdde8' : '#fbf8f2';
    let c = misturar('#4a487c', dia, suave(e.luz * 1.1));
    c = misturar(c, e.tinta, 0.22);
    return c;
  }

  // ---- desenho da vista (fundo, nao tingido pelo motor; a gente tinge pela hora do ceu)
  let skyBase = null;
  let skySujo = true;
  const skyCanvasPronto = novoCanvas(vw, vh);
  const skyCtx = skyCanvasPronto.getContext('2d');
  function garantirSkyline() {
    const e = ceu.estado;
    if (!skyBase || Math.abs(e.hora - skyHora) >= 1 / 60) {
      skyHora = e.hora;
      skyBase = colorirSkyline(sky, vw, vh, e, chuva);
      skySujo = true;
    }
    if (!skySujo) return;
    skySujo = false;
    skyCtx.clearRect(0, 0, vw, vh);
    skyCtx.drawImage(skyBase, 0, 0);
    const noite = e.noite;
    if (noite > 0.15) {
      for (const j of sky.janelas) {
        if (!j.aceso || noite < j.lim) continue;
        skyCtx.globalAlpha = Math.min(1, (noite - j.lim) * 4) * (j.longe ? 0.7 : 1);
        skyCtx.fillStyle = j.cor;
        skyCtx.fillRect(j.x, j.y, j.w ?? 1, 1);
      }
      skyCtx.globalAlpha = 1;
    }
    skyCanvas = skyCanvasPronto;
  }

  function desenharVista(ctx) {
    const e = ceu.estado;
    ctx.save();
    ctx.beginPath();
    ctx.rect(V.x0, V.y0, vw, vh);
    ctx.clip();
    ctx.translate(V.x0, V.y0);
    ceu.desenhar(ctx);
    if (chuva) {
      // ceu de chuva: fechado (o sol vira so' uma claridade atras das nuvens)
      ctx.fillStyle = rgba(misturar(e.meio, '#8a90a4', 0.6), 0.2 + 0.45 * e.luz);
      ctx.fillRect(0, 0, vw, vh);
    }
    garantirSkyline();
    ctx.drawImage(skyCanvas, 0, 0);
    const noite = e.noite;
    if (sky.antena && noite > 0.4 && (t % 2.4) < 0.9) {
      ctx.fillStyle = '#ff5a4a';
      ctx.fillRect(sky.antena.x, sky.antena.y, 1, 1);
    }
    if (chuva) {
      // chuva caindo la fora: textura de riscos finos e inclinados rolando (a noite mais apagada,
      // senao vira neve); a cor so' muda com a hora
      garantirChuvaFora(e);
      const ox = Math.floor(t * 12) % vw;
      const oy = Math.floor(t * 100) % vh;
      for (const dx of [ox - vw, ox]) for (const dy of [oy - vh, oy]) ctx.drawImage(chuvaForaCanvas, dx, dy);
      // gotas paradas e escorrendo no vidro: de dia brancas, a noite refletem o quarto (quentes e fracas)
      const brilhoGota = 0.55 + 0.45 * e.luz;
      const corGota = misturar('#ffe2b8', '#eef6ff', e.luz);
      corTrilha = rgba(corGota, 0.3 * brilhoGota);
      const niveis = [[], [], [], []];
      for (const g of gotasFixas) {
        const a = Math.min(1, g.vida / 1.5, (g.dur - g.vida) / 1.5);
        if (a > 0.05) niveis[Math.min(3, Math.floor(a * 4))].push(g);
      }
      niveis.forEach((lista, n) => {
        if (!lista.length) return;
        const a = ((n + 1) / 4) * brilhoGota;
        ctx.fillStyle = rgba(corGota, 0.5 * a);
        for (const g of lista) ctx.fillRect(g.x, g.y, 1, 1);
        ctx.fillStyle = `rgba(20,24,48,${0.35 * a})`;
        for (const g of lista) if (g.grande) ctx.fillRect(g.x, g.y + 1, 1, 1);
      });
      ctx.drawImage(trilhaCanvas, 0, 0);
      for (const g of escorrendo) {
        if (!g.fim) {
          const y = Math.floor(g.y);
          ctx.fillStyle = rgba(corGota, 0.8 * brilhoGota);
          ctx.fillRect(g.x, y, 1, 1);
          ctx.fillStyle = rgba(corGota, 0.45 * brilhoGota);
          ctx.fillRect(g.x + 1, y + 1, 1, 1);
          ctx.fillStyle = 'rgba(16,20,40,0.45)';
          ctx.fillRect(g.x, y + 1, 1, 1);
        }
      }
    }
    ctx.restore();
  }

  // ---- objetos animados do mundo
  function desenharDisco(ctx) {
    const d = pos.disco;
    const a = t * Math.PI * 2 * 0.55;
    // rotulo e brilho girando
    ctx.fillStyle = corLuminaria === '#c8584a' ? '#e8b84a' : '#c8584a';
    ctx.fillRect(d.cx - 1, d.cy, 3, 1);
    ctx.fillStyle = '#f4ecdc';
    ctx.fillRect(d.cx + Math.round(Math.cos(a)), d.cy, 1, 1);
    for (const fase of [0, Math.PI]) {
      const gx = d.cx + Math.round(Math.cos(a + fase) * 6);
      const gy = d.cy + Math.round(Math.sin(a + fase) * 1);
      ctx.fillStyle = '#5e5a74';
      ctx.fillRect(gx, gy, 1, 1);
    }
  }

  function desenharRelogio(ctx) {
    const agora = relogio();
    const h = agora.getHours() % 12 + agora.getMinutes() / 60;
    const m = agora.getMinutes() + agora.getSeconds() / 60;
    const { x, y } = pos.relogio;
    const am = (m / 60) * Math.PI * 2;
    const ah = (h / 12) * Math.PI * 2;
    linha(ctx, x, y, x + Math.round(Math.sin(am) * 4.4), y - Math.round(Math.cos(am) * 4.4), '#5a4a42');
    linha(ctx, x, y, x + Math.round(Math.sin(ah) * 2.8), y - Math.round(Math.cos(ah) * 2.8), '#2e2420');
    ctx.fillStyle = '#c8584a';
    ctx.fillRect(x, y, 1, 1);
  }

  function desenharPlanta(ctx) {
    const img = planta;
    const fatias = Math.ceil(img.height / 6);
    for (let i = 0; i < fatias; i++) {
      const k = i / fatias;
      const dx = Math.round(Math.sin(t * 0.75 - i * 0.35) * 1.3 * k * k);
      ctx.drawImage(img, 0, i * 6, img.width, 6, Math.round(plantaX - img.width / 2) + dx, plantaY + i * 6, img.width, 6);
    }
  }

  function desenharGato(ctx) {
    let img;
    if (alerta) img = sprGato.acordado;
    else if (rabo > 0) img = sprGato.rabo;
    else img = Math.sin((t * Math.PI * 2) / 3.6) > 0 ? sprGato.b : sprGato.a;
    ctx.drawImage(img, gatoX, gatoY);
  }

  function desenharPostIt(ctx) {
    if (!alerta) return;
    const k = Math.min(1, alertaT / 0.35);
    const { x } = pos.postit;
    const y = pos.postit.y - Math.round((1 - k) * 3);
    const w = 21;
    const h = 10;
    ctx.fillStyle = 'rgba(40,30,30,0.25)';
    ctx.fillRect(x + 1, y + 1, w, h);
    ctx.fillStyle = '#f8e47e';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#fff2a8';
    ctx.fillRect(x, y, w, 2);
    ctx.fillStyle = '#dcc058';
    ctx.fillRect(x + w - 3, y + h - 1, 3, 1);
    ctx.fillRect(x + w - 1, y + h - 3, 1, 2);
    ctx.fillStyle = '#d84a4a';
    ctx.fillRect(x + Math.floor(w / 2), y, 1, 1);
    escrever(ctx, '5 min', x + Math.round((w - larguraTexto('5 min')) / 2), y + 3, '#4a3a8a');
  }

  // ---- luzes (depois do tingimento)
  // a poca so' muda com a forca da lampada, a tinta (a hora) e o post-it do alerta; o resto do
  // que esta' no cone e' parado. Refeita nesses casos (e a cada 2 s, por garantia).
  const pocaCanvas = novoCanvas(W, H);
  const pctx = pocaCanvas.getContext('2d');
  let chavePoca = null;
  function desenharPoca(ctx) {
    if (lampadaForca <= 0.02) return;
    const forca = Math.round(lampadaForca * 20) / 20;
    if (forca !== forcaMascaras) montarMascaras(forca);
    const chave = `${forca}|${tintaAtual}|${alerta ? Math.min(1, alertaT / 0.35).toFixed(2) : '-'}|${Math.floor(t / 2)}`;
    if (chave !== chavePoca) {
      chavePoca = chave;
      pctx.clearRect(0, 0, W, H);
      const fracoes = [0.38, 0.68, 1];
      for (let i = 0; i < 3; i++) {
        lctx.globalCompositeOperation = 'copy';
        lctx.drawImage(meuMundo, 0, 0);
        lctx.globalCompositeOperation = 'multiply';
        lctx.fillStyle = misturar(tintaAtual, LUZ_QUENTE, fracoes[i]);
        lctx.fillRect(0, 0, W, H);
        lctx.globalCompositeOperation = 'destination-in';
        lctx.drawImage(mascaras[i], 0, 0);
        lctx.drawImage(meuMundo, 0, 0);
        lctx.globalCompositeOperation = 'source-over';
        pctx.drawImage(luzCanvas, 0, 0);
      }
    }
    ctx.drawImage(pocaCanvas, 0, 0);
  }

  // halo pontilhado pre-renderizado; a forca entra como alfa no drawImage
  const halos = new Map();
  function haloPronto(R, cor) {
    const chave = `${R}|${cor}`;
    if (halos.has(chave)) return halos.get(chave);
    const lado = R * 2 + 1;
    const c = novoCanvas(lado, lado);
    const hctx = c.getContext('2d');
    hctx.fillStyle = cor;
    for (let dy = -R; dy <= R; dy++) {
      for (let dx = -R; dx <= R; dx++) {
        const d = Math.hypot(dx, dy);
        if (d > R) continue;
        if ((1 - d / R) ** 1.2 > limiar(dx + R, dy + R)) hctx.fillRect(dx + R, dy + R, 1, 1);
      }
    }
    halos.set(chave, c);
    return c;
  }
  function halo(ctx, cx, cy, R, cor, forca) {
    ctx.globalAlpha = Math.max(0, Math.min(1, forca));
    ctx.drawImage(haloPronto(R, cor), cx - R, cy - R);
    ctx.globalAlpha = 1;
  }

  function desenharLuzes(ctx) {
    const e = ceu.estado;
    desenharPoca(ctx);
    ctx.globalCompositeOperation = 'lighter';
    // lampada da luminaria
    const forcaHalo = lampadaForca * suave((e.noite - 0.1) / 0.5);
    if (forcaHalo > 0.02) {
      halo(ctx, lamp.bx, lamp.by + 1, 7, 'rgba(255,214,150,0.22)', forcaHalo);
      ctx.fillStyle = `rgba(255,244,210,${0.6 * lampadaForca})`;
      ctx.fillRect(lamp.bx - 3, lamp.by, 7, 1);
    }
    // luzinhas sobre a janela
    const forcaLuzinhas = chuva ? Math.max(0.35 * (1 - e.luz), suave((e.noite - 0.2) / 0.5)) : suave((e.noite - 0.25) / 0.5);
    if (forcaLuzinhas > 0.02) {
      for (const b of pos.lampadas) {
        const pisca = 0.72 + 0.28 * Math.sin(t * 1.4 + b.fase);
        const cor = coresLampadas[b.i % coresLampadas.length];
        halo(ctx, b.x, b.y, 3, rgba(cor, 0.35), forcaLuzinhas * pisca * 0.8);
        ctx.fillStyle = rgba(clarear(cor, 0.5), forcaLuzinhas * pisca);
        ctx.fillRect(b.x, b.y, 1, 1);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    // vapor da caneca
    for (const p of vapor) {
      const k = p.vida / p.dur;
      const a = 0.42 * Math.min(1, p.vida * 3) * (1 - k);
      const x = Math.round(p.x0 + Math.sin(p.vida * 2.2 + p.fase) * (0.6 + k * 1.6));
      ctx.fillStyle = `rgba(250,248,244,${a})`;
      ctx.fillRect(x, Math.round(p.y), 1, 1);
    }
    // notinhas do toca-discos
    for (const n of notas) {
      const k = n.vida / n.dur;
      const a = 0.85 * Math.min(1, n.vida * 2) * (1 - k) ** 0.7;
      const mapa = NOTAS[n.tipo];
      const x = Math.round(n.x0 + Math.sin(n.vida * 1.6 + n.fase) * 2.5);
      const y = Math.round(n.y);
      ctx.fillStyle = rgba(misturar('#fff2d8', '#ffd0e0', n.tipo * 0.6), a);
      mapa.forEach((l, j) => {
        for (let i = 0; i < l.length; i++) if (l[i] === '#') ctx.fillRect(x + i, y + j, 1, 1);
      });
    }
  }

  // ---- mini (pilula): o gato dormindo no parapeito, com chuva (ou nuvem) na janela atras
  const sprMini = spritesGato(gato);
  const janelasMini = Array.from({ length: 7 }, (_, i) => ({ x: 2 + ((i * 11) % 24), y: 0, fase: i * 1.7 }));
  function desenharMini(ctx, w, h, tm) {
    const e = ceu.estado;
    const tinta = tintaInterior();
    const vidroY1 = Math.round(h * 0.68);
    // ceu no vidro
    for (let y = 0; y < vidroY1; y++) {
      for (let x = 0; x < w; x++) {
        const k = (y / vidroY1 - 0.35) / 0.3;
        let cor = k > limiar(x, y) ? e.meio : e.topo;
        if (chuva) cor = misturar(cor, '#8a90a4', 0.25 * e.luz);
        ctx.fillStyle = cor;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // predios com janelinhas acesas a noite
    const corPredio = misturar(e.horiz, '#262a3e', 0.72);
    const p1 = vidroY1 - 6;
    const p2 = vidroY1 - 10;
    ctx.fillStyle = corPredio;
    ctx.fillRect(0, p1, Math.round(w * 0.4), 6);
    ctx.fillRect(Math.round(w * 0.52), p2, Math.round(w * 0.34), 10);
    ctx.fillStyle = misturar(corPredio, e.horiz, 0.25);
    ctx.fillRect(Math.round(w * 0.52), p2, 1, 10);
    if (e.noite > 0.3) {
      ctx.fillStyle = '#ffd890';
      for (const j of janelasMini) {
        if (Math.sin(tm * 0.15 + j.fase) < -0.3) continue;
        const naDireita = j.x > w * 0.5;
        const y = naDireita ? p2 + 2 + (j.x % 3) * 2 : p1 + 2 + (j.x % 2) * 2;
        ctx.fillRect(j.x, y, 1, 1);
      }
    }
    if (chuva) {
      ctx.fillStyle = rgba(clarear(e.horiz, 0.55), 0.45 + 0.2 * e.luz);
      for (let i = 0; i < 10; i++) {
        const x = Math.round((i * 7.3 + tm * 8) % (w + 6)) - 3;
        const y = Math.round((i * 11.7 + tm * 30) % (vidroY1 + 4)) - 3;
        ctx.fillRect(x, y, 1, 2);
        ctx.fillRect(x + 1, y + 2, 1, 1);
      }
    } else {
      ctx.fillStyle = rgba(clarear(e.nuvem, 0.2), 0.85);
      const nx = Math.round((tm * 3) % (w + 14)) - 12;
      ctx.fillRect(nx, 6, 9, 2);
      ctx.fillRect(nx + 2, 5, 5, 1);
    }
    // moldura, travessa, parapeito e parede
    ctx.fillStyle = multiplicar('#efe6d6', tinta);
    ctx.fillRect(0, 0, w, 2);
    ctx.fillRect(0, 0, 2, vidroY1);
    ctx.fillRect(w - 2, 0, 2, vidroY1);
    ctx.fillRect(Math.floor(w / 2) - 1, 0, 2, vidroY1);
    ctx.fillStyle = multiplicar('#fbf6ec', tinta);
    ctx.fillRect(0, vidroY1, w, 2);
    ctx.fillStyle = multiplicar('#c6baa4', tinta);
    ctx.fillRect(0, vidroY1 + 2, w, 1);
    ctx.fillStyle = multiplicar(P.tons[2], tinta);
    ctx.fillRect(0, vidroY1 + 3, w, h - vidroY1 - 3);
    // luzinhas no alto da janela, a noite
    if (e.noite > 0.3) {
      for (let i = 0; i < 5; i++) {
        const x = 2 + i * 6;
        const pisca = 0.7 + 0.3 * Math.sin(tm * 1.4 + i * 1.9);
        ctx.fillStyle = rgba(coresLampadas[i % coresLampadas.length], pisca);
        ctx.fillRect(x, 2 + (i % 2), 1, 1);
      }
    }
    // gato
    const img = Math.sin((tm * Math.PI * 2) / 3.6) > 0 ? sprMini.b : sprMini.a;
    const gx = Math.round((w - img.width) / 2);
    const gy = vidroY1 - img.height + 2;
    ctx.drawImage(img, gx, gy);
    // zzz subindo devagar
    const fase = (tm % 4) / 4;
    if (fase < 0.85) {
      ctx.fillStyle = rgba('#ffffff', 0.9 * Math.min(1, fase * 5) * (1 - fase / 0.85));
      const zx = gx + 1 + Math.round(fase * 3);
      const zy = gy - 1 - Math.round(fase * 7);
      ctx.fillRect(zx, zy, 3, 1);
      ctx.fillRect(zx + 1, zy + 1, 1, 1);
      ctx.fillRect(zx, zy + 2, 3, 1);
    }
  }

  return {
    nome: 'Quarto lo-fi',
    atualizar(dt) {
      t += dt;
      ceu.atualizar(dt, horaDecimal(relogio()));
      const e = ceu.estado;
      tintaAtual = tintaInterior();
      const ligada = chuva || e.luz < 0.8;
      const alvo = ligada ? Math.min(1, 0.42 + 0.58 * suave((e.noite - 0.15) / 0.6)) : 0;
      // no primeiro quadro a luminaria ja' nasce acesa na forca certa; depois acompanha devagar
      if (t <= dt) lampadaForca = alvo;
      else lampadaForca += (alvo - lampadaForca) * Math.min(1, dt * 1.5);
      if (chuva) atualizarChuva(dt);
      atualizarJanelas(dt);
      atualizarParticulas(dt);
      if (rabo > 0) rabo -= dt;
      esperaRabo -= dt;
      if (esperaRabo <= 0) {
        rabo = 0.45;
        esperaRabo = entre(aleatorio, 6, 14);
      }
      if (alerta) alertaT += dt;
    },
    desenharFundo(ctx) {
      desenharVista(ctx);
    },
    desenharMundo(ctx) {
      mctx.clearRect(0, 0, W, H);
      mctx.drawImage(arte.canvas, 0, 0);
      desenharRelogio(mctx);
      desenharDisco(mctx);
      mctx.drawImage(plantaParapeito, parapeitoPlantaX, G.parapeito.y - plantaParapeito.height + 1);
      desenharGato(mctx);
      desenharPlanta(mctx);
      desenharPostIt(mctx);
      ctx.drawImage(meuMundo, 0, 0);
    },
    desenharLuzes,
    tinta() {
      return tintaAtual;
    },
    definirAlerta(ativo) {
      if (ativo && !alerta) alertaT = 0;
      alerta = ativo;
    },
    desenharMini,
    legenda() {
      return null;
    },
  };
}
