// SOLVE e integração numérica da HP-15C, como funções puras: recebem a função a avaliar.
// O manual descreve o comportamento (Seções 13 e 14, Apêndices D e E), não o código da máquina.
import { round10 } from './number.js';

const MAX = 9.999999999e99;
// Estimativas ficam na faixa da máquina: 10 algarismos, expoente de dois dígitos.
const estimate = (v) => (Math.abs(v) > MAX ? Math.sign(v) * MAX : Math.abs(v) < 1e-99 ? 0 : round10(v));
// Uma unidade no 10º algarismo de v.
const unit = (v) => (v === 0 ? 1e-99 : 10 ** (Math.floor(Math.log10(Math.abs(v))) - 9));
const adjacent = (a, b) => Math.abs(a - b) <= 1.5 * unit(Math.max(Math.abs(a), Math.abs(b)));
const opposite = (u, v) => (u < 0 && v > 0) || (u > 0 && v < 0);

// Raiz entre dois pontos de sinais opostos: secante com o ajuste de Illinois; bisseção se não avançar.
function bracket(f, a, fa, b, fb) {
  let wa = fa;
  for (let n = 0; n < 200 && !adjacent(a, b); n++) {
    let s = estimate(b - fb * ((b - a) / (fb - wa)));
    const inside = s > Math.min(a, b) && s < Math.max(a, b);
    if (!inside || n % 8 === 7) s = estimate((a + b) / 2);
    if (s === a || s === b) break;
    const fs = f(s);
    if (fs === 0) return { found: true, x: s, prev: b, fx: 0 };
    if (opposite(fs, fb)) {
      a = b;
      fa = fb;
      wa = fb;
    } else wa /= 2;
    b = s;
    fb = fs;
  }
  return Math.abs(fa) < Math.abs(fb) ? { found: true, x: a, prev: b, fx: fa } : { found: true, x: b, prev: a, fx: fb };
}

// Devolve { found, x, prev, fx }. Sem troca de sinal nem zero: found = false e x = o ponto de menor |f| achado.
export function solveRoot(f, first, second) {
  let a = estimate(first);
  let b = estimate(second);
  // estimativas iguais: a outra difere em uma unidade no 7º algarismo (p.192)
  if (a === b) b = b === 0 ? 1e-7 : estimate(b + 1000 * unit(b));
  let fa = f(a);
  let fb = f(b);
  if (Math.abs(fa) < Math.abs(fb)) [a, fa, b, fb] = [b, fb, a, fa]; // b é sempre o melhor ponto
  let fails = 0;
  // tenta o ponto s: devolve o resultado se achou a raiz; true se melhorou
  const attempt = (s) => {
    const fs = f(s);
    if (fs === 0) return { found: true, x: s, prev: b, fx: 0 };
    if (opposite(fs, fb)) return bracket(f, b, fb, s, fs);
    if (Math.abs(fs) < Math.abs(fb)) {
      [a, fa, b, fb] = [b, fb, s, fs];
      return true;
    }
    return false;
  };
  for (let n = 0; n < 120; n++) {
    if (fb === 0) return { found: true, x: b, prev: a, fx: 0 };
    if (opposite(fa, fb)) return bracket(f, a, fa, b, fb);
    let step = fa === fb ? (a - b) / 2 : -fb * ((b - a) / (fb - fa));
    const limit = 100 * Math.abs(a - b);
    if (Math.abs(step) > limit) step = Math.sign(step) * limit;
    const s = estimate(b + step);
    let r = s === b || !Number.isFinite(s) ? false : attempt(s);
    if (r === false) {
      const mid = estimate((a + b) / 2);
      r = mid === a || mid === b ? false : attempt(mid);
      if (r === false) {
        a = mid; // aproxima o outro ponto do melhor
        fa = f(a);
        fails++;
      }
    }
    if (typeof r === 'object') return r;
    if (r === true) fails = 0;
    if (adjacent(a, b) || fails > 30) break;
  }
  if (fb === 0) return { found: true, x: b, prev: a, fx: 0 };
  return { found: false, x: b, prev: a, fx: fb };
}

// Integral de a até b: Romberg sobre o ponto médio, com a troca de variável x = meio + metade·u(3 − u²)/2, que não
// avalia a função nos extremos (p.199). `tolerance(fx)` é a incerteza da função naquele ponto (vem do formato do visor);
// a mesma conta feita sobre ela dá a incerteza do resultado. Para quando três aproximações concordam.
export function integrate(f, a, b, tolerance, maxLevel = 15) {
  if (a === b) return { value: 0, error: 0 };
  const half = (b - a) / 2;
  const mid = (a + b) / 2;
  let sum = 0;
  let doubt = 0;
  let row = [];
  const seen = [];
  let error = 0;
  for (let level = 1; level <= maxLevel; level++) {
    const h = 2 ** (1 - level);
    for (let i = 1; i < 2 ** level; i += 2) {
      const u = -1 + i * h;
      const weight = 1.5 * (1 - u * u);
      const fx = f(round10(mid + half * (u * (3 - u * u)) / 2));
      sum += weight * fx;
      doubt += weight * tolerance(fx);
    }
    const next = [h * half * sum];
    for (let j = 1; j < level; j++) next.push(next[j - 1] + (next[j - 1] - row[j - 1]) / (4 ** j - 1));
    row = next;
    seen.push(row[row.length - 1]);
    error = Math.abs(h * half * doubt);
    const [p, q, r] = seen.slice(-3);
    if (level >= 5 && Math.abs(r - q) <= error && Math.abs(q - p) <= error) break;
    // sem convergir até o fim: a incerteza passa a ser o quanto as aproximações ainda variam
    if (level === maxLevel) error = Math.max(error, Math.abs(r - q), Math.abs(q - p));
  }
  return { value: seen[seen.length - 1], error };
}
