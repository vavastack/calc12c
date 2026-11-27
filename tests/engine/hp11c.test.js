// HP-11C sem programação: exemplos do Owner's Handbook (páginas impressas no nome). Ficha: docs/referencia/hp10c-11c.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEngine, restoreEngine } from '../../src/engine/engines.js';
import { getProfile, listProfiles } from '../../src/engine/profiles.js';
import { memInfo } from '../../src/engine/programsci.js';
import { E11, run, press, disp, steps } from './sci-helpers.js';

const on = (list, e = E11()) => steps(assert, e, list);

test('perfil 11C: 39 teclas, limites e códigos do manual', () => {
  const p = getProfile('11c');
  assert.equal(p.kind, 'sci');
  assert.equal(p.keys.length, 39);
  assert.deepEqual([p.maxLines, p.baseLines, p.regCount], [203, 63, 20]);
  assert.deepEqual(p.title, ['11C', 'Calc RPN']);
  assert.equal(p.label, 'Calc 11c');
  assert.equal(p.tests.length, 8);
  assert.deepEqual(p.modes, ['rpn']);
  assert.ok(listProfiles().some((x) => x.id === '11c'));
  assert.equal(disp(E11()), '0.0000');
  assert.equal(disp(createEngine({ profile: '11c', locale: 'br' })), '0,0000');
});

test('contas encadeadas e ordem (11C p.22-23)', () => {
  on([['9 enter 17 add', '26.0000'], ['4 sub', '22.0000'], ['23 add', '45.0000'], ['4 div', '11.2500']]);
  on([['2 enter 3 div', '0.6667'], ['3 enter 10 sub', '-7.0000'], ['10 enter 3 div', '3.3333'], ['2 enter 3 yx', '8.0000']]);
});

test('digitação: separador de milhar, sem ponto no fim, e ← apaga um dígito (11C p.17-18)', () => {
  on([['12345', '12,345'], ['bsp', '1,234'], ['9', '12,349'], ['sqrt', '111.1261'], ['bsp', '0.0000'], ['7', '7']]);
});

test('LAST X, constante e registradores (11C p.33-35, p.40)', () => {
  on([['287 enter 12.9 div', '22.2481'], ['lstx', '12.9000'], ['mul', '287.0000'], ['13.9 div', '20.6475']]);
  on([['45.575 enter .175 mul', '7.9756'], ['25.331 lstx mul', '4.4329']]);
  on([
    ['fix 2 1.15 enter enter enter 1000 mul', '1,150.00'], ['mul', '1,322.50'], ['mul', '1,520.88'],
    ['mul', '1,749.01'], ['mul', '2,011.36'],
  ]);
  on([
    ['18 sto 0', '18.0000'], ['3 sto div 0 rcl 0', '6.0000'], ['4 sto mul 0 rcl 0', '24.0000'],
    ['sto add 0 rcl 0', '48.0000'], ['40 sto sub 0 rcl 0', '8.0000'], ['123 sto dot 7 clx rcl dot 7', '123.0000'],
  ]);
});

test('funções de um número (11C p.21, p.44)', () => {
  on([['45 log', '1.6532'], ['25 recip', '0.0400'], ['8 fact', '40,320.0000'], ['3.9 sqrt', '1.9748'], ['12.3 sq', '151.2900']]);
  on([['2.7 enter 1 sub fact', '1.5447']]);
  on([['123.4567 int', '123.0000'], ['lstx frac', '0.4567'], ['chs abs', '0.4567'], ['pi', '3.1416']]);
});

test('trigonometria, horas, ângulos e modos (11C p.45-47)', () => {
  on([['0.5 acos', '60.0000'], ['1 atan', '45.0000']]);
  const e = on([['33.5 sin', '0.5519'], ['.7982 asin', '52.9586']]);
  on([['17.553 toHms', '17.3311'], ['fix 6', '17.331080']], e);
  on([['fix 4 12.3045 fromHms', '12.5125'], ['40.5 toRad', '0.7069'], ['1.1746 toDeg', '67.2996']], e);
  run(e, 'rad');
  assert.equal(e.state.angle, 'rad');
  on([['pi cos', '-1.0000']], e);
  run(e, 'grd');
  on([['100 sin', '1.0000']], e);
  run(e, 'deg');
  on([['90 cos', '0.0000'], ['90 tan', '9.999999 99']], e); // estouro: todos os noves, sem erro
});

