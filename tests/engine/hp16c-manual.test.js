// Etapa 4 da HP-16C: conferência com o HP 16c Collector's Edition Owner's Handbook (edição 2, nov/2025),
// https://literature.hpcalc.org/official/hp16c-ce-oh-en.pdf. As páginas citadas são as do manual.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEngine, restoreEngine } from '../../src/engine/engines.js';

const POWER_ON = () => createEngine({ profile: '16c' });
const E = () => run(POWER_ON(), 'dec');
function run(e, seq) {
  for (const tok of seq.split(/\s+/).filter(Boolean)) {
    if (/^[0-9A-F]+$/.test(tok)) for (const c of tok) e.press(/[0-9]/.test(c) ? c : 'd' + c.toLowerCase());
    else e.press(tok);
  }
  return e;
}
const disp = (e) => e.state.display;
const flags = (e) => [e.state.carry, e.state.oor];

test('p.20: liga em HEX, complemento de 2, 16 bits, sem flags', () => {
  const e = POWER_ON();
  assert.equal(disp(e), '0 h');
  assert.equal(disp(run(e, 'f dot')), '2-16-0000');
});

test('p.33: a janela tem 8 dígitos também em BIN', () => {
  const e = run(E(), 'hex FF0F bin');
  assert.equal(disp(e), '00001111 b');
  assert.equal(disp(run(e, 'f enter 1')), '11111111 b');
});

test('p.32 e p.97: WSIZE acima de 64 dá Error 2 e vale a grandeza de X', () => {
  assert.equal(disp(run(E(), '65 f sto')), 'Error 2');
  assert.equal(run(E(), '8 chs f sto').state.ws, 8);
});

test('p.65: f MEM mostra P-b r-rrr', () => {
  const e = E();
  assert.equal(disp(run(e, 'f 0')), 'P-0 r-101');
  run(e, 'g rs 1 g rs f 0');
  assert.equal(disp(e), 'P-6 r-098');
});

test('p.96 e p.100: 1/x não existe no modo inteiro', () => {
  const e = run(E(), '4 g bin');
  assert.equal(disp(e), '4 d');
});

test('p.50: SB e CB usam a palavra em Y e o número do bit em X; a pilha desce', () => {
  const e = run(E(), 'bin 11111111 enter');
  run(e, 'dec 3 f 5'); // CB 3
  assert.equal(e.state.stack.x, String(0b11110111));
  assert.equal(e.state.stack.y, '0');
  assert.equal(e.state.stack.lastX, '3');
  run(e, '3 f 4'); // SB 3
  assert.equal(e.state.stack.x, String(0b11111111));
  assert.equal(disp(run(E(), '8 f sto 5 enter 8 f 4')), 'Error 2');
});

test('p.50 e p.89: B? testa o bit X da palavra Y e pula a linha quando o bit está limpo', () => {
  const on = run(E(), 'g rs g gto 1 f 6 9 g rs 8 enter 3 gsb 1');
  assert.equal(on.state.stack.x, '9');
  assert.equal(on.state.stack.y, '3'); // B? não mexeu na pilha: o 9 empurrou o 3
  assert.equal(on.state.stack.z, '8');
  const off = run(E(), 'g rs g gto 1 f 6 9 g rs 4 enter 3 gsb 1');
  assert.deepEqual([off.state.stack.x, off.state.stack.y], ['3', '4']);
});

test('p.97: limites de MASKL/MASKR, RLn e RLCn (Error 2)', () => {
  assert.equal(disp(run(E(), '8 f sto 9 f 7')), 'Error 2');
  assert.equal(disp(run(E(), '8 f sto 1 enter 9 f de')), 'Error 2');
  assert.equal(disp(run(E(), '8 f sto 1 enter 8 f de')), '1 d');
  assert.equal(disp(run(E(), '8 f sto 1 enter 9 g de')), '1 d'); // pelo carry cabem ws + 1
  assert.equal(disp(run(E(), '8 f sto 1 enter 1 0 g de')), 'Error 2');
});

