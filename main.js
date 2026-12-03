'use strict';
// Processo principal: janela, fixar por cima, modo compacto, bandeja, iniciar com o Windows,
// leitura do Outlook (filho PowerShell) e o aviso discreto de 5 minutos.

const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, screen, powerMonitor, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { spawn } = require('node:child_process');
const readline = require('node:readline');

const TAMANHO = {
  normal: { width: 384, height: 680 },
  compacto: { width: 400, height: 76 },
};
const MARGEM_TELA = 16;
const INTERVALO_OUTLOOK_S = 60;
const ESPERA_REINICIO_MS = 10_000;
const INTERVALO_HOVER_MS = 150;
const NOME_AUTOSTART = 'AgendaPixel';

const args = lerArgumentos(process.argv.slice(1));
const modoCaptura = typeof args.screenshot === 'string';
const modoTeste = Boolean(args['teste-janela'] || args.isolado);

function lerArgumentos(lista) {
  const r = {};
  for (const a of lista) {
    const m = /^--([\w-]+)(?:=(.*))?$/.exec(a);
    if (m) r[m[1]] = m[2] === undefined ? true : m[2];
  }
  return r;
}

app.setName('Agenda Pixel');
app.setAppUserModelId('com.agendapixel.widget');
if (modoCaptura || modoTeste) {
  // captura e teste nao mexem nas preferencias de quem usa o app
  // --perfil=nome separa capturas que rodam ao mesmo tempo (cada uma com a sua pasta)
  const perfil = typeof args.perfil === 'string' ? `-${args.perfil.replace(/[^\w-]/g, '')}` : '';
  app.setPath('userData', path.join(app.getPath('temp'), `agenda-pixel-captura${perfil}`));
}

let win = null;
let tray = null;
let saindo = false;
let config = null;

// ---------------------------------------------------------------- preferencias

// cena: 'aleatorio' (sorteada por dia) ou o id da cena escolhida, que fica ate trocar
const PADRAO = { fixado: false, compacto: false, posicoes: {}, cena: 'aleatorio' };
const arquivoConfig = () => path.join(app.getPath('userData'), 'settings.json');

function carregarConfig() {
  if (modoCaptura) return { ...PADRAO, posicoes: {} };
  try {
    return { ...PADRAO, ...JSON.parse(fs.readFileSync(arquivoConfig(), 'utf8')) };
  } catch {
    return { ...PADRAO, posicoes: {} };
  }
}

let timerSalvar = null;
function salvarConfig() {
  if (modoCaptura || modoTeste) return;
  clearTimeout(timerSalvar);
  timerSalvar = setTimeout(() => {
    try {
      fs.mkdirSync(path.dirname(arquivoConfig()), { recursive: true });
      fs.writeFileSync(arquivoConfig(), JSON.stringify(config, null, 2));
    } catch (e) {
      console.error('nao salvou settings.json:', e.message);
    }
  }, 300);
}

const modoAtual = () => (config.compacto ? 'compacto' : 'normal');

// ---------------------------------------------------------------- janela

function caminhoIcone() {
  return path.join(__dirname, 'build', 'icone.ico');
}

function posicaoPadrao(tam) {
  const wa = screen.getPrimaryDisplay().workArea;
  return { x: wa.x + wa.width - tam.width - MARGEM_TELA, y: wa.y + MARGEM_TELA };
}

function posicaoVisivel(pos, tam) {
  if (!pos) return null;
  // aceita se pelo menos 64x32 px da janela caem dentro de algum monitor
  const ok = screen.getAllDisplays().some(({ workArea: wa }) => {
    const ix = Math.min(pos.x + tam.width, wa.x + wa.width) - Math.max(pos.x, wa.x);
    const iy = Math.min(pos.y + tam.height, wa.y + wa.height) - Math.max(pos.y, wa.y);
    return ix >= 64 && iy >= 32;
  });
  return ok ? pos : null;
}

