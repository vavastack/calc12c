// HP-11C programável: exemplos do Owner's Handbook (páginas impressas no nome). Ficha: docs/referencia/hp10c-11c.md, §11.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { restoreEngine } from '../../src/engine/engines.js';
import { supportsOp } from '../../src/engine/enginesci.js';
import { getProfile } from '../../src/engine/profiles.js';
import { isgStep, dseStep, lineText } from '../../src/engine/programsci.js';
import { E11, run, disp, steps } from './sci-helpers.js';

// Grava um programa do zero: entra em PRGM, apaga, digita e volta para RUN.
const prog = (keys, e = E11()) => run(e, `pr clearPrgm ${keys} pr`);
const lines = (e) => e.prog.map((l, i) => lineText(i + 1, l, getProfile(e.profile)));

test('ISG e DSE (11C p.128-134)', () => {
  assert.deepEqual(isgStep(0.005), { value: 1.005, skip: false });
  assert.deepEqual(isgStep(5.005), { value: 6.005, skip: true });
  assert.deepEqual(isgStep(2.05002), { value: 4.05002, skip: false });
  assert.deepEqual(isgStep(50.05002), { value: 52.05002, skip: true });
  assert.deepEqual(isgStep(6.00602), { value: 8.00602, skip: true });
  assert.deepEqual(dseStep(5), { value: 4, skip: false });
  assert.deepEqual(dseStep(1), { value: 0, skip: true });
  assert.deepEqual(dseStep(0.00002), { value: -2.00002, skip: true });
  assert.deepEqual(dseStep(6.00002), { value: 4.00002, skip: false });
  assert.deepEqual(isgStep(-2.00002), { value: 0.00002, skip: false });
  assert.deepEqual(isgStep(99950.50055), { value: 100005.5006, skip: true }); // o décimo dígito arredonda (p.134)
});

test('toda operação do teclado da 11C é tratada pelo motor', () => {
  for (const k of getProfile('11c').keys) {
    for (const [layer, op] of Object.entries(k.ops)) {
      if (['f', 'g', 'on'].includes(op)) continue;
      assert.ok(supportsOp(op), `${k.id} ${layer}: ${op}`);
    }
  }
});

test('gravar mostra linha e código; área do círculo (11C p.84-89)', () => {
  const e = E11();
  steps(assert, e, [
    ['pr clearPrgm', '000-'], ['lbl labelA', '001-42,21,11'], ['sq', '002- 43 11'], ['pi', '003- 42 16'],
    ['mul', '004-  20'], ['rtn', '005- 43 32'],
  ]);
  assert.equal(e.state.prgm, true);
  assert.equal(e.state.stack.x, 0); // nada foi executado
  steps(assert, e, [['pr', '0.0000'], ['7.5 labelA', '176.7146'], ['9 labelA', '254.4690'], ['15.3 labelA', '735.4154']]);
});

test('códigos de linha: três teclas, dígitos e abreviações (11C p.77-85)', () => {
  const e = prog('3 sto add 6 sto dot 5 sto idx rcl ind gsb labelA gto 1 gsb 0 lbl 0 sf 0 ftest 1 hyp sin ahyp tan sci 9 eng 8 fix 4 rcl sigmaPlus sto ran isg f swapIdx');
  assert.deepEqual(lines(e), [
    '001-  3', '002-44,40, 6', '003-44,48, 5', '004- 44 25', '005- 45 24', '006- 32 11', '007- 22  1', '008- 32  0',
    '009-42,21, 0', '010-43, 4, 0', '011-43, 6, 1', '012-42,22,23', '013-43,22,25', '014-42, 8, 7', '015-42, 9, 7',
    '016-42, 7, 4', '017- 45 49', '018- 44 36', '019- 42  6', '020- 42  4',
  ]);
});

test('não programáveis não viram linha (11C p.88)', () => {
  const e = prog('1 2');
  run(e, 'pr mem');
  assert.equal(disp(e), 'p-61 r-.9');
  run(e, 'user user clearPrefix');
  assert.equal(e.prog.length, 2);
});

