import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blackScholes, normCdf, parseNumber } from '../../src/engine/blackscholes.js';
import { createEngine, restoreEngine } from '../../src/engine/engines.js';
import { getProfile } from '../../src/engine/profiles.js';

const perto = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} esperado ${b}, veio ${a}`);
const HULL = { s: 42, k: 40, t: 0.5, r: 0.10, v: 0.20, q: 0 };

test('normal acumulada: valores de tabela e caudas', () => {
  perto(normCdf(0), 0.5, 1e-15);
  perto(normCdf(1), 0.8413447460685429, 1e-14);
  perto(normCdf(-1.96), 0.024997895148220435, 1e-14);
  perto(normCdf(8), 1, 1e-14);
  perto(normCdf(-40), 0, 1e-300);
});

test('exemplo clássico (Hull): prêmios, d1, d2 e N', () => {
  const o = blackScholes(HULL);
  perto(o.call.price, 4.759422, 1e-6);
  perto(o.put.price, 0.808599, 1e-6);
  perto(o.d1, 0.769263, 1e-6);
  perto(o.d2, 0.627841, 1e-6);
  perto(o.nd1, 0.779131, 1e-6);
  perto(o.nd2, 0.734947, 1e-6);
});

test('situação, valor intrínseco e valor no tempo', () => {
  const o = blackScholes(HULL);
  assert.deepEqual([o.call.moneyness, o.put.moneyness], ['itm', 'otm']);
  perto(o.call.intrinsic, 2, 1e-12);
  perto(o.call.time, 2.759422, 1e-6);
  perto(o.put.intrinsic, 0, 1e-12);
  const atm = blackScholes({ ...HULL, s: 40 });
  assert.deepEqual([atm.call.moneyness, atm.put.moneyness], ['atm', 'atm']);
  const quase = blackScholes({ ...HULL, s: 40.004 }); // a situação segue os preços informados, sem arredondar
  assert.deepEqual([quase.call.moneyness, quase.put.moneyness], ['itm', 'otm']);
});

test('paridade put-call vale com e sem dividendos', () => {
  for (const q of [0, 0.03]) {
    const o = blackScholes({ ...HULL, q });
    perto(o.parity.left, o.parity.right, 1e-10);
    perto(o.call.price - o.put.price, 42 * Math.exp(-q * 0.5) - 40 * Math.exp(-0.05), 1e-10);
  }
});

test('gregas do exemplo do Hull (S 49, K 50): por 1 ponto percentual e por dia', () => {
  const o = blackScholes({ s: 49, k: 50, t: 0.3846, r: 0.05, v: 0.20, q: 0 });
  perto(o.call.price, 2.40, 0.005);
  perto(o.call.delta, 0.522, 0.0005);
  perto(o.call.gamma, 0.066, 0.0005);
  perto(o.call.vega, 0.121, 0.0005);
  perto(o.call.theta, -4.31 / 365, 0.00002);
  perto(o.call.rho, 0.0891, 0.00005);
});

test('gregas da put e da call batem com a variação do preço (com dividendos)', () => {
  const base = { s: 100, k: 110, t: 0.75, r: 0.08, v: 0.35, q: 0.04 };
  const o = blackScholes(base);
  const der = (lado, campo, h) => (blackScholes({ ...base, [campo]: base[campo] + h })[lado].price - blackScholes({ ...base, [campo]: base[campo] - h })[lado].price) / (2 * h);
  for (const lado of ['call', 'put']) {
    perto(o[lado].delta, der(lado, 's', 1e-4), 1e-6, lado + ' delta');
    perto(o[lado].vega, der(lado, 'v', 1e-5) / 100, 1e-6, lado + ' vega');
    perto(o[lado].rho, der(lado, 'r', 1e-5) / 100, 1e-6, lado + ' rô');
    perto(o[lado].theta, -der(lado, 't', 1e-5) / 365, 1e-6, lado + ' teta');
    const h = 1e-2;
    perto(o[lado].gamma, (blackScholes({ ...base, s: 100 + h })[lado].price - 2 * o[lado].price + blackScholes({ ...base, s: 100 - h })[lado].price) / h ** 2, 1e-5, lado + ' gama');
  }
});

test('"se aumentar": a seta de cada fator vem dos próprios números', () => {
  const f = blackScholes(HULL).factors;
  assert.deepEqual(f.s, { call: 1, put: -1 });
  assert.deepEqual(f.k, { call: -1, put: 1 });
  assert.deepEqual(f.r, { call: 1, put: -1 });
  assert.deepEqual(f.v, { call: 1, put: 1 });
  assert.equal(f.t.call, 1);
  // put europeia muito dentro do dinheiro e juros altos: mais prazo reduz o prêmio
  assert.equal(blackScholes({ s: 20, k: 40, t: 0.5, r: 0.10, v: 0.20, q: 0 }).factors.t.put, -1);
});

test('entradas inválidas apontam o campo', () => {
  for (const campo of ['s', 'k', 't', 'v']) assert.equal(blackScholes({ ...HULL, [campo]: 0 }).error.field, campo);
  assert.equal(blackScholes({ ...HULL, s: NaN }).error.field, 's');
  assert.equal(blackScholes({ ...HULL, q: -0.01 }).error.field, 'q');
  assert.equal(blackScholes({ ...HULL, r: -0.01 }).error, undefined); // juro negativo é aceito
});

test('números digitados nos formatos brasileiro e americano', () => {
  assert.equal(parseNumber('42,5', 'br'), 42.5);
  assert.equal(parseNumber('42.5', 'br'), 42.5);
  assert.equal(parseNumber('1.234,56', 'br'), 1234.56);
  assert.equal(parseNumber('1.000', 'br'), 1000);
  assert.equal(parseNumber('1,234.56', 'us'), 1234.56);
  assert.equal(parseNumber(' -0,5 ', 'br'), -0.5);
  for (const x of ['', 'abc', '1,2,3', '--1', '1e5']) assert.ok(Number.isNaN(parseNumber(x, 'br')), x);
});

test('perfil bs: formulário, sem teclado; o motor guarda o que foi digitado e calcula', () => {
  const p = getProfile('bs');
  assert.equal(p.kind, 'form');
  assert.equal(p.keys.length, 0);
  const e = createEngine({ profile: 'bs' });
  assert.ok(e.state.result.error); // vazio: ainda não há resultado
  for (const [k, v] of Object.entries({ s: '42', k: '40', t: '0,5', r: '10', v: '20' })) e.setInput(k, v);
  perto(e.state.result.call.price, 4.759422, 1e-6);
  e.setInput('unit', 'bus');
  e.setInput('t', '126');
  perto(e.state.result.call.price, 4.759422, 1e-6); // 126 dias úteis = 0,5 ano
  e.setInput('unit', 'cal');
  e.setInput('t', '182,5');
  perto(e.state.result.call.price, 4.759422, 1e-6);
  const r = restoreEngine(e.serialize());
  assert.equal(r.constructor.name, 'EngineBS');
  assert.deepEqual(r.inputs, e.inputs);
  e.reset();
  assert.equal(e.inputs.s, '');
  assert.equal(e.profile, 'bs');
});

test('estado salvo do perfil bs com lixo é recusado', () => {
  const o = JSON.parse(createEngine({ profile: 'bs' }).serialize());
  for (const ruim of [{ ...o, inputs: { ...o.inputs, s: 5 } }, { ...o, inputs: { ...o.inputs, unit: 'x' } }, { ...o, inputs: null }, { ...o, v: 99 }]) {
    assert.throws(() => restoreEngine(JSON.stringify(ruim)));
  }
});

test('números extremos não geram NaN nem infinito: viram aviso', () => {
  const o = blackScholes({ s: 100, k: 100, t: 10, r: -100, v: 0.2, q: 0 });
  assert.match(o.error.message, /extremos/);
});

test('"0.125" no formato brasileiro é decimal, não milhar', () => {
  assert.equal(parseNumber('0.125', 'br'), 0.125);
  assert.equal(parseNumber('-0.500', 'br'), -0.5);
  assert.ok(Number.isNaN(parseNumber('0,125', 'us'))); // no formato americano a vírgula só separa milhar
});

test('trocar o separador não cria notação científica nem muda o número', () => {
  const e = createEngine({ profile: 'bs' });
  e.setInput('t', '0,0000001');
  e.setInput('s', '1.234,50');
  e.setLocale('us');
  assert.deepEqual([e.inputs.t, e.inputs.s], ['0.0000001', '1234.50']);
  e.setLocale('br');
  assert.deepEqual([e.inputs.t, e.inputs.s], ['0,0000001', '1234,50']);
});

test('a seta segue o sentido mesmo quando a mudança é minúscula', () => {
  assert.deepEqual(blackScholes({ s: 99, k: 100, t: 1, r: 0, v: 0.001, q: 0 }).factors.v, { call: 1, put: 1 });
});
