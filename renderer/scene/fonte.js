// Fonte bitmap minuscula (5 px de altura) para texto dentro da cena.

const GLIFOS = {
  0: ['111', '101', '101', '101', '111'],
  1: ['010', '110', '010', '010', '111'],
  2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '111', '001', '111'],
  4: ['101', '101', '111', '001', '001'],
  5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'],
  7: ['111', '001', '010', '010', '010'],
  8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '111'],
  m: ['00000', '11110', '10101', '10101', '10101'],
  i: ['1', '0', '1', '1', '1'],
  n: ['000', '110', '101', '101', '101'],
  ':': ['0', '1', '0', '1', '0'],
  '-': ['000', '000', '111', '000', '000'],
  '!': ['1', '1', '1', '0', '1'],
  ' ': ['00', '00', '00', '00', '00'],
};

export function larguraTexto(texto) {
  let w = 0;
  for (const ch of texto) w += (GLIFOS[ch]?.[0].length ?? 2) + 1;
  return Math.max(0, w - 1);
}

export function escrever(ctx, texto, x, y, cor) {
  ctx.fillStyle = cor;
  let cx = Math.round(x);
  for (const ch of texto) {
    const g = GLIFOS[ch] ?? GLIFOS[' '];
    for (let gy = 0; gy < 5; gy++) {
      for (let gx = 0; gx < g[gy].length; gx++) {
        if (g[gy][gx] === '1') ctx.fillRect(cx + gx, Math.round(y) + gy, 1, 1);
      }
    }
    cx += g[0].length + 1;
  }
}
