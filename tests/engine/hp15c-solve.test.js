// SOLVE e integração da HP-15C: exemplos das Seções 13 e 14 do manual (páginas impressas nos nomes).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { solveRoot, integrate } from '../../src/engine/numeric15.js';
import { restoreEngine } from '../../src/engine/engines.js';
import { E15, run, disp, errorOf } from './sci15-helpers.js';

const comPrograma = (corpo) => run(E15(), `pr clearPrgm ${corpo} pr`);
// teclas de rótulo: "lbl 0", "lbl A"; fim com rtn
const QUADRATICA = 'lbl 0 3 sub mul 1 0 sub rtn';
const rolar = (e) => { run(e, 'rdown'); return disp(e); };

test('p.181-183: raízes de x² − 3x − 10, com a estimativa anterior em Y e f(x) em Z', () => {
  const e = comPrograma(QUADRATICA);
  run(e, '0 enter 10 solve 0');
  assert.equal(disp(e), '5.0000');
  assert.equal(rolar(e), '5.0000');
  assert.equal(rolar(e), '0.0000');
  run(e, '0 enter 10 chs solve 0');
  assert.equal(disp(e), '-2.0000');
});

test('p.184-185: o ridget volta ao chão em 9,2843 s', () => {
  const e = comPrograma('lbl A 2 0 div chs exp chs 1 add 5 0 0 0 mul swap 2 0 0 mul sub rtn');
  run(e, '5 enter 6 solve A');
  assert.equal(disp(e), '9.2843');
  assert.equal(rolar(e), '9.2843');
  assert.equal(rolar(e), '0.0000');
});

test('p.186-187: |x| + 1 não tem raiz (Error 8) e o visor fica perto de zero', () => {
  const e = comPrograma('lbl 1 abs 1 add rtn');
  assert.equal(errorOf(e, '1 enter 1 chs solve 1'), 8);
  assert.equal(disp(e), '0.0000');
});

test('p.189-191: a caixa de 7,5 dm³ tem altura 1,5; outras estimativas acham as outras raízes', () => {
  const e = comPrograma('lbl 3 6 sub mul 8 add mul 4 mul 7 dot 5 sub rtn');
  for (const [estimativas, raiz] of [['1 enter 2', '1.5000'], ['3 enter 4', '4.2026'], ['0 enter 1', '0.2974']]) {
    run(e, `${estimativas} solve 3`);
    assert.equal(disp(e), raiz, estimativas);
  }
});

test('p.192: SOLVE em programa segue na linha seguinte se achou raiz, e pula se não achou', () => {
  const achou = comPrograma(`lbl B 0 enter 1 0 solve 0 gto .1 9 9 lbl .1 rtn ${QUADRATICA}`);
  run(achou, 'gsb B');
  assert.equal(disp(achou), '5.0000');
  const nao = comPrograma('lbl B 1 enter 1 chs solve 1 gto .1 4 2 lbl .1 rtn lbl 1 abs 1 add rtn');
  run(nao, 'gsb B');
  assert.equal(disp(nao), '42.0000');
});

test('p.192-193: sem recursão (Error 7), 5 registradores livres (Error 10) e Error 0 vindo da sub-rotina', () => {
  const rec = comPrograma('lbl 2 solve 2 rtn');
  assert.equal(errorOf(rec, '1 enter 2 solve 2'), 7);
  const mem = comPrograma(QUADRATICA);
  run(mem, '9 3 dim (i)'); // sobram 3 registradores
  assert.equal(errorOf(mem, '0 enter 1 0 solve 0'), 10);
  const zero = comPrograma('lbl 4 recip rtn');
  assert.equal(errorOf(zero, '0 enter 0 solve 4'), 0);
});

test('SOLVE e integral são programáveis e ocupam 2 bytes', () => {
  const e = run(E15(), 'pr clearPrgm solve 0 integ A');
  assert.equal(e.prog.length, 2);
  assert.equal(disp(e), '002-42,20,11');
  assert.doesNotThrow(() => restoreEngine(e.serialize()));
});