function criarJanela() {
  const tam = TAMANHO[modoAtual()];
  const pos = (args.compacto || modoCaptura ? null : posicaoVisivel(config.posicoes[modoAtual()], tam))
    ?? posicaoPadrao(tam);

  win = new BrowserWindow({
    ...tam,
    x: pos.x,
    y: pos.y,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    show: false,
    title: 'Agenda Pixel',
    icon: caminhoIcone(),
    alwaysOnTop: config.fixado,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      backgroundThrottling: !modoCaptura,
      offscreen: modoCaptura,
    },
  });
  if (config.fixado) win.setAlwaysOnTop(true, 'floating');

  const query = {};
  for (const chave of ['demo', 'hora', 'data', 'cena', 'acelerar', 'partida', 'bioma', 'fps', 'seletor', 'hover', 'encerrar', 'proximos']) {
    if (args[chave] !== undefined) query[chave] = String(args[chave]);
  }
  query.escolha = config.cena;
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'), { query });

  if (modoCaptura) {
    prepararCaptura();
  } else {
    win.once('ready-to-show', () => {
      win.show();
      if (args['teste-janela']) testarJanela();
    });
  }

  win.on('moved', () => {
    const [x, y] = win.getPosition();
    config.posicoes[modoAtual()] = { x, y };
    salvarConfig();
  });
  win.on('close', (e) => {
    if (!saindo) {
      e.preventDefault();
      win.hide();
      atualizarMenuBandeja();
    }
  });
  win.on('show', atualizarMenuBandeja);
  win.on('hide', atualizarMenuBandeja);
  win.on('focus', limparAlertaBarra);
  win.webContents.on('did-finish-load', enviarEstado);
  vigiarHoverPilula();
}

// A pilula inteira e' area de arrastar a janela, e ai o Chromium nao recebe eventos de mouse.
// Entao, so' no modo compacto, o processo principal confere onde esta o cursor e avisa a pagina.
let timerHover = null;
let hoverPilula = false;

function vigiarHoverPilula() {
  clearInterval(timerHover);
  timerHover = null;
  const avisar = (dentro) => {
    if (dentro === hoverPilula) return;
    hoverPilula = dentro;
    if (win && !win.isDestroyed()) win.webContents.send('pilula:hover', dentro);
  };
  if (!config.compacto || modoCaptura) {
    avisar(false);
    return;
  }
  timerHover = setInterval(() => {
    if (!win || win.isDestroyed() || !win.isVisible() || win.isMinimized()) return avisar(false);
    const p = screen.getCursorScreenPoint();
    const b = win.getBounds();
    avisar(p.x >= b.x && p.x < b.x + b.width && p.y >= b.y && p.y < b.y + b.height);
  }, INTERVALO_HOVER_MS);
}

// ---------------------------------------------------------------- alerta na barra de tarefas

// bolinha vermelha (16x16, BGRA) para o selo sobre o icone na barra de tarefas
function seloVermelho() {
  const lado = 16;
  const buf = Buffer.alloc(lado * lado * 4);
  for (let y = 0; y < lado; y++) {
    for (let x = 0; x < lado; x++) {
      const d = Math.hypot(x + 0.5 - lado / 2, y + 0.5 - lado / 2);
      const i = (y * lado + x) * 4;
      if (d <= 5.5) buf.set([0x4a, 0x3a, 0xe8, 255], i); // vermelho (B, G, R, A)
      else if (d <= 7) buf.set([255, 255, 255, 255], i); // borda branca
    }
  }
  return nativeImage.createFromBitmap(buf, { width: lado, height: lado });
}

// Reuniao em 5 min: o icone fica destacado na barra de tarefas (o Windows mantem ate a janela
// ser ativada) e ganha um selo vermelho. Sai ao clicar na janela ou quando a reuniao comeca.
function sinalizarAlertaBarra() {
  if (!win || win.isDestroyed() || modoCaptura) return;
  win.setOverlayIcon(seloVermelho(), 'Reunião em 5 minutos');
  win.flashFrame(true);
  if (modoTeste) console.log('alerta na barra de tarefas: selo vermelho + destaque');
}

