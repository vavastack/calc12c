import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatDisplay, formatEntry, roundToDisplay } from '../../src/engine/sciformat.js';

const fix = (digits) => ({ mode: 'fix', digits });
const sci = (digits) => ({ mode: 'sci', digits });
const eng = (digits) => ({ mode: 'eng', digits });
const us = (x, f) => formatDisplay(x, f, 'us');

test('FIX: milhar e decimal por locale; troca para científico fora da faixa (11C p.67-71)', () => {
  assert.equal(formatDisplay(1234.5678912, fix(4), 'br'), '1.234,5679');
  assert.equal(formatDisplay(1e10, fix(2), 'br'), '1,00 10');
  assert.equal(formatDisplay(1e-12, fix(4), 'br'), '1,0000 -12');
  assert.equal(us(123.45678, fix(4)), '123.4568');
  assert.equal(us(123.45678, fix(6)), '123.456780');
  assert.equal(us(123.45678, fix(0)), '123.');
  assert.equal(us(123456, fix(4)), '123,456.0000');
  assert.equal(us(0, fix(4)), '0.0000');
  assert.equal(us(-7, fix(4)), '-7.0000');
  assert.equal(us(123456789.5, fix(4)), '123,456,789.5'); // só cabem 10 dígitos
  assert.equal(us(1234567891, fix(4)), '1,234,567,891.');
  assert.equal(us(9999999999.7, fix(4)), '1.0000 10');
  assert.equal(us(1.005, fix(2)), '1.01'); // arredonda no decimal, não no binário
  assert.equal(us(0.00006, fix(4)), '0.0001');
  assert.equal(us(0.00004, fix(4)), '4.0000 -05');
  assert.equal(us(-0.00004, fix(2)), '-4.00 -05');
  assert.equal(us(1.5875e-22, fix(4)), '1.5875 -22');
  assert.equal(us(1.234567891e-12, fix(9)), '1.234567 -12'); // no máximo 6 casas no científico
});

test('SCI: até 6 casas; 7 a 9 arredondam além do visor (11C p.68-69)', () => {
  assert.equal(formatDisplay(1234.5, sci(2), 'br'), '1,23 03');
  assert.equal(us(123.4567895, sci(2)), '1.23 02');
  assert.equal(us(123.4567895, sci(4)), '1.2346 02');
  assert.equal(us(123.4567895, sci(6)), '1.234568 02');
  for (const n of [7, 8, 9]) assert.equal(us(123.4567895, sci(n)), '1.234567 02');
  assert.equal(us(1.00000094, sci(7)), '1.000000 00');
  assert.equal(us(1.00000095, sci(7)), '1.000001 00');
  assert.equal(us(99.999, sci(2)), '1.00 02');
  assert.equal(us(150, sci(0)), '2. 02');
  assert.equal(us(0, sci(2)), '0.00 00');
});

test('ENG: expoente múltiplo de 3 (11C p.70-71)', () => {
  assert.equal(formatDisplay(0.000012345, eng(2), 'us'), '12.3 -06');
  assert.equal(us(0.012345, eng(1)), '12. -03');
  assert.equal(us(0.012345, eng(3)), '12.35 -03');
  assert.equal(us(0.012345, eng(6)), '12.34500 -03');
  assert.equal(us(0.012345, eng(0)), '10. -03');
  assert.equal(us(0.012345, eng(2)), '12.3 -03');
  assert.equal(us(0.12345, eng(2)), '123. -03');
  assert.equal(us(123456, eng(4)), '123.46 03'); // p.67
  assert.equal(us(999.96, eng(3)), '1.000 03');
  assert.equal(us(-5, eng(2)), '-5.00 00');
});

test('estouro aparece com todos os noves (10C p.20; 11C p.18)', () => {
  assert.equal(us(9.999999999e99, fix(4)), '9.999999 99');
  assert.equal(us(-9.999999999e99, fix(4)), '-9.999999 99');
  assert.equal(us(9.999999999e99, sci(2)), '9.999999 99');
  assert.equal(us(9.999999999e99, eng(2)), '9.999999 99');
});

test('digitação: 11C sem ponto no fim, 10C com ponto; EEX mostra o expoente à parte', () => {
  assert.equal(formatEntry('12345', 'us'), '12,345'); // 11C p.17
  assert.equal(formatEntry('12345', 'br'), '12.345');
  assert.equal(formatEntry('45', 'us', true), '45.'); // 10C p.17
  assert.equal(formatEntry('12.30', 'br', true), '12,30');
  assert.equal(formatEntry('-0.', 'us'), '-0.');
  assert.equal(formatEntry('6.0222e', 'us'), '6.0222 00');
  assert.equal(formatEntry('6.6262e-', 'us'), '6.6262 -00');
  assert.equal(formatEntry('6.6262e-3', 'us'), '6.6262 -03');
  assert.equal(formatEntry('6.6262e-34', 'br'), '6,6262 -34');
  assert.equal(formatEntry('1e2', 'us', true), '1. 02');
});

test('roundToDisplay: o número que o RND deixa em X (11C p.42)', () => {
  assert.equal(roundToDisplay(1.23456789, fix(4)), 1.2346);
  assert.equal(roundToDisplay(-1234.5678, fix(1)), -1234.6);
  assert.equal(roundToDisplay(0.0000123456, fix(4)), 0.000012346); // aparece em científico: vale a mantissa mostrada
  assert.equal(roundToDisplay(123456.7, sci(2)), 123000);
  assert.equal(roundToDisplay(1.23456789, sci(7)), 1.2345679);
  assert.equal(roundToDisplay(0.012345, eng(1)), 0.012);
  assert.equal(roundToDisplay(0, sci(2)), 0);
});
