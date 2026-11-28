// Números complexos da HP-15C (funções puras sobre {re, im}). Ficha: docs/referencia/hp15c.md, §4.
// Os ramos principais seguem a máquina: ln de negativo = +iπ e asin(x > 1) = π/2 − i·acosh(x) (p.133).
// Domínio inválido lança CalcError(0); estouro volta como ±Infinity para o motor saturar.
import { CalcError } from './errors.js';
import { round10 } from './number.js';

const err0 = () => new CalcError(0);
const MAX_INT_POWER = 64;

// zero nunca é negativo: nos cortes dos ramos, −0 levaria à resposta do outro lado
const part = (v) => (Number.isNaN(v) ? 0 : v === 0 ? 0 : round10(v));
export function cplx(re, im = 0) {
  return { re: re === 0 ? 0 : re, im: im === 0 ? 0 : im };
}
const out = (re, im) => ({ re: part(re), im: part(im) });
const isZero = (z) => z.re === 0 && z.im === 0;

// Operações sem arredondamento, usadas dentro das funções compostas.
const add = (a, b) => cplx(a.re + b.re, a.im + b.im);
const sub = (a, b) => cplx(a.re - b.re, a.im - b.im);
const mul = (a, b) => cplx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
function div(a, b) {
  if (isZero(b)) throw err0();
  // algoritmo de Smith: não estoura ao elevar o divisor ao quadrado
  if (Math.abs(b.re) >= Math.abs(b.im)) {
    const r = b.im / b.re;
    const d = b.re + b.im * r;
    return cplx((a.re + a.im * r) / d, (a.im - a.re * r) / d);
  }
  const r = b.re / b.im;
  const d = b.re * r + b.im;
  return cplx((a.re * r + a.im) / d, (a.im * r - a.re) / d);
}
function sqrtRaw(z) {
  if (z.im === 0) return z.re >= 0 ? cplx(Math.sqrt(z.re)) : cplx(0, Math.sqrt(-z.re));
  const m = Math.hypot(z.re, z.im);
  const a = Math.sqrt((m + Math.abs(z.re)) / 2);
  const b = Math.abs(z.im) / (2 * a);
  const s = z.im < 0 ? -1 : 1;
  return z.re >= 0 ? cplx(a, s * b) : cplx(b, s * a);
}
function lnRaw(z) {
  if (isZero(z)) throw err0();
  return cplx(Math.log(Math.hypot(z.re, z.im)), Math.atan2(z.im === 0 ? 0 : z.im, z.re));
}
// e^(a+bi); o produto 0 × ∞ vira 0 (a parte que não existe não estoura)
function expRaw(z) {
  const m = Math.exp(z.re);
  const times = (t) => (t === 0 ? 0 : m * t);
  return cplx(times(Math.cos(z.im)), times(Math.sin(z.im)));
}

export function cadd(a, b) {
  const z = add(a, b);
  return out(z.re, z.im);
}
export function csub(a, b) {
  const z = sub(a, b);
  return out(z.re, z.im);
}
export function cmul(a, b) {
  const z = mul(a, b);
  return out(z.re, z.im);
}
export function cdiv(a, b) {
  const z = div(a, b);
  return out(z.re, z.im);
}
export function crecip(z) {
  return cdiv(cplx(1), z);
}
export function csq(z) {
  return cmul(z, z);
}
export function csqrt(z) {
  const r = sqrtRaw(z);
  return out(r.re, r.im);
}
export function cln(z) {
  const r = lnRaw(z);
  return out(r.re, r.im);
}
export function clog(z) {
  const r = lnRaw(z);
  return out(r.re / Math.LN10, r.im / Math.LN10);
}
export function cexp(z) {
  const r = expRaw(z);
  return out(r.re, r.im);
}
export function cpow10(z) {
  if (z.im === 0) return out(Math.pow(10, z.re), 0);
  return cexp(cplx(z.re * Math.LN10, z.im * Math.LN10));
}
export function cabs(z) {
  return out(Math.hypot(z.re, z.im), 0);
}