function limparAlertaBarra() {
  if (!win || win.isDestroyed()) return;
  win.flashFrame(false);
  win.setOverlayIcon(null, '');
}

function prepararCaptura() {
  let ultimoQuadro = null;
  win.webContents.setFrameRate(30);
  win.webContents.on('paint', (_e, _sujo, imagem) => { ultimoQuadro = imagem; });
  win.webContents.on('console-message', (e) => console.log('[renderer]', e.message));
  win.webContents.once('did-finish-load', () => {
    setTimeout(async () => {
      let imagem = await win.webContents.capturePage();
      if (imagem.isEmpty() && ultimoQuadro) imagem = ultimoQuadro;
      fs.writeFileSync(args.screenshot, imagem.toPNG());
      console.log('captura salva em', args.screenshot);
      saindo = true;
      app.quit();
    }, Number(args.espera ?? 2500));
  });
}

// --teste-janela: percorre fixar / compacto / voltar / desafixar numa janela real e registra
async function testarJanela() {
  const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
  const foto = (etapa) => {
    const b = win.getBounds();
    console.log(`${etapa.padEnd(22)} fixado=${win.isAlwaysOnTop()} compacto=${config.compacto} bounds=${b.x},${b.y} ${b.width}x${b.height}`);
  };
  await pausa(1200);
  foto('inicio');
  definirFixado(true); await pausa(400); foto('fixar');
  definirCompacto(true); await pausa(600); foto('compacto');
  definirCompacto(false); await pausa(600); foto('normal de novo');
  definirFixado(false); await pausa(300); foto('desafixar');
  const tela = screen.getPrimaryDisplay();
  console.log(`monitor: ${tela.workArea.width}x${tela.workArea.height} escala=${tela.scaleFactor}`);
  saindo = true;
  app.quit();
}

function estadoJanela() {
  return { fixado: config.fixado, compacto: config.compacto, autostart: autostartLigado(), cena: config.cena };
}

function enviarEstado() {
  if (win && !win.isDestroyed()) win.webContents.send('janela:estado', estadoJanela());
  atualizarMenuBandeja();
}

function definirFixado(valor) {
  config.fixado = valor;
  win.setAlwaysOnTop(valor, 'floating');
  salvarConfig();
  enviarEstado();
}

function definirCompacto(valor) {
  if (valor === config.compacto) return;
  const b = win.getBounds();
  const wa = screen.getDisplayMatching(b).workArea;
  // ancora no canto da tela de que a janela esta mais perto
  const direita = b.x + b.width / 2 > wa.x + wa.width / 2;
  const embaixo = b.y + b.height / 2 > wa.y + wa.height / 2;
  const t = TAMANHO[valor ? 'compacto' : 'normal'];
  const limitar = (v, min, max) => Math.max(min, Math.min(max, v));
  const x = limitar(direita ? b.x + b.width - t.width : b.x, wa.x, wa.x + wa.width - t.width);
  const y = limitar(embaixo ? b.y + b.height - t.height : b.y, wa.y, wa.y + wa.height - t.height);

  config.compacto = valor;
  enviarEstado();
  win.setBounds({ x, y, width: t.width, height: t.height });
  config.posicoes[modoAtual()] = { x, y };
  salvarConfig();
  vigiarHoverPilula();
}

