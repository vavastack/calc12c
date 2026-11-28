// Achados da revisão de fechamento da V3.3 (Codex, 27/11/2026): um teste por achado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { restoreEngine } from '../../src/engine/engines.js';
import { E11, E10, run, disp } from './sci-helpers.js';

const reabre = (e) => restoreEngine(e.serialize());

test('EEX fora da faixa: X fica nos limites e o estado continua abrindo', () => {
  for (const novo of [E11, E10]) {
    const e = run(novo(), '99 eex 99 enter');
    assert.equal(e.state.stack.x, 9.999999999e99);
    assert.equal(reabre(e).state.stack.x, 9.999999999e99);
    run(e, '99 eex 99 sto 0');
    assert.equal(e.state.regs[0], 9.999999999e99);
    const b = run(novo(), '0.1 eex 99 chs enter');
    assert.equal(b.state.stack.x, 0);
    assert.doesNotThrow(() => reabre(b));
  }
});

test('GSB I com RI entre -1 e 0 procura o rótulo 0: sem rótulo, Error 4', () => {
  const e = run(E11(), 'pr lbl sqrt gsb idx pr');
  run(e, '0.5 chs sto idx labelA');
  assert.equal(disp(e), 'Error 4');
});

test('editar o programa suspenso descarta os retornos e o estado continua abrindo', () => {
  const e = run(E11(), 'pr lbl sqrt gsb exp rtn lbl exp rs rtn pr labelA pr bsp bsp bsp bsp bsp');
  assert.doesNotThrow(() => reabre(e));
  assert.equal(reabre(e).prog.length, e.prog.length);
});

test('o fim da memória dentro de uma sub-rotina retorna, rodando ou passo a passo', () => {
  const programa = 'pr lbl sqrt gsb exp 3 add rtn lbl exp 2 pr';
  const direto = run(E11(), `${programa} labelA`);
  assert.equal(direto.state.stack.x, 5);
  const passo = run(E11(), `${programa} gto sqrt sst sst sst sst sst sst`);
  assert.equal(passo.state.stack.x, 5);
});

test('desvio padrão com radicando negativo dá Error 2', () => {
  for (const novo of [E11, E10]) {
    const e = run(novo(), '2 sto 0 3 sto 1 1 sto 2 4 sto 3 8 sto 4 sdev');
    assert.equal(disp(e), 'Error 2');
  }
});

test('dados iguais continuam com desvio zero (resíduo de arredondamento não é erro)', () => {
  const e = E11();
  for (let i = 0; i < 3; i++) run(e, '0.1 enter 0.1 sigma');
  run(e, 'sdev');
  assert.equal(disp(e), '0.0000');
});

test('estado salvo adulterado é recusado', () => {
  const base = () => JSON.parse(E11().serialize());
  const recusa = (muda) => {
    const o = base();
    muda(o);
    assert.throws(() => restoreEngine(JSON.stringify(o)), /inválido|inválida/);
  };
  recusa((o) => { o.stack.entering = true; o.stack.mant = '1'; o.stack.exp = { sign: '', digits: 12 }; });
  recusa((o) => { o.prog = [['on']]; });
  recusa((o) => { o.tape = [{ keys: 'x', label: 'x', value: 'Infinity', text: 'x' }]; });
});

// Achados do Opus (28/11/2026)
test('GTO pelo teclado descarta os retornos pendentes', () => {
  const programa = 'pr lbl sqrt gsb 1 9 rtn lbl 1 rs rtn lbl exp 5 rtn pr';
  const e = run(E11(), `${programa} labelA gto exp rs`);
  assert.equal(e.state.stack.x, 5);
  assert.deepEqual(e.ret, []);
});

test('STO com operação em .n ou em I não existe: não calcula nem digita', () => {
  for (const seq of ['5 sto add dot 1', '5 sto add tan']) {
    const e = run(E11(), seq);
    assert.equal(disp(e), '5');
    assert.equal(e.state.pending, null);
    assert.equal(e.state.regs[11], 0);
  }
});

test('modo USER: prefixo abandonado ainda roda o rótulo', () => {
  const e = run(E11(), 'pr lbl sqrt 7 rtn pr user');
  run(e, '4 sto sqrt');
  assert.equal(e.state.stack.x, 7);
});

test('f D roda o rótulo D (operação labelD)', () => {
  const e = run(E11(), 'pr lbl yx 4 rtn pr labelD');
  assert.equal(e.state.stack.x, 4);
});
