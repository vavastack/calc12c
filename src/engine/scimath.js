// Funções científicas das HP-10C e 11C (puras). Entrada fora do domínio lança CalcError(0).
// Estouro volta como ±Infinity ou número grande demais: quem decide o que mostrar é clampResult.
// Ficha: docs/referencia/hp10c-11c.md.
import { CalcError } from './errors.js';
import { round10 } from './number.js';

export const OVERFLOW = 9.999999999e99;
const UNDERFLOW = 1e-99;
const err0 = () => new CalcError(0);

// Faixa do visor: acima de 9,999999999e99 vira "todos os noves" (over); abaixo de 1e-99 vira zero.
export function clampResult(v) {
  if (Number.isNaN(v)) throw err0();
  const r = round10(v);
  if (Math.abs(r) > OVERFLOW) return { value: Math.sign(r) * OVERFLOW, over: true };
  if (Math.abs(r) < UNDERFLOW) return { value: 0, over: false };
  return { value: r, over: false };
}

// ---------- trigonometria ----------
const TURN = { deg: 360, rad: 2 * Math.PI, grd: 400 };
const toRadians = (x, angle) => (angle === 'rad' ? x : ((x % TURN[angle]) * 2 * Math.PI) / TURN[angle]);
const fromRadians = (v, angle) => (angle === 'rad' ? v : (v * TURN[angle]) / (2 * Math.PI));

function rawTrig(fn, x, angle) {
  if (fn === 'sin' || fn === 'cos' || fn === 'tan') {
    // múltiplos de um quarto de volta (graus e grados) saem exatos; em radianos π não é exato, como na máquina
    if (angle !== 'rad' && x % (TURN[angle] / 4) === 0) {
      const q = (((x / (TURN[angle] / 4)) % 4) + 4) % 4;
      if (fn === 'sin') return [0, 1, 0, -1][q];
      if (fn === 'cos') return [1, 0, -1, 0][q];
      return q % 2 ? Math.sign(x) * Infinity : 0;
    }
    return Math[fn](toRadians(x, angle));
  }
  if ((fn === 'asin' || fn === 'acos') && Math.abs(x) > 1) throw err0();
  return fromRadians(Math[fn](x), angle);
}

// fn: sin cos tan asin acos atan; angle: 'deg' | 'rad' | 'grd'
export function trig(fn, x, angle) {
  return round10(rawTrig(fn, x, angle));
}

// fn: sinh cosh tanh asinh acosh atanh
export function hyper(fn, x) {
  if (fn === 'acosh' && x < 1) throw err0();
  if (fn === 'atanh' && Math.abs(x) > 1) throw err0();
  return round10(Math[fn](x));
}

// (x, y) → (r, θ), com θ entre −180° e 180° no modo atual
export function toPolar(x, y, angle) {
  return { r: round10(Math.hypot(x, y)), theta: round10(fromRadians(Math.atan2(y, x), angle)) };
}

export function toRect(r, theta, angle) {
  return { x: round10(r * rawTrig('cos', theta, angle)), y: round10(r * rawTrig('sin', theta, angle)) };
}

// ---------- horas e ângulos ----------
// H,h → H,MMSSs (horas ou graus com minutos e segundos)
export function toHms(h) {
  const total = Math.round(Math.abs(h) * 3600 * 1e6) / 1e6; // em segundos, sem o ruído do ponto flutuante
  const hh = Math.floor(total / 3600);
  const mm = Math.floor((total - hh * 3600) / 60);
  const ss = total - hh * 3600 - mm * 60;
  return Math.sign(h) * round10(hh + mm / 100 + ss / 10000);
}

export function fromHms(h) {
  const v = Math.abs(h);
  const hh = Math.trunc(v);
  const rest = Math.round((v - hh) * 100 * 1e8) / 1e8;
  const mm = Math.trunc(rest);
  const ss = (rest - mm) * 100;
  return Math.sign(h) * round10(hh + mm / 60 + ss / 3600);
}

export function toRad(deg) {
  return round10((deg * Math.PI) / 180);
}

export function toDeg(rad) {
  return round10((rad * 180) / Math.PI);
}

// ---------- fatorial (gama) e contagem ----------
const LANCZOS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
  12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
];

function gamma(z) {
  if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
  if (z > 172) return Infinity;
  const x = z - 1;
  let a = LANCZOS[0];
  for (let i = 1; i < LANCZOS.length; i++) a += LANCZOS[i] / (x + i);
  const t = x + 7.5;
  const half = Math.pow(t, (x + 0.5) / 2); // a potência em duas metades não estoura antes da hora
  return Math.sqrt(2 * Math.PI) * half * Math.exp(-t) * half * a;
}

// x! = Γ(x + 1); exato para inteiros. Inteiro negativo não tem gama: Error 0.
export function factorial(x) {
  if (Number.isInteger(x)) {
    if (x < 0) throw err0();
    let r = 1;
    for (let k = 2; k <= x && r <= OVERFLOW; k++) r *= k;
    return r > OVERFLOW ? Infinity : round10(r);
  }
  return round10(gamma(x + 1));
}

function checkCount(y, x) {
  if (!Number.isInteger(y) || !Number.isInteger(x) || y < 0 || x < 0 || x > y || y >= 1e10) throw err0();
}

export function combinations(y, x) {
  checkCount(y, x);
  const k = Math.min(x, y - x);
  let r = 1;
  for (let i = 1; i <= k; i++) {
    r = (r * (y - k + i)) / i;
    if (r > OVERFLOW) return Infinity;
  }
  return round10(r);
}

export function permutations(y, x) {
  checkCount(y, x);
  let r = 1;
  for (let i = 0; i < x; i++) {
    r *= y - i;
    if (r > OVERFLOW) return Infinity;
  }
  return round10(r);
}

export function log10(x) {
  if (x <= 0) throw err0();
  return round10(Math.log10(x));
}

export function pow10(x) {
  return round10(Math.pow(10, x));
}
