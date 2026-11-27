// HP-10C: exemplos do Owner's Handbook (páginas impressas no nome). Ficha: docs/referencia/hp10c-11c.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { restoreEngine } from '../../src/engine/engines.js';
import { supportsOp } from '../../src/engine/enginesci.js';
import { getProfile } from '../../src/engine/profiles.js';
import { lineText, memInfo } from '../../src/engine/programsci.js';
import { E10, run, disp, steps, find } from './sci-helpers.js';

const on = (list, e = E10()) => steps(assert, e, list);
// grava do zero: entra em PRGM, apaga, digita e volta para RUN (que vai à linha 00)
const prog = (keys, e = E10()) => run(e, `pr clearPrgm ${keys} pr`);
const lines = (e, n) => e.prog.slice(0, n).map((l, i) => lineText(i + 1, l, getProfile('10c')));

// operações que a ficha (§1.2) lista para a 10C
const OPS_10C = new Set([
  'sqrt', 'exp', 'pow10', 'yx', 'recip', 'chs', 'div', 'pct', 'gto', 'sin', 'cos', 'tan', 'eex', 'mul', 'rs', 'sst', 'rdown', 'swap',
  'clx', 'enter', 'sub', 'on', 'f', 'pr', 'sto', 'rcl', 'dot', 'sigmaPlus', 'add', 'd0', 'd1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8', 'd9',
  'sq', 'ln', 'log', 'toHms', 'fromHms', 'pi', 'fix', 'sci', 'eng', 'testLe', 'toRect', 'toPolar', 'asin', 'acos', 'atan', 'nfact',
  'deg', 'rad', 'grd', 'testEq0', 'pse', 'bst', 'clearPrgm', 'clearReg', 'clearPrefix', 'lstx', 'estX', 'estY', 'linReg', 'toRad',
  'mem', 'int', 'frac', 'mean', 'sdev', 'sigmaMinus', 'toDeg',
]);

test('perfil 10C: 39 teclas, só f, nada exclusivo da 11C', () => {
  const p = getProfile('10c');
  assert.equal(p.keys.length, 39);
  assert.deepEqual([p.maxLines, p.baseLines, p.regCount], [79, 9, 10]);
  assert.deepEqual(p.title, ['10C', 'Calc RPN']);
  assert.equal(p.label, 'Calc 10c');
  assert.deepEqual(p.tests, ['testLe', 'testEq0']);
  assert.equal(p.keyById.has('g'), false);
  const found = new Set();
  for (const k of p.keys) {
    assert.deepEqual(Object.keys(k.ops).filter((l) => l !== 'none' && l !== 'f'), [], k.id);
    for (const op of Object.values(k.ops)) {
      assert.ok(OPS_10C.has(op), `${k.id}: ${op} não está na ficha`);
      if (op !== 'f' && op !== 'on') assert.ok(supportsOp(op), op);
      found.add(op);
    }
  }
  assert.deepEqual([...OPS_10C].filter((op) => !found.has(op)), []); // nada da ficha ficou sem tecla
  for (const op of ['gsb', 'lbl', 'testGt', 'testLt0', 'user', 'idx', 'ran', 'perm', 'hyp', 'dpct', 'rnd', 'abs', 'bsp', 'rup']) {
    assert.equal(find(E10(), op), null, op);
  }
});

test('digitação com o ponto no fim e contas (10C p.16-18)', () => {
  on([['45', '45.'], ['log', '1.6532']]);
  on([['2', '2.'], ['enter', '2.0000'], ['3', '3.'], ['div', '0.6667']]);
  on([['9 enter 17 add', '26.0000'], ['4 sub', '22.0000'], ['23 add', '45.0000'], ['4 div', '11.2500']]);
  on([['6 enter 7 add', '13.0000'], ['9 enter 3 sub', '6.0000'], ['mul', '78.0000']]);
  on([['6.6262 eex', '6.6262 00'], ['34', '6.6262 34'], ['chs', '6.6262 -34'], ['enter', '6.6262 -34'], ['50 mul', '3.3131 -32']]);
});

test('erro e LAST X (10C p.20, p.29, p.34)', () => {
  on([['4 chs sqrt', 'Error 0'], ['enter', '-4.0000']]);
  on([['287 enter 12.9 div', '22.2481'], ['lstx', '12.9000'], ['mul', '287.0000'], ['13.9 div', '20.6475']]);
  on([
    ['18 sto 0', '18.0000'], ['3 sto div 0 rcl 0', '6.0000'], ['4 sto mul 0 rcl 0', '24.0000'],
    ['sto add 0 rcl 0', '48.0000'], ['40 sto sub 0 rcl 0', '8.0000'],
  ]);
});

