// HP-15C: teclado, base comum às científicas, registradores, índice, memória e programação.
// Páginas do Collector's Edition Owner's Handbook (edição 3). Ficha: docs/referencia/hp15c.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getProfile } from '../../src/engine/profiles.js';
import { createEngine, restoreEngine } from '../../src/engine/engines.js';
import { lineBytes } from '../../src/engine/program15.js';
import { supportsOp } from '../../src/engine/enginesci.js';
import { E15, run, disp, steps, errorOf } from './sci15-helpers.js';

const P = getProfile('15c');
const lines = (e) => e.prog.map((_, i) => e._lineText(i + 1, e.prog[i]));
// grava um programa a partir da memória limpa e volta ao modo de execução
const program = (e, seq) => run(e, `pr clearPrgm ${seq} pr`);

test('39 teclas; as que mudam da 11C', () => {
  assert.equal(P.keys.length, 39);
  const k = (id) => [P.keyById.get(id).f, P.keyById.get(id).g];
  assert.deepEqual(k('sin'), ['DIM', 'SIN⁻¹']);
  assert.deepEqual(k('cos'), ['(i)', 'COS⁻¹']);
  assert.deepEqual(k('tan'), ['I', 'TAN⁻¹']);
  assert.deepEqual(k('chs'), ['MATRIX', 'ABS']);
  assert.deepEqual(k('eex'), ['RESULT', 'π']);
  assert.deepEqual(k('divide'), ['SOLVE', 'x≤y']);
  assert.deepEqual(k('times'), ['∫', 'x=0']);
  assert.deepEqual(k('minus'), ['Re≷Im', 'TEST']);
  assert.deepEqual(k('plus'), ['Py,x', 'Cy,x']);
  assert.deepEqual(k('4'), ['x≷', 'SF']);
  assert.deepEqual(k('sqrt'), ['A', 'x²']);
  assert.deepEqual(k('1'), ['→R', '→P']);
  // nenhuma função repetida em duas teclas
  const names = P.keys.flatMap((x) => [x.f, x.g]).filter(Boolean);
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), []);
});

test('toda operação das teclas existe no motor', () => {
  const e = E15();
  for (const key of P.keys) {
    for (const op of Object.values(key.ops)) {
      if (['on', 'f', 'g'].includes(key.id)) continue;
      assert.ok(op in e._ops() || supportsOp(op), `${key.id}: ${op}`);
    }
  }
});

test('estado inicial: FIX 4, memória 19 78 00-0, sem complexo (p.215)', () => {
  const e = E15();
  assert.equal(disp(e), '0.0000');
  assert.equal(e.state.complex, false);
  run(e, 'mem');
  assert.equal(disp(e), '19 78 00-0');
});

test('formatos FIX, SCI e ENG (p.58-60)', () => {
  const e = E15();
  steps(assert, e, [
    ['123.4567895', '123.4567895'],
    ['fix 4', '123.4568'],
    ['fix 6', '123.456790'],
    ['sci 6', '1.234568 02'],
    ['sci 8', '1.234567 02'],
    ['.012345 eng 1', '12. -03'],
    ['eng 3', '12.35 -03'],
    ['10 mul', '123.5 -03'],
    ['fix 4', '0.1235'],
  ]);
  run(e, 'pi clearPrefix');
  assert.equal(disp(e), '3141592654');
});

test('número aleatório: semente guardada e chamada (p.48-49)', () => {
  const e = E15();
  run(e, '.5764 sto RAN#');
  run(e, 'clx rcl RAN#');
  assert.equal(disp(e), '0.5764');
  run(e, 'ran');
  const first = disp(e);
  run(e, 'sto 1 .5764 sto RAN# ran');
  assert.equal(disp(e), first);
});

