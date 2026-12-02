// Aleatoriedade com semente: o mesmo dia sorteia sempre a mesma cena.

export function hashTexto(texto) {
  let h = 2166136261;
  for (const ch of texto) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(semente) {
  let a = semente >>> 0;
  return function aleatorio() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const entre = (rng, a, b) => a + rng() * (b - a);
export const inteiro = (rng, a, b) => Math.floor(a + rng() * (b - a + 1));
export const escolher = (rng, lista) => lista[Math.floor(rng() * lista.length)];

export function embaralhar(rng, lista) {
  const r = lista.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

// Escolhe o template do dia e devolve um gerador proprio para as variacoes dele.
export function sortearDia(chaveDia, ids, deslocamento = 0, idForcado = null) {
  const rng = mulberry32(hashTexto(`agenda-pixel:${chaveDia}`));
  rng(); // descarta a primeira saida, mais correlacionada com a semente
  const base = Math.floor(rng() * ids.length);
  const id = idForcado && ids.includes(idForcado)
    ? idForcado
    : ids[(base + deslocamento) % ids.length];
  return { id, rng: mulberry32(hashTexto(`${chaveDia}:${id}`)) };
}

// ruido 1D suave (valor interpolado), periodico em n
export function ruido1D(rng, n = 64) {
  const v = Array.from({ length: n }, () => rng());
  return (x) => {
    const i = Math.floor(x);
    const f = x - i;
    const a = v[((i % n) + n) % n];
    const b = v[(((i + 1) % n) + n) % n];
    const t = f * f * (3 - 2 * f);
    return a + (b - a) * t;
  };
}

// soma de oitavas de ruido; cristas=true deixa picos agudos (montanhas)
export function fbm(rng, oitavas = 4, cristas = false) {
  const camadas = Array.from({ length: oitavas }, () => ruido1D(rng, 64));
  return (x) => {
    let soma = 0;
    let amp = 1;
    let freq = 1;
    let total = 0;
    for (const n of camadas) {
      let v = n(x * freq);
      if (cristas) v = 1 - Math.abs(2 * v - 1);
      soma += v * amp;
      total += amp;
      amp *= 0.5;
      freq *= 2;
    }
    return soma / total;
  };
}
