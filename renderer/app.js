// Painel da agenda: o que esta acontecendo, a proxima reuniao, a contagem abaixo de 1h,
// a timeline de hoje e a pilula do modo compacto. A cena pixel art vem de scene/engine.js.
import { criarCena } from './scene/engine.js';
import { criarSeletor } from './seletor.js';

const api = window.agendaApi;
const params = new URLSearchParams(location.search);

const SEG = 1000;
const MIN = 60 * SEG;
const HORA = 60 * MIN;
const LIMITE_CONTAGEM = HORA;
const LIMITE_ALERTA = 5 * MIN;
const ATENTO = 15 * MIN;
const SEGMENTOS = 24;

const $ = (id) => document.getElementById(id);

// ------------------------------------------------------------------ relogio da cena

const horaForcada = params.has('hora') ? Number(params.get('hora')) : null;

function relogioCena() {
  const d = new Date();
  if (horaForcada !== null && !Number.isNaN(horaForcada)) {
    const h = Math.floor(horaForcada);
    d.setHours(h, Math.round((horaForcada - h) * 60));
  }
  return d;
}

function chaveData(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const cena = criarCena({
  container: $('cena'),
  canvas: $('tela'),
  mini: $('mini'),
  relogio: relogioCena,
  chaveDia: () => params.get('data') || chaveData(new Date()),
  cenaForcada: params.get('cena'),
  aceleracao: Number(params.get('acelerar')) || 1,
  fps: Number(params.get('fps')) || undefined,
  depuracao: { partida: params.get('partida'), bioma: params.get('bioma') },
  escolha: params.get('escolha') || 'aleatorio',
});

const seletor = criarSeletor({
  cena,
  api,
  raiz: $('seletor'),
  grade: $('seletor-grade'),
  botaoAbrir: $('bt-cenas'),
  botaoFechar: $('seletor-fechar'),
  botaoSortear: $('seletor-sortear'),
});
api.enviarListaCenas(cena.templates().map(({ id, nome }) => ({ id, nome })));
if (params.has('seletor')) setTimeout(() => seletor.abrir(), 300);

// ------------------------------------------------------------------ formatacao

const fmtHora = (d) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

function inicioDia(d) {
  const r = new Date(d);
  r.setHours(0, 0, 0, 0);
  return r;
}

function fmtDuracao(ms) {
  const min = Math.max(1, Math.ceil(ms / MIN));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}

function fmtContagem(ms) {
  const s = Math.max(0, Math.ceil(ms / SEG));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function rotuloDia(d, agora) {
  const dias = Math.round((inicioDia(d) - inicioDia(agora)) / (24 * HORA));
  if (dias <= 0) return 'hoje';
  if (dias === 1) return 'amanhã';
  const dm = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  if (dias < 7) return `${d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')} ${dm}`;
  return dm;
}

function fmtData(d) {
  const sem = d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
  const dia = d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '').replace(' de ', ' ');
  return `${sem}, ${dia}`;
}

function intervalo(e) {
  const local = e.local ? ` · ${e.local}` : '';
  return `${fmtHora(e.inicio)} – ${fmtHora(e.fim)}${local}`;
}

function urgencia(ms) {
  if (ms <= LIMITE_ALERTA) return 'quente';
  if (ms <= ATENTO) return 'atento';
  return 'calmo';
}

// ------------------------------------------------------------------ pecas de DOM

// escreve so' quando muda: reescrever o mesmo texto ainda custa layout e pintura a cada segundo
function texto(alvo, valor) {
  if (alvo.textContent !== valor) alvo.textContent = valor;
}

function classe(alvo, valor) {
  if (alvo.className !== valor) alvo.className = valor;
}

// troca o conteudo (texto + <b>) so' quando a chave muda
function conteudo(alvo, chave, ...partes) {
  if (alvo.dataset.chave === chave) return;
  alvo.dataset.chave = chave;
  alvo.replaceChildren(...partes);
}

function el(tag, classe, texto) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

class Rolo {
  // digitos que rolam quando mudam
  constructor(alvo) {
    this.alvo = alvo;
    this.slots = [];
  }

  definir(texto) {
    while (this.slots.length < texto.length) {
      const s = el('span', 'slot');
      this.alvo.appendChild(s);
      this.slots.push({ el: s, ch: null });
    }
    while (this.slots.length > texto.length) this.slots.pop().el.remove();
    [...texto].forEach((ch, i) => {
      const slot = this.slots[i];
      if (slot.ch === ch) return;
      slot.el.classList.toggle('sep', ch === ':');
      const novo = el('span', 'dig', ch);
      if (slot.ch !== null) {
        const velho = slot.el.lastElementChild;
        if (velho) {
          velho.classList.add('sai');
          setTimeout(() => velho.remove(), 350);
        }
        novo.classList.add('entra');
      }
      slot.el.appendChild(novo);
      slot.ch = ch;
    });
  }
}

function criarBarra(tipo) {
  const b = el('div', `barra ${tipo}`);
  for (let i = 0; i < SEGMENTOS; i++) b.appendChild(el('i'));
  return b;
}

function definirBarra(barra, fracao) {
  const n = Math.round(Math.max(0, Math.min(1, fracao)) * SEGMENTOS);
  [...barra.children].forEach((s, i) => s.classList.toggle('on', i < n));
}

// ------------------------------------------------------------------ estado

let pacote = null;
let eventos = null;
const alertados = new Set();

// Reunioes que a pessoa marcou como encerradas antes da hora. Fica so' aqui no widget (nada
// muda no Outlook): a reuniao passa a terminar no minuto do clique e o widget ja' mostra a
// proxima. Guardado por 3 dias, so' para sobreviver a um reinicio do app.
const CHAVE_ENCERRADAS = 'agenda-pixel:encerradas';
const GUARDA_ENCERRADAS = 3 * 24 * HORA;
let encerradas = carregarEncerradas();

function carregarEncerradas() {
  try {
    const mapa = JSON.parse(localStorage.getItem(CHAVE_ENCERRADAS) || '{}');
    const limite = Date.now() - GUARDA_ENCERRADAS;
    for (const [chave, quando] of Object.entries(mapa)) {
      if (!(new Date(quando).getTime() > limite)) delete mapa[chave];
    }
    return mapa;
  } catch {
    return {};
  }
}

function salvarEncerradas() {
  try {
    localStorage.setItem(CHAVE_ENCERRADAS, JSON.stringify(encerradas));
  } catch { /* sem armazenamento: vale so' ate fechar o app */ }
}

function normalizar(lista) {
  return (lista || [])
    .map((e) => {
      const chave = `${e.titulo}|${e.inicio}`;
      const inicio = new Date(e.inicio);
      let fim = new Date(e.fim);
      const encerradaEm = encerradas[chave] ? new Date(encerradas[chave]) : null;
      if (encerradaEm && encerradaEm < fim) fim = new Date(Math.max(encerradaEm, inicio));
      return {
        titulo: String(e.titulo || '(sem título)').trim() || '(sem título)',
        inicio,
        fim,
        local: String(e.local || '').trim(),
        diaInteiro: Boolean(e.diaInteiro),
        tentativa: e.ocupado === 1,
        encerrada: Boolean(encerradaEm),
        chave,
      };
    })
    .filter((e) => !Number.isNaN(e.inicio.getTime()) && !Number.isNaN(e.fim.getTime()))
    .sort((a, b) => a.inicio - b.inicio);
}

function situacao(agora) {
  const hoje0 = inicioDia(agora);
  const amanha0 = new Date(hoje0.getTime() + 24 * HORA);
  const comHora = eventos.filter((e) => !e.diaInteiro);
  return {
    doDia: comHora.filter((e) => e.inicio < amanha0 && e.fim > hoje0),
    diaInteiro: eventos.filter((e) => e.diaInteiro && e.inicio < amanha0 && e.fim > hoje0),
    atuais: comHora.filter((e) => e.inicio <= agora && agora < e.fim),
    proxima: comHora.find((e) => e.inicio > agora) ?? null,
    amanha0,
  };
}

// ------------------------------------------------------------------ destaque

let chaveDestaque = '';
let ref = {};

function modoDestaque(s, agora) {
  if (s.atuais.length) return 'agora';
  if (s.proxima && s.proxima.inicio - agora <= LIMITE_CONTAGEM) return 'perto';
  if (s.proxima && s.proxima.inicio < s.amanha0) return 'hoje';
  return 'livre';
}

function montarDestaque(modo, s, agora) {
  const alvo = $('destaque');
  alvo.replaceChildren();
  ref = { modo };

  if (modo === 'agora') {
    ref.atuais = s.atuais.slice(0, 2).map((e) => {
      const card = el('div', 'card agora');
      const rotulo = el('div', 'rotulo');
      rotulo.append(el('span', 'ao-vivo'), 'AGORA');
      if (e.tentativa) rotulo.append(el('span', 'tentativa-tag', 'TALVEZ'));
      const botaoFim = el('button', 'bt-encerrar', 'já acabou');
      botaoFim.title = 'Marcar como encerrada aqui no widget (o Outlook não muda) e mostrar a próxima';
      botaoFim.addEventListener('click', () => encerrar(e));
      rotulo.append(botaoFim);
      const barra = criarBarra('hp');
      const resta = el('div', 'resta');
      const restaTxt = el('span');
      resta.append(restaTxt, el('span', '', `até ${fmtHora(e.fim)}`));
      card.append(rotulo, el('div', 'titulo', e.titulo), el('div', 'sub', intervalo(e)), barra, resta);
      alvo.appendChild(card);
      return { e, card, barra, restaTxt };
    });
    const p = s.proxima;
    if (p && p.inicio - agora <= LIMITE_CONTAGEM) {
      ref.depois = el('div', 'depois');
      ref.depoisConta = el('b');
      ref.depois.append(el('span', '', `depois · ${fmtHora(p.inicio)} ${p.titulo}`), ref.depoisConta);
      ref.atuais.at(-1).card.appendChild(ref.depois);
    }
    ref.card = ref.atuais[0].card;
    return;
  }

  const card = el('div', `card ${modo}`);
  ref.card = card;

  if (modo === 'perto') {
    const p = s.proxima;
    const rotulo = el('div', 'rotulo', 'PRÓXIMA EM');
    if (p.tentativa) rotulo.append(el('span', 'tentativa-tag', 'TALVEZ'));
    const linha = el('div', 'linha-conta');
    const contagem = el('div', 'contagem');
    const quando = el('div', 'quando');
    quando.append('às', el('b', '', fmtHora(p.inicio)));
    linha.append(contagem, quando);
    ref.rolo = new Rolo(contagem);
    ref.barra = criarBarra('xp');
    card.append(rotulo, linha, el('div', 'titulo', p.titulo), el('div', 'sub', intervalo(p)), ref.barra);
  } else if (modo === 'hoje') {
    const p = s.proxima;
    const rotulo = el('div', 'rotulo', 'PRÓXIMA');
    if (p.tentativa) rotulo.append(el('span', 'tentativa-tag', 'TALVEZ'));
    ref.sub = el('div', 'sub');
    card.append(rotulo, el('div', 'titulo grande', p.titulo), ref.sub);
  } else {
    const teveReuniao = s.doDia.length > 0;
    const titulo = el('div', 'livre-titulo', teveReuniao ? 'Fim das reuniões de hoje!' : 'Dia livre! ');
    const brilhos = el('span');
    for (let i = 0; i < 3; i++) brilhos.append(el('span', 'brilho', '✦'));
    titulo.append(' ', brilhos);
    const sub = el('div', 'sub');
    const p = s.proxima;
    if (p) {
      sub.append('Próxima: ', el('b', '', `${rotuloDia(p.inicio, agora)} · ${fmtHora(p.inicio)}`), ` — ${p.titulo}`);
    } else {
      sub.textContent = 'Nada marcado nas próximas duas semanas.';
    }
    card.append(el('div', 'rotulo', 'HOJE'), titulo, sub);
  }
  alvo.appendChild(card);
}

function atualizarDestaque(s, agora) {
  if (ref.modo === 'agora') {
    for (const a of ref.atuais) {
      const total = a.e.fim - a.e.inicio;
      const resta = a.e.fim - agora;
      const frac = total > 0 ? resta / total : 0;
      definirBarra(a.barra, frac);
      a.barra.classList.toggle('meio', frac <= 0.5 && frac > 0.2);
      a.barra.classList.toggle('fim', frac <= 0.2);
      const dur = fmtDuracao(resta);
      conteudo(a.restaTxt, dur, 'termina em ', el('b', '', dur));
    }
    if (ref.depois && s.proxima) {
      const ms = s.proxima.inicio - agora;
      texto(ref.depoisConta, fmtContagem(ms));
      ref.depois.classList.toggle('atento', ms <= ATENTO);
    }
  } else if (ref.modo === 'perto') {
    const ms = s.proxima.inicio - agora;
    ref.rolo.definir(fmtContagem(ms));
    definirBarra(ref.barra, 1 - ms / LIMITE_CONTAGEM);
    ref.card.classList.remove('calmo', 'atento', 'quente');
    ref.card.classList.add(urgencia(ms));
  } else if (ref.modo === 'hoje') {
    const p = s.proxima;
    const local = p.local ? ` · ${p.local}` : '';
    const resto = ` · daqui ${fmtDuracao(p.inicio - agora)}${local}`;
    conteudo(ref.sub, resto, el('b', '', `às ${fmtHora(p.inicio)}`), resto);
  }
}

function renderDestaque(s, agora) {
  const modo = modoDestaque(s, agora);
  const p = s.proxima;
  const chave = [modo, s.atuais.map((e) => e.chave).join(','), p?.chave ?? '',
    modo === 'agora' && p ? p.inicio - agora <= LIMITE_CONTAGEM : '', s.doDia.length, rotuloDia(p?.inicio ?? agora, agora)].join('|');
  if (chave !== chaveDestaque) {
    chaveDestaque = chave;
    montarDestaque(modo, s, agora);
  }
  atualizarDestaque(s, agora);
}

function renderSemDados() {
  const chave = `sem|${pacote?.erro ?? ''}`;
  if (chave === chaveDestaque) return;
  chaveDestaque = chave;
  const card = el('div', 'card');
  if (pacote?.erro) {
    card.append(el('div', 'rotulo', 'OUTLOOK'), el('div', 'titulo', 'O Outlook não respondeu'),
      el('div', 'sub quebra', 'Tentando de novo em instantes. O Outlook clássico precisa estar instalado e com perfil.'));
  } else {
    const titulo = el('div', 'titulo', 'Abrindo a sua agenda');
    card.append(el('div', 'rotulo', 'OUTLOOK'), titulo,
      el('div', 'sub quebra', 'Na primeira vez o Outlook pode levar uns minutos para sincronizar.'));
    ref = { card, carregando: titulo };
    $('destaque').replaceChildren(card);
    $('timeline').replaceChildren();
    $('proximos').replaceChildren();
    chaveProximos = null;
    $('resumo').textContent = '';
    return;
  }
  ref = { card };
  $('destaque').replaceChildren(card);
  $('timeline').replaceChildren();
  $('proximos').replaceChildren();
  chaveProximos = null;
  $('resumo').textContent = '';
}

// ------------------------------------------------------------------ timeline

let chaveTimeline = null; // null: lista ainda nao montada (a de um dia vazio tem chave '')
let itens = new Map();
let linhaAgora = null;

function renderTimeline(s, agora) {
  const lista = $('timeline');
  const chave = s.doDia.map((e) => e.chave).join(',');
  if (chave !== chaveTimeline) {
    const primeiraVez = chaveTimeline === null;
    chaveTimeline = chave;
    itens = new Map();
    lista.replaceChildren();
    if (!s.doDia.length) {
      const vazio = el('li', 'vazio', 'Nenhuma reunião hoje. ');
      const ir = el('button', 'link', 'ver os próximos dias →');
      ir.addEventListener('click', () => escolherAba('proximos'));
      vazio.append(ir);
      lista.appendChild(vazio);
    }
    s.doDia.forEach((e, i) => {
      const li = el('li', 'item');
      if (!primeiraVez || i < 12) {
        li.classList.add('anima');
        li.style.animationDelay = `${i * 60}ms`;
      }
      li.classList.toggle('tentativa', e.tentativa);
      const d = el('span', 'd');
      li.append(el('span', 'h', fmtHora(e.inicio)), el('span', 'marca'), el('span', 't', e.titulo), d);
      li.title = `${e.titulo}\n${intervalo(e)}`;
      li.addEventListener('click', () => {
        const item = itens.get(e.chave);
        if (item?.e.encerrada) reabrir(item.e);
      });
      lista.appendChild(li);
      itens.set(e.chave, { e, li, d });
    });
    linhaAgora = el('li', 'agora-linha');
    linhaAgora.appendChild(el('span'));
  }

  // os eventos sao recriados a cada leitura e a cada "ja acabou": atualiza as referencias
  for (const e of s.doDia) {
    const item = itens.get(e.chave);
    if (item) item.e = e;
  }

  let primeiraFutura = null;
  for (const { e, li, d } of itens.values()) {
    const passada = e.fim <= agora;
    const atual = e.inicio <= agora && agora < e.fim;
    li.classList.toggle('passada', passada);
    if (li.classList.contains('encerrada') !== e.encerrada) {
      li.classList.toggle('encerrada', e.encerrada);
      li.title = e.encerrada
        ? `${e.titulo}\nencerrada aqui no widget às ${fmtHora(e.fim)} · clique para reabrir`
        : `${e.titulo}\n${intervalo(e)}`;
    }
    li.classList.toggle('atual', atual);
    li.classList.toggle('futura', !passada && !atual);
    if (atual) {
      // em passos de 1%: a barra anda sem repintar a cada segundo
      const p = `${Math.floor(((agora - e.inicio) / (e.fim - e.inicio)) * 100)}%`;
      if (li.style.getPropertyValue('--p') !== p) li.style.setProperty('--p', p);
      texto(d, 'agora');
    } else {
      if (li.style.getPropertyValue('--p')) li.style.removeProperty('--p');
      texto(d, e.encerrada && passada ? 'encerrada ↺' : passada ? '' : `em ${fmtDuracao(e.inicio - agora)}`);
    }
    if (!passada && !atual && !primeiraFutura) primeiraFutura = li;
  }

  if (itens.size) {
    texto(linhaAgora.firstChild, `agora · ${fmtHora(agora)}`);
    if (primeiraFutura) {
      if (linhaAgora.nextSibling !== primeiraFutura) lista.insertBefore(linhaAgora, primeiraFutura);
    } else if (lista.lastChild !== linhaAgora) {
      lista.appendChild(linhaAgora);
    }
    manterAgoraVisivel(lista);
  }

  const restam = s.doDia.filter((e) => e.fim > agora).length;
  texto($('resumo'), s.doDia.length
    ? (restam ? `${restam} de ${s.doDia.length} pela frente` : `${s.doDia.length} concluída${s.doDia.length > 1 ? 's' : ''}`)
    : '');
}

// rola a lista para o "agora" (com a reuniao atual, se houver) ficar a vista; respeita um
// minuto de rolagem manual antes de voltar a mexer
let rolagemManualEm = 0;
$('timeline').addEventListener('wheel', () => { rolagemManualEm = Date.now(); }, { passive: true });

function manterAgoraVisivel(lista) {
  if (Date.now() - rolagemManualEm < MIN || lista.scrollHeight <= lista.clientHeight) return;
  const atual = lista.querySelector('.item.atual');
  const alvo = atual ?? linhaAgora;
  const topo = alvo.offsetTop - lista.offsetTop - 28;
  const fundo = linhaAgora.offsetTop - lista.offsetTop + 40;
  if (topo < lista.scrollTop || fundo > lista.scrollTop + lista.clientHeight) {
    lista.scrollTop = Math.max(0, topo);
  }
}

// ------------------------------------------------------------------ proximos dias

// A aba "proximos dias" lista tudo o que vem pela frente, agrupado por dia, ate' o fim da
// janela que o leitor do Outlook traz (hoje + 14 dias). Dia util sem nada aparece como
// "livre"; fim de semana vazio fica de fora. A aba escolhida e' lembrada.
const DIAS_PROXIMOS = 14;
const CHAVE_ABA = 'agenda-pixel:aba';
let aba = params.has('proximos') ? 'proximos' : lerAba();
let chaveProximos = null;

function lerAba() {
  try {
    return localStorage.getItem(CHAVE_ABA) === 'proximos' ? 'proximos' : 'hoje';
  } catch {
    return 'hoje';
  }
}

function aplicarAba() {
  $('aba-hoje').setAttribute('aria-selected', String(aba === 'hoje'));
  $('aba-proximos').setAttribute('aria-selected', String(aba === 'proximos'));
  $('timeline').hidden = aba !== 'hoje';
  $('proximos').hidden = aba !== 'proximos';
  // a lista que aparece e' remontada (com a entrada animada e a rolagem no comeco)
  chaveTimeline = null;
  chaveProximos = null;
}

function escolherAba(valor) {
  if (aba === valor) return;
  aba = valor;
  try {
    localStorage.setItem(CHAVE_ABA, valor);
  } catch { /* sem armazenamento: vale ate' fechar o app */ }
  aplicarAba();
  if (eventos) atualizarTela();
}

function rotuloDiaLongo(d0, i) {
  const sem = d0.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
  const dm = d0.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  if (i === 0) return `hoje · ${sem} ${dm}`;
  if (i === 1) return `amanhã · ${sem} ${dm}`;
  return `${sem} ${dm}`;
}

function diasPelaFrente(agora) {
  const hoje0 = inicioDia(agora);
  const dias = [];
  for (let i = 0; i < DIAS_PROXIMOS; i++) {
    const d0 = new Date(hoje0);
    d0.setDate(d0.getDate() + i);
    const d1 = new Date(d0);
    d1.setDate(d1.getDate() + 1);
    // hoje: so' o que ainda nao acabou; os outros dias: o que comeca neles
    const comHora = eventos.filter((e) => !e.diaInteiro && e.inicio < d1
      && (i === 0 ? e.fim > agora : e.inicio >= d0));
    const inteiros = eventos.filter((e) => e.diaInteiro && e.inicio < d1 && e.fim > d0);
    // hoje sem mais nada fica de fora: o cartao de cima ja' diz
    if (i === 0 && !comHora.length) continue;
    const fimDeSemana = d0.getDay() === 0 || d0.getDay() === 6;
    if (fimDeSemana && !comHora.length && !inteiros.length) continue;
    dias.push({ d0, i, comHora, inteiros });
  }
  return dias;
}

function plural(n, um, varios) {
  return `${n} ${n === 1 ? um : varios}`;
}

function renderProximos(s, agora) {
  const lista = $('proximos');
  let dias = diasPelaFrente(agora);
  // agenda vazia nas duas semanas: uma frase, nao uma coluna de "livre"
  if (dias.every((d) => !d.comHora.length && !d.inteiros.length)) dias = [];
  const atuais = new Set(s.atuais.map((e) => e.chave));
  const chave = `${chaveData(agora)}#` + dias.map((d) => `${d.i}:${d.inteiros.map((e) => e.chave).join(',')}:`
    + d.comHora.map((e) => `${e.chave}${atuais.has(e.chave) ? '*' : ''}`).join(',')).join('|');

  if (chave !== chaveProximos) {
    const trocouDeAba = chaveProximos === null;
    chaveProximos = chave;
    const partes = [];
    for (const dia of dias) {
      const n = dia.comHora.length;
      const livre = !n && !dia.inteiros.length;
      const cabeca = el('li', `dia-cabeca${livre ? ' livre' : ''}${dia.i <= 1 ? ' perto' : ''}`);
      cabeca.append(el('span', '', rotuloDiaLongo(dia.d0, dia.i)),
        el('span', 'n', n ? plural(n, 'reunião', 'reuniões') : livre ? 'livre' : ''));
      partes.push(cabeca);
      for (const e of dia.inteiros) partes.push(el('li', 'faixa', `o dia todo · ${e.titulo}`));
      for (const e of dia.comHora) {
        const atual = atuais.has(e.chave);
        const li = el('li', `item ${atual ? 'atual' : 'futura'}${e.tentativa ? ' tentativa' : ''}`);
        li.append(el('span', 'h', fmtHora(e.inicio)), el('span', 'marca'), el('span', 't', e.titulo),
          el('span', 'd', atual ? 'agora' : fmtDuracao(e.fim - e.inicio)));
        li.title = `${e.titulo}\n${rotuloDiaLongo(dia.d0, dia.i)} · ${intervalo(e)}${e.tentativa ? '\ntalvez' : ''}`;
        partes.push(li);
      }
    }
    if (!dias.length) partes.push(el('li', 'vazio', 'Nada marcado nas próximas duas semanas.'));
    partes.forEach((p, i) => {
      p.classList.add('anima');
      p.style.animationDelay = `${Math.min(i, 14) * 40}ms`;
    });
    lista.replaceChildren(...partes);
    if (trocouDeAba) lista.scrollTop = 0;
  }

  const total = dias.reduce((soma, d) => soma + d.comHora.length, 0);
  texto($('resumo'), total ? `${plural(total, 'reunião', 'reuniões')} em 2 semanas` : '');
}

function renderFaixas(s) {
  const alvo = $('faixas');
  const chave = s.diaInteiro.map((e) => e.chave).join(',');
  if (alvo.dataset.chave === chave) return;
  alvo.dataset.chave = chave;
  alvo.replaceChildren(...s.diaInteiro.map((e) => el('span', 'faixa', `o dia todo · ${e.titulo}`)));
}

// ------------------------------------------------------------------ pilula

// com o mouse em cima da pilula, ela mostra o evento seguinte ao que esta exibindo
let pilulaHover = params.has('hover');
if (pilulaHover) document.getElementById('pilula').classList.add('hover');

function seguinteA(evento) {
  if (!evento) return null;
  const lista = eventos.filter((e) => !e.diaInteiro);
  const i = lista.indexOf(evento);
  return i >= 0 ? lista[i + 1] ?? null : null;
}

function quandoCurto(e, agora) {
  const dia = rotuloDia(e.inicio, agora);
  return dia === 'hoje' ? `às ${fmtHora(e.inicio)}` : `${dia} · ${fmtHora(e.inicio)}`;
}

function renderPilula(s, agora) {
  const p = s.proxima;
  const a = s.atuais[0];
  let t;
  let sub;
  let conta = '';
  let extra = '';
  let mostrado = null;
  // no "Dia livre" a pilula exibe o dia, e a proxima reuniao so' como legenda: com o mouse em
  // cima, ela mesma vai para o destaque (pular para a seguinte esconderia a que vem primeiro)
  let destacarNoHover = false;
  if (p && p.inicio - agora <= LIMITE_CONTAGEM) {
    const ms = p.inicio - agora;
    mostrado = p;
    t = p.titulo;
    sub = `às ${fmtHora(p.inicio)}${a ? ` · agora: ${a.titulo}` : p.local ? ` · ${p.local}` : ''}`;
    conta = fmtContagem(ms);
    extra = urgencia(ms);
  } else if (a) {
    mostrado = a;
    t = a.titulo;
    sub = `termina em ${fmtDuracao(a.fim - agora)}`;
    conta = 'AGORA';
    extra = 'agora';
  } else if (p && p.inicio < s.amanha0) {
    mostrado = p;
    t = p.titulo;
    sub = `às ${fmtHora(p.inicio)}${p.local ? ` · ${p.local}` : ''}`;
    conta = fmtDuracao(p.inicio - agora);
  } else {
    t = s.doDia.length ? 'Fim das reuniões de hoje!' : 'Dia livre!';
    sub = p ? `${rotuloDia(p.inicio, agora)} · ${fmtHora(p.inicio)} — ${p.titulo}` : 'nada nas próximas semanas';
    mostrado = p;
    destacarNoHover = true;
  }
  $('pilula').classList.toggle('mostrando-depois', pilulaHover && Boolean(mostrado));
  if (pilulaHover && mostrado && destacarNoHover) {
    t = mostrado.titulo;
    sub = `próxima · ${quandoCurto(mostrado, agora)}–${fmtHora(mostrado.fim)}${mostrado.local ? ` · ${mostrado.local}` : ''}`;
  } else if (pilulaHover && mostrado) {
    // a contagem continua a do evento atual; so' o texto troca
    const depois = seguinteA(mostrado);
    t = depois ? depois.titulo : 'Nada marcado depois';
    sub = depois ? `depois · ${quandoCurto(depois, agora)}${depois.local ? ` · ${depois.local}` : ''}` : 'depois · agenda livre';
  }
  const botaoFim = $('p-encerrar');
  if (botaoFim.hidden !== !a) botaoFim.hidden = !a;
  if (a) botaoFim.title = `"${a.titulo}" já acabou (só aqui no widget)`;
  texto($('p-titulo'), t);
  texto($('p-sub'), sub);
  texto($('p-conta'), conta);
  classe($('p-conta'), `pilula-conta ${extra}`.trim());
}

function renderPilulaSemDados() {
  texto($('p-titulo'), pacote?.erro ? 'Outlook sem resposta' : 'Abrindo a agenda…');
  texto($('p-sub'), pacote?.erro ? 'tentando de novo' : 'sincronizando');
  texto($('p-conta'), '');
}

// ------------------------------------------------------------------ alerta de 5 min

// 5 min antes: a cena faz o aceno dela e o app pede atencao na barra de tarefas (icone
// destacado com selo vermelho), uma vez por reuniao; o selo sai quando a reuniao comeca
let alertaAtivo = false;

function verificarAlerta(s, agora) {
  const p = s.proxima;
  const ativo = Boolean(p) && p.inicio - agora <= LIMITE_ALERTA;
  cena.definirAlerta(ativo);
  if (ativo && !alertados.has(p.chave)) {
    alertados.add(p.chave);
    api.alerta5min();
  }
  if (alertaAtivo && !ativo) api.alertaFim();
  alertaAtivo = ativo;
}

// ------------------------------------------------------------------ rodape, relogio, legenda

function renderRodape() {
  let tipo = '';
  let t;
  if (pacote?.demo) {
    tipo = 'demo';
    t = 'modo demonstração';
  } else if (!pacote || (!pacote.eventos && !pacote.erro)) {
    t = 'conectando ao Outlook…';
  } else if (pacote.erro && pacote.eventos) {
    tipo = 'aviso';
    t = `Outlook sem resposta · dado das ${fmtHora(new Date(pacote.atualizadoEm))}`;
  } else if (pacote.erro) {
    tipo = 'erro';
    t = 'Outlook sem resposta';
  } else {
    t = `Outlook · atualizado às ${fmtHora(new Date(pacote.atualizadoEm))}`;
  }
  classe($('status'), `status ${tipo}`.trim());
  texto($('status'), t);
}

function renderRelogio(agora) {
  texto($('data'), fmtData(agora));
  const [h, m] = fmtHora(agora).split(':');
  const hora = $('hora');
  if (hora.dataset.v !== `${h}${m}`) {
    hora.dataset.v = `${h}${m}`;
    hora.replaceChildren(h, el('i', '', ':'), m);
  }
}

function renderLegenda() {
  const l = cena.legenda();
  const caixa = $('legenda');
  if (caixa.hidden !== !l) caixa.hidden = !l;
  if (!l) return;
  texto($('legenda-titulo'), l.titulo);
  texto($('legenda-lance'), l.lance ?? '');
}

// piscadas e brilhos andam uma vez por segundo (ver .pisca e [data-brilho] no CSS)
function marcarSegundo(agora) {
  const seg = agora.getSeconds();
  document.body.classList.toggle('pisca', seg % 2 === 1);
  document.body.dataset.brilho = String(seg % 3);
  if (ref.carregando) texto(ref.carregando, `Abrindo a sua agenda${'.'.repeat(seg % 4)}`);
}

// ------------------------------------------------------------------ laco principal

function atualizarTela() {
  const agora = new Date();
  marcarSegundo(agora);
  renderRelogio(agora);
  if (eventos) {
    const s = situacao(agora);
    renderFaixas(s);
    renderDestaque(s, agora);
    if (aba === 'proximos') renderProximos(s, agora);
    else renderTimeline(s, agora);
    renderPilula(s, agora);
    verificarAlerta(s, agora);
  } else {
    renderSemDados();
    renderPilulaSemDados();
  }
  renderRodape();
  renderLegenda();
}

function tique() {
  atualizarTela();
  setTimeout(tique, SEG - (Date.now() % SEG) + 5);
}

function receber(dados) {
  pacote = dados;
  if (dados?.eventos) {
    eventos = normalizar(dados.eventos);
    chaveDestaque = '';
  }
}

function recalcular() {
  if (!pacote?.eventos) return;
  eventos = normalizar(pacote.eventos);
  chaveDestaque = '';
  atualizarTela();
}

let timerDesfazer = null;

function mostrarDesfazer(evento) {
  const aviso = $('desfazer');
  $('desfazer-texto').textContent = `Encerrada: ${evento.titulo}`;
  aviso.hidden = false;
  aviso.dataset.chave = evento.chave;
  clearTimeout(timerDesfazer);
  timerDesfazer = setTimeout(() => { aviso.hidden = true; }, 10_000);
}

function encerrar(evento) {
  encerradas[evento.chave] = new Date().toISOString();
  salvarEncerradas();
  recalcular();
  mostrarDesfazer(evento);
}

function reabrir(evento) {
  delete encerradas[evento.chave];
  salvarEncerradas();
  recalcular();
  $('desfazer').hidden = true;
}

function aplicarJanela(estado) {
  document.body.classList.toggle('compacto', Boolean(estado.compacto));
  $('app').classList.toggle('compacto', Boolean(estado.compacto));
  for (const id of ['bt-fixar', 'p-fixar']) $(id).setAttribute('aria-pressed', String(Boolean(estado.fixado)));
  cena.definirCompacto(Boolean(estado.compacto));
  if (estado.compacto) seletor.fechar();
  if (estado.cena) {
    cena.definirEscolha(estado.cena);
    seletor.definirEscolha(estado.cena);
  }
}

$('bt-fixar').addEventListener('click', () => api.alternarFixar());
$('p-fixar').addEventListener('click', () => api.alternarFixar());
$('bt-compacto').addEventListener('click', () => api.alternarCompacto());
$('p-expandir').addEventListener('click', () => api.alternarCompacto());
$('pilula').addEventListener('dblclick', () => api.alternarCompacto());
$('bt-minimizar').addEventListener('click', () => api.minimizar());
$('bt-fechar').addEventListener('click', () => api.esconder());
$('bt-atualizar').addEventListener('click', () => api.atualizar());
$('aba-hoje').addEventListener('click', () => escolherAba('hoje'));
$('aba-proximos').addEventListener('click', () => escolherAba('proximos'));
aplicarAba();
$('p-encerrar').addEventListener('click', () => {
  const a = eventos && situacao(new Date()).atuais[0];
  if (a) encerrar(a);
});
$('desfazer-botao').addEventListener('click', () => {
  const chave = $('desfazer').dataset.chave;
  const evento = eventos?.find((e) => e.chave === chave);
  if (evento) reabrir(evento);
});

api.aoReceberAgenda(receber);
// --encerrar (teste): faz o clique em "ja acabou" na reuniao em andamento assim que a agenda chega
if (params.has('encerrar')) {
  const teste = setInterval(() => {
    const a = eventos && situacao(new Date()).atuais[0];
    if (!a) return;
    clearInterval(teste);
    encerrar(a);
  }, 300);
}
api.aoMudarJanela(aplicarJanela);
api.aoTrocarCena(() => cena.trocar());
api.aoHoverPilula((dentro) => {
  pilulaHover = dentro;
  $('pilula').classList.toggle('hover', dentro);
  if (eventos) atualizarTela();
});
api.ultimaAgenda().then((d) => { if (d && (d.eventos || d.erro)) receber(d); });
api.estadoJanela().then(aplicarJanela);
tique();