test('p.41 e p.98: × não mexe no carry; RMD não mexe em C nem G; √x não mexe em G', () => {
  const e = run(E(), 'g 4 4 2 enter 3 times');
  assert.deepEqual(flags(e), [true, false]);
  run(e, 'g 4 5 7 enter 4 f 9');
  assert.deepEqual(flags(e), [true, true]);
  run(e, '1 6 g oct');
  assert.deepEqual(flags(e), [false, true]);
});

test('p.42-43: em complemento de 1, y − y não gera empréstimo; com empréstimo subtrai 1', () => {
  const e = run(E(), '8 f sto f 1 5 enter 5 minus');
  assert.equal(e.state.stack.x, '0');
  assert.equal(e.state.carry, false);
  const f = run(E(), '8 f sto f 1 3 enter 5 minus');
  assert.equal(disp(f), '-2 d');
  assert.equal(f.state.carry, true);
});

test('p.53: DBL× dá o produto em X (alto) e Y (baixo)', () => {
  const e = run(E(), '5 f sto bin 111 enter 110 g times');
  assert.equal(disp(e), '1 b');
  assert.equal(disp(run(e, 'xy')), '1010 b');
});

test('p.54: DBL÷ lê o dividendo em Y (alto) e Z (baixo): −88 ÷ 11 = −8', () => {
  const e = run(E(), '5 f sto bin 1000 enter 11101 enter 1011 g divide');
  assert.equal(disp(e), '11000 b');
  assert.equal(e.state.carry, false);
});

test('p.53: DBL× seguido de DBL÷ devolve o fator, inclusive em complemento de 1', () => {
  for (const cmp of ['f 2', 'f 1']) {
    const e = run(E(), `8 f sto ${cmp} 100 chs enter 90 g times`);
    // o produto fica X = alto, Y = baixo; DBL÷ quer Y = alto, Z = baixo
    run(e, '90 g divide');
    assert.equal(disp(e), '-100 d', cmp);
  }
});

test('p.53 e p.96: DBL÷ que não cabe numa palavra dá Error 0; DBLR não mexe no carry', () => {
  assert.equal(disp(run(E(), '8 f sto f 3 0 enter 100 enter 2 g divide')), 'Error 0');
  const e = run(E(), 'g 4 4 7 enter 0 enter 2 g 9');
  assert.equal(e.state.stack.x, '1');
  assert.equal(e.state.carry, true);
});

test('p.57: entrar no decimal fixa a palavra em 56 bits', () => {
  const e = run(E(), 'f rcl 2 f dot');
  assert.equal(disp(e), '2-56-0000');
});

test('p.58: as funções de complemento continuam ativas no decimal', () => {
  const e = run(E(), 'f rcl 2 f 1 f dot');
  assert.equal(disp(e), '1-56-0000');
});

test('p.59: ao voltar ao inteiro, Y recebe a mantissa de 32 bits e X o expoente de 2', () => {
  const e = run(E(), 'f rcl 4 1 hex');
  assert.equal(e.state.ws, 56);
  assert.equal(disp(run(e, 'dec')), '-31 d');
  assert.equal(e.state.stack.y, String(2n ** 31n));
  const z = run(E(), 'f rcl 2 0 dec');
  assert.deepEqual([z.state.stack.x, z.state.stack.y], ['0', '0']);
});

test('p.59-60: 1,284 × 10^-17 vira 3973787526 × 2^-88', () => {
  const e = run(E(), 'f rcl 3 1 dot 2 8 4 f chs 1 7 chs dec');
  assert.equal(disp(e), '-88 d');
  assert.equal(e.state.stack.y, '3973787526');
});

