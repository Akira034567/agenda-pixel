// Sprites definidos como mapas de caracteres + paleta, convertidos em canvas uma vez.
import { hexRgb } from './cor.js';

export function novoCanvas(w, h) {
  const c = new OffscreenCanvas(Math.max(1, w), Math.max(1, h));
  return c;
}

// mapa: lista de strings; '.' e ' ' sao transparentes. cores: { char: '#rrggbb' }.
// contorno: cor de 1 px em volta do que foi pintado (ou null).
export function sprite(mapa, cores, contorno = null) {
  const largura = Math.max(...mapa.map((l) => l.length));
  const altura = mapa.length;
  const pad = contorno ? 1 : 0;
  const w = largura + pad * 2;
  const h = altura + pad * 2;
  const pintado = new Uint8Array(w * h);
  const c = novoCanvas(w, h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const por = (x, y, hex) => {
    const [r, g, b] = hexRgb(hex);
    const i = (y * w + x) * 4;
    img.data[i] = r;
    img.data[i + 1] = g;
    img.data[i + 2] = b;
    img.data[i + 3] = 255;
  };
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      const ch = mapa[y][x];
      if (!ch || ch === '.' || ch === ' ') continue;
      const cor = cores[ch];
      if (!cor) continue;
      por(x + pad, y + pad, cor);
      pintado[(y + pad) * w + x + pad] = 1;
    }
  }
  if (contorno) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (pintado[y * w + x]) continue;
        const viz = (x > 0 && pintado[y * w + x - 1]) || (x < w - 1 && pintado[y * w + x + 1])
          || (y > 0 && pintado[(y - 1) * w + x]) || (y < h - 1 && pintado[(y + 1) * w + x]);
        if (viz) por(x, y, contorno);
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export function espelhado(origem) {
  const c = novoCanvas(origem.width, origem.height);
  const ctx = c.getContext('2d');
  ctx.translate(origem.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(origem, 0, 0);
  return c;
}

// gira um mapa de caracteres 90 graus no sentido horario (exato em pixel art)
export function girarMapa(mapa) {
  const h = mapa.length;
  const w = Math.max(...mapa.map((l) => l.length));
  const out = [];
  for (let x = 0; x < w; x++) {
    let linha = '';
    for (let y = h - 1; y >= 0; y--) linha += mapa[y][x] ?? '.';
    out.push(linha);
  }
  return out;
}

// mesma forma, toda numa cor so (para o clarao da promocao)
export function silhueta(origem, cor) {
  const c = novoCanvas(origem.width, origem.height);
  const ctx = c.getContext('2d');
  ctx.drawImage(origem, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = cor;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

// pinta pixel a pixel num canvas novo: fn(x, y) devolve '#rrggbb' ou null
export function pintarPixels(w, h, fn) {
  const c = novoCanvas(w, h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const cor = fn(x, y);
      if (!cor) continue;
      const [r, g, b] = hexRgb(cor);
      const i = (y * w + x) * 4;
      img.data[i] = r;
      img.data[i + 1] = g;
      img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export function pixel(ctx, x, y, cor) {
  ctx.fillStyle = cor;
  ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
}

// desenha o sprite com o pe (base, centro) em (x, y)
export function desenharPe(ctx, spr, x, y) {
  ctx.drawImage(spr, Math.round(x - spr.width / 2), Math.round(y - spr.height));
}
