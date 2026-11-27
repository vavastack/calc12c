// Ajuda dos testes das científicas: aperta teclas pelo nome da operação (o que o manual chama a tecla).
import { createEngine } from '../../src/engine/engines.js';
import { getProfile } from '../../src/engine/profiles.js';

// Tecla (e prefixo) que têm a operação `op` no perfil do motor.
export function find(e, op) {
  const keys = getProfile(e.profile).keys;
  for (const layer of ['none', 'f', 'g']) {
    const key = keys.find((k) => k.ops?.[layer] === op);
    if (key) return { shift: layer === 'none' ? null : layer, id: key.id };
  }
  return null;
}

export function press(e, op) {
  const at = find(e, op);
  if (!at) throw new Error('operação sem tecla: ' + op);
  if (at.shift) e.press(at.shift);
  e.press(at.id);
}

// "45 log" → dígitos, nomes de operação ou ids de tecla, separados por espaço.
export function run(e, seq) {
  for (const tok of seq.split(/\s+/).filter(Boolean)) {
    if (/^[0-9.]+$/.test(tok)) for (const c of tok) e.press(c === '.' ? 'dot' : c);
    else if (find(e, tok)) press(e, tok);
    else e.press(tok);
  }
  return e;
}

export const disp = (e) => e.state.display;
export const sci = (profile, locale = 'us') => createEngine({ profile, locale });
export const E11 = () => sci('11c');
export const E10 = () => sci('10c');

// Roda cada passo [teclas, visor esperado] na mesma calculadora e confere o visor.
export function steps(assert, e, list) {
  for (const [seq, shown] of list) {
    run(e, seq);
    assert.equal(disp(e), shown, `depois de "${seq}"`);
  }
  return e;
}
