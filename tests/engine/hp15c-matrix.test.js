// HP-15C, matrizes: exemplos da Seção 12 do manual (páginas nos nomes). Ficha: hp15c.md, §5.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { restoreEngine } from '../../src/engine/engines.js';
import { E15, run, disp, steps, errorOf } from './sci15-helpers.js';

const elements = (e, name) => e.mats[name].data;
// dimensiona e preenche uma matriz em ordem, no modo USER (como o manual faz)
function fill(e, name, rows) {
  run(e, `${rows.length} enter ${rows[0].length} dim ${name} matrix 1`);
  if (!e.user) run(e, 'user');
  for (const v of rows.flat()) run(e, `${Math.abs(v)}${v < 0 ? ' chs' : ''} sto ${name}`);
  run(e, 'user');
  return e;
}
const shown = (e, name) => elements(e, name).map((v) => Number(v.toFixed(4)));

test('resolver AX = B (p.138-140)', () => {
  const e = E15();
  run(e, 'cf 8');
  fill(e, 'A', [[3.8, 7.2], [1.3, -0.9]]);
  fill(e, 'B', [[16.5], [-22.1]]);
  steps(assert, e, [['result C', '-22.1000'], ['rcl MATRIX B', 'b 2 1'], ['rcl MATRIX A', 'A 2 2'], ['div', 'C 2 1']]);
  assert.equal(e.mats.A.lu !== null, true, 'a matriz dos coeficientes vira LU');
  run(e, 'matrix 1 user');
  steps(assert, e, [['rcl C', '-11.2887'], ['rcl C', '8.2496']]);
  run(e, 'user matrix 0');
  assert.deepEqual(e.state.matrices, []);
});

test('dimensionar, mostrar e redimensionar (p.141-143)', () => {
  const e = E15();
  steps(assert, e, [['2 enter 3 dim A', '3.0000'], ['rcl MATRIX B', 'b 0 0'], ['rcl DIM A', '3.0000'], ['swap', '2.0000']]);
  fill(e, 'A', [[1, 2, 3], [4, 5, 6]]);
  run(e, '2 enter 2 dim A');
  assert.deepEqual(elements(e, 'A'), [1, 2, 3, 4]);
  run(e, '2 enter 4 dim A');
  assert.deepEqual(elements(e, 'A'), [1, 2, 3, 4, 0, 0, 0, 0]);
  run(e, '0 dim A');
  assert.deepEqual(e.mats.A.rows, 0);
});

test('guardar e chamar em ordem, com o número do elemento no visor (p.144-145)', () => {
  const e = E15();
  run(e, '2 enter 3 dim A matrix 1 user 1 sto A');
  assert.deepEqual(e.takePauses(), ['A  1,1']);
  run(e, '2 sto A 3 sto A 4 sto A 5 sto A 6 sto A');
  assert.deepEqual([e.state.regs[0], e.state.regs[1]], [1, 1], 'volta a 1,1');
  steps(assert, e, [1, 2, 3, 4, 5, 6].map((v) => ['rcl A', `${v}.0000`]));
});

test('um elemento por R0 e R1 ou pela pilha (p.145-147)', () => {
  const e = E15();
  fill(e, 'A', [[1, 2, 3], [4, 5, 6]]);
  run(e, '2 sto 0 3 sto 1 9 sto A');
  assert.equal(disp(e), '9.0000');
  steps(assert, e, [['rcl A', '9.0000'], ['2 enter 1 rcl g A', '4.0000']]);
  const s = E15();
  fill(s, 'A', [[1, 2, 3], [4, 5, 6]]);
  run(s, 'clx 4 enter 7 enter 2 enter 3 sto g A');
  assert.deepEqual([s.state.stack.x, s.state.stack.y], [7, 4]);
  assert.equal(elements(s, 'A')[5], 7);
  assert.equal(errorOf(s, '3 enter 1 rcl g A'), 3);
  assert.equal(errorOf(s, '9 sto 0 rcl A'), 3);
});

test('um número em todos os elementos e cópia de matriz (p.147, p.149)', () => {
  const e = E15();
  fill(e, 'A', [[1, 2, 3], [4, 5, 9]]);
  steps(assert, e, [['rcl MATRIX A', 'A 2 3'], ['sto MATRIX B', 'A 2 3'], ['rcl MATRIX B', 'b 2 3']]);
  assert.deepEqual(elements(e, 'B'), elements(e, 'A'));
  run(e, '7 sto MATRIX B');
  assert.deepEqual(elements(e, 'B'), [7, 7, 7, 7, 7, 7]);
});

