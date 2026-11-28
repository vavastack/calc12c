// Achados da revisão de fechamento da V3.4 (28/11/2026): um teste por achado aceito.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { restoreEngine } from '../../src/engine/engines.js';
import { E15, run, disp, errorOf } from './sci15-helpers.js';
import { cplx, ctrig, chyper } from '../../src/engine/complex.js';

const comPrograma = (corpo) => run(E15(), `pr clearPrgm ${corpo} pr`);
const reabre = (e) => restoreEngine(e.serialize());
const MAX = 9.999999999e99;

test('R/S na última linha dentro do SOLVE deixa um estado que abre, com programa e registradores', () => {
  const e = comPrograma('lbl 0 rs');
  run(e, '123 sto 0 1 enter 2 solve 0');
  const r = reabre(e);
  assert.equal(r.prog.length, 2);
  assert.equal(r.state.regs[0], 123);
});

test('SOLVE nunca guarda estimativa fora da faixa, e o estado continua abrindo', () => {
  const e = comPrograma('lbl 0 1 eex chs 9 9 mul recip rtn');
  run(e, '1 eex 9 9 enter 2 eex 9 9 solve 0');
  for (const v of [e.state.stack.x, e.state.stack.y, e.state.stack.z]) assert.ok(Math.abs(v) <= MAX, String(v));
  assert.doesNotThrow(() => reabre(e));
});

test('troca de sinal num polo é mostrada como raiz, com f(X) grande em Z (p.227)', () => {
  const e = comPrograma('lbl 0 recip rtn');
  run(e, '2 chs enter 1 solve 0');
  assert.equal(e.state.error, null);
  assert.ok(Math.abs(e.state.stack.z) > 1e9);
});

test('integral que não converge informa incerteza do tamanho da oscilação', () => {
  const e = comPrograma('lbl 0 recip rtn');
  run(e, '0 enter 1 integ 0');
  assert.ok(e.state.stack.y > 0.1, `incerteza ${e.state.stack.y}`);
});

test('função que não termina é interrompida e o visor avisa', () => {
  const e = comPrograma('lbl 5 gto 5');
  run(e, '1 enter 2 integ 5');
  assert.equal(disp(e), 'Interrompido');
  assert.doesNotThrow(() => reabre(e));
});

test('R/S numa sub-rotina da função guarda o retorno: R/S de novo termina como no teclado', () => {
  const e = comPrograma('lbl 0 gsb 1 7 rtn lbl 1 rs 8 rtn');
  run(e, '1 enter 2 solve 0 rs');
  assert.equal(e.state.stack.x, 7);
  assert.equal(e.pc, 0);
});

test('os registradores da integral ficam reservados enquanto ela roda: DIM (i) dá Error 10', () => {
  const e = comPrograma('lbl 0 9 6 dim (i) rtn');
  run(e, '7 3 dim (i)');
  assert.equal(errorOf(e, '0 enter 1 integ 0'), 10);
  assert.equal(e.dd, 73);
  assert.doesNotThrow(() => reabre(e));
});

test('potência complexa que estoura satura com a flag 9, como a real', () => {
  const e = run(E15(), 'g 4 8 1 eex 9 9 enter 6 yx');
  assert.equal(e.state.stack.x, MAX);
  assert.equal(e.state.blink, true);
});

test('T traz o Y da última execução da função (p.226)', () => {
  const e = comPrograma('lbl 0 3 sub rtn'); // no fim, Y guarda o x da última avaliação
  run(e, '0 enter 10 solve 0');
  assert.equal(e.state.display, '3.0000');
  assert.ok(Math.abs(e.state.stack.t - 3) < 0.01, `T = ${e.state.stack.t}`);
});

test('fita adulterada com NaN no texto é recusada', () => {
  for (const profile of [E15(), restoreEngine(run(E15(), '2').serialize())]) {
    run(profile, '2 enter 3 add');
    const o = JSON.parse(profile.serialize());
    o.tape[0].text = 'NaN';
    assert.throws(() => restoreEngine(JSON.stringify(o)), /inválido/);
  }
});

// Achados do Opus (28/11/2026)
test('tan complexa perto de π/2 não perde algarismos nem troca de eixo', () => {
  for (const x of [1.57079632, 1.5707963, 1.570796327]) {
    const r = ctrig('tan', cplx(x, 0));
    assert.ok(Math.abs(r.re / Math.tan(x) - 1) < 1e-8, `${x}: ${r.re}`);
    assert.equal(r.im, 0);
  }
  const quase = ctrig('tan', cplx(1.57079632, 1e-12));
  assert.ok(Math.abs(quase.re / Math.tan(1.57079632) - 1) < 1e-2, String(quase.re));
});

test('asinh e asin complexas com argumento grande não perdem algarismos nem dão erro', () => {
  for (const x of [1000, 1e6, 1e8]) {
    assert.ok(Math.abs(chyper('asinh', cplx(x, 0)).re - Math.asinh(x)) < 1e-8, `asinh ${x}`);
    const r = ctrig('asin', cplx(0, x));
    assert.equal(r.re, 0);
    assert.ok(Math.abs(r.im - Math.asinh(x)) < 1e-8, `asin ${x}i: ${r.im}`);
  }
});

test('asin continua ímpar e com os ramos do manual', () => {
  for (const z of [cplx(0.5, 0.3), cplx(2, 1), cplx(2.404, 0), cplx(0.2, 0)]) {
    const a = ctrig('asin', z);
    const b = ctrig('asin', cplx(-z.re, -z.im));
    assert.ok(Math.abs(a.re + b.re) < 1e-9 && Math.abs(a.im + b.im) < 1e-9, JSON.stringify(z));
    const volta = ctrig('sin', a);
    assert.ok(Math.abs(volta.re - z.re) < 1e-8 && Math.abs(volta.im - z.im) < 1e-8, JSON.stringify(volta));
  }
});
