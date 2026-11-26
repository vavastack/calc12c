// "Motor" do perfil Black-Scholes: guarda o que foi digitado no formulário e calcula na hora.
// Segue o mínimo da interface dos outros motores (state, press, serialize, restore, reset...), sem teclado nem fita.
import { blackScholes, parseNumber, plainNumber } from './blackscholes.js';

const VERSION = 1;
export const TERM_UNITS = { year: 1, bus: 252, cal: 365 }; // divisor do prazo: anos, dias úteis, dias corridos
const FIELDS = ['s', 'k', 't', 'r', 'v', 'q'];
const blank = () => ({ s: '', k: '', t: '', r: '', v: '', q: '', unit: 'year' });

export class EngineBS {
  constructor(opts = {}) {
    this.profile = opts.profile ?? 'bs';
    this.locale = opts.locale ?? 'br';
    this.mode = 'rpn';
    this.inputs = blank();
    this.tape = [];
  }

  setInput(name, value) {
    if (name === 'unit') {
      if (Object.hasOwn(TERM_UNITS, value)) this.inputs.unit = value;
    } else if (FIELDS.includes(name)) this.inputs[name] = String(value).slice(0, 20);
  }

  result() {
    const i = this.inputs;
    const n = (name) => parseNumber(i[name], this.locale);
    return blackScholes({ s: n('s'), k: n('k'), t: n('t') / TERM_UNITS[i.unit], r: n('r') / 100, v: n('v') / 100, q: i.q.trim() === '' ? 0 : n('q') / 100 });
  }

  get state() {
    return { profile: this.profile, mode: 'rpn', locale: this.locale, inputs: { ...this.inputs }, result: this.result(), tape: [], shift: null, error: null };
  }

  setLocale(locale) {
    if (locale !== 'br' && locale !== 'us') throw new Error('formato desconhecido: ' + locale);
    // o que já foi digitado passa para o separador novo, para continuar valendo o mesmo número
    for (const f of FIELDS) {
      const t = plainNumber(this.inputs[f], this.locale);
      if (t !== null) this.inputs[f] = locale === 'br' ? t.replace('.', ',') : t;
    }
    this.locale = locale;
  }

  reset() {
    this.inputs = blank();
  }

  press() {}

  backspace() {}

  takePauses() {
    return [];
  }

  serialize() {
    return JSON.stringify({ v: VERSION, profile: this.profile, locale: this.locale, inputs: this.inputs });
  }

  static restore(json) {
    const o = JSON.parse(json);
    const bad = () => new Error('estado salvo inválido');
    if (!o || o.v !== VERSION || typeof o.profile !== 'string' || (o.locale !== 'br' && o.locale !== 'us')) throw bad();
    const i = o.inputs;
    if (!i || !Object.hasOwn(TERM_UNITS, i.unit) || !FIELDS.every((f) => typeof i[f] === 'string' && i[f].length <= 20)) throw bad();
    const e = new EngineBS({ profile: o.profile, locale: o.locale });
    for (const k of Object.keys(e.inputs)) e.inputs[k] = i[k];
    return e;
  }
}