test('transposta (p.151)', () => {
  const e = E15();
  fill(e, 'B', [[1, 2, 3], [4, 5, 9]]);
  steps(assert, e, [['rcl MATRIX B', 'b 2 3'], ['matrix 4', 'b 3 2']]);
  assert.deepEqual(elements(e, 'B'), [1, 4, 2, 5, 3, 9]);
});

test('escalar, subtração e produto AᵀB (p.152-155)', () => {
  const e = E15();
  fill(e, 'A', [[1, 2, 3], [4, 5, 9]]);
  steps(assert, e, [['result B rcl MATRIX A 2 mul', 'b 2 3'], ['1 sub', 'b 2 3']]);
  assert.deepEqual(elements(e, 'B'), [1, 3, 5, 7, 9, 17]);
  steps(assert, e, [['result C rcl MATRIX B rcl MATRIX A sub', 'C 2 3']]);
  assert.deepEqual(elements(e, 'C'), [0, 1, 2, 3, 4, 8]);
  steps(assert, e, [['rcl MATRIX A rcl MATRIX B result C matrix 5', 'C 3 3']]);
  assert.deepEqual(elements(e, 'C'), [29, 39, 73, 37, 51, 95, 66, 90, 168]);
});

test('escalar em Y: s − m e s × inversa (p.152)', () => {
  const e = E15();
  fill(e, 'A', [[4, 7], [2, 6]]);
  run(e, 'result B 10 enter rcl MATRIX A sub');
  assert.deepEqual(elements(e, 'B'), [6, 3, 8, 4]);
  run(e, '10 enter rcl MATRIX A div');
  assert.deepEqual(shown(e, 'B'), [6, -7, -2, 4]);
  run(e, 'rcl MATRIX A 2 div');
  assert.deepEqual(elements(e, 'B'), [2, 3.5, 1, 3]);
  assert.equal(errorOf(e, 'rcl MATRIX A 0 div'), 0);
});

test('três semanas de entregas: AD = B (p.157-159)', () => {
  const e = E15();
  fill(e, 'A', [[1, 1], [0.24, 0.86]]);
  fill(e, 'B', [[274, 233, 331], [120.32, 112.96, 151.36]]);
  steps(assert, e, [['result D rcl MATRIX B rcl MATRIX A div', 'd 2 3']]);
  run(e, 'matrix 1 user');
  steps(assert, e, [186, 141, 215, 88, 92, 116].map((v) => ['rcl D', `${v}.0000`]));
});

test('pilha nas contas com matrizes (p.174-176)', () => {
  const e = E15();
  fill(e, 'A', [[4, 7], [2, 6]]);
  fill(e, 'B', [[1, 0], [0, 1]]);
  run(e, 'result C 4 enter 5 enter rcl MATRIX B rcl MATRIX A mul');
  assert.deepEqual([e.state.stack.x, e.state.stack.y, e.state.stack.z, e.state.stack.lastX], ['C', 5, 4, 'A']);
  run(e, 'rdown rcl MATRIX A recip');
  assert.deepEqual([e.state.stack.x, e.state.stack.y, e.state.stack.lastX], ['C', 5, 'A']);
  run(e, 'matrix 4');
  assert.deepEqual([e.state.stack.x, e.state.stack.y, e.state.stack.lastX], ['C', 5, 'A'], 'no lugar: nada se move');
});

test('normas e determinante põem o número em X e a matriz em LAST X (p.150, p.174)', () => {
  const e = E15();
  fill(e, 'A', [[1, -2], [3, 4]]);
  steps(assert, e, [['rcl MATRIX A matrix 7', '7.0000'], ['rcl MATRIX A matrix 8', '5.4772']]);
  run(e, 'result B rcl MATRIX A matrix 9');
  assert.equal(disp(e), '10.0000');
  assert.equal(e.state.stack.lastX, 'A');
  assert.deepEqual(elements(e, 'A'), [1, -2, 3, 4], 'a matriz fica; a LU vai para o resultado');
  steps(assert, e, [['rcl MATRIX B', 'b-- 2 2'], ['matrix 9', '10.0000']]);
});

test('inversa da LU é a mesma da original (p.160)', () => {
  const e = E15();
  fill(e, 'A', [[4, 7], [2, 6]]);
  run(e, 'result B rcl MATRIX A recip');
  const direct = [...elements(e, 'B')];
  run(e, 'result C rcl MATRIX A matrix 9 result D rcl MATRIX C recip');
  assert.deepEqual(elements(e, 'D'), direct);
});

