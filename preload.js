'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('agendaApi', {
  ultimaAgenda: () => ipcRenderer.invoke('agenda:ultima'),
  aoReceberAgenda: (cb) => ipcRenderer.on('agenda', (_e, dados) => cb(dados)),
  estadoJanela: () => ipcRenderer.invoke('janela:estado'),
  aoMudarJanela: (cb) => ipcRenderer.on('janela:estado', (_e, estado) => cb(estado)),
  aoTrocarCena: (cb) => ipcRenderer.on('cena:trocar', () => cb()),
  alternarFixar: () => ipcRenderer.send('janela:fixar'),
  alternarCompacto: () => ipcRenderer.send('janela:compacto'),
  minimizar: () => ipcRenderer.send('janela:minimizar'),
  esconder: () => ipcRenderer.send('janela:esconder'),
  atualizar: () => ipcRenderer.send('agenda:atualizar'),
  alerta5min: () => ipcRenderer.send('alerta5min'),
  alertaFim: () => ipcRenderer.send('alerta:fim'),
  aoHoverPilula: (cb) => ipcRenderer.on('pilula:hover', (_e, dentro) => cb(dentro)),
  escolherCena: (valor) => ipcRenderer.send('cena:escolher', valor),
  enviarListaCenas: (lista) => ipcRenderer.send('cena:lista', lista),
});