// y elevado a x
export function cpow(y, x) {
  if (isZero(y)) {
    if (x.re <= 0) throw err0();
    return cplx(0);
  }
  if (x.im === 0 && Number.isInteger(x.re) && Math.abs(x.re) <= MAX_INT_POWER) {
    // multiplicação repetida: potências inteiras saem sem o resíduo do logaritmo
    let r = cplx(1);
    for (let k = 0; k < Math.abs(x.re); k++) r = mul(r, y);
    // se estourou no meio, o produto vira NaN: o caminho do logaritmo abaixo satura certo
    if (Number.isFinite(r.re) && Number.isFinite(r.im)) {
      if (x.re < 0) r = div(cplx(1), r);
      return out(r.re, r.im);
    }
  }
  return cexp(mul(x, lnRaw(y)));
}

const I = cplx(0, 1);
const timesI = (z) => cplx(-z.im, z.re); // i·z
const timesMinusI = (z) => cplx(z.im, -z.re); // −i·z
const half = (z) => cplx(z.re / 2, z.im / 2);

const sinhRaw = (z) => cplx(Math.sinh(z.re) * Math.cos(z.im), z.im === 0 ? 0 : Math.cosh(z.re) * Math.sin(z.im));
const coshRaw = (z) => cplx(Math.cosh(z.re) * Math.cos(z.im), z.im === 0 || z.re === 0 ? 0 : Math.sinh(z.re) * Math.sin(z.im));
function tanhRaw(z) {
  // num eixo só, a função real é exata (e perto de π/2 o infinito fica no eixo certo)
  if (z.im === 0) return cplx(Math.tanh(z.re), 0);
  if (z.re === 0) return cplx(0, Math.tan(z.im));
  if (Math.abs(z.re) > 350) return cplx(Math.sign(z.re), 0);
  // cosh 2a + cos 2b escrito como 2(sinh² a + cos² b): sem subtrair números quase iguais
  const d = 2 * (Math.sinh(z.re) ** 2 + Math.cos(z.im) ** 2);
  if (d === 0) return cplx(Infinity, 0);
  return cplx(Math.sinh(2 * z.re) / d, Math.sin(2 * z.im) / d);
}
// atanh nos cortes reais (|x| > 1): a parte imaginária tem o sinal contrário ao de x, como o asin da máquina
function atanhRaw(z) {
  if (z.im === 0) {
    const x = z.re;
    if (Math.abs(x) < 1) return cplx(Math.atanh(x));
    if (Math.abs(x) === 1) return cplx(x * Infinity);
    return cplx(Math.log(Math.abs((1 + x) / (1 - x))) / 2, (-Math.sign(x) * Math.PI) / 2);
  }
  return half(lnRaw(div(add(cplx(1), z), sub(cplx(1), z))));
}
// asin(z) = −i·ln(iz + √(1 − z²))
function asinRaw(z) {
  if (z.im === 0 && Math.abs(z.re) <= 1) return cplx(Math.asin(z.re));
  if (z.im === 0) return cplx((Math.sign(z.re) * Math.PI) / 2, -Math.sign(z.re) * Math.acosh(Math.abs(z.re)));
  // asin é ímpar: calcula do lado em que iz + √(1 − z²) soma parcelas de mesmo sinal
  if (z.im > 0) {
    const r = asinRaw(cplx(-z.re, -z.im));
    return cplx(-r.re, -r.im);
  }
  return timesMinusI(lnRaw(add(timesI(z), sqrtRaw(sub(cplx(1), mul(z, z))))));
}
const TRIG = {
  sin: (z) => timesMinusI(sinhRaw(timesI(z))),
  cos: (z) => coshRaw(timesI(z)),
  tan: (z) => timesMinusI(tanhRaw(timesI(z))),
  asin: asinRaw,
  acos: (z) => sub(cplx(Math.PI / 2), asinRaw(z)),
  atan: (z) => timesMinusI(atanhRaw(timesI(z))),
};
const HYPER = {
  sinh: sinhRaw,
  cosh: coshRaw,
  tanh: tanhRaw,
  asinh: (z) => timesMinusI(asinRaw(mul(I, z))),
  acosh: (z) => lnAcosh(z),
  atanh: atanhRaw,
};
// acosh(z) = ln(z + √(z − 1)·√(z + 1))
function lnAcosh(z) {
  return lnRaw(add(z, mul(sqrtRaw(sub(z, cplx(1))), sqrtRaw(add(z, cplx(1))))));
}

// fn: sin cos tan asin acos atan (ângulos em radianos)
export function ctrig(fn, z) {
  const r = TRIG[fn](z);
  return out(r.re, r.im);
}

// fn: sinh cosh tanh asinh acosh atanh
export function chyper(fn, z) {
  const r = HYPER[fn](z);
  return out(r.re, r.im);
}
