// Gera build/icone.ico e build/icone.png a partir de um mapa de pixels 16x16.
// O .ico leva PNGs de 16, 32, 48 e 256 (formato aceito desde o Windows Vista).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const MAPA = [
  '................',
  '....k......k....',
  '.rrrkrrrrrrkrrr.',
  '.rRRRRRRRRRRRRr.',
  '.rrrrrrrrrrrrrr.',
  '.wwwwwwwwwwwwww.',
  '.wgwwgwwgwwgwwg.',
  '.wwwwwwwwwwwwww.',
  '.wgwwgwwaaawwwg.',
  '.wwwwwwwaAawwww.',
  '.wgwwgwwaaawwwg.',
  '.wwwwwwwwwwwwww.',
  '.wgwwgwwgwwgwwg.',
  '.ssssssssssssss.',
  '................',
  '................',
];
const CORES = {
  k: '#2b2440', r: '#e2485e', R: '#ff7a8a', w: '#f4ecdc', g: '#c8bca4',
  a: '#38b7a6', A: '#8ff0e0', s: '#9a8e78',
};
const CONTORNO = '#1a1428';

function rgba(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
}

function pixels16() {
  const px = Array.from({ length: 16 }, () => Array(16).fill(null));
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const c = MAPA[y][x];
    if (c !== '.') px[y][x] = rgba(CORES[c]);
  }
  // contorno de 1 px em volta do que foi pintado
  const out = px.map((l) => l.slice());
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (px[y][x]) continue;
    const viz = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => px[y + dy]?.[x + dx]);
    if (viz) out[y][x] = rgba(CONTORNO);
  }
  return out;
}

const TABELA = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = TABELA[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(tipo, dados) {
  const tam = Buffer.alloc(4);
  tam.writeUInt32BE(dados.length);
  const corpo = Buffer.concat([Buffer.from(tipo, 'ascii'), dados]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(corpo));
  return Buffer.concat([tam, corpo, crc]);
}
function png(lado, px) {
  const escala = lado / 16;
  const linha = lado * 4 + 1;
  const bruto = Buffer.alloc(linha * lado);
  for (let y = 0; y < lado; y++) {
    bruto[y * linha] = 0;
    for (let x = 0; x < lado; x++) {
      const c = px[Math.floor(y / escala)][Math.floor(x / escala)] ?? [0, 0, 0, 0];
      bruto.set(c, y * linha + 1 + x * 4);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(lado, 0);
  ihdr.writeUInt32BE(lado, 4);
  ihdr[8] = 8; // bits por canal
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(bruto)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
function ico(imagens) {
  const cab = Buffer.alloc(6);
  cab.writeUInt16LE(0, 0);
  cab.writeUInt16LE(1, 2);
  cab.writeUInt16LE(imagens.length, 4);
  const dir = Buffer.alloc(16 * imagens.length);
  let deslocamento = 6 + dir.length;
  imagens.forEach(({ lado, buf }, i) => {
    const o = i * 16;
    dir[o] = lado >= 256 ? 0 : lado;
    dir[o + 1] = lado >= 256 ? 0 : lado;
    dir.writeUInt16LE(1, o + 4);
    dir.writeUInt16LE(32, o + 6);
    dir.writeUInt32LE(buf.length, o + 8);
    dir.writeUInt32LE(deslocamento, o + 12);
    deslocamento += buf.length;
  });
  return Buffer.concat([cab, dir, ...imagens.map((i) => i.buf)]);
}

const px = pixels16();
const imagens = [16, 32, 48, 256].map((lado) => ({ lado, buf: png(lado, px) }));
const pasta = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..', 'build');
fs.mkdirSync(pasta, { recursive: true });
fs.writeFileSync(path.join(pasta, 'icone.ico'), ico(imagens));
fs.writeFileSync(path.join(pasta, 'icone.png'), imagens.find((i) => i.lado === 256).buf);
fs.writeFileSync(path.join(pasta, 'icone-32.png'), imagens.find((i) => i.lado === 32).buf);
console.log('icones gerados em', pasta);
