// Sprites das pecas de xadrez (vista frontal, luz da esquerda) e os conjuntos de cores.
import { sprite, girarMapa, silhueta } from '../sprites.js';

const MAPAS = {
  p: [
    '...lbb...',
    '..lbbbs..',
    '..lbbbs..',
    '...lbs...',
    '..lbbbs..',
    '...lbs...',
    '...lbs...',
    '..lbbbs..',
    '.lbbbbbs.',
    '.lbbbbbs.',
    '.ddddddd.',
  ],
  r: [
    '.lb.b.bs.',
    '.lbbbbbs.',
    '.lbbbbbs.',
    '..lbbbs..',
    '..lbbbs..',
    '..lbbbs..',
    '..lbbbs..',
    '..lbbbs..',
    '..lbbbs..',
    '.lbbbbbs.',
    'lbbbbbbbs',
    'lbbbbbbbs',
    'ddddddddd',
  ],
  n: [
    '...lb....',
    '..lbbb...',
    '.lbebbs..',
    'lbbbbbbs.',
    'lbbbbbbbs',
    '.dd.lbbbs',
    '....lbbbs',
    '...lbbbs.',
    '..lbbbbs.',
    '..lbbbbs.',
    '..lbbbs..',
    '.lbbbbbs.',
    'lbbbbbbbs',
    'ddddddddd',
  ],
  b: [
    '....g....',
    '...lbb...',
    '..lbbbs..',
    '..lbdbs..',
    '..lbbds..',
    '...lbs...',
    '..lbbbs..',
    '...lbs...',
    '...lbs...',
    '...lbs...',
    '..lbbbs..',
    '.lbbbbbs.',
    'lbbbbbbbs',
    'lbbbbbbbs',
    'ddddddddd',
  ],
  q: [
    '....g....',
    '.g.lbs.g.',
    '.lblbbbs.',
    '.lbbbbbs.',
    '..lbbbs..',
    '..lbbbs..',
    '...lbs...',
    '..lbbbs..',
    '...lbs...',
    '...lbs...',
    '..lbbbs..',
    '..lbbbs..',
    '.lbbbbbs.',
    'lbbbbbbbs',
    'lbbbbbbbs',
    'ddddddddd',
  ],
  k: [
    '....g....',
    '...ggg...',
    '....g....',
    '..lbbbs..',
    '.lbbbbbs.',
    '.lbbbbbs.',
    '..lbbbs..',
    '...lbs...',
    '..lbbbs..',
    '...lbs...',
    '...lbs...',
    '..lbbbs..',
    '..lbbbs..',
    '.lbbbbbs.',
    'lbbbbbbbs',
    'lbbbbbbbs',
    'ddddddddd',
  ],
};

export const CONJUNTOS = {
  marfim: { l: '#fffaf0', b: '#ecdcb8', s: '#c0a77c', d: '#8f7752', e: '#3b2a1e', g: '#f0c040', contorno: '#3b2a1e' },
  ebano: { l: '#7c72a4', b: '#4a4266', s: '#302a48', d: '#1e1a2e', e: '#d8ccf4', g: '#f0c040', contorno: '#0c0a14' },
  rubi: { l: '#ff9e9e', b: '#d03a48', s: '#922030', d: '#5e121c', e: '#2a0810', g: '#ffe080', contorno: '#2a0810' },
  prata: { l: '#ffffff', b: '#cfd6e2', s: '#949eb0', d: '#646c7e', e: '#262a36', g: '#8fe0ff', contorno: '#262a36' },
  ouro: { l: '#fff4b0', b: '#e8ba40', s: '#b2841e', d: '#7a5610', e: '#3a2608', g: '#ff6a6a', contorno: '#3a2608' },
};

export const PARES = [
  ['marfim', 'ebano'],
  ['marfim', 'rubi'],
  ['prata', 'ouro'],
];

// devolve sprites[cor][tipo] = { img, giros: [0, 90, 180, 270], clarao }
export function construirPecas(nomeBrancas, nomePretas) {
  const r = { w: {}, b: {} };
  for (const [lado, nome] of [['w', nomeBrancas], ['b', nomePretas]]) {
    const cores = CONJUNTOS[nome];
    for (const [tipo, mapa] of Object.entries(MAPAS)) {
      // cavalo branco olha para o lado das pretas (direita), o preto para a esquerda;
      // ao espelhar, luz e sombra trocam de coluna para a luz continuar vindo da esquerda
      const troca = { l: 's', s: 'l' };
      const base = tipo === 'n' && lado === 'w'
        ? mapa.map((l) => [...l].reverse().map((ch) => troca[ch] ?? ch).join(''))
        : mapa;
      const giros = [base];
      for (let i = 0; i < 3; i++) giros.push(girarMapa(giros.at(-1)));
      const imgs = giros.map((m) => sprite(m, cores, cores.contorno));
      r[lado][tipo] = { img: imgs[0], giros: imgs, clarao: silhueta(imgs[0], '#ffffff') };
    }
  }
  return r;
}