test('lata: R/S para e retoma (11C p.90-93)', () => {
  const e = prog('lbl labelA sq pi mul rs mul rtn');
  steps(assert, e, [['25 enter 10 labelA', '314.1593'], ['rs', '7,853.9816'], ['8 enter 4.5 labelA', '63.6173'], ['rs', '508.9380']]);
  assert.equal(e.state.pc, 0);
});

test('lata com PSE mostra o intermediário (11C p.93-94)', () => {
  const e = prog('lbl labelA sq pi mul pse mul rtn');
  steps(assert, e, [['20 enter 15 labelA', '14,137.1669']]);
  assert.deepEqual(e.takePauses(), ['706.8583']);
  steps(assert, e, [['10 enter 5 labelA', '785.3982']]);
  assert.deepEqual(e.takePauses(), ['78.5398']);
});

test('Pitágoras passo a passo com SST (11C p.99-100)', () => {
  const e = prog('lbl labelE sq swap sq add sqrt rtn');
  steps(assert, e, [['22 enter 9 labelE', '23.7697']]);
  run(e, '22 enter 9');
  for (const shown of ['9.0000', '81.0000', '22.0000', '484.0000', '565.0000', '23.7697', '23.7697']) {
    run(e, 'sst');
    assert.equal(disp(e), shown);
  }
  assert.equal(e.state.pc, 0);
  assert.equal(e.takePauses()[0], '001-42,21,15'); // a linha aparece antes de executar
});

test('editar: BST, SST, GTO . nnn, inserir e apagar (11C p.97-108)', () => {
  const e = prog('lbl labelE sq swap sq add sqrt rtn');
  steps(assert, e, [
    ['pr gto dot 0 0 0', '000-'], ['sst', '001-42,21,15'], ['sst', '002- 43 11'], ['bst', '001-42,21,15'], ['bst', '000-'],
    ['bst', '007- 43 32'], ['sst', '000-'], ['gto dot 0 0 2 pse', '003- 42 31'], ['sst', '004-  34'],
    ['gto dot 0 0 3 bsp', '002- 43 11'], ['sst', '003-  34'],
  ]);
  assert.equal(e.prog.length, 7);
  steps(assert, e, [['gto dot 0 9 9', 'Error 4'], ['sst', '003-  34'], ['clearPrgm', '000-']]);
  assert.equal(e.prog.length, 0);
});

test('em RUN, CLEAR PRGM só volta à linha 000 (11C p.78)', () => {
  const e = prog('1 2 3');
  run(e, 'gto dot 0 0 2 clearPrgm');
  assert.equal(e.state.pc, 0);
  assert.equal(e.prog.length, 3);
});

test('milhas e quilômetros com a flag 0 (11C p.116-118)', () => {
  const e = prog('lbl labelA cf 0 gto 1 lbl labelB sf 0 lbl 1 1.6093 ftest 0 gto 2 mul rtn lbl 2 div rtn');
  assert.equal(e.prog.length, 19);
  steps(assert, e, [['26 labelA', '41.8418'], ['1.5 labelB', '0.9321']]);
});

test('laço com x≤y (11C p.114-115)', () => {
  const e = prog('lbl labelC 0 sto 1 lbl 0 1 sto add 1 rcl 1 pse sqrt pse lstx 1 0 testGt gto 0 clx rtn');
  steps(assert, e, [['labelC', '0.0000']]);
  const pauses = e.takePauses();
  assert.equal(pauses.length, 20);
  assert.deepEqual(pauses.slice(-2), ['10.0000', '3.1623']);
});

test('inclinação média com sub-rotina (11C p.121-125)', () => {
  const e = prog('lbl labelC sto 0 swap sto sub 0 gsb 0 chs swap gsb 0 add rcl 0 div rtn lbl 0 sq lstx sin sub rtn');
  assert.equal(e.prog.length, 18);
  steps(assert, e, [['0.5 enter 1.25 labelC', '1.7325'], ['2.52 enter 3.72 labelC', '6.2226'], ['5 enter 7 labelC', '11.9826']]);
});

test('rótulo repetido como sub-rotina (11C p.125-126)', () => {
  const e = prog('lbl labelA sq gsb labelA gsb labelA gsb labelA sqrt rtn lbl labelA swap sq add rtn');
  steps(assert, e, [['8 enter 1.3 enter 7.9 enter 4.3 labelA', '12.1074']]);
});

