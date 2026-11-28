// HP-15C, modo complexo: exemplos da Seção 11 do manual (páginas nos nomes). Ficha: hp15c.md, §4.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { restoreEngine } from '../../src/engine/engines.js';
import { E15, run, disp, imag, errorOf } from './sci15-helpers.js';

// parte real e imaginária de X como o visor as mostra
const both = (e) => [disp(e), imag(e)];
const reals = (e) => ['x', 'y', 'z', 't'].map((k) => e.state.stack[k]);
const imags = (e) => ['x', 'y', 'z', 't'].map((k) => e.state.im[k]);
// carrega a pilha real com T Z Y X
const load = (e, t, z, y, x) => run(e, `${t} enter ${z} enter ${y} enter ${x}`);

test('soma de 2+3i e 4+5i (p.122)', () => {
  const e = E15();
  run(e, '2 enter 3 cplx');
  assert.equal(e.state.complex, true);
  assert.equal(disp(e), '2.0000');
  run(e, '4 enter 5 cplx add');
  assert.deepEqual(both(e), ['6.0000', '8.0000']);
});

test('f I cria a pilha imaginária, desce a real e repete T (p.123)', () => {
  const e = E15();
  load(e, 9, 8, 7, 6);
  run(e, 'enter 2 enter 3');
  assert.deepEqual(reals(e), [3, 2, 6, 7]);
  run(e, 'cplx');
  assert.deepEqual(reals(e), [2, 6, 7, 7]);
  assert.deepEqual(imags(e), [3, 0, 0, 0]);
  run(e, '4 enter 5');
  assert.deepEqual(reals(e), [5, 4, 2, 6]);
  assert.deepEqual(imags(e), [0, 0, 3, 0]);
  run(e, 'cplx');
  assert.deepEqual(reals(e), [4, 2, 6, 6]);
  assert.deepEqual(imags(e), [5, 3, 0, 0]);
  run(e, 'add');
  assert.deepEqual(reals(e), [6, 6, 6, 6]);
  assert.deepEqual(imags(e), [8, 0, 0, 0]);
});

test('CHS, ← e CLx agem só na parte real (p.124-125)', () => {
  const e = E15();
  run(e, '6 enter 8 cplx');
  run(e, 'chs');
  assert.deepEqual(both(e), ['-6.0000', '8.0000']);
  run(e, 'chs bsp 7');
  assert.deepEqual(both(e), ['7', '8.0000'], 'depois de ← o número novo mantém a imaginária');
  run(e, 'sq bsp');
  assert.equal(imag(e), '112.0000');
});

test('limpar a parte imaginária com Re≷Im (p.126)', () => {
  const e = E15();
  run(e, '1 chs enter 8 chs cplx');
  run(e, 'swapIm bsp 5 swapIm');
  assert.deepEqual(both(e), ['-1.0000', '5.0000']);
});

test('trocar um complexo por outro sem mexer na pilha (p.126)', () => {
  const e = E15();
  run(e, '1 chs enter 5 cplx');
  const y = [e.state.stack.y, e.state.im.y];
  run(e, 'bsp 4 enter 7 cplx');
  assert.deepEqual(both(e), ['4.0000', '7.0000']);
  assert.deepEqual([e.state.stack.y, e.state.im.y], y);
});

test('entrar 9+8i só com X e elevar ao quadrado (p.127-128)', () => {
  const e = E15();
  run(e, '4 enter 7 cplx');
  run(e, 'bsp 8 swapIm');
  assert.deepEqual(both(e), ['7.0000', '8.0000']);
  run(e, 'bsp 9');
  assert.deepEqual(both(e), ['9', '8.0000']);
  run(e, 'sq');
  assert.deepEqual(both(e), ['17.0000', '144.0000']);
});

test('número real e imaginário puro (p.128-129)', () => {
  const e = E15();
  run(e, '17 enter 144 cplx 4 enter');
  assert.equal(imag(e), '0.0000');
  assert.deepEqual([e.state.stack.z, e.state.im.z], [17, 144]);
  run(e, '10 swapIm');
  assert.deepEqual(both(e), ['0.0000', '10.0000']);
});

test('impedância característica: raiz de A/B (p.132)', () => {
  const e = E15();
  run(e, '1.2 enter 4.7 cplx 2.7 enter 3.2 cplx div');
  assert.equal(disp(e), '1.0428');
  run(e, 'sqrt');
  assert.deepEqual(both(e), ['1.0491', '0.2406']);
});

test('sem modo complexo é Error 0; com a flag 8 sai o resultado complexo (p.133)', () => {
  const e = E15();
  assert.equal(errorOf(e, '2.404 asin'), 0);
  run(e, 'sf 8 asin');
  assert.deepEqual(both(e), ['1.5708', '-1.5239']);
  const r = E15();
  run(r, '5 chs sf 8 sqrt');
  assert.deepEqual(both(r), ['0.0000', '2.2361']);
});

test('soma de fasores em polar (p.135)', () => {
  const e = E15();
  run(e, 'deg 2 enter 65 cplx toRect');
  assert.equal(disp(e), '0.8452');
  run(e, '3 enter 40 cplx toRect');
  assert.equal(disp(e), '2.2981');
  run(e, 'add');
  assert.equal(disp(e), '3.1434');
  run(e, 'toPolar');
  assert.deepEqual(both(e), ['4.8863', '49.9612']);
});