test('resíduo (p.159)', () => {
  const e = E15();
  fill(e, 'A', [[1, 2]]);
  fill(e, 'B', [[3], [2]]);
  fill(e, 'C', [[10]]);
  steps(assert, e, [['result C rcl MATRIX A rcl MATRIX B matrix 6', 'C 1 1']]);
  assert.deepEqual(elements(e, 'C'), [3]);
});

test('matriz complexa: ZC → ZP → Z̃, inversa e volta (p.163-166)', () => {
  const e = E15();
  run(e, 'matrix 0');
  fill(e, 'A', [[4, 3, 7, -2], [1, 5, 3, 8]]);
  steps(assert, e, [['rcl MATRIX A', 'A 2 4'], ['perm', 'A 4 2']]);
  assert.deepEqual(elements(e, 'A'), [4, 7, 1, 3, 3, -2, 5, 8]);
  steps(assert, e, [['matrix 2', 'A 4 4'], ['result B recip', 'b 4 4'], ['matrix 3', 'b 4 2']]);
  assert.deepEqual(shown(e, 'B'), [-0.0254, 0.242, -0.0122, -0.1017, -0.2829, -0.0022, 0.1691, -0.1315]);
  // Z · Z⁻¹ = identidade (p.167-168)
  steps(assert, e, [['rcl MATRIX A rcl MATRIX B result C mul', 'C 4 2']]);
  [1, 0, 0, 1, 0, 0, 0, 0].forEach((v, i) => assert.ok(Math.abs(elements(e, 'C')[i] - v) < 1e-8, `elemento ${i}: ${elements(e, 'C')[i]}`));
  run(e, 'rcl MATRIX C comb');
  assert.equal(disp(e), 'C 2 4');
});

test('circuito do estudante Dimmer: AX = B complexo (p.169-171)', () => {
  const e = E15();
  fill(e, 'A', [[10, 0], [0, 0], [200, -200], [-200, 170]]); // o segundo laço só tem parte imaginária (200 − 30)i
  run(e, '4 enter 1 dim B 0 sto MATRIX B 5 enter 1 enter 1 sto g B');
  steps(assert, e, [['rcl MATRIX B', 'b 4 1'], ['rcl MATRIX A', 'A 4 2'], ['matrix 2', 'A 4 4'], ['result C div', 'C 4 1'], ['comb', 'C 2 2']]);
  assert.deepEqual(shown(e, 'C'), [0.0372, 0.1311, 0.0437, 0.1543]);
  assert.equal(e._memory().uncommitted, 78 - 24, '24 registradores de matriz (p.171)');
});

test('operações com elemento como se fosse registrador (p.173)', () => {
  const e = E15();
  fill(e, 'A', [[1, 2], [3, 4]]);
  run(e, 'matrix 1 10 sto add A');
  assert.equal(elements(e, 'A')[0], 11);
  run(e, '100 rcl add A');
  assert.equal(disp(e), '111.0000');
  run(e, '5 xch A');
  assert.equal(disp(e), '11.0000');
  assert.equal(elements(e, 'A')[0], 5);
  run(e, 'dse A');
  assert.equal(elements(e, 'A')[0], 4);
});

test('descritor no registrador I: (i) e DIM I valem para a matriz (p.173)', () => {
  const e = E15();
  run(e, 'rcl MATRIX B sto I 2 enter 2 dim I matrix 1 7 sto (i)');
  assert.deepEqual(elements(e, 'B'), [7, 0, 0, 0]);
  steps(assert, e, [['1 enter 1 rcl g (i)', '7.0000'], ['rcl DIM I', '2.0000'], ['rcl I', 'b 2 2']]);
});

test('testes com descritores (p.174)', () => {
  const outcome = (setup, t) => {
    const e = E15();
    run(e, `pr clearPrgm lbl A ${t} gto 1 0 rtn lbl 1 1 rtn pr`);
    run(e, `${setup} gsb A`);
    assert.equal(e.state.error, null);
    return disp(e).startsWith('1');
  };
  assert.equal(outcome('rcl MATRIX A', 'testEq0'), false);
  assert.equal(outcome('rcl MATRIX A', 'test 0'), true);
  assert.equal(outcome('rcl MATRIX A rcl MATRIX A', 'test 5'), true);
  assert.equal(outcome('rcl MATRIX A rcl MATRIX B', 'test 5'), false);
  assert.equal(outcome('rcl MATRIX A rcl MATRIX B', 'test 6'), true);
  const e = E15();
  assert.equal(errorOf(e, 'rcl MATRIX A test 1'), 1);
});

