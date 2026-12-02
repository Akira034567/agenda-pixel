// Registro dos templates de cena. A ordem e a quantidade entram no sorteio do dia.
import { criar as criarPaisagem } from './paisagem.js';
import { criar as criarXadrez } from './xadrez.js';

export const TEMPLATES = {
  paisagem: { nome: 'Paisagem', criar: criarPaisagem },
  xadrez: { nome: 'Xadrez', criar: criarXadrez },
};
