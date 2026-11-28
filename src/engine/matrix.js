// Matrizes da HP-15C (funções puras). Matriz = { rows, cols, data (linha a linha), lu }.
// `lu` é null ou { perm, exact }: a matriz está em forma LU (L abaixo da diagonal, U nela e acima), `perm` diz que linha
// original ocupa cada linha e `exact` guarda a fatoração sem arredondar, para as contas seguintes não perderem dígitos.
// Os resultados saem com a precisão do JavaScript: quem arredonda a 10 dígitos é o motor. Ficha: hp15c.md, §5.
import { CalcError } from './errors.js';

export const MAX_ORDER = 8; // inversa, determinante e AX = B (p.269)
const TINY = 1e-10; // pivô nulo de matriz singular, relativo à coluna (a confirmar)
const bad = () => new CalcError(11);

export function matrix(rows, cols, data) {
  if (rows === 0 || cols === 0) return { rows: 0, cols: 0, data: [], lu: null };
  return { rows, cols, data: data ? [...data] : new Array(rows * cols).fill(0), lu: null };
}

export function resize(m, rows, cols) {
  const size = rows * cols;
  return matrix(rows, cols, Array.from({ length: size }, (_, i) => m.data[i] ?? 0));
}

const at = (m, i, j) => m.data[i * m.cols + j];
const build = (rows, cols, fn) => matrix(rows, cols, Array.from({ length: rows * cols }, (_, k) => fn(Math.floor(k / cols), k % cols)));

export function elementwise(a, b, fn) {
  if (a.rows !== b.rows || a.cols !== b.cols) throw bad();
  return matrix(a.rows, a.cols, a.data.map((v, i) => fn(v, b.data[i])));
}

export function scalar(m, fn) {
  return matrix(m.rows, m.cols, m.data.map(fn));
}

export function mul(a, b) {
  if (a.cols !== b.rows) throw bad();
  return build(a.rows, b.cols, (i, j) => {
    let s = 0;
    for (let k = 0; k < a.cols; k++) s += at(a, i, k) * at(b, k, j);
    return s;
  });
}

export function transpose(m) {
  return build(m.cols, m.rows, (i, j) => at(m, j, i));
}

export function rowNorm(m) {
  let max = 0;
  for (let i = 0; i < m.rows; i++) max = Math.max(max, m.data.slice(i * m.cols, (i + 1) * m.cols).reduce((s, v) => s + Math.abs(v), 0));
  return max;
}

export function frobenius(m) {
  return Math.hypot(...m.data);
}

const square = (m) => {
  if (m.rows === 0 || m.rows !== m.cols || m.rows > MAX_ORDER) throw bad();
};

// Doolittle com pivotamento parcial. Matriz que já está em forma LU volta como está.
export function decompose(m) {
  square(m);
  if (m.lu) return m;
  const n = m.rows;
  const a = [...m.data];
  const perm = Array.from({ length: n }, (_, i) => i);
  const scale = Array.from({ length: n }, (_, j) => Math.max(...perm.map((i) => Math.abs(at(m, i, j)))));
  for (let k = 0; k < n; k++) {
    let p = k;
    for (let i = k + 1; i < n; i++) if (Math.abs(a[i * n + k]) > Math.abs(a[p * n + k])) p = i;
    if (p !== k) {
      for (let j = 0; j < n; j++) [a[k * n + j], a[p * n + j]] = [a[p * n + j], a[k * n + j]];
      [perm[k], perm[p]] = [perm[p], perm[k]];
    }
    if (a[k * n + k] === 0) a[k * n + k] = (scale[k] || 1) * TINY;
    for (let i = k + 1; i < n; i++) {
      const f = a[i * n + k] / a[k * n + k];
      a[i * n + k] = f;
      for (let j = k + 1; j < n; j++) {
        const v = a[i * n + j] - f * a[k * n + j];
        // o que sobra de um cancelamento quase total é zero (a máquina trabalha em decimal)
        a[i * n + j] = Math.abs(v) <= 1e-14 * Math.abs(a[i * n + j]) ? 0 : v;
      }
    }
  }
  return { rows: n, cols: n, data: a, lu: { perm, exact: [...a] } };
}

export function determinant(m) {
  const { rows: n, lu } = decompose(m);
  // paridade da permutação: cada ciclo de tamanho k vale k − 1 trocas
  const seen = new Array(n).fill(false);
  let sign = 1;
  for (let i = 0; i < n; i++) {
    for (let j = i, len = 0; !seen[j]; j = lu.perm[j], len++) {
      seen[j] = true;
      if (len > 0) sign = -sign;
    }
  }
  let det = sign;
  for (let i = 0; i < n; i++) det *= lu.exact[i * n + i];
  return det;
}

// X tal que A·X = B
export function solve(a, b) {
  const { rows: n, lu } = decompose(a);
  if (b.rows !== n) throw bad();
  const u = lu.exact;
  const x = matrix(n, b.cols);
  for (let c = 0; c < b.cols; c++) {
    const y = lu.perm.map((r) => at(b, r, c));
    for (let i = 0; i < n; i++) for (let k = 0; k < i; k++) y[i] -= u[i * n + k] * y[k];
    for (let i = n - 1; i >= 0; i--) {
      for (let k = i + 1; k < n; k++) y[i] -= u[i * n + k] * y[k];
      y[i] /= u[i * n + i];
      x.data[i * b.cols + c] = y[i];
    }
  }
  return x;
}

export function inverse(m) {
  square(m);
  return solve(m, build(m.rows, m.rows, (i, j) => (i === j ? 1 : 0)));
}

// R − Y·X
export function residual(r, y, x) {
  return elementwise(r, mul(y, x), (a, b) => a - b);
}

// ZC (m × 2n, pares real/imaginário) → ZP (2m × n, parte real em cima)
export function toPartitioned(m) {
  if (m.rows === 0 || m.cols % 2) throw bad();
  const n = m.cols / 2;
  return build(2 * m.rows, n, (i, j) => at(m, i % m.rows, 2 * j + (i < m.rows ? 0 : 1)));
}

export function toComplexForm(m) {
  if (m.rows === 0 || m.rows % 2) throw bad();
  const h = m.rows / 2;
  return build(h, 2 * m.cols, (i, j) => at(m, i + (j % 2 ? h : 0), Math.floor(j / 2)));
}

// ZP (2m × n) → Z̃ (2m × 2n) = [X −Y; Y X]
export function toTilde(m) {
  if (m.rows === 0 || m.rows % 2) throw bad();
  const h = m.rows / 2;
  const n = m.cols;
  return build(m.rows, 2 * n, (i, j) => {
    if (j < n) return at(m, i, j);
    const v = at(m, (i + h) % m.rows, j - n);
    return i < h && v !== 0 ? -v : v;
  });
}

export function fromTilde(m) {
  if (m.rows === 0 || m.cols % 2) throw bad();
  const n = m.cols / 2;
  return build(m.rows, n, (i, j) => at(m, i, j));
}