test('funções (10C p.37-43)', () => {
  on([['25 recip', '0.0400'], ['8 nfact', '40,320.0000'], ['3.9 sqrt', '1.9748'], ['12.3 sq', '151.2900']]);
  on([['40.5 toRad', '0.7069'], ['toDeg', '40.5000']]);
  on([['45 ln', '3.8067'], ['3.4012 exp', '30.0001'], ['12.4578 log', '1.0954'], ['3.1354 pow10', '1,365.8405']]);
  on([['15 enter 3 pct', '0.4500'], ['add', '15.4500']]);
  on([['2 enter 1.4 yx', '2.6390'], ['2 enter 1.4 chs yx', '0.3789'], ['2 chs enter 3 yx', '-8.0000'], ['2 enter 3 recip yx', '1.2599']]);
  on([['5 enter 10 toPolar', '11.1803'], ['swap', '26.5651']]);
  on([['30 enter 12 toRect', '10.3923'], ['swap', '6.0000']]);
  on([['123.4567 int', '123.0000'], ['lstx frac', '0.4567'], ['17.553 toHms', '17.3311'], ['fromHms', '17.5530']]);
  on([['rad pi cos', '-1.0000'], ['grd 100 sin', '1.0000'], ['deg 30 sin', '0.5000'], ['asin', '30.0000']]);
  on([['0.5 acos', '60.0000'], ['1 atan', '45.0000'], ['45 tan', '1.0000']]);
  on([['5 enter 7 clx', '0.0000'], ['3 add', '8.0000']]); // CLx não deixa a pilha subir (p.99)
  for (const seq of ['3 chs nfact', '2.5 nfact', '0 recip', '2 asin', '0 ln']) on([[seq, 'Error 0']]);
  on([['70 nfact', '9.999999 99']]);
});

test('estatística (10C p.44-53)', () => {
  const e = E10();
  run(e, 'clearReg fix 3');
  for (const [y, x] of [['1.761', '5.552'], ['1.775', '5.963'], ['1.792', '6.135'], ['1.884', '6.313'], ['1.943', '6.713']]) run(e, `${y} enter ${x} sigmaPlus`);
  assert.equal(disp(e), '5.000');
  on([['rcl 1', '30.676'], ['rcl 2', '188.939'], ['rcl 3', '9.155'], ['rcl 4', '16.788'], ['rcl 5', '56.292']], e);
  on([['1.943 enter 6.713 sigmaMinus', '4.000'], ['1.946 enter 6.713 sigmaPlus', '5.000']], e);
  on([['mean', '6.135'], ['swap', '1.832'], ['sdev', '0.429'], ['swap', '0.080'], ['linReg', '0.777'], ['swap', '0.172']], e);
  on([['7.142 estY', '2.005'], ['swap', '0.921'], ['1.8 estX', '5.951'], ['swap', '0.921']], e);
  for (const seq of ['mean', 'sdev', 'linReg', '2 estX', '2 estY']) on([[seq, 'Error 2']]);
});

test('formatos (10C p.55-57)', () => {
  on([['123.4567895 sci 2', '1.23 02'], ['sci 4', '1.2346 02'], ['sci 6', '1.234568 02'], ['fix 0', '123.']]);
  on([['.012345 eng 1', '12. -03'], ['eng 3', '12.35 -03'], ['fix 4', '0.0123']]);
});

test('CLEAR REG zera registradores, pilha e LAST X (10C p.33)', () => {
  const e = on([['5 sto 1 enter 6 add clearReg', '0.0000']]);
  const s = e.state.stack;
  assert.deepEqual([s.x, s.y, s.z, s.t, s.lastX], [0, 0, 0, 0, 0]);
  on([['rcl 1', '0.0000']], e);
});

test('memória inicial: 9 linhas com GTO 00 e MEM P-09 r-10 (10C p.67-69)', () => {
  const e = E10();
  assert.equal(e.prog.length, 9);
  assert.deepEqual(lines(e, 2), ['01- 22 00', '02- 22 00']);
  on([['mem', 'P-09 r-10']], e);
  on([['pr', '00-'], ['sst', '01- 22 00'], ['bst', '00-'], ['bst', '09- 22 00'], ['pr', '0.0000']], e);
  on([['rs', '0.0000']], e); // memória só com GTO 00: para na linha 00
  assert.equal(e.state.pc, 0);
});

test('programa de temperatura, R/S e SST (10C p.61-73)', () => {
  const e = E10();
  on([['pr clearPrgm', '00-'], ['enter', '01-  36'], ['1', '02-  1'], ['dot', '03-  48']], e);
  run(e, '8 mul 32 add pr');
  assert.deepEqual(lines(e, 9), ['01-  36', '02-  1', '03-  48', '04-  8', '05-  20', '06-  3', '07-  2', '08-  40', '09- 22 00']);
  assert.equal(e.state.pc, 0);
  on([['35.7 rs', '96.2600'], ['4.3 rs', '39.7400']], e);
  on([['35.7 sst', '35.7000'], ['sst', '1.'], ['sst', '1.'], ['sst', '1.8'], ['sst', '64.2600']], e);
  assert.equal(e.takePauses()[0], '01-  36');
});

