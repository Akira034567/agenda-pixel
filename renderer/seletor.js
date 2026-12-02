// Seletor de cena: grade com a mini-animacao ao vivo de cada cena, mais a opcao "Aleatoria"
// (sorteia por dia). A escolha vai para o processo principal, que salva e devolve o estado.
const LADO_LOGICO = 28;
const LADO_CSS = 56;
const FPS = 15;
const PREVIAS_POR_QUADRO = 2;

function el(tag, classe, texto) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

function dimensionar(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const lado = Math.round(LADO_CSS * dpr);
  const escala = Math.max(1, Math.round(lado / LADO_LOGICO));
  const n = Math.ceil(lado / escala);
  canvas.width = n;
  canvas.height = n;
}

const PONTOS = [
  [[0, 0]],
  [[-1, -1], [1, 1]],
  [[-1, -1], [0, 0], [1, 1]],
  [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
];

// o cartao "Aleatoria" mostra um dado pixel quicando e trocando de face
function desenharDado(ctx, w, h, t) {
  for (let y = 0; y < h; y++) {
    ctx.fillStyle = y < h / 2 ? '#2a2450' : '#201b3d';
    ctx.fillRect(0, y, w, 1);
  }
  const fase = (t * 1.25) % 1;
  const pulo = Math.round(Math.abs(Math.sin(fase * Math.PI)) * 4);
  const face = PONTOS[Math.floor(t * 1.25) % 6];
  const lado = Math.min(15, w - 10);
  const x0 = Math.round((w - lado) / 2);
  const y0 = Math.round(h - lado - 5 - pulo);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(x0 + 1, h - 4, lado - 2, 1);
  ctx.fillStyle = '#1a1428';
  ctx.fillRect(x0 - 1, y0, lado + 2, lado);
  ctx.fillRect(x0, y0 - 1, lado, lado + 2);
  ctx.fillStyle = '#f4ecdc';
  ctx.fillRect(x0, y0, lado, lado);
  ctx.fillStyle = '#c8bca4';
  ctx.fillRect(x0, y0 + lado - 2, lado, 2);
  ctx.fillStyle = '#e2485e';
  const meio = Math.floor(lado / 2);
  const passo = Math.floor(lado / 4);
  for (const [dx, dy] of face) {
    ctx.fillRect(x0 + meio - 1 + dx * passo, y0 + meio - 1 + dy * passo, 2, 2);
  }
}

export function criarSeletor({ cena, api, raiz, grade, botaoAbrir, botaoFechar, botaoSortear }) {
  let escolha = 'aleatorio';
  let cartoes = [];
  let timer = null;
  let t = 0;
  let ultimo = 0;

  const nomeDe = (id) => cena.templates().find((c) => c.id === id)?.nome ?? '';

  function marcar() {
    for (const c of cartoes) c.botao.classList.toggle('escolhida', c.id === escolha);
    botaoSortear.hidden = escolha !== 'aleatorio';
  }

  function montar() {
    const hoje = escolha === 'aleatorio' ? nomeDe(cena.atual()) : '';
    const itens = [
      { id: 'aleatorio', nome: 'Aleatória', descricao: hoje ? `muda todo dia · hoje: ${hoje}` : 'muda todo dia' },
      ...cena.templates(),
    ];
    cartoes = itens.map((item) => {
      const botao = el('button', 'cartao-cena');
      const canvas = el('canvas');
      dimensionar(canvas);
      const textos = el('div');
      textos.append(el('div', 'cartao-nome', item.nome), el('div', 'cartao-desc', item.descricao));
      botao.append(canvas, textos);
      botao.title = item.id === 'aleatorio' ? 'Uma cena diferente a cada dia' : `Deixar sempre "${item.nome}"`;
      botao.addEventListener('click', () => {
        api.escolherCena(item.id);
        fechar();
      });
      return { id: item.id, botao, canvas, ctx: canvas.getContext('2d'), pronta: false };
    });
    grade.replaceChildren(...cartoes.map((c) => c.botao));
    marcar();
  }

  function quadro() {
    const agora = performance.now();
    const dt = ultimo ? Math.min(0.1, (agora - ultimo) / 1000) : 1 / FPS;
    ultimo = agora;
    t += dt;
    let criadas = 0;
    for (const c of cartoes) {
      const { ctx, canvas } = c;
      if (c.id === 'aleatorio') {
        desenharDado(ctx, canvas.width, canvas.height, t);
        continue;
      }
      // cria as instancias aos poucos, para a grade abrir sem engasgar
      if (!c.pronta) {
        if (criadas >= PREVIAS_POR_QUADRO) continue;
        criadas++;
        c.pronta = true;
      }
      const previa = cena.previa(c.id);
      if (!previa) continue;
      try {
        previa.atualizar(dt);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        previa.desenharMini(ctx, canvas.width, canvas.height, t);
      } catch (e) {
        console.error(`mini de ${c.id}:`, e);
        c.pronta = true;
      }
    }
  }

  function aberto() {
    return !raiz.hidden;
  }

  function abrir() {
    montar();
    raiz.hidden = false;
    botaoAbrir.setAttribute('aria-pressed', 'true');
    ultimo = 0;
    quadro();
    timer = setInterval(quadro, 1000 / FPS);
  }

  function fechar() {
    if (!aberto()) return;
    raiz.hidden = true;
    botaoAbrir.setAttribute('aria-pressed', 'false');
    clearInterval(timer);
    timer = null;
    cartoes = [];
    grade.replaceChildren();
    cena.limparPrevias();
  }

  botaoAbrir.addEventListener('click', () => (aberto() ? fechar() : abrir()));
  botaoFechar.addEventListener('click', fechar);
  botaoSortear.addEventListener('click', () => {
    cena.trocar();
    fechar();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') fechar();
  });

  return {
    definirEscolha(valor) {
      escolha = valor;
      if (aberto()) marcar();
    },
    fechar,
    abrir,
  };
}