test('logaritmos e hiperbólicas (11C p.48-49)', () => {
  on([['45 ln', '3.8067'], ['3.4012 exp', '30.0001'], ['12.4578 log', '1.0954'], ['3.1354 pow10', '1,365.8405']]);
  on([['2.53 hyp sin', '6.2369'], ['1.95 ahyp sin', '1.4210'], ['1 hyp cos', '1.5431'], ['ahyp cos', '1.0000'], ['0.5 ahyp tan', '0.5493']]);
});

test('porcentagens, polar/retangular e contagem (11C p.51-54)', () => {
  on([['200 enter 75 pct', '150.0000'], ['40 enter 160 dpct', '300.0000'], ['swap', '40.0000']]);
  on([['5 enter 10 toPolar', '11.1803'], ['swap', '26.5651']]);
  on([['30 enter 12 toRect', '10.3923'], ['swap', '6.0000']]);
  on([['10 enter 3 perm', '720.0000'], ['10 enter 3 comb', '120.0000'], ['lstx', '3.0000']]);
});

const PAIRS = [['1.761', '5.552'], ['1.775', '5.963'], ['1.792', '6.135'], ['1.884', '6.313'], ['1.943', '6.713']];
const voltz = () => {
  const e = E11();
  run(e, 'clearStats');
  for (const [y, x] of PAIRS) run(e, `${y} enter ${x} sigmaPlus`);
  return e;
};

test('estatística: acumulação e correção (11C p.57-59)', () => {
  const e = voltz();
  assert.equal(disp(e), '5.0000');
  on([['rcl 1', '30.6760'], ['rcl 2', '188.9386'], ['rcl 3', '9.1550'], ['rcl 4', '16.7877'], ['rcl 5', '56.2924']], e);
  on([['rcl sigmaPlus', '30.6760'], ['swap', '9.1550']], e);
  on([['1.943 enter 6.713 sigmaMinus', '4.0000'], ['1.946 enter 6.713 sigmaPlus', '5.0000']], e);
});

test('estatística: média, desvio, regressão e estimativa (11C p.60-66)', () => {
  const e = voltz();
  run(e, '1.943 enter 6.713 sigmaMinus 1.946 enter 6.713 sigmaPlus');
  on([['mean', '6.1352'], ['swap', '1.8316'], ['sdev', '0.4287'], ['swap', '0.0800']], e);
  on([['linReg', '0.7773'], ['swap', '0.1718']], e);
  on([['7.1417 estY', '2.0046'], ['swap', '0.9211']], e);
  assert.equal(on([['lstx', '7.1417']], e).state.error, null); // ŷ guarda x em LAST X
  on([['clearStats rcl 0', '0.0000']], e);
});

test('formatos FIX, SCI e ENG (11C p.68-71)', () => {
  on([['123.45678 enter', '123.4568'], ['fix 6', '123.456780'], ['fix 0', '123.'], ['fix 4', '123.4568']]);
  on([['123.4567895 sci 2', '1.23 02'], ['sci 4', '1.2346 02'], ['sci 6', '1.234568 02'], ['sci 7', '1.234567 02']]);
  on([['.012345 eng 1', '12. -03'], ['eng 3', '12.35 -03'], ['eng 6', '12.34500 -03'], ['eng 0', '10. -03']]);
  on([['.012345 eng 2', '12.3 -03'], ['10 mul', '123. -03']]);
});