test('problema 1: 2i(−8+6i)³ ÷ (4−2√5 i) ÷ (2−4√5 i) (p.135-136)', () => {
  const e = E15();
  run(e, '2 swapIm 8 chs enter 6 cplx 3 yx');
  assert.deepEqual(both(e), ['352.0000', '936.0000']);
  run(e, 'mul');
  assert.deepEqual(both(e), ['-1,872.0000', '704.0000']);
  run(e, '4 enter 5 sqrt 2 chs mul cplx div');
  assert.equal(e.state.error, null);
  run(e, '2 enter 5 sqrt 4 chs mul cplx div');
  assert.deepEqual(both(e), ['9.3982', '-35.1344']);
});

test('problemas 2 e 3: programa com complexos (p.136)', () => {
  const e = E15();
  run(e, 'pr clearPrgm lbl A enter enter 2 mul 1 add swap 5 mul 3 add div rtn lbl B 5 mul 2 add mul mul mul rtn pr');
  run(e, '1 enter 2 cplx gsb A');
  assert.deepEqual(both(e), ['0.3902', '0.0122']);
  run(e, '7 enter 0 cplx enter enter enter gsb B');
  assert.deepEqual(both(e), ['12,691.0000', '0.0000']);
  run(e, '1 enter 1 cplx enter enter enter gsb B');
  assert.deepEqual(both(e), ['-24.0000', '4.0000']);
});

test('pilha complexa: x≷y, R↓, R↑, ENTER e LSTx movem as duas (p.131)', () => {
  const e = E15();
  run(e, '1 enter 2 cplx 3 enter 4 cplx swap');
  assert.deepEqual(both(e), ['1.0000', '2.0000']);
  run(e, 'rdown');
  assert.deepEqual([e.state.stack.t, e.state.im.t], [1, 2]);
  run(e, 'rup');
  assert.deepEqual(both(e), ['1.0000', '2.0000']);
  run(e, 'sq lstx');
  assert.deepEqual(both(e), ['1.0000', '2.0000']);
  assert.deepEqual([e.state.stack.y, e.state.im.y], [-3, 4]);
});

test('funções só reais não mexem na pilha imaginária', () => {
  const e = E15();
  run(e, '2.5 enter 7 cplx frac');
  assert.deepEqual(both(e), ['0.5000', '7.0000']);
  run(e, 'int');
  assert.deepEqual(both(e), ['0.0000', '7.0000']);
});

test('STO e RCL agem só na parte real (p.130)', () => {
  const e = E15();
  run(e, '3 enter 4 cplx sto 1 swapIm sto 2 swapIm');
  run(e, 'rcl 1 rcl 2 cplx');
  assert.deepEqual(both(e), ['3.0000', '4.0000']);
  run(e, 'rcl add 2');
  assert.deepEqual(both(e), ['7.0000', '4.0000']);
});

test('trigonométricas em radianos no modo complexo, qualquer que seja o ângulo (p.130)', () => {
  const e = E15();
  run(e, 'deg sf 8 pi 2 div sin');
  assert.deepEqual(both(e), ['1.0000', '0.0000']);
  run(e, 'cf 8 30 sin');
  assert.equal(disp(e), '0.5000');
});

test('testes complexos: x=0, TEST 0, 5 e 6 (p.132)', () => {
  const outcome = (setup, t) => {
    const e = E15();
    run(e, `pr clearPrgm lbl A ${t} gto 1 0 enter 0 cplx rtn lbl 1 1 enter 0 cplx rtn pr`);
    run(e, `${setup} gsb A`);
    return disp(e).startsWith('1');
  };
  assert.equal(outcome('0 enter 1 cplx', 'testEq0'), false);
  assert.equal(outcome('0 enter 0 cplx', 'testEq0'), true);
  assert.equal(outcome('0 enter 1 cplx', 'test 0'), true);
  assert.equal(outcome('1 enter 2 cplx 1 enter 2 cplx', 'test 5'), true);
  assert.equal(outcome('1 enter 2 cplx 1 enter 3 cplx', 'test 5'), false);
  assert.equal(outcome('1 enter 2 cplx 1 enter 3 cplx', 'test 6'), true);
});

test('ligar o modo complexo gasta 5 registradores; sem espaço é Error 10 (p.218)', () => {
  const e = E15();
  run(e, 'sf 8 mem');
  assert.equal(disp(e), '19 73 00-0');
  run(e, 'cf 8 mem');
  assert.equal(disp(e), '19 78 00-0');
  assert.equal(errorOf(e, '93 dim (i) sf 8'), 10);
  assert.equal(e.state.complex, false);
});

test('CF 8 descarta a parte imaginária (p.121)', () => {
  const e = E15();
  run(e, '3 enter 4 cplx cf 8');
  assert.equal(e.state.complex, false);
  assert.equal(errorOf(e, 'showIm'), 3);
  run(e, 'sf 8');
  assert.equal(imag(e), '0.0000');
});

test('resultado fora da faixa satura com a flag 9; 1/(0+0i) é Error 0', () => {
  const e = E15();
  run(e, 'sf 8 200 pow10');
  assert.equal(e.state.error, null);
  assert.equal(e.state.blink, true);
  assert.doesNotMatch(disp(e), /NaN|Infinity/);
  const z = E15();
  assert.equal(errorOf(z, 'sf 8 0 recip'), 0);
});

test('o modo complexo sobrevive a salvar e abrir', () => {
  const e = E15();
  run(e, '1 enter 2 cplx 3 enter 4 cplx');
  const copy = restoreEngine(e.serialize());
  run(copy, 'add');
  assert.deepEqual(both(copy), ['4.0000', '6.0000']);
});
