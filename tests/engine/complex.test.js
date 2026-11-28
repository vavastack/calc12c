// Matemática complexa da 15C (ficha docs/referencia/hp15c.md §4).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cplx, cadd, csub, cmul, cdiv, cpow, csqrt, csq, cln, clog, crecip, cexp, cpow10, cabs, ctrig, chyper } from '../../src/engine/complex.js';
import { CalcError } from '../../src/engine/errors.js';

const near = (z, re, im, tol = 1e-9) => {
  assert.ok(Math.abs(z.re - re) <= tol * Math.max(1, Math.abs(re)), `re ${z.re} != ${re}`);
  assert.ok(Math.abs(z.im - im) <= tol * Math.max(1, Math.abs(im)), `im ${z.im} != ${im}`);
};

test('aritmética', () => {
  near(cadd(cplx(2, 3), cplx(4, 5)), 6, 8);
  near(csub(cplx(2, 3), cplx(4, 5)), -2, -2);
  near(cmul(cplx(0, 2), cplx(-8, 6)), -12, -16);
  near(cdiv(cplx(1.2, 4.7), cplx(2.7, 3.2)), 1.042783799, 0.504848830, 1e-8);
  near(crecip(cplx(0, 2)), 0, -0.5);
  near(cabs(cplx(3, -4)), 5, 0);
});

test('potências e raízes', () => {
  assert.deepEqual(cpow(cplx(-8, 6), cplx(3)), cplx(352, 936)); // inteiro: sem resíduo (p.135)
  assert.deepEqual(csq(cplx(9, 8)), cplx(17, 144)); // p.127
  assert.deepEqual(csqrt(cplx(-4)), cplx(0, 2));
  near(csqrt(cplx(-5)), 0, Math.sqrt(5));
  near(csqrt(cplx(0, 2)), 1, 1);
  near(cpow(cplx(0, 1), cplx(0, 1)), Math.exp(-Math.PI / 2), 0);
  near(cpow(cplx(-8), cplx(1 / 3)), 1, Math.sqrt(3));
  assert.deepEqual(cpow(cplx(0), cplx(2)), cplx(0));
});

test('logaritmos e exponenciais', () => {
  near(cln(cplx(-1)), 0, Math.PI);
  near(clog(cplx(-100)), 2, Math.PI / Math.LN10);
  near(cexp(cplx(0, Math.PI)), -1, 0);
  near(cpow10(cplx(2)), 100, 0);
});

test('trigonométricas e hiperbólicas, em radianos', () => {
  near(ctrig('asin', cplx(2.404)), 1.570796327, -1.523910918, 1e-6); // p.133
  near(ctrig('asin', cplx(-2.404)), -1.570796327, 1.523910918, 1e-6);
  near(ctrig('acos', cplx(2.404)), 0, 1.523910918, 1e-6);
  near(ctrig('sin', cplx(0, 1)), 0, Math.sinh(1));
  near(ctrig('cos', cplx(0, 1)), Math.cosh(1), 0);
  near(ctrig('tan', cplx(0, 1)), 0, Math.tanh(1));
  near(chyper('sinh', cplx(0, 1)), 0, Math.sin(1));
  near(chyper('acosh', cplx(0.5)), 0, Math.acos(0.5));
  near(chyper('atanh', cplx(2)), 0.5493061443, -Math.PI / 2);
  near(ctrig('atan', cplx(0, 2)), Math.PI / 2, 0.5493061443);
});

test('ida e volta das inversas', () => {
  const z = cplx(0.7, -1.3);
  for (const fn of ['sin', 'cos', 'tan']) near(ctrig(fn, ctrig('a' + fn, z)), z.re, z.im, 1e-8);
  for (const fn of ['sinh', 'cosh', 'tanh']) near(chyper(fn, chyper('a' + fn, z)), z.re, z.im, 1e-8);
});

test('domínio inválido é Error 0', () => {
  const zero = (fn) => assert.throws(fn, (e) => e instanceof CalcError && e.code === 0);
  zero(() => cdiv(cplx(1), cplx(0)));
  zero(() => crecip(cplx(0)));
  zero(() => cln(cplx(0)));
  zero(() => clog(cplx(0)));
  zero(() => cpow(cplx(0), cplx(0)));
  zero(() => cpow(cplx(0), cplx(-1, 2)));
});

test('estouro volta como infinito, para o motor saturar; nunca NaN', () => {
  const z = cpow10(cplx(200));
  assert.ok(z.re > 9.999999999e99 && !Number.isNaN(z.im));
  const w = cexp(cplx(1000, 1));
  assert.ok(!Number.isNaN(w.re) && !Number.isNaN(w.im));
});