test('estatística em R2 a R7 (p.49-57)', () => {
  const e = E15();
  steps(assert, e, [
    ['clearStats fix 2', '0.00'],
    ['4.63 enter 0 sigmaPlus', '1.00'],
    ['4.78 enter 20 sigmaPlus', '2.00'],
    ['6.61 enter 40 sigmaPlus', '3.00'],
    ['7.21 enter 60 sigmaPlus', '4.00'],
    ['7.78 enter 80 sigmaPlus', '5.00'],
    ['rcl 3', '200.00'],
    ['rcl 4', '12,000.00'],
    ['rcl 5', '31.01'],
    ['rcl 6', '200.49'],
    ['rcl 7', '1,415.00'],
    ['4.78 enter 20 sigmaMinus', '4.00'],
    ['5.78 enter 20 sigmaPlus', '5.00'],
    ['mean', '40.00'],
    ['swap', '6.40'],
    ['sdev', '31.62'],
    ['swap', '1.24'],
    ['linReg', '4.86'],
    ['swap', '0.04'],
    ['70 estY', '7.56'],
    ['swap', '0.99'],
  ]);
  run(e, 'rcl sigmaPlus');
  assert.equal(disp(e), '200.00');
});

test('combinações (p.47)', () => {
  steps(assert, E15(), [['52 enter 4 comb', '270,725.0000'], ['5 enter 3 perm', '60.0000']]);
});

test('aritmética de registrador, com e sem elevar a pilha (p.43-45)', () => {
  const e = E15();
  steps(assert, e, [['8 sto 0', '8.0000'], ['4 sto add 0', '4.0000'], ['3 sto add 0', '3.0000'], ['24 rcl sub 0', '9.0000'], ['rcl 0', '15.0000']]);
  const r = E15();
  run(r, '100 sto 5 25 sto div 5 2 sto sub 5 .75 sto mul 5 1.75 sto add 5 rcl 5');
  assert.equal(disp(r), '3.2500');
  const y = E15();
  run(y, '7 enter 24 sto .1 rcl add .1');
  assert.deepEqual([y.state.stack.x, y.state.stack.y, y.state.stack.lastX], [48, 7, 0]);
});

test('estouro em registrador: satura e acende a flag 9; ← apaga sem mexer no número (p.45, p.61)', () => {
  const e = E15();
  run(e, 'eex 99 sto 0 100 sto mul 0');
  assert.equal(e.state.error, null);
  assert.equal(e.state.blink, true);
  assert.equal(e.state.regs[0], 9.999999999e99);
  run(e, 'bsp');
  assert.equal(e.state.blink, false);
  assert.equal(disp(e), '100.0000');
  run(e, 'sf 9');
  assert.equal(e.state.blink, true);
  run(e, 'cf 9');
  assert.equal(e.state.blink, false);
});

test('registrador I e (i) (p.111-112)', () => {
  const e = E15();
  steps(assert, e, [
    ['clearReg 12.3456 sto I', '12.3456'],
    ['7 sqrt sto (i)', '2.6458'],
    ['rcl I', '12.3456'],
    ['rcl (i)', '2.6458'],
    ['xch .2', '2.6458'],
    ['xch I', '12.3456'],
    ['rcl I', '2.6458'],
    ['xch (i)', '0.0000'],
    ['rcl (i)', '2.6458'],
    ['xch 2', '2.6458'],
    ['10 sto add I', '10.0000'],
    ['rcl I', '12.6458'],
    ['pi sto div (i)', '3.1416'],
    ['rcl (i)', '0.8422'],
    ['xch .2', '0.8422'],
  ]);
});

test('registrador inexistente é Error 3; f DIM (i) reparte a memória (p.216)', () => {
  const e = E15();
  assert.equal(errorOf(e, '25 sto I rcl (i)'), 3);
  steps(assert, e, [['1 dim (i)', '1.0000'], ['mem', '01 96 00-0'], ['19 dim (i)', '19.0000'], ['rcl DIM (i)', '19.0000'], ['60 dim (i) mem', '60 37 00-0']]);
  run(e, '25 sto I 42 sto (i) clx rcl (i)');
  assert.equal(disp(e), '42.0000');
  run(e, '0 dim (i)');
  assert.equal(e.state.dd, 1);
  assert.equal(errorOf(e, '98 dim (i)'), 10);
  assert.equal(errorOf(e, 'rcl 2'), 3);
  assert.equal(errorOf(e, 'clearStats'), 3);
  assert.equal(errorOf(e, '1 enter 2 sigmaPlus'), 3);
});