// O manual mostra 2,4040; o valor exato é 2,403939… e o app chega nele. A diferença cabe na incerteza que a
// própria máquina informa (o código da HP não é publicado).
test('p.195-196: integral de cos(sen θ) de 0 a π concorda com o manual dentro da incerteza', () => {
  const e = comPrograma('lbl 0 sin cos rtn');
  run(e, 'rad 0 enter pi integ 0');
  assert.equal(disp(e), '2.4039');
  assert.ok(Math.abs(e.state.stack.x - 2.404) <= e.state.stack.y);
  run(e, 'pi div');
  assert.equal(disp(e), '0.7652');
});

test('p.197-199: J1(1) e a integral do seno (sem avaliar nos extremos)', () => {
  const e = comPrograma('lbl 1 sin sub cos rtn');
  run(e, 'rad 0 enter pi integ 1');
  assert.equal(disp(e), '1.3825');
  run(e, 'pi div');
  assert.equal(disp(e), '0.4401');
  const si = comPrograma('lbl .2 sin swap div rtn');
  run(si, 'rad 0 enter 2 integ .2');
  assert.equal(disp(si), '1.6054');
});

test('p.201-202: a incerteza fica em Y e os limites em Z e T; o formato define a precisão', () => {
  const e = comPrograma('lbl 1 sin sub cos rtn');
  run(e, 'rad sci 2 0 enter pi integ 1');
  assert.equal(disp(e), '1.38 00');
  assert.equal(e.state.stack.z, 3.141592654);
  assert.equal(e.state.stack.t, 0);
  // incertezas do manual: 1,88E-03 e 1,7091E-05. A pesagem dos pontos da HP não é publicada: confere-se a
  // ordem de grandeza (até 15%)
  const perto = (v, manual) => assert.ok(Math.abs(v / manual - 1) < 0.15, `${v} x ${manual}`);
  perto(e.state.stack.y, 1.8826e-3);
  run(e, 'sci 4 rdown rdown integ 1');
  assert.equal(disp(e), '1.3825 00');
  perto(e.state.stack.y, 1.7091e-5);
});

test('p.203-204: integral recursiva é Error 7, precisa de 23 registradores, e integral dentro do SOLVE funciona', () => {
  const rec = comPrograma('lbl 2 integ 2 rtn');
  assert.equal(errorOf(rec, '1 enter 2 integ 2'), 7);
  const mem = comPrograma('lbl 3 rtn');
  run(mem, '8 0 dim (i)');
  assert.equal(errorOf(mem, '0 enter 1 integ 3'), 10);
  // raiz de ∫0..x 2t dt − 9 = x² − 9
  const dentro = comPrograma('lbl A sto 1 0 enter rcl 1 integ B 9 sub rtn lbl B 2 mul rtn');
  run(dentro, '1 enter 5 solve A');
  assert.equal(disp(dentro), '3.0000');
});

test('um R/S dentro da função interrompe sem travar; função sem fim também', () => {
  const para = comPrograma('lbl 4 rs rtn');
  run(para, '1 enter 2 solve 4');
  assert.equal(para.running, false);
  const laco = comPrograma('lbl 5 gto 5');
  run(laco, '1 enter 2 integ 5');
  assert.equal(laco.running, false);
  assert.doesNotThrow(() => restoreEngine(laco.serialize()));
});

test('funções puras: raiz dupla, raiz em zero e intervalo invertido ou vazio', () => {
  const dupla = solveRoot((x) => (x - 1) ** 2, 0, 3);
  assert.ok(Math.abs(dupla.x - 1) < 1e-4);
  const zero = solveRoot((x) => x, -1, 2);
  assert.ok(zero.found && Math.abs(zero.x) < 1e-12);
  const tol = () => 5e-6;
  assert.ok(Math.abs(integrate((x) => x * x, 3, 0, tol).value + 9) < 1e-4);
  assert.equal(integrate((x) => x, 2, 2, tol).value, 0);
});