function mostrarJanela() {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function alternarVisivel() {
  if (!win) return;
  if (win.isVisible() && !win.isMinimized()) win.hide();
  else mostrarJanela();
}

// ---------------------------------------------------------------- iniciar com o Windows

function opcoesLogin() {
  return app.isPackaged
    ? { path: process.execPath, args: [], name: NOME_AUTOSTART }
    : { path: process.execPath, args: [app.getAppPath()], name: NOME_AUTOSTART };
}

function autostartLigado() {
  try {
    return app.getLoginItemSettings(opcoesLogin()).openAtLogin;
  } catch {
    return false;
  }
}

function definirAutostart(valor) {
  app.setLoginItemSettings({ openAtLogin: valor, ...opcoesLogin() });
  enviarEstado();
}

// ---------------------------------------------------------------- atalho no Menu Iniciar

// Cria (ou conserta) o atalho "Agenda Pixel" no Menu Iniciar apontando para este .exe, com o
// mesmo AppUserModelId da janela, para o Windows agrupar atalho, janela e barra de tarefas.
function garantirAtalhoMenuIniciar() {
  try {
    const pasta = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs');
    const atalho = path.join(pasta, 'Agenda Pixel.lnk');
    const desejado = {
      target: process.execPath,
      cwd: path.dirname(process.execPath),
      description: 'Agenda do Outlook com cena em pixel art',
      icon: process.execPath,
      iconIndex: 0,
      appUserModelId: 'com.agendapixel.widget',
    };
    let atual = null;
    try {
      atual = fs.existsSync(atalho) ? shell.readShortcutLink(atalho) : null;
    } catch {
      atual = null;
    }
    if (atual && atual.target?.toLowerCase() === desejado.target.toLowerCase()) return;
    shell.writeShortcutLink(atalho, atual ? 'replace' : 'create', desejado);
  } catch (e) {
    console.error('nao criou o atalho do Menu Iniciar:', e.message);
  }
}

// ---------------------------------------------------------------- bandeja

function atualizarMenuBandeja() {
  if (!tray || !config) return;
  const visivel = win && win.isVisible() && !win.isMinimized();
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: visivel ? 'Esconder' : 'Mostrar', click: alternarVisivel },
    { type: 'separator' },
    { label: 'Fixar por cima de tudo', type: 'checkbox', checked: config.fixado, click: (i) => definirFixado(i.checked) },
    { label: 'Modo compacto', type: 'checkbox', checked: config.compacto, click: (i) => definirCompacto(i.checked) },
    { label: 'Cena', submenu: menuCenas() },
    { label: 'Atualizar a agenda agora', click: iniciarLeitura },
    { type: 'separator' },
    { label: 'Iniciar com o Windows', type: 'checkbox', checked: autostartLigado(), click: (i) => definirAutostart(i.checked) },
    { type: 'separator' },
    { label: 'Sair', click: () => { saindo = true; app.quit(); } },
  ]));
}

// lista das cenas, que o renderer manda ao carregar (ele e' quem conhece os templates)
let listaCenas = [];

function menuCenas() {
  const itens = [
    { label: 'Aleatória (muda todo dia)', type: 'radio', checked: config.cena === 'aleatorio', click: () => definirCena('aleatorio') },
  ];
  if (config.cena === 'aleatorio') {
    itens.push({ label: '    Sortear outra para hoje', click: () => win?.webContents.send('cena:trocar') });
  }
  itens.push({ type: 'separator' });
  for (const c of listaCenas) {
    itens.push({ label: c.nome, type: 'radio', checked: config.cena === c.id, click: () => definirCena(c.id) });
  }
  return itens;
}

function definirCena(valor) {
  config.cena = valor;
  salvarConfig();
  enviarEstado();
}

function criarBandeja() {
  tray = new Tray(nativeImage.createFromPath(caminhoIcone()));
  tray.setToolTip('Agenda Pixel');
  tray.on('click', alternarVisivel);
  atualizarMenuBandeja();
}

// ---------------------------------------------------------------- Outlook

let filho = null;
let timerReinicio = null;
let ultimoBom = null;
let ultimoErro = null;

function caminhoScript() {
  // empacotado, o .ps1 fica fora do asar (o PowerShell nao le dentro dele)
  return path.join(__dirname, 'outlook', 'agenda.ps1').replace('app.asar', 'app.asar.unpacked');
}