test('códigos de tecla das listagens (p.74, p.93, p.103, p.114)', () => {
  const e = E15();
  run(e, 'pr clearPrgm lbl A rcl 0 pse chs test 9 rtn sto add 0 gto A rcl mul 1 lbl .3 sq dse 2 fix I sf 0 cf 7 ftest 0 gto I');
  assert.deepEqual(lines(e), [
    '001-42,21,11', '002- 45  0', '003- 42 31', '004-  16', '005-43,30, 9', '006- 43 32', '007-44,40, 0', '008- 22 11',
    '009-45,20, 1', '010-42,21,.3', '011- 43 11', '012-42, 5, 2', '013-42, 7,25', '014-43, 4, 0', '015-43, 5, 7',
    '016-43, 6, 0', '017- 22 25',
  ]);
});

test('instruções de 1 e 2 bytes (p.218)', () => {
  const e = E15();
  const bytes = (seq) => {
    run(e, `pr clearPrgm ${seq}`);
    assert.equal(e.prog.length, 1, seq);
    const n = lineBytes(e.prog[0], P);
    run(e, 'pr');
    return n;
  };
  for (const one of ['lbl 1', 'gto A', 'gsb 3', 'sto 5', 'rcl .2', 'rcl MATRIX A', 'dse 0', 'isg 1', 'xch I', 'dim A', 'result B', 'test 3', 'sq']) assert.equal(bytes(one), 1, one);
  for (const two of ['lbl .1', 'gto .2', 'gsb .3', 'cf 0', 'sf 1', 'ftest I', 'fix 4', 'sci I', 'eng 2', 'matrix 1', 'xch 2', 'dse .0', 'isg A', 'sto add 1', 'rcl mul I', 'sto MATRIX A', 'sto g (i)', 'rcl g (i)']) assert.equal(bytes(two), 2, two);
  run(e, 'user');
  assert.equal(bytes('sto A'), 2);
  assert.equal(e.prog[0][0], 'u');
  assert.equal(e._lineText(1, e.prog[0]), '001u 44 11');
});

test('programa ocupa a área comum: g MEM e Error 4 quando acaba (p.217)', () => {
  const e = E15();
  run(e, 'pr sq sq sq sq sq sq sq sq mem');
  assert.equal(disp(e), '19 76 02-6');
  run(e, 'bsp pr 97 dim (i)');
  assert.equal(e.state.error.code, 10);
  const full = E15();
  run(full, '95 dim (i) pr sq sq sq sq sq sq sq sq sq sq sq sq sq sq sq');
  assert.equal(full.state.error.code, 4);
  assert.equal(full.prog.length, 14);
});

test('polinômio pelo método de Horner (p.80)', () => {
  const e = E15();
  program(e, 'lbl B 5 mul 2 add mul mul mul rtn');
  run(e, '7 enter enter enter gsb B');
  assert.equal(disp(e), '12,691.0000');
});

test('laço com teste e pausa: decaimento (p.93-94)', () => {
  const e = E15();
  program(e, 'lbl A rcl 0 pse chs 8 div 2 swap yx rcl mul 1 pse rcl 2 test 9 rtn 3 sto add 0 gto A');
  run(e, '2 sto 0 100 sto 1 50 sto 2 gsb A');
  assert.deepEqual(e.takePauses(), ['2.0000', '84.0896', '5.0000', '64.8420', '8.0000', '50.0000']);
  assert.equal(disp(e), '50.0000');
});

test('flags: pagamento antecipado ou no fim (p.95-97)', () => {
  const e = E15();
  program(e, 'lbl B cf 0 gto 1 lbl E sf 0 gto 1 lbl 1 sto 1 1 add swap chs yx chs 1 add rcl div 1 mul ftest 0 rtn rcl 1 1 add mul rtn');
  run(e, '250 enter 48 enter .005 gsb B');
  assert.equal(disp(e), '10,698.3049');
  run(e, '250 enter 48 enter .005 gsb E');
  assert.equal(disp(e), '10,645.0795');
});

test('sub-rotina com rótulo .3 e inclinação da secante (p.102-103)', () => {
  const e = E15();
  program(e, 'lbl 9 rad sto 0 swap sto sub 0 gsb .3 chs swap gsb .3 add rcl div 0 rtn lbl .3 sq lstx sin sub rtn');
  for (const [seq, shown] of [['.52 enter 1.25', '1.1507'], ['1 chs enter 1', '-0.8415'], ['.81 enter .98', '1.1652']]) {
    run(e, `${seq} gsb 9`);
    assert.equal(disp(e), shown, seq);
  }
});

