// Matrizes puras da 15C (ficha docs/referencia/hp15c.md §5; páginas da Seção 12).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matrix, resize, elementwise, scalar, mul, transpose, rowNorm, frobenius, decompose, determinant, inverse, solve, residual, toPartitioned, toComplexForm, toTilde, fromTilde } from '../../src/engine/matrix.js';
import { CalcError } from '../../src/engine/errors.js';

const M = (rows) => matrix(rows.length, rows[0].length, rows.flat());
const same = (m, rows, tol = 1e-9) => {
  assert.equal(m.rows, rows.length);
  assert.equal(m.cols, rows[0].length);
  rows.flat().forEach((v, i) => assert.ok(Math.abs(m.data[i] - v) <= tol * Math.max(1, Math.abs(v)), `elemento ${i}: ${m.data[i]} != ${v}`));
};
const err11 = (fn) => assert.throws(fn, (e) => e instanceof CalcError && e.code === 11);

test('criar e redimensionar mantém a ordem das linhas (p.142-143)', () => {
  const m = M([[1, 2, 3], [4, 5, 6]]);
  same(resize(m, 2, 2), [[1, 2], [3, 4]]);
  same(resize(m, 2, 4), [[1, 2, 3, 4], [5, 6, 0, 0]]);
  assert.deepEqual(resize(m, 0, 4), matrix(0, 0));
});

test('AX = B (p.138-140)', () => {
  const x = solve(M([[3.8, 7.2], [1.3, -0.9]]), M([[16.5], [-22.1]]));
  assert.deepEqual(x.data.map((v) => v.toFixed(4)), ['-11.2887', '8.2496']);
});

test('AD = B com três colunas (p.157-159)', () => {
  const x = solve(M([[1, 1], [0.24, 0.86]]), M([[274, 233, 331], [120.32, 112.96, 151.36]]));
  same(x, [[186, 141, 215], [88, 92, 116]]);
});

test('transposta, escalar, soma e produto (p.151-155)', () => {
  const a = M([[1, 2, 3], [4, 5, 9]]);
  const b = elementwise(scalar(a, (v) => v * 2), matrix(2, 3, new Array(6).fill(1)), (p, q) => p - q);
  same(b, [[1, 3, 5], [7, 9, 17]]);
  same(elementwise(b, a, (p, q) => p - q), [[0, 1, 2], [3, 4, 8]]);
  same(mul(transpose(a), b), [[29, 39, 73], [37, 51, 95], [66, 90, 168]]);
});

test('normas e determinante', () => {
  const a = M([[1, -2], [3, 4]]);
  assert.equal(rowNorm(a), 7);
  assert.equal(frobenius(a), Math.sqrt(30));
  assert.ok(Math.abs(determinant(a) - 10) < 1e-9);
});

test('inversa e LU: a forma LU dá a mesma inversa e o mesmo determinante (p.160)', () => {
  const a = M([[4, 7], [2, 6]]);
  same(inverse(a), [[0.6, -0.7], [-0.2, 0.4]]);
  const lu = decompose(a);
  assert.ok(lu.lu);
  assert.deepEqual(inverse(lu), inverse(a));
  assert.equal(determinant(lu), determinant(a));
  assert.equal(a.lu, null, 'a original não muda');
});

test('pivotamento parcial: zero na diagonal não é singular', () => {
  const a = M([[0, 1], [1, 0]]);
  same(inverse(a), [[0, 1], [1, 0]]);
  assert.equal(determinant(a), -1);
});

test('matriz singular não lança: o pivô nulo vira um valor minúsculo (p.150)', () => {
  const a = M([[1, 2], [2, 4]]);
  assert.ok(Math.abs(determinant(a)) < 1e-6);
  assert.ok(inverse(a).data.every((v) => !Number.isNaN(v)));
  assert.ok(inverse(matrix(2, 2)).data.every((v) => !Number.isNaN(v)));
});

test('resíduo R − YX (p.159)', () => {
  same(residual(M([[10]]), M([[1, 2]]), M([[3], [2]])), [[3]]);
});

test('ZC ↔ ZP e ZP ↔ Z̃ (p.163-164)', () => {
  const zc = M([[4, 3, 7, -2], [1, 5, 3, 8]]);
  const zp = toPartitioned(zc);
  same(zp, [[4, 7], [1, 3], [3, -2], [5, 8]]);
  same(toComplexForm(zp), [[4, 3, 7, -2], [1, 5, 3, 8]]);
  const tilde = toTilde(M([[1, -6], [-4, 5]]));
  same(tilde, [[1, -6, 4, -5], [-4, 5, 1, -6]]);
  same(fromTilde(tilde), [[1, -6], [-4, 5]]);
});

test('dimensões impróprias dão Error 11', () => {
  const a = M([[1, 2, 3]]);
  const b = M([[1, 2]]);
  err11(() => elementwise(a, b, (p, q) => p + q));
  err11(() => mul(a, b));
  err11(() => inverse(a));
  err11(() => determinant(a));
  err11(() => solve(a, b));
  err11(() => solve(M([[1, 0], [0, 1]]), b));
  err11(() => residual(a, a, a));
  err11(() => toPartitioned(a));
  err11(() => toComplexForm(a));
  err11(() => toTilde(a));
  err11(() => fromTilde(a));
  err11(() => inverse(matrix(0, 0)));
  err11(() => determinant(matrix(9, 9)));
});
