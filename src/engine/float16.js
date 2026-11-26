// Ponto flutuante decimal da HP-16C (f FLOAT): mantissa de 10 dígitos e expoente de 2 dígitos.
// Os valores são números JS arredondados a 10 dígitos significativos depois de cada operação.
import { toSigned } from './intmath.js';

export const F_MAX = 9.999999999e99;

// Arredonda a 10 dígitos; fora da faixa vai ao máximo (g = true) e abaixo de 1e-99 vira 0.
export function round10(v) {
  if (Number.isNaN(v)) return { v: 0, g: true };
  if (!Number.isFinite(v) || Math.abs(v) > F_MAX) return { v: v < 0 ? -F_MAX : F_MAX, g: true };
  if (Math.abs(v) < 1e-99) return { v: 0, g: false };
  return { v: Number(v.toPrecision(10)), g: false };
}

// n = 0..9 casas decimais, ou 'sci' (notação científica com 6 casas e expoente de 2 dígitos).
export function formatFloat(v, n, locale = 'br') {
  let t;
  if (n === 'sci' || Math.abs(v) >= 1e10) {
    const [m, e] = (v === 0 ? 0 : v).toExponential(6).split('e');
    const ex = Number(e);
    t = `${m} ${ex < 0 ? '-' : ''}${String(Math.abs(ex)).padStart(2, '0')}`;
  } else t = v.toFixed(n === 'sci' ? 6 : n);
  return locale === 'br' ? t.replace('.', ',') : t;
}

// Inteiro → decimal: Y × 2^X (com os dois lidos conforme o complemento).
export function intToFloat(xRaw, yRaw, ws, cmp) {
  const x = Number(toSigned(xRaw, ws, cmp));
  const y = Number(toSigned(yRaw, ws, cmp));
  return round10(y === 0 ? 0 : y * 2 ** x);
}

// Decimal → inteiro (p. 59): v = y × 2^x, com a mantissa y arredondada a 32 bits (2^31 ≤ |y| < 2^32).
export function floatToPair(v) {
  if (v === 0) return { y: 0n, x: 0n };
  const a = Math.abs(v);
  let x = Math.floor(Math.log2(a)) - 31;
  if (a / 2 ** x < 2 ** 31) x -= 1; // o log2 pode arredondar para cima
  let y = Math.round(a / 2 ** x);
  if (y >= 2 ** 32) { y = 2 ** 31; x += 1; }
  return { y: BigInt(v < 0 ? -y : y), x: BigInt(x) };
}