test('latas: memória cresce de 7 em 7 e soma em registradores (10C p.73-75)', () => {
  const e = prog('sq pi mul sto 4 sto add 1 rs mul pse sto add 2 rcl 0 div 2 mul rcl 4 2 mul add sto add 3');
  assert.deepEqual(lines(e, 5), ['01- 42 11', '02- 42 16', '03-  20', '04- 44  4', '05-44 40  1']);
  assert.equal(e.prog.length, 23);
  on([['mem', 'P-23 r-08']], e);
  on([['clearReg 2.5 sto 0 rs', '19.6350'], ['8 rs', '164.9336']], e);
  assert.deepEqual(e.takePauses(), ['157.0796']);
  on([['4 sto 0 rs', '50.2655'], ['10.5 rs', '364.4247'], ['4.5 sto 0 rs', '63.6173'], ['4 rs', '240.3318']], e);
  on([['rcl 1', '133.5177'], ['rcl 2', '939.3362'], ['rcl 3', '769.6902']], e);
});

test('laço de decaimento com GTO nn (10C p.78-80)', () => {
  const e = prog('sto 0 rcl 0 pse 2 ln 8 div mul chs exp rcl 1 mul pse 4 sto add 0 gto 02');
  assert.equal(lineText(16, e.prog[15], getProfile('10c')), '16- 22 02');
  run(e, '100 sto 1 fix 3 4 rs');
  assert.deepEqual(e.takePauses().slice(0, 6), ['4.000', '70.711', '8.000', '50.000', '12.000', '35.355']);
  assert.equal(e.state.error, null);
});

test('comissão com x≤y e edição por substituição (10C p.85-95)', () => {
  const e = prog('rcl 0 swap testLe gto 07 rcl 2 gto 08 rcl 1 pct');
  run(e, 'fix 2 1000 sto 0 10 sto 1 12.5 sto 2');
  on([['500 rs', '50.00'], ['1000 rs', '100.00'], ['1500 rs', '187.50']], e);
  on([['pr gto dot 07', '07- 45  1'], ['rs', '08-  31'], ['pct', '09-  21']], e); // substitui, não insere
  assert.equal(e.prog.length, 9);
  on([['pr 500 rs', '10.00'], ['rs', '50.00']], e);
});

test('x=0 e GTO no teclado (10C p.69-70, p.81)', () => {
  const e = prog('testEq0 gto 05 1 gto 00 2');
  on([['0 rs', '2.0000'], ['enter 7 rs', '1.0000']], e);
  run(e, 'gto 05');
  assert.equal(e.state.pc, 5);
  on([['rs', '2.0000'], ['gto 10', 'Error 4']], e);
  on([['enter pr gto dot 04', '04- 22 00'], ['gto dot 99', 'Error 4']], e);
});

test('limites: 79 linhas, registrador convertido (Error 5) e estatística (Error 3) (10C p.68-69, p.102-103)', () => {
  const e = E10();
  run(e, '5 sto 9 pr clearPrgm');
  for (let i = 0; i < 10; i++) e.press('1');
  run(e, 'pr');
  assert.equal(e.prog.length, 16);
  on([['rcl 9', 'Error 5'], ['enter 2 sto 8', '2.0000']], e);
  run(e, 'pr gto dot 10');
  for (let i = 0; i < 28; i++) e.press('1');
  run(e, 'pr');
  assert.equal(e.prog.length, 44);
  on([['2 sigmaPlus', 'Error 3'], ['enter mem', 'P-44 r-05']], e);
  run(e, 'pr gto dot 38');
  for (let i = 0; i < 41; i++) e.press('1');
  assert.equal(e.prog.length, 79);
  assert.equal(e.state.error, null);
  on([['mem', 'P-79 r-00'], ['1', 'Error 4']], e);
  assert.equal(e.prog.length, 79);
  on([['enter clearPrgm', '00-'], ['mem', 'P-09 r-10'], ['pr rcl 9', '0.0000']], e);
  assert.deepEqual(memInfo(79, getProfile('10c')), { free: 0, regs: 0, next: '' });
});

test('estado da 10C: restaura e recusa memória ou linha impossíveis', () => {
  const e = prog('sq rs');
  run(e, '3 rs');
  const r = restoreEngine(e.serialize());
  assert.equal(r.profile, '10c');
  assert.deepEqual(r.state, e.state);
  const o = JSON.parse(e.serialize());
  const stop = ['gto', '0', '0'];
  for (const bad of [{ prog: Array(10).fill(stop) }, { prog: [] }, { prog: Array(86).fill(stop) },
    { prog: [...Array(8).fill(stop), ['f', 'sst', '1']] }, { prog: [...Array(8).fill(stop), ['g', 'sqrt']] },
    { prog: [...Array(8).fill(stop), ['gsb', '1']] }, { regs: Array(20).fill(0) }]) {
    assert.throws(() => restoreEngine(JSON.stringify({ ...o, ...bad })), /inválido/, JSON.stringify(bad).slice(0, 60));
  }
});

test('não programáveis na 10C não viram linha (10C p.76)', () => {
  const e = prog('1');
  const antes = JSON.stringify(e.prog);
  run(e, 'pr mem sst bst clearPrefix gto dot 05');
  assert.equal(JSON.stringify(e.prog), antes);
  e.backspace(); // a 10C não apaga linhas
  assert.equal(JSON.stringify(e.prog), antes);
});
