// Ajuda dos testes da 15C: aperta teclas pelo nome da operação; A-E, I e (i) são as teclas que as valem depois de
// um prefixo, e ".1" é a vírgula mais o dígito.
import { press, find } from './sci-helpers.js';
import { createEngine } from '../../src/engine/engines.js';

const ARGS = { A: 'sqrt', B: 'exp', C: 'pow10', D: 'yx', E: 'recip', I: 'tan', '(i)': 'cos', MATRIX: 'chs', RESULT: 'eex', DIM: 'sin', 'RAN#': 'enter' };

export function run(e, seq) {
  for (const tok of seq.split(/\s+/).filter(Boolean)) {
    if (/^[0-9.]+$/.test(tok)) for (const c of tok) e.press(c === '.' ? 'dot' : c);
    else if (ARGS[tok]) e.press(ARGS[tok]);
    else if (find(e, tok)) press(e, tok);
    else e.press(tok);
  }
  return e;
}

export const disp = (e) => e.state.display;
export const E15 = () => createEngine({ profile: '15c', locale: 'us' });

// Roda cada passo [teclas, visor esperado] na mesma calculadora e confere o visor.
export function steps(assert, e, list) {
  for (const [seq, shown] of list) {
    run(e, seq);
    assert.equal(disp(e), shown, `depois de "${seq}"`);
  }
  return e;
}

// Imaginária de X no visor (f (i) some na tecla seguinte).
export function imag(e) {
  run(e, 'showIm');
  const text = disp(e);
  e.temp = null;
  return text;
}

export const errorOf = (e, seq) => {
  run(e, seq);
  const code = e.state.error?.code ?? null;
  if (code !== null) e.press('bsp'); // qualquer tecla apaga o erro
  return code;
};