test('laço ISG sobre RI (11C p.132-134)', () => {
  const e = prog('lbl labelA 2.05002 sto idx lbl 1 rcl idx int pse sq pse isg gto 1 rtn');
  steps(assert, e, [['labelA', '2,500.0000']]);
  const pauses = e.takePauses();
  assert.deepEqual(pauses.slice(0, 4), ['2.0000', '4.0000', '4.0000', '16.0000']);
  assert.deepEqual(pauses.slice(-2), ['50.0000', '2,500.0000']);
  steps(assert, e, [['fix 5 rcl idx', '52.05002']]);
});

test('DSE no teclado só altera RI', () => {
  steps(assert, E11(), [['3 sto idx dse', '3.0000'], ['rcl idx', '2.0000'], ['isg rcl idx', '3.0000']]);
});

test('os oito testes condicionais: verdadeiro executa, falso pula (11C p.110-111)', () => {
  const casos = {
    testLe: ['2 enter 1', '1 enter 2'], testGt: ['1 enter 2', '2 enter 1'], testNe: ['1 enter 2', '2 enter 2'], testEq: ['2 enter 2', '1 enter 2'],
    testLt0: ['1 chs', '1'], testGt0: ['1', '1 chs'], testNe0: ['3', '0'], testEq0: ['0', '3'],
  };
  for (const [op, [sim, nao]] of Object.entries(casos)) {
    const e = prog(`lbl labelA ${op} gto 1 0 rtn lbl 1 1 rtn`);
    steps(assert, e, [[`${sim} labelA`, '1.0000'], [`${nao} labelA`, '0.0000']]);
  }
});

test('flags: só 0 e 1 (Error 6)', () => {
  steps(assert, E11(), [['sf 2', 'Error 6']]);
  const e = E11();
  run(e, 'sf 1');
  assert.deepEqual(e.state.flags, [false, true]);
  run(e, 'cf 1');
  assert.deepEqual(e.state.flags, [false, false]);
});

test('GTO I e GSB I: rótulo se positivo, linha se negativo (11C p.130-137)', () => {
  const e = prog('lbl labelA gsb idx rtn lbl 3 3 rtn lbl labelB 4 rtn lbl 5 gto idx');
  steps(assert, e, [['3.005 sto idx labelA', '3.0000'], ['11 sto idx labelA', '4.0000']]);
  steps(assert, e, [['4 chs sto idx labelA', '3.0000']]); // linha 004 = LBL 3
  steps(assert, e, [['15 sto idx labelA', 'Error 4']]);
  steps(assert, e, [['enter 99 chs sto idx labelA', 'Error 4']]);
  run(e, 'enter 3 sto idx gto idx');
  assert.equal(e.state.pc, 4); // no teclado só posiciona
});

test('quatro níveis de sub-rotina; o quinto dá Error 5 (11C p.120-121)', () => {
  const niveis = 'lbl labelA gsb 1 rtn lbl 1 gsb 2 rtn lbl 2 gsb 3 rtn lbl 3 gsb 4 rtn lbl 4';
  steps(assert, prog(`${niveis} 4 rtn`), [['labelA', '4.0000']]);
  const e = prog(`${niveis} gsb 5 rtn lbl 5 5 rtn`);
  steps(assert, e, [['labelA', 'Error 5']]);
  assert.equal(e.prog[e.state.pc - 1].join(' '), 'gsb 5'); // parou na linha do erro
  steps(assert, prog('lbl labelA gsb labelA'), [['labelA', 'Error 5']]);
});

test('laço sem fim para pelo limite de passos, sem travar', () => {
  const e = prog('lbl 1 1 add gto 1');
  const t0 = Date.now();
  run(e, 'gsb 1');
  assert.ok(Date.now() - t0 < 10000);
  assert.equal(e.state.error, null);
  assert.doesNotMatch(disp(e), /NaN|Infinity/);
  const p = prog('lbl labelA pse gto labelA');
  run(p, 'labelA');
  assert.ok(p.takePauses().length <= 100);
});

test('estouro para o programa e mostra os noves (11C p.93)', () => {
  const e = prog('lbl labelA eex 60 enter mul 1 rtn');
  steps(assert, e, [['labelA', '9.999999 99']]);
});