test('sete níveis de sub-rotina; o oitavo é Error 5 (p.102)', () => {
  const deep = (n) => {
    const e = E15();
    const body = Array.from({ length: n }, (_, i) => `lbl ${i} gsb ${i + 1} rtn`).join(' ');
    program(e, `${body} lbl ${n} rtn`);
    run(e, 'gsb 0');
    return e.state.error?.code ?? null;
  };
  assert.equal(deep(7), null);
  assert.equal(deep(8), 5);
});

test('laço com DSE e desvio por linha em RI (p.112-114)', () => {
  const e = E15();
  program(e, 'lbl A rcl 0 pse chs 8 div 2 swap yx rcl mul 1 pse dse 2 gto I rtn 3 sto add 0 gto A');
  const target = e.prog.findIndex((l) => l.join(' ') === '3') + 1;
  run(e, `2 sto 0 100 sto 1 3.00001 sto 2 ${target} chs sto I gsb A`);
  assert.deepEqual(e.takePauses(), ['2.0000', '84.0896', '5.0000', '64.8420', '8.0000', '50.0000']);
  assert.equal(disp(e), '50.0000');
});

test('GTO e GSB por I: rótulos 0-9, .0-.9, A-E (p.107-109)', () => {
  const e = E15();
  program(e, 'lbl .1 1 rtn lbl A 2 rtn');
  steps(assert, e, [['11 sto I gsb I', '1.0000'], ['20 sto I gsb I', '2.0000']]);
  assert.equal(errorOf(e, '25 sto I gsb I'), 4);
  assert.equal(errorOf(e, '1 chs sto I gsb I'), 4);
});

test('controle de formato e de flag pelo índice (p.108-109)', () => {
  const e = E15();
  steps(assert, e, [['7 sto I pi fix I', '3.1415927'], ['20 sto I pi fix I', '3.141592654'], ['3 sto I pi sci I', '3.142 00']]);
  assert.equal(errorOf(e, '10 sto I sf I'), 6);
  run(e, '8 sto I sf I');
  assert.equal(e.state.complex, true);
});

test('GTO CHS nnn vai à linha e não é gravado (p.82)', () => {
  const e = E15();
  run(e, 'pr clearPrgm sq sq sq gto chs 001');
  assert.equal(e.pc, 1);
  assert.equal(e.prog.length, 3);
  assert.equal(errorOf(e, 'gto chs 009'), 4);
});

test('testes x≤y, x=0 e TEST 0 a 9 (p.91)', () => {
  const outcome = (t, y, x) => {
    const e = E15();
    program(e, `lbl A ${t} gto 1 0 rtn lbl 1 1 rtn`);
    run(e, `${y} enter ${x} gsb A`);
    return disp(e).startsWith('1');
  };
  const [T, F] = [true, false];
  const cases = [[1, 2], [2, 2], [2, 0]]; // (y, x)
  const expected = [[T, T, F], [T, T, F], [F, F, F], [T, T, T], [F, F, T], [F, T, F], [T, F, T], [T, F, F], [F, F, T], [T, T, F]];
  expected.forEach((want, n) => assert.deepEqual(cases.map(([y, x]) => outcome(`test ${n}`, y, x)), want, `TEST ${n}`));
  assert.deepEqual(cases.map(([y, x]) => outcome('testLe', y, x)), [false, true, true]);
  assert.deepEqual(cases.map(([y, x]) => outcome('testEq0', y, x)), [false, false, true]);
});

test('o estouro não para o programa (p.61)', () => {
  const e = E15();
  program(e, 'lbl A eex 99 enter 10 mul 1 sto 0 rtn');
  run(e, 'gsb A');
  assert.equal(e.state.regs[0], 1);
  assert.equal(e.state.blink, true);
});

test('modo USER: as teclas de cima rodam o rótulo; f faz a conta (p.79)', () => {
  const e = E15();
  program(e, 'lbl A 7 rtn');
  run(e, 'user');
  e.press('sqrt');
  assert.equal(disp(e), '7.0000');
  e.press('f');
  e.press('sqrt');
  assert.equal(disp(e), '2.6458');
  e.press('recip'); // 1/x primária no modo USER é o rótulo E, que não existe
  assert.equal(e.state.error.code, 4);
});

test('CHS com zero na tela não habilita a elevação (p.271)', () => {
  const e = E15();
  run(e, '5 enter clx chs 3');
  assert.equal(e.state.stack.y, 5);
  assert.equal(e.state.stack.z, 0);
});