test('EEX (11C p.71-72)', () => {
  on([
    ['95600 enter', '95,600.0000'], ['6.0222', '6.0222'], ['eex', '6.0222 00'], ['26', '6.0222 26'], ['div', '1.5875 -22'],
  ]);
  on([['6.6262 eex', '6.6262 00'], ['chs', '6.6262 -00'], ['3', '6.6262 -03'], ['4', '6.6262 -34'], ['enter', '6.6262 -34'], ['50 mul', '3.3131 -32']]);
  on([['eex', '1 00'], ['3 enter', '1,000.0000']]);
  on([['12345678 eex', '12,345,678'], ['clx .0000001 eex', '0.0000001']]); // fora do alcance do EEX
});

test('erros: mensagem, tecla qualquer apaga e a pilha fica (11C p.19, p.219-220)', () => {
  const e = on([['4 chs sqrt', 'Error 0']]);
  assert.equal(e.state.error.code, 0);
  on([['enter', '-4.0000']], e);
  for (const seq of ['1 enter 0 div', '0 enter 0 yx', '8 chs enter 1.5 yx', '0 recip', '0 log', '0 ln', '2 asin', '0 enter 5 dpct',
    '0.5 ahyp cos', '2 ahyp tan', '3.5 enter 1 comb', '2 enter 3 perm', '3 chs fact', '0 sto div 1']) {
    const x = E11();
    run(x, seq);
    assert.equal(x.state.display, 'Error 0', seq);
  }
  for (const seq of ['mean', 'sdev', 'linReg', '2 estY', '1 enter 2 sigmaPlus sdev', '1 enter 2 sigmaPlus 3 enter 2 sigmaPlus linReg']) {
    const x = E11();
    run(x, seq);
    assert.equal(x.state.display, 'Error 2', seq);
  }
});

test('estouro e underflow: todos os noves sem NaN; registrador estourado dá Error 1 (11C p.18, p.93)', () => {
  const e = E11();
  for (const k of ['1', '0', 'enter', '1', '0', '0']) e.press(k);
  press(e, 'yx');
  assert.equal(disp(e), '9.999999 99');
  assert.doesNotMatch(disp(e), /NaN|Infinity/);
  on([['70 fact', '9.999999 99'], ['eex 50 chs enter mul', '0.0000']], e);
  on([['eex 60 sto 0 enter sto mul 0', 'Error 1'], ['enter rcl 0', '1.0000 60']], e);
  on([['eex 90 chs chs', '1 90']], E11());
  const s = E11();
  run(s, 'eex 99 enter 1 sigmaPlus eex 99 enter 1 sigmaPlus');
  assert.equal(s.state.error, null); // Σ+ pode estourar sem erro (p.57)
});

test('pilha: ENTER, CLx e Σ+ não deixam subir; neutras mantêm (11C p.221-222)', () => {
  on([['4 enter 3', '3'], ['add', '7.0000']]);
  on([['5 enter 2 clx 3 add', '8.0000']]);
  on([['5 enter fix 2 3 add', '8.00']]); // FIX é neutra: o 3 escreve sobre o X
  on([['1 enter 2 enter 3 enter 4 rdown', '3.0000'], ['rup', '4.0000'], ['swap', '3.0000']]);
});

test('RI, (i) e trocas (11C p.135-136)', () => {
  const e = on([['3 sto idx', '3.0000'], ['7 sqrt', '2.6458'], ['sto ind', '2.6458'], ['bsp', '0.0000'], ['rcl ind', '2.6458'], ['bsp', '0.0000']]);
  on([['swapInd', '2.6458'], ['swapInd', '0.0000'], ['pi', '3.1416'], ['sto div ind', '3.1416'], ['rcl ind', '0.8422']], e);
  on([['12345 sto idx bsp', '0.0000'], ['rcl idx', '12,345.0000'], ['bsp swapIdx', '12,345.0000']], E11());
  const x = E11();
  on([['15 sto idx 9 sto ind rcl dot 5', '9.0000'], ['20 sto idx rcl ind', '20.0000']], x);
  on([['21 sto idx rcl ind', 'Error 3']], x);
  on([['20 sto idx 1 sto add ind', 'Error 3']], E11());
});