function pacoteAgenda() {
  return {
    eventos: ultimoBom?.eventos ?? null,
    atualizadoEm: ultimoBom?.atualizadoEm ?? null,
    erro: ultimoErro,
    demo: Boolean(args.demo),
  };
}

function enviarAgenda() {
  if (win && !win.isDestroyed()) win.webContents.send('agenda', pacoteAgenda());
}

function receberLinha(linha) {
  let dados;
  try {
    dados = JSON.parse(linha.replace(/^﻿/, ''));
  } catch {
    return;
  }
  if (dados.ok) {
    const ev = dados.eventos;
    ultimoBom = { eventos: Array.isArray(ev) ? ev : ev ? [ev] : [], atualizadoEm: dados.atualizadoEm };
    ultimoErro = null;
  } else {
    ultimoErro = dados.erro || 'erro desconhecido';
  }
  enviarAgenda();
}

function pararLeitura() {
  clearTimeout(timerReinicio);
  if (filho) {
    const f = filho;
    filho = null;
    f.kill();
  }
}

function iniciarLeitura() {
  if (args.demo) {
    receberLinha(JSON.stringify(agendaDemo(String(args.demo))));
    return;
  }
  pararLeitura();
  const proc = spawn('powershell.exe', [
    '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
    '-File', caminhoScript(), '-Loop', '-Intervalo', String(INTERVALO_OUTLOOK_S),
  ], { windowsHide: true });
  filho = proc;
  readline.createInterface({ input: proc.stdout }).on('line', receberLinha);
  proc.stderr.on('data', (d) => console.error('[outlook]', String(d).trim()));
  proc.on('exit', () => {
    if (filho !== proc) return; // foi parado de proposito
    filho = null;
    if (!saindo) timerReinicio = setTimeout(iniciarLeitura, ESPERA_REINICIO_MS);
  });
}

// ---------------------------------------------------------------- demonstracao

function isoLocal(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  const fuso = -d.getTimezoneOffset();
  const sinal = fuso >= 0 ? '+' : '-';
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
    + `${sinal}${p(Math.floor(Math.abs(fuso) / 60))}:${p(Math.abs(fuso) % 60)}`;
}