test('SOLVE e ∫ avisam que vêm depois e não gravam linha', () => {
  const e = E15();
  run(e, '2 solve A');
  assert.equal(disp(e), 'Em breve');
  run(e, 'pr integ 1');
  assert.equal(e.prog.length, 0);
});

test('o estado vai e volta; estado adulterado é recusado', () => {
  const e = E15();
  program(e, 'lbl A sq rtn');
  run(e, '2 enter 3 dim A 7 sto 0 rcl MATRIX A enter 4 enter 5 cplx 30 dim (i)');
  const copy = restoreEngine(e.serialize());
  assert.equal(copy.constructor.name, 'Engine15');
  assert.deepEqual(copy.state, e.state);
  run(copy, 'gsb A');
  const base = JSON.parse(e.serialize());
  const refuse = (change) => assert.throws(() => restoreEngine(JSON.stringify({ ...base, ...change })), /inválido/, JSON.stringify(change));
  refuse({ dd: 0 });
  refuse({ dd: 31 });
  refuse({ result: 'F' });
  refuse({ desc: { x: 'Z' } });
  refuse({ mats: { ...base.mats, A: { rows: 2, cols: 3, data: [1], lu: null } } });
  refuse({ mats: { ...base.mats, A: { rows: 2, cols: 2, data: [1, 2, 3, 4], lu: { perm: [0, 0], exact: [1, 2, 3, 4] } } } });
  refuse({ mats: { ...base.mats, A: { rows: 9, cols: 9, data: new Array(81).fill(0), lu: null } } }); // não cabe com dd = 30
  refuse({ prog: [['f', 'divide', 'sqrt']] });
  refuse({ prog: [['u', 'sq']] });
  refuse({ flags: [false] });
});

test('cada modelo tem o seu motor', () => {
  assert.equal(createEngine({ profile: '11c' }).constructor.name, 'EngineSci');
  assert.equal(createEngine({ profile: '15c' }).constructor.name, 'Engine15');
  const e = E15();
  run(e, '5 dim (i)');
  e.reset();
  assert.equal(e.constructor.name, 'Engine15');
  assert.equal(e.state.dd, 19);
});

test('latas da cozinha: programa com parada, pausa e totais (p.70-74)', () => {
  const e = E15();
  program(e, 'lbl A sto 0 sq pi mul sto 4 sto add 1 rs mul pse sto add 2 rcl 0 div 2 mul rcl 4 2 mul add sto add 3 rtn');
  assert.deepEqual(lines(e).slice(0, 8), ['001-42,21,11', '002- 44  0', '003- 43 11', '004- 43 26', '005-  20', '006- 44  4', '007-44,40, 1', '008-  31']);
  run(e, 'clearReg');
  for (const [r, area, h, volume, surface] of [['2.5', '19.6350', '8', '157.0796', '164.9336'], ['4', '50.2655', '10.5', '527.7876', '364.4247'], ['4.5', '63.6173', '4', '254.4690', '240.3318']]) {
    run(e, `${r} gsb A`);
    assert.equal(disp(e), area);
    run(e, `${h} rs`);
    assert.deepEqual(e.takePauses(), [volume]);
    assert.equal(disp(e), surface);
  }
  steps(assert, e, [['rcl 1', '133.5177'], ['rcl 2', '939.3362'], ['rcl 3', '769.6902']]);
});

test('sub-rotina dentro de sub-rotina: raiz da soma dos quadrados (p.104)', () => {
  const e = E15();
  program(e, 'lbl .4 sq swap sq add gsb .5 gsb .5 sqrt rtn lbl .5 swap sq add rtn');
  run(e, '8 enter 1.3 enter 7.9 enter 4.3 gsb .4');
  assert.equal(disp(e), '12.1074');
});

test('o formato percorre as casas com DSE em I (p.114-115)', () => {
  const e = E15();
  program(e, 'lbl B 9 sto I lbl 0 fix I rcl I pse dse I gto 0 test 1 gto 0 rtn');
  run(e, 'gsb B');
  assert.deepEqual(e.takePauses().slice(0, 9), ['9.000000000', '8.00000000', '7.0000000', '6.000000', '5.00000', '4.0000', '3.000', '2.00', '1.0']);
  assert.equal(e.state.error, null);
});
