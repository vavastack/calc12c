// PSE na tela (motor "interativo"): o programa para na pausa, segue com resume() e uma tecla o interrompe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEngine, restoreEngine } from '../../src/engine/engines.js';

const press = (e, seq) => { for (const id of seq.split(' ')) e.press(id); return e; };

// programa de cada modelo: põe 1, pausa, soma 1, para. X final = 2
const MODELOS = {
  '12c': { gravar: 'f rs 1 g rs 1 plus f rs', rodar: 'f rdown rs' },
  '11c': { gravar: 'g rs 1 f rs 1 plus g rs', rodar: 'f rdown rs' },
  '15c': { gravar: 'g rs 1 f rs 1 plus g rs', rodar: 'f rdown rs' },
  '16c': { gravar: 'g rs 1 g xy 1 plus g rs', rodar: 'f rdown rs' },
};

const novo = (profile) => {
  const { gravar } = MODELOS[profile];
  const e = press(createEngine({ profile, locale: 'br' }), gravar);
  assert.equal(e.state.prgm, false, profile);
  return e;
};

for (const [profile, { rodar }] of Object.entries(MODELOS)) {
  test(`${profile}: sem tela o programa roda direto, como antes`, () => {
    const e = press(novo(profile), rodar);
    assert.equal(e.state.stack.x, profile === '16c' ? '2' : 2);
    assert.ok(!e.paused);
    assert.equal(e.takePauses().length, 1);
  });

  test(`${profile}: na tela para no PSE, mostra o valor e segue com resume()`, () => {
    const e = novo(profile);
    e.interactive = true;
    press(e, rodar);
    assert.equal(e.paused, true);
    assert.equal(String(e.state.stack.x), '1');
    const [mostrado] = e.takePauses();
    assert.match(String(mostrado), /^1([,.]0+)?( d| h)?$/, String(mostrado));
    e.resume();
    assert.equal(e.paused, false);
    assert.equal(String(e.state.stack.x), '2');
    e.resume(); // sem pausa pendente não faz nada
    assert.equal(String(e.state.stack.x), '2');
  });

  test(`${profile}: uma tecla durante a pausa interrompe o programa e não é executada`, () => {
    const e = novo(profile);
    e.interactive = true;
    press(e, rodar);
    press(e, '9');
    assert.equal(e.paused, false);
    assert.equal(String(e.state.stack.x), '1');
    e.resume();
    assert.equal(String(e.state.stack.x), '1');
    press(e, 'rs'); // R/S continua de onde parou
    assert.equal(String(e.state.stack.x), '2');
    assert.doesNotThrow(() => restoreEngine(e.serialize()));
  });
}

test('erro depois da pausa aparece no visor, sem exceção', () => {
  const e = press(createEngine({ profile: '11c' }), 'g rs 1 f rs 0 divide g rs');
  e.interactive = true;
  press(e, 'f'); press(e, 'rdown'); press(e, 'rs');
  e.resume();
  assert.equal(e.state.error?.code, 0);
});

// Achados da revisão (28/11/2026)
const tela = (profile, gravar) => {
  const e = press(createEngine({ profile, locale: 'br' }), gravar);
  press(e, 'f rdown');
  e.interactive = true;
  return e;
};
const seguir = (e, max = 10) => { let n = 0; while (e.paused && n < max) { e.resume(); n++; } return n; };

for (const profile of ['11c', '15c']) {
  test(`${profile}: PSE na última linha encerra o programa, não recomeça`, () => {
    const e = tela(profile, 'g rs 1 f rs g rs');
    press(e, 'rs');
    assert.doesNotThrow(() => restoreEngine(e.serialize()));
    assert.equal(seguir(e), 1);
    assert.equal(e.pc, 0);
  });

  test(`${profile}: PSE no fim de uma sub-rotina volta a quem chamou`, () => {
    // LBL 0; GSB 1; 1; +; RTN; LBL 1; 2; PSE
    const e = tela(profile, 'g rs f sst 0 gsb 1 1 plus g gsb f sst 1 2 f rs g rs');
    press(e, 'gsb 0');
    assert.equal(seguir(e), 1);
    assert.equal(e.state.stack.x, 3);
    assert.equal(e.ret.length, 0);
  });

  test(`${profile}: tecla na pausa da última linha deixa a posição válida`, () => {
    const e = tela(profile, 'g rs 1 f rs g rs');
    press(e, 'rs 9');
    assert.equal(e.pc, 0);
    assert.doesNotThrow(() => restoreEngine(e.serialize()));
  });
}

test('15C: pausas dentro da função não abandonam SOLVE nem integral', () => {
  const corpo = `g rs f sst 0 ${'f rs '.repeat(101)}3 minus g gsb g rs`;
  const s = tela('15c', corpo);
  press(s, '0 enter 1 0 f divide 0');
  assert.equal(s.state.stack.x, 3);
  assert.ok(!s.paused);
});

for (const profile of ['12c', '11c', '16c']) {
  test(`${profile}: backspace e limpar tudo encerram a pausa`, () => {
    const a = novo(profile);
    a.interactive = true;
    press(a, 'f rdown rs');
    a.backspace();
    assert.equal(a.paused, false);
    assert.equal(String(a.state.stack.x), '1');
    const b = novo(profile);
    b.interactive = true;
    press(b, 'f rdown rs');
    b.reset();
    assert.ok(!b.paused);
  });
}

test('12C: estado antigo com 10 registradores e programa longo abre sem o valor do registrador tomado', () => {
  const e = createEngine({ profile: '12c' });
  press(e, 'f rs f rdown');
  for (let i = 0; i < 99; i++) e.press('plus');
  press(e, 'f rs');
  const o = JSON.parse(e.serialize());
  o.regs = [0, 0, 0, 0, 0, 0, 6, 5, 0, 0];
  const r = restoreEngine(JSON.stringify(o));
  assert.equal(r.state.regs[6], 6);
  assert.equal(r.state.regs[7], 0);
});