function agendaDemo(cenario) {
  const agora = Date.now();
  const MIN = 60_000;
  const hoje0 = new Date(); hoje0.setHours(0, 0, 0, 0);
  const amanha = (h, m) => { const d = new Date(hoje0); d.setDate(d.getDate() + 1); d.setHours(h, m); return d.getTime(); };
  const ev = (iniMs, durMin, titulo, extra = {}) => ({
    titulo, inicio: isoLocal(iniMs), fim: isoLocal(iniMs + durMin * MIN), local: 'Microsoft Teams',
    diaInteiro: false, ocupado: 2, recorrente: false, reuniao: true, ...extra,
  });
  const daqui = (min) => agora + min * MIN;
  const emDias = (n, h = 0, m = 0) => { const d = new Date(hoje0); d.setDate(d.getDate() + n); d.setHours(h, m); return d.getTime(); };
  const todoDia = (n, titulo) => ({ titulo, inicio: isoLocal(emDias(n)), fim: isoLocal(emDias(n + 1)), local: '', diaInteiro: true, ocupado: 0, recorrente: false, reuniao: false });
  const diaInteiro = todoDia(0, 'Fechamento do mês');
  // os dias seguintes, para a aba "proximos dias"
  const semana = [ev(emDias(1, 14, 0), 60, 'Revisão do roadmap'), ev(emDias(2, 10, 0), 30, 'Café com o time'),
    ev(emDias(2, 15, 30), 45, 'Workshop de design', { ocupado: 1 }), todoDia(3, 'Dia de treinamento'),
    ev(emDias(6, 9, 0), 15, 'Atualização semanal'), ev(emDias(8, 11, 0), 60, 'Planejamento trimestral')];
  const cenarios = {
    agora: [diaInteiro, ev(daqui(-120), 30, 'Daily do time'), ev(daqui(-14), 30, 'Revisão das invoices do trimestre'),
      ev(daqui(5.2), 30, 'Alinhamento com Operações'), ev(daqui(48), 45, 'Planejamento da sprint', { ocupado: 1 }),
      ev(daqui(190), 60, 'Comitê de investimentos'), ev(amanha(9, 30), 30, 'Atualização semanal'), ...semana],
    perto: [ev(daqui(-90), 30, 'Daily do time'), ev(daqui(23.7), 30, 'Migração do sistema'),
      ev(daqui(150), 90, 'Reunião empresarial'), ev(amanha(9, 0), 15, 'Atualização semanal'), ...semana],
    longe: [ev(daqui(-200), 30, 'Daily do time'), ev(daqui(200), 60, 'Reunião empresarial'), ev(amanha(10, 0), 30, 'Weekly - Desenvolvimento'), ...semana],
    livre: [ev(daqui(-300), 30, 'Daily do time'), ev(daqui(-120), 60, 'Revisão de código'), ev(amanha(9, 0), 15, 'Atualização semanal'), ...semana],
    // nada hoje, so' nos proximos dias
    folga: [ev(amanha(9, 0), 15, 'Atualização semanal'), ...semana],
    alerta: [ev(daqui(-90), 30, 'Daily do time'), ev(daqui(5.1), 30, 'Migração do sistema'), ev(daqui(120), 60, 'Reunião empresarial'), ...semana],
    vazio: [],
  };
  if (cenario === 'erro') return { ok: false, erro: 'Outlook nao respondeu (demonstracao)' };
  return { ok: true, atualizadoEm: isoLocal(agora), eventos: cenarios[cenario] ?? cenarios.agora };
}

// ---------------------------------------------------------------- IPC

ipcMain.handle('agenda:ultima', () => pacoteAgenda());
ipcMain.handle('janela:estado', () => estadoJanela());
ipcMain.on('agenda:atualizar', iniciarLeitura);
ipcMain.on('janela:fixar', () => definirFixado(!config.fixado));
ipcMain.on('cena:escolher', (_e, valor) => definirCena(String(valor)));
ipcMain.on('cena:lista', (_e, lista) => {
  listaCenas = Array.isArray(lista) ? lista.map((c) => ({ id: String(c.id), nome: String(c.nome) })) : [];
  atualizarMenuBandeja();
});
ipcMain.on('janela:compacto', () => definirCompacto(!config.compacto));
ipcMain.on('janela:minimizar', () => win?.minimize());
ipcMain.on('janela:esconder', () => win?.hide());
ipcMain.on('alerta5min', sinalizarAlertaBarra);
ipcMain.on('alerta:fim', limparAlertaBarra);

// ---------------------------------------------------------------- ciclo de vida

if (!modoCaptura && !modoTeste && !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', mostrarJanela);
  app.whenReady().then(() => {
    const primeiraVez = !fs.existsSync(arquivoConfig());
    config = carregarConfig();
    if (args.compacto) config.compacto = true;
    if (args.fixado) config.fixado = true;
    criarJanela();
    if (!modoCaptura) criarBandeja();
    if (primeiraVez && app.isPackaged && !modoCaptura && !modoTeste) {
      // "iniciar com o Windows" vem ligado na primeira execucao do .exe; desliga pela bandeja
      definirAutostart(true);
      salvarConfig();
    }
    if (app.isPackaged && !modoCaptura && !modoTeste) garantirAtalhoMenuIniciar();
    iniciarLeitura();
    powerMonitor.on('resume', iniciarLeitura);
    powerMonitor.on('unlock-screen', iniciarLeitura);
  });
  app.on('before-quit', () => {
    saindo = true;
    pararLeitura();
  });
  app.on('window-all-closed', () => app.quit());
}
