// Motor da cena: canvas em baixa resolucao com escala inteira, laco a 30 fps, sorteio do
// template do dia, tingimento do "mundo" pela hora (noite azulada, por do sol alaranjado),
// troca de template com dissolve pixel e a mini-animacao da pilula.
import { TEMPLATES } from './templates/index.js';
import { sortearDia } from './sorteio.js';
import { limiar } from './cor.js';
import { novoCanvas } from './sprites.js';

const LARGURA_LOGICA = 192;
const FPS = 20;
const FPS_MINI = 15;
const LADO_MINI = 28;
const CHAVE_TROCA = 'agenda-pixel:cena-trocada';

export function criarCena({ container, canvas, mini, relogio, chaveDia, cenaForcada, aceleracao = 1, depuracao = {}, fps = FPS, escolha = 'aleatorio' }) {
  const ctx = canvas.getContext('2d');
  const miniCtx = mini.getContext('2d');
  let W = 0;
  let H = 0;
  let mundo = null;
  let mctx = null;
  let tingido = null;
  let tctx = null;
  // quadro montado fora da tela; so' vai para o canvas visivel quando algum pixel muda
  let quadroCanvas = null;
  let bctx = null;
  let anterior = null;

  let template = null;
  let idAtual = null;
  let diaAtual = null;
  // 'aleatorio' (sorteia por dia) ou o id de uma cena, que fica ate a pessoa trocar
  let escolhaAtual = escolha;
  const previas = new Map();
  let transicao = null;
  let compacto = false;
  let alerta = false;
  let tMini = 0;

  const ids = Object.keys(TEMPLATES);

  function deslocamento(dia) {
    try {
      const s = JSON.parse(localStorage.getItem(CHAVE_TROCA) || 'null');
      return s && s.dia === dia ? s.desloc : 0;
    } catch {
      return 0;
    }
  }

  function sortear(dia) {
    if (cenaForcada && TEMPLATES[cenaForcada]) return sortearDia(dia, ids, 0, cenaForcada);
    if (escolhaAtual !== 'aleatorio' && TEMPLATES[escolhaAtual]) return sortearDia(dia, ids, 0, escolhaAtual);
    return sortearDia(dia, ids, deslocamento(dia));
  }

  function montar(dia, comTransicao) {
    const { id, rng } = sortear(dia);
    if (comTransicao && template && W && H) {
      try {
        transicao = { antes: bctx.getImageData(0, 0, W, H), t: 0, dur: 1.4, W, H };
      } catch {
        transicao = null;
      }
    }
    template = TEMPLATES[id].criar({ W: W || 192, H: H || 136, rng, relogio, depuracao });
    template.definirAlerta?.(alerta);
    idAtual = id;
    diaAtual = dia;
  }

  function dimensionar() {
    const r = container.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return false;
    const dpr = window.devicePixelRatio || 1;
    const dw = Math.round(r.width * dpr);
    const dh = Math.round(r.height * dpr);
    const escala = Math.max(1, Math.round(dw / LARGURA_LOGICA));
    const nW = Math.ceil(dw / escala);
    const nH = Math.ceil(dh / escala);
    canvas.style.width = `${(nW * escala) / dpr}px`;
    canvas.style.height = `${(nH * escala) / dpr}px`;
    if (nW === W && nH === H && template) return true;
    W = nW;
    H = nH;
    canvas.width = W;
    canvas.height = H;
    mundo = novoCanvas(W, H);
    mctx = mundo.getContext('2d');
    tingido = novoCanvas(W, H);
    tctx = tingido.getContext('2d');
    quadroCanvas = novoCanvas(W, H);
    bctx = quadroCanvas.getContext('2d', { willReadFrequently: true });
    anterior = null;
    transicao = null;
    montar(diaAtual ?? chaveDia(), false);
    return true;
  }

  function dimensionarMini() {
    const dpr = window.devicePixelRatio || 1;
    const lado = Math.round(56 * dpr);
    const escala = Math.max(1, Math.round(lado / LADO_MINI));
    const n = Math.ceil(lado / escala);
    if (mini.width !== n) {
      mini.width = n;
      mini.height = n;
    }
  }

  function aplicarTransicao(dt) {
    if (transicao.W !== W || transicao.H !== H) {
      transicao = null;
      return;
    }
    transicao.t += dt;
    const p = Math.min(1, transicao.t / transicao.dur);
    const novo = bctx.getImageData(0, 0, W, H);
    const a = transicao.antes.data;
    const n = novo.data;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (limiar(x >> 1, y >> 1) > p) {
          const i = (y * W + x) * 4;
          n[i] = a[i];
          n[i + 1] = a[i + 1];
          n[i + 2] = a[i + 2];
          n[i + 3] = a[i + 3];
        }
      }
    }
    bctx.putImageData(novo, 0, 0);
    if (p >= 1) transicao = null;
  }

  function desenharQuadro(dt) {
    template.atualizar(dt);
    const ctx = bctx;
    ctx.clearRect(0, 0, W, H);
    template.desenharFundo(ctx);
    mctx.clearRect(0, 0, W, H);
    template.desenharMundo(mctx);
    const tinta = template.tinta();
    if (tinta && tinta !== '#ffffff') {
      tctx.globalCompositeOperation = 'copy';
      tctx.drawImage(mundo, 0, 0);
      tctx.globalCompositeOperation = 'multiply';
      tctx.fillStyle = tinta;
      tctx.fillRect(0, 0, W, H);
      tctx.globalCompositeOperation = 'destination-in';
      tctx.drawImage(mundo, 0, 0);
      tctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(tingido, 0, 0);
    } else {
      ctx.drawImage(mundo, 0, 0);
    }
    template.desenharLuzes?.(ctx);
    if (transicao) aplicarTransicao(dt);
    publicar();
  }

  // entre um lance e outro do xadrez quase nada se move: pular o quadro igual poupa o
  // compositor e a GPU de redesenhar a janela a toa
  function publicar() {
    const img = bctx.getImageData(0, 0, W, H);
    const atual = new Uint32Array(img.data.buffer);
    if (anterior && anterior.length === atual.length) {
      let igual = true;
      for (let i = 0; i < atual.length; i++) {
        if (atual[i] !== anterior[i]) {
          igual = false;
          break;
        }
      }
      if (igual) return;
    }
    ctx.putImageData(img, 0, 0);
    anterior = atual;
  }

  let ultimo = 0;
  let ultimaChecagemDia = 0;

  // Um timer acorda no ritmo da cena e pede UM quadro ao navegador. Deixar o
  // requestAnimationFrame girando a 60 Hz e pular quadros mantem o Chromium produzindo
  // quadros o tempo todo, mesmo sem nada para desenhar. Com a janela escondida o rAF nao
  // dispara e o laco para sozinho.
  function agendar() {
    const alvo = compacto ? FPS_MINI : fps;
    const espera = Math.max(0, 1000 / alvo - (performance.now() - ultimo) - 4);
    setTimeout(() => requestAnimationFrame(quadro), espera);
  }

  function quadro(ts) {
    try {
      passo(ts);
    } finally {
      agendar();
    }
  }

  function passo(ts) {
    const alvo = compacto ? FPS_MINI : fps;
    // aceleracao so' existe para testar (--acelerar=8): passos pequenos para a fisica nao pular
    const dtReal = ultimo ? Math.min(0.1, (ts - ultimo) / 1000) : 1 / alvo;
    ultimo = ts;
    if (aceleracao > 1 && template && !compacto && dimensionar()) {
      for (let i = 1; i < aceleracao; i++) template.atualizar(dtReal);
    }
    const dt = dtReal;

    if (ts - ultimaChecagemDia > 5000) {
      ultimaChecagemDia = ts;
      const dia = chaveDia();
      if (template && dia !== diaAtual) montar(dia, !compacto);
    }

    if (compacto) {
      if (!template) montar(chaveDia(), false);
      dimensionarMini();
      tMini += dt;
      template.atualizar(dt);
      miniCtx.clearRect(0, 0, mini.width, mini.height);
      template.desenharMini(miniCtx, mini.width, mini.height, tMini);
      return;
    }
    if (!dimensionar()) return;
    desenharQuadro(dt);
  }

  new ResizeObserver(() => { if (!compacto) dimensionar(); }).observe(container);
  requestAnimationFrame(quadro);

  return {
    templates() {
      return ids.map((id) => ({ id, nome: TEMPLATES[id].nome, descricao: TEMPLATES[id].descricao ?? '' }));
    },
    atual() {
      return idAtual;
    },
    definirEscolha(valor) {
      const nova = valor === 'aleatorio' || TEMPLATES[valor] ? valor : 'aleatorio';
      if (nova === escolhaAtual) return;
      escolhaAtual = nova;
      if (template) montar(chaveDia(), !compacto);
    },
    // instancia de cada cena so' para a mini-animacao do seletor (criada sob demanda)
    previa(id) {
      if (!TEMPLATES[id]) return null;
      if (!previas.has(id)) {
        const { rng } = sortearDia(chaveDia(), ids, 0, id);
        try {
          previas.set(id, TEMPLATES[id].criar({ W: W || 192, H: H || 136, rng, relogio, depuracao }));
        } catch (e) {
          console.error(`previa de ${id}:`, e);
          previas.set(id, null);
        }
      }
      return previas.get(id);
    },
    limparPrevias() {
      previas.clear();
    },
    definirAlerta(ativo) {
      if (ativo === alerta) return;
      alerta = ativo;
      template?.definirAlerta?.(ativo);
    },
    definirCompacto(valor) {
      compacto = valor;
    },
    trocar() {
      const dia = chaveDia();
      const desloc = deslocamento(dia) + 1;
      try {
        localStorage.setItem(CHAVE_TROCA, JSON.stringify({ dia, desloc }));
      } catch { /* sem armazenamento: troca so nesta sessao */ }
      montar(dia, !compacto);
    },
    legenda() {
      return compacto ? null : template?.legenda?.() ?? null;
    },
  };
}