test('erro para o programa na linha que errou; rótulo inexistente dá Error 4', () => {
  const e = prog('lbl labelA 0 recip 5 rtn');
  steps(assert, e, [['labelA', 'Error 0']]);
  assert.equal(e.state.pc, 3);
  steps(assert, e, [['enter pr', '003-  15'], ['pr gsb 9', 'Error 4']]);
  steps(assert, E11(), [['rs', '0.0000'], ['sst', '0.0000']]);
});

test('R/S no teclado começa na linha atual; GTO rótulo só posiciona', () => {
  const e = prog('lbl 1 1 rtn lbl 2 2 rtn');
  run(e, 'gto 2');
  assert.equal(e.state.pc, 4);
  steps(assert, e, [['rs', '2.0000']]);
});

test('modo USER: a primária roda o rótulo e f faz a conta (11C p.79-80, p.88)', () => {
  const e = prog('lbl labelA sq pi mul rtn');
  run(e, 'user');
  assert.equal(e.state.user, true);
  steps(assert, e, [
    ['7.5 sqrt', '176.7146'], ['4 f sqrt', '2.0000'], ['1 f exp', '2.7183'], ['1 f pow10', '10.0000'],
    ['2 enter 8 f yx', '256.0000'], ['.5 f recip', '2.0000'],
  ]);
  steps(assert, e, [['pr gto dot 0 0 5 sqrt', '006- 32 11'], ['f sqrt', '007-  11']]);
});

test('memória compartilhada: a linha 64 converte R.9, o programa fica e o registrador some (11C p.75-77)', () => {
  const e = E11();
  run(e, '5 sto dot 9 pr clearPrgm');
  for (let i = 0; i < 63; i++) e.press('1');
  run(e, 'mem');
  assert.equal(disp(e), 'p-00 r-.9');
  e.press('2');
  run(e, 'mem');
  assert.equal(disp(e), 'p-06 r-.8');
  run(e, 'pr');
  assert.equal(e.state.texts.regs[19], '—');
  steps(assert, e, [['7 sto dot 9', 'Error 3']]);
  steps(assert, e, [['enter rcl dot 9', 'Error 3']]);
  assert.equal(e.prog.length, 64);
  run(e, 'enter pr bsp pr');
  steps(assert, e, [['rcl dot 9', '0.0000']]);
});

test('com R0-R5 convertidos a estatística dá Error 3; a linha 204 dá Error 4', () => {
  const e = E11();
  run(e, 'pr clearPrgm');
  for (let i = 0; i < 162; i++) e.press('1');
  run(e, 'pr');
  steps(assert, e, [['2 sigmaPlus', 'Error 3']]);
  run(e, 'enter pr');
  for (let i = e.prog.length; i < 203; i++) e.press('1');
  assert.equal(e.prog.length, 203);
  assert.equal(e.state.error, null);
  steps(assert, e, [['1', 'Error 4']]);
  assert.equal(e.prog.length, 203);
});

test('estado com programa: restaura e recusa linha que o modelo não tem', () => {
  const e = prog('lbl labelA sq rtn');
  run(e, '3 labelA pr');
  const r = restoreEngine(e.serialize());
  assert.deepEqual(r.state, e.state);
  assert.deepEqual(r.prog, e.prog);
  const o = JSON.parse(e.serialize());
  const um = ['1'];
  for (const bad of [{ prog: [['zz']] }, { prog: [['sqrt', 'sqrt']] }, { prog: [['g', 'rs']] }, { prog: [['sto']] }, { prog: [[]] },
    { prog: [['f', 'sqrt']] }, { prog: 'x' }, { prog: Array(204).fill(um), pc: 0 }, { pc: 99 }, { pc: -1 }, { ret: [99] },
    { ret: [1, 1, 1, 1, 1] }, { prgm: 'sim' }]) {
    assert.throws(() => restoreEngine(JSON.stringify({ ...o, ...bad })), /inválido/, JSON.stringify(bad).slice(0, 60));
  }
});

test('⌫ do PC: em PRGM apaga a linha; em RUN apaga o dígito', () => {
  const e = E11();
  run(e, 'pr 1 2');
  e.backspace();
  assert.equal(e.prog.length, 1);
  run(e, 'pr 45');
  e.backspace();
  assert.equal(disp(e), '4');
});