test('RAN# fica entre 0 e 1 e repete com a mesma semente (11C p.54)', () => {
  const e = E11();
  run(e, '.5764 sto ran ran');
  const a = e.state.stack.x;
  run(e, 'ran');
  const b = e.state.stack.x;
  assert.ok(a >= 0 && a < 1 && b >= 0 && b < 1 && a !== b);
  run(e, '.5764 sto ran ran');
  assert.equal(e.state.stack.x, a);
  run(e, '57.64 sto ran ran'); // ≥ 1: o ponto vai para antes do primeiro dígito
  assert.equal(e.state.stack.x, a);
});

test('RND, mantissa e CLEAR REG (11C p.38, p.42, p.72)', () => {
  on([['1.23456789 enter rnd', '1.2346'], ['fix 8', '1.23460000']]);
  const e = on([['pi clearPrefix', '3141592654']]);
  on([['enter', '3.1416']], e);
  on([['5 sto 1 sto idx 7 clearReg', '7.0000'], ['rcl 1', '0.0000'], ['rcl idx', '0.0000']], e);
});

test('f cancela e prefixo errado não trava (11C p.21)', () => {
  on([['5 sto f bsp 3', '3']]); // CLEAR PREFIX cancela o STO
  on([['9 sto sin', '0.1564']]); // tecla que não é registrador: cancela o STO e vale a função
  const e = on([['16 sto g sqrt', '256.0000']]); // g depois de STO: vale a função g
  assert.equal(e.state.shift, null);
  e.press('f');
  assert.equal(e.state.shift, 'f');
  e.press('g');
  assert.equal(e.state.shift, 'g');
  e.press('sqrt');
  assert.equal(disp(e), '65,536.0000');
});

test('memória: sem programa, p-63 r-.9 (11C p.77)', () => {
  const p = getProfile('11c');
  assert.deepEqual(memInfo(0, p), { free: 63, regs: 20, next: '.9' });
  assert.deepEqual(memInfo(44, p), { free: 19, regs: 20, next: '.9' });
  assert.deepEqual(memInfo(173, p), { free: 2, regs: 4, next: '3' });
  assert.deepEqual(memInfo(198, p), { free: 5, regs: 0, next: '' });
  on([['mem', 'p-63 r-.9']]);
});

test('estado: salva, restaura, recusa arquivo inválido e reset limpa', () => {
  const e = E11();
  run(e, 'rad sci 2 5 sto 3 sto idx 2 enter 3');
  const r = restoreEngine(e.serialize());
  assert.equal(r.profile, '11c');
  assert.deepEqual(r.state, e.state);
  run(r, 'add');
  assert.equal(disp(r), '5.00 00');
  const o = JSON.parse(e.serialize());
  for (const bad of [{ angle: 'x' }, { fmt: { mode: 'x', digits: 2 } }, { fmt: { mode: 'fix', digits: 11 } }, { regs: [1] },
    { regs: o.regs.map(() => 'a') }, { idx: null }, { stack: null }, { buf: ['xx'] }, { buf: ['sqrt'] }, { flags: [1, 2] },
    { seed: 2 }, { locale: 'x' }, { v: 99 }, { user: 'sim' }]) {
    assert.throws(() => restoreEngine(JSON.stringify({ ...o, ...bad })), /inválido/, JSON.stringify(bad));
  }
  e.reset();
  assert.equal(e.profile, '11c');
  assert.equal(disp(e), '0.0000');
  assert.equal(e.state.angle, 'deg');
});

test('fita e interface: estado com textos, sem cartões financeiros', () => {
  const e = E11();
  run(e, '30 sin');
  const s = e.state;
  assert.equal(s.fin, null);
  assert.equal(s.texts.x, '0.5000');
  assert.equal(s.texts.regs.length, 20);
  assert.equal(s.tape.at(-1).text, '0.5000');
  assert.match(s.tape.at(-1).keys, /30.*SIN/);
  e.loadValue(s.tape.at(-1).value);
  assert.equal(e.state.stack.y, 0.5);
  assert.throws(() => e.press('xx'), /tecla desconhecida/);
  e.press('on');
  assert.equal(disp(e), '0.5000');
});
