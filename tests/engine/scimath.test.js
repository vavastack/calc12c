import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CalcError } from '../../src/engine/errors.js';
import {
  OVERFLOW, clampResult, trig, hyper, toPolar, toRect, toHms, fromHms, toRad, toDeg,
  factorial, combinations, permutations, log10, pow10,
} from '../../src/engine/scimath.js';

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);
const err0 = (fn) => assert.throws(fn, (e) => e instanceof CalcError && e.code === 0);

test('ângulos e valores exatos', () => {
  assert.equal(trig('sin', 30, 'deg'), 0.5);
  assert.equal(trig('sin', 180, 'deg'), 0);
  assert.equal(trig('cos', 100, 'grd'), 0);
  assert.equal(trig('cos', -180, 'deg'), -1);
  assert.equal(trig('sin', 450, 'deg'), 1);
  assert.equal(trig('tan', 200, 'grd'), 0);
  near(trig('atan', 1, 'deg'), 45);
  near(trig('asin', 0.7982, 'deg'), 52.9586, 1e-5); // 11C p.46
  near(trig('sin', Math.PI / 6, 'rad'), 0.5);
});

test('tan de 90° é estouro, com o sinal do ângulo (ficha §4, a confirmar)', () => {
  assert.deepEqual(clampResult(trig('tan', 90, 'deg')), { value: OVERFLOW, over: true });
  assert.deepEqual(clampResult(trig('tan', -90, 'deg')), { value: -OVERFLOW, over: true });
  assert.deepEqual(clampResult(trig('tan', 100, 'grd')), { value: OVERFLOW, over: true });
});

test('conversões, contagem e limites', () => {
  const p = toPolar(3, 4, 'deg');
  near(p.r, 5);
  near(p.theta, 53.13010235);
  assert.equal(toPolar(-1, 0, 'deg').theta, 180);
  const q = toRect(12, 30, 'deg'); // 11C p.52
  near(q.x, 10.39230485);
  near(q.y, 6);
  near(toHms(1.5), 1.3);
  near(fromHms(1.3), 1.5);
  near(toHms(17.553), 17.33108); // 11C p.47
  near(fromHms(12.3045), 12.5125);
  near(toHms(-1.5), -1.3);
  near(fromHms(0.5959999999), 0.9999999997, 1e-8);
  near(toRad(40.5), 0.7068583471);
  near(toDeg(1.1746), 67.2996, 1e-6);
  assert.equal(combinations(52, 5), 2598960);
  assert.equal(combinations(10, 3), 120);
  assert.equal(permutations(10, 3), 720);
  assert.equal(combinations(5, 0), 1);
  assert.equal(permutations(0, 0), 1);
  assert.equal(factorial(0), 1);
  assert.equal(factorial(8), 40320);
  near(factorial(0.5), 0.8862269255);
  near(factorial(1.7), 1.544685845, 1e-9); // gama de 2,7 (11C p.44)
  near(factorial(-0.5), 1.772453851);
  near(hyper('sinh', 1), 1.175201194);
  near(hyper('asinh', 1.95), 1.4210, 1e-4);
  near(hyper('atanh', 0.5), 0.5493061443);
  near(log10(12.4578), 1.095441, 1e-6);
  near(pow10(3.1354), 1365.8405, 1e-6);
});

test('estouro, underflow e NaN', () => {
  assert.deepEqual(clampResult(1e100), { value: OVERFLOW, over: true });
  assert.deepEqual(clampResult(-Infinity), { value: -OVERFLOW, over: true });
  assert.deepEqual(clampResult(1e-100), { value: 0, over: false });
  assert.deepEqual(clampResult(2 / 3), { value: 0.6666666667, over: false });
  assert.ok(Object.is(clampResult(-0).value, 0));
  assert.equal(clampResult(factorial(70)).over, true);
  assert.equal(clampResult(factorial(1e6)).over, true);
  assert.equal(clampResult(combinations(9999999999, 5000000)).over, true);
  assert.equal(clampResult(permutations(9999999999, 9999999999)).over, true);
  assert.equal(clampResult(factorial(-200.5)).value, 0);
  err0(() => clampResult(NaN));
});

test('fora do domínio dá Error 0', () => {
  err0(() => trig('asin', 2, 'deg'));
  err0(() => trig('acos', -1.1, 'rad'));
  err0(() => hyper('acosh', 0.5));
  err0(() => hyper('acosh', -3));
  err0(() => hyper('atanh', 1.5));
  err0(() => factorial(-3));
  err0(() => log10(0));
  for (const fn of [combinations, permutations]) {
    err0(() => fn(5.5, 2));
    err0(() => fn(5, 1.5));
    err0(() => fn(-1, 0));
    err0(() => fn(2, 3));
    err0(() => fn(1e10, 2));
  }
});