test('p.59: sem sinal, a volta ao inteiro usa os valores absolutos', () => {
  const e = run(E(), 'f 3 f rcl 2 1 chs dec');
  assert.equal(e.state.stack.x, '31');
  assert.equal(e.state.stack.y, String(2n ** 31n));
});

test('p.61 e p.98: no decimal só + − × ÷ e FLOAT mexem no flag 5', () => {
  const e = run(E(), 'f rcl 2 g 4 5 9 g oct');
  assert.equal(e.state.oor, true);
  run(e, '1 enter');
  assert.equal(e.state.oor, true);
  run(e, '1 plus');
  assert.equal(e.state.oor, false);
});

test('p.68: CLEAR REG zera os registradores nos dois modos', () => {
  const e = run(E(), 'f rcl 2 5 sto 1 f xy rcl 1');
  assert.equal(disp(e), '0,00');
  const i = run(E(), 'f rcl 2 5 sto 1 dec f xy f rcl 2 rcl 1');
  assert.equal(disp(i), '0,00');
});

test('o registrador I não é cortado por WSIZE e o estado salvo continua abrindo', () => {
  const e = run(E(), '300 sto f sst 8 f sto');
  const r = restoreEngine(e.serialize());
  assert.equal(r.state.ws, 8);
  assert.equal(r.idx, 300n);
});

test('um estado salvo com registrador de 64 bits abre depois de passar pelo decimal', () => {
  const e = run(E(), '0 f sto hex FFFFFFFFFFFFFFFF sto 1 f rcl 2');
  const r = restoreEngine(e.serialize());
  assert.equal(r.state.ws, 56);
});

// ---------- achados da revisão de fechamento ----------
test('p.68: o registrador I guarda 68 bits; RCL I corta à palavra e o estado continua abrindo', () => {
  const e = run(E(), '300 sto f sst 8 f sto rcl f sst');
  assert.equal(e.state.stack.x, '44');
  assert.equal(e.idx, 300n);
  restoreEngine(e.serialize());
  run(e, 'g dec'); // ISZ conta nos 68 bits
  assert.equal(e.idx, 301n);
});

test('p.68-69: número negativo em I mantém o valor em outra palavra e o (i) usa o valor absoluto', () => {
  const e = run(E(), '8 f sto 5 chs sto f sst 1 6 f sto rcl f sst');
  assert.equal(disp(e), '-5 d');
  run(e, '7 sto f rs rcl 5');
  assert.equal(disp(e), '7 d');
});

test('p.56 e p.68: os registradores inteiros voltam intactos depois do decimal', () => {
  const e = run(E(), '0 f sto hex 1000000000000000 sto 1 f rcl 2 hex rcl 1');
  assert.equal(e.state.stack.x, '0'); // em 56 bits só aparecem os bits baixos
  restoreEngine(e.serialize());
  run(e, '0 f sto rcl 1');
  assert.equal(e.state.stack.x, String(1n << 60n));
});

test('programa gravado na versão anterior (SB, CB e B? com dígito) continua fazendo o mesmo', () => {
  const saved = JSON.parse(E().serialize());
  saved.prog = [['g', 'gto', '1'], ['f', '4', '3'], ['f', '5', '0'], ['f', '6', '3'], ['9']];
  const e = restoreEngine(JSON.stringify(saved));
  run(e, '1 gsb 1');
  assert.equal(e.state.stack.x, '9');
  assert.equal(e.state.stack.y, '8');
});

test('estado antigo salvo no decimal com outra palavra converte em 56 bits', () => {
  const saved = JSON.parse(run(E(), 'f rcl 2 1').serialize());
  saved.ws = 16;
  const e = run(restoreEngine(JSON.stringify(saved)), 'hex');
  assert.equal(e.state.stack.y, String(2n ** 31n));
});

