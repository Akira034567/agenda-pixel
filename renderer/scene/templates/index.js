// Registro dos templates de cena. A ordem e a quantidade entram no sorteio do dia
// (modo "aleatoria"); com uma cena escolhida, ela fica ate a pessoa trocar.
import { criar as criarPaisagem } from './paisagem.js';
import { criar as criarXadrez } from './xadrez.js';
import { criar as criarQuartoLofi } from './quarto-lofi.js';
import { criar as criarCabanaNeve } from './cabana-neve.js';
import { criar as criarCerejeiras } from './cerejeiras.js';
import { criar as criarFundoDoMar } from './fundo-do-mar.js';
import { criar as criarAcampamento } from './acampamento.js';
import { criar as criarTrem } from './trem.js';
import { criar as criarCidadeChuva } from './cidade-chuva.js';
import { criar as criarPraia } from './praia.js';

export const TEMPLATES = {
  paisagem: { nome: 'Paisagem', descricao: 'campo, floresta ou lago, com bichinhos', criar: criarPaisagem },
  xadrez: { nome: 'Xadrez', descricao: 'partidas históricas numa ilha flutuante', criar: criarXadrez },
  'quarto-lofi': { nome: 'Quarto lo-fi', descricao: 'chuva na janela, gato e abajur', criar: criarQuartoLofi },
  'cabana-neve': { nome: 'Cabana na neve', descricao: 'lareira acesa e aurora boreal', criar: criarCabanaNeve },
  cerejeiras: { nome: 'Cerejeiras', descricao: 'pétalas caindo e carpas no lago', criar: criarCerejeiras },
  'fundo-do-mar': { nome: 'Fundo do mar', descricao: 'peixes, bolhas e raios de luz', criar: criarFundoDoMar },
  acampamento: { nome: 'Acampamento', descricao: 'fogueira sob a via láctea', criar: criarAcampamento },
  trem: { nome: 'Janela do trem', descricao: 'a paisagem passando lá fora', criar: criarTrem },
  'cidade-chuva': { nome: 'Cidade na chuva', descricao: 'neon, janelas acesas e reflexos', criar: criarCidadeChuva },
  praia: { nome: 'Praia', descricao: 'ondas, coqueiros e um veleiro', criar: criarPraia },
};