test('laço em programa: a linha "u" pula a seguinte no último elemento (p.176-177)', () => {
  const e = E15();
  fill(e, 'D', [[1, 2], [3, 4]]);
  run(e, 'pr clearPrgm lbl A matrix 1 lbl 4 rcl D sq user sto D user gto 4 rtn pr');
  // a linha "rcl D" é gravada sem USER; só o STO avança e fecha o laço
  assert.deepEqual(e.prog.map((l) => l[0] === 'u'), [false, false, false, false, false, true, false, false]);
  run(e, 'gsb A');
  assert.equal(e.state.error, null);
  assert.deepEqual(elements(e, 'D'), [1, 4, 9, 16]);
});

test('MATRIX 7 e 8 em programa pulam a linha seguinte quando X é número (p.177)', () => {
  const e = E15();
  run(e, 'pr clearPrgm lbl A matrix 7 gto 1 0 rtn lbl 1 1 rtn pr');
  run(e, '5 gsb A');
  assert.equal(disp(e), '0.0000');
  run(e, '2 enter 2 dim A rcl MATRIX A gsb A');
  assert.equal(disp(e), '1.0000');
});

test('operação não matricial sobre matriz é Error 1', () => {
  for (const seq of ['sin', 'sqrt', '2 yx', 'int', 'rnd', 'sigmaPlus', 'pct', 'sto 1 5 sto add 1', 'sto 1 rcl add 1', 'cplx', 'swapIm', 'dim (i)', 'sto g A']) {
    const e = E15();
    run(e, '2 enter 2 dim A rcl MATRIX A');
    assert.equal(errorOf(e, seq), 1, seq);
    assert.doesNotMatch(disp(e), /NaN|undefined/, seq);
  }
  const y = E15();
  run(y, '2 enter 2 dim A rcl MATRIX A 2');
  assert.equal(errorOf(y, 'perm'), 1);
});

test('argumento matricial impróprio é Error 11', () => {
  const setup = () => {
    const e = E15();
    run(e, '2 enter 3 dim A 3 enter 3 dim B');
    return e;
  };
  for (const seq of ['rcl MATRIX A recip', 'rcl MATRIX A rcl MATRIX B add', 'rcl MATRIX B rcl MATRIX A mul', 'result A rcl MATRIX A rcl MATRIX B mul', '5 matrix 4', '5 matrix 9', '5 sto RESULT', 'rcl MATRIX A rcl MATRIX A matrix 5', 'rcl MATRIX A matrix 3', 'rcl MATRIX A matrix 9', '2 enter 2 dim I']) {
    assert.equal(errorOf(setup(), seq), 11, seq);
  }
});

test('sem memória para a matriz é Error 10 e nada muda (p.148, p.216)', () => {
  const e = E15();
  assert.equal(errorOf(e, '9 enter 9 dim A'), 10);
  assert.equal(e.mats.A.rows, 0);
  run(e, '8 enter 8 dim A');
  assert.equal(errorOf(e, 'result B rcl MATRIX A 2 mul'), 10);
  assert.equal(e.mats.B.rows, 0);
  assert.equal(errorOf(e, '40 dim (i)'), 10);
  assert.equal(e.state.dd, 19);
  run(e, 'matrix 0 mem');
  assert.equal(disp(e), '19 78 00-0');
});

test('CHS troca o sinal de todos os elementos (p.150)', () => {
  const e = E15();
  fill(e, 'A', [[1, -2], [0, 4]]);
  run(e, 'rcl MATRIX A chs');
  assert.deepEqual(elements(e, 'A'), [-1, 2, 0, -4]);
  assert.equal(disp(e), 'A 2 2');
});

test('STO RESULT e RCL RESULT (p.148)', () => {
  const e = E15();
  steps(assert, e, [['rcl RESULT', 'A 0 0'], ['rcl MATRIX C sto RESULT', 'C 0 0'], ['clx rcl RESULT', 'C 0 0']]);
});

test('a calculadora com matrizes e LU sobrevive a salvar e abrir', () => {
  const e = E15();
  fill(e, 'A', [[4, 7], [2, 6]]);
  run(e, 'result B rcl MATRIX A matrix 9 rdown rcl MATRIX B sto 3');
  const copy = restoreEngine(e.serialize());
  assert.deepEqual(copy.state, e.state);
  run(copy, 'result C recip');
  assert.deepEqual(shown(copy, 'C'), [0.6, -0.7, -0.2, 0.4]);
});