test('p.68-69: STO I, RCL I e (i) no modo decimal usam o número decimal e a parte inteira dele', () => {
  const e = run(E(), 'f rcl 2 3 dot 7 sto f sst g bsp');
  assert.equal(e.state.texts.idx, '3,70');
  run(e, 'rcl f sst');
  assert.equal(disp(e), '3,70');
  run(e, '9 sto f rs'); // (i) = R3
  assert.equal(e.state.texts.regs[3], '9,00');
  run(e, 'g bsp rcl f rs');
  assert.equal(disp(e), '9,00');
  assert.equal(restoreEngine(e.serialize()).state.texts.idx, '3,70');
});

test('p.99: RI guardado no modo inteiro dá Error 6 quando lido no decimal', () => {
  for (const seq of ['rcl f sst', 'rcl f rs', 'sto f rs']) {
    const e = run(E(), '5 sto f sst f rcl 2');
    run(e, seq);
    assert.equal(e.state.error?.code, 6, seq);
  }
});

test('p.58: f CLEAR PREFIX mostra os 10 algarismos da mantissa no modo decimal', () => {
  const e = run(E(), 'f rcl 3 4 5 g oct f bsp');
  assert.equal(disp(e), '6708203932');
  assert.equal(disp(run(e, 'enter')), '6,708');
});

test('p.58: EEX não age com mais de sete inteiros nem com número menor que 0,000001', () => {
  const grande = run(E(), 'f rcl 2 1 2 3 4 5 6 7 8 f chs 2');
  assert.equal(grande.state.stack.x, '123456782'); // o 2 entrou na mantissa
  const pequeno = run(E(), 'f rcl 2 dot 0 0 0 0 0 0 1 f chs 2');
  assert.equal(pequeno.state.stack.x, '1.2e-7');
  const normal = run(E(), 'f rcl 2 1 2 3 4 5 6 7 f chs 2');
  assert.equal(normal.state.stack.x, '123456700');
});

// Achados da revisão final (28/11/2026)
const dec = (seq) => run(E(), `f rcl 2 ${seq}`);

test('GTO I, GSB I, ISZ e DSZ no decimal usam o I decimal', () => {
  const e = run(E(), 'g rs g gto 3 9 g gsb g rs f rcl 2 3 dot 7 sto f sst');
  run(e, 'gsb f sst');
  assert.equal(disp(e), '9,00');
  run(e, 'g dec'); // ISZ
  assert.equal(e.state.texts.idx, '4,70');
  run(e, 'g hex'); // DSZ
  assert.equal(e.state.texts.idx, '3,70');
  const ruim = run(E(), '5 sto f sst f rcl 2 g dec');
  assert.equal(ruim.state.error?.code, 6);
});

test('I é um registrador só: o gravado por último vale nos dois modos', () => {
  const e = run(E(), '5 sto f sst f rcl 2 3 sto f sst dec rcl f sst');
  assert.equal(disp(e), '3 d');
});

test('gravar por (i) no modo inteiro apaga o decimal antigo do registrador', () => {
  const e = run(E(), 'f rcl 2 9 sto 3 dec 3 sto f sst 7 sto f rs f rcl 2 rcl 3');
  assert.equal(e.state.error?.code, 6);
});

test('digitar além da faixa no decimal fica no máximo e o estado continua abrindo', () => {
  const e = dec('9 9 f chs 9 9');
  assert.equal(e.state.stack.x, '9.999999999e+99');
  assert.doesNotThrow(() => restoreEngine(e.serialize()));
});

test('x≷I e x≷(i) trocam também no decimal', () => {
  const e = dec('3 sto f sst 9 f gto');
  assert.equal(disp(e), '3,00');
  assert.equal(e.state.texts.idx, '9,00');
  const i = dec('8 sto 3 3 sto f sst 5 f gsb');
  assert.equal(disp(i), '8,00');
  assert.equal(i.state.texts.regs[3], '5,00');
});

test('f CLEAR PREFIX não vira linha de programa', () => {
  const e = run(E(), 'g rs f bsp');
  assert.equal(e.prog.length, 0);
});
