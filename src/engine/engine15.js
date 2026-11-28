// Motor da HP-15C: a base das científicas (enginesci.js) mais modo complexo, matrizes, registrador I ampliado e a
// memória repartida em registradores. Ficha: docs/referencia/hp15c.md.
// Um descritor de matriz anda na pilha e nos registradores como o texto 'A'..'E'.
import { EngineSci, SCI_OPS } from './enginesci.js';
import { Stack15 } from './stack15.js';
import { Registers } from './registers.js';
import { CalcError } from './errors.js';
import { getProfile, hasProfile } from './profiles.js';
import { accumulate } from './stats.js';
import { OVERFLOW, clampResult, toPolar, toRect } from './scimath.js';
import { formatDisplay } from './sciformat.js';
import { isgStep, dseStep } from './programsci.js';
import { parse15, programmable15, storedLine, validLine15, lineText15, lineBytes, memory15, COMPLEX_REGISTERS } from './program15.js';
import { solveRoot, integrate } from './numeric15.js';
import { round10 } from './number.js';
import { cplx, cadd, csub, cmul, cdiv, cpow, csqrt, csq, cln, clog, crecip, cexp, cpow10, cabs, ctrig, chyper } from './complex.js';
import { matrix, resize, elementwise, scalar, mul, transpose, rowNorm, frobenius, decompose, determinant, inverse, solve, residual, toPartitioned, toComplexForm, toTilde, fromTilde, MAX_ORDER } from './matrix.js';

const VERSION = 1;
const NAMES = ['A', 'B', 'C', 'D', 'E'];
const SEGMENTS = { A: 'A', B: 'b', C: 'C', D: 'd', E: 'E' }; // como o visor de segmentos escreve
const STACK_SLOTS = ['x', 'y', 'z', 't', 'lastX'];
const LABEL_KEY = { A: 'sqrt', B: 'exp', C: 'pow10', D: 'yx', E: 'recip' };
const ARG_NAMES = { sqrt: 'A', exp: 'B', pow10: 'C', yx: 'D', recip: 'E', tan: 'I', cos: '(i)', chs: 'MATRIX', eex: 'RESULT', sin: 'DIM', enter: 'RAN#' };
const DEFAULT_DD = 19;
const MAX_DD = 97;
const MAX_RETURNS_15 = 7;
const MAX_BUF = 8;
const NEED = { solve: 5, integ: 23 }; // registradores livres exigidos (p.193 e p.204)
const MAX_CALL_STEPS = 2000000; // passos de programa num SOLVE ou numa integral: não travar a tela
const STOPPED = Symbol('interrompido'); // R/S, GTO 00 ou limite dentro da função

const bad = () => new Error('estado salvo inválido');
const num = (v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= OVERFLOW;
const isMat = (v) => typeof v === 'string';
const isName = (v) => NAMES.includes(v);
const value = (v) => num(v) || isName(v);
const emptyMats = () => Object.fromEntries(NAMES.map((n) => [n, matrix(0, 0)]));

// ---------- tabelas de operações ----------
// Só números: um descritor de matriz em X (ou em Y, nas de dois) é Error 1.
const real = (name, arity) => (e, a) => {
  e._numbers(arity);
  SCI_OPS[name](e, a);
};
// Vale também no modo complexo, com a função de `complex.js`.
const complexOne = (name, fn) => (e, a) => {
  e._numbers(1);
  if (e.stack.im) e._cunary((z) => fn(z, e, a));
  else SCI_OPS[name](e, a);
};
const complexTwo = (name, fn) => (e, a) => {
  e._numbers(2);
  if (e.stack.im) e._cbinary(fn);
  else SCI_OPS[name](e, a);
};
// Aritmética: matriz, complexo ou real.
const arithmetic = (name, fn) => (e, a) => {
  e.stack.commit();
  if (isMat(e.stack.x) || isMat(e.stack.y)) e._matrixBinary(name);
  else complexTwo(name, fn)(e, a);
};

const REAL_ONE = ['int', 'frac', 'rnd', 'fact', 'toHms', 'fromHms', 'toRad', 'toDeg'];
const REAL_TWO = ['pct', 'dpct'];
const COMPLEX_ONE = {
  sqrt: csqrt, sq: csq, ln: cln, log: clog, exp: cexp, pow10: cpow10, abs: cabs,
  sin: (z) => ctrig('sin', z), cos: (z) => ctrig('cos', z), tan: (z) => ctrig('tan', z),
  asin: (z) => ctrig('asin', z), acos: (z) => ctrig('acos', z), atan: (z) => ctrig('atan', z),
  hyp: (z, e, a) => chyper(a.fn + 'h', z), ahyp: (z, e, a) => chyper('a' + a.fn + 'h', z),
  // só estas duas seguem o modo de ângulo no modo complexo (p.134)
  toPolar: (z, e) => { const p = toPolar(z.re, z.im, e.angle); return cplx(p.r, p.theta); },
  toRect: (z, e) => { const p = toRect(z.re, z.im, e.angle); return cplx(p.x, p.y); },
};

const TESTS = [ // g TEST n (p.91)
  (x) => x !== 0, (x) => x > 0, (x) => x < 0, (x) => x >= 0, (x) => x <= 0,
  (x, y) => x === y, (x, y) => x !== y, (x, y) => x > y, (x, y) => x < y, (x, y) => x >= y,
];

const OPS15 = {
  ...SCI_OPS,
  ...Object.fromEntries(REAL_ONE.map((n) => [n, real(n, 1)])),
  ...Object.fromEntries(REAL_TWO.map((n) => [n, real(n, 2)])),
  ...Object.fromEntries(Object.entries(COMPLEX_ONE).map(([n, fn]) => [n, complexOne(n, fn)])),
  add: arithmetic('add', cadd),
  sub: arithmetic('sub', csub),
  mul: arithmetic('mul', cmul),
  div: arithmetic('div', cdiv),
  yx: complexTwo('yx', cpow),
  recip: (e, a) => {
    e.stack.commit();
    if (isMat(e.stack.x)) e._matrixInverse();
    else complexOne('recip', crecip)(e, a);
  },
  chs: (e) => e._chs(),
  bsp: (e, a) => {
    if (e.blink) e.blink = false; // ← apaga a flag 9 e não mexe no número
    else SCI_OPS.bsp(e, a);
  },
  // Py,x e Cy,x sobre matriz: ZC → ZP e ZP → ZC
  perm: (e, a) => e._transformOr(toPartitioned, () => real('perm', 2)(e, a)),
  comb: (e, a) => e._transformOr(toComplexForm, () => real('comb', 2)(e, a)),
  lstx: (e) => e._lastX(),
  clearPrefix: (e) => { if (!isMat(e.stack.x)) SCI_OPS.clearPrefix(e); },
  cplx: (e) => e._makeComplex(),
  swapIm: (e) => e._swapIm(),
  showIm: (e) => {
    if (!e.stack.im) throw new CalcError(3);
    e.temp = e._text(e.stack.im.x);
  },
  sto: (e, a) => e._store(a),
  rcl: (e, a) => e._recall(a),
  xch: (e, a) => e._exchange(a),
  dim: (e, a) => e._dimension(a),
  result: (e, a) => { e.result = a.m; e.stack.liftEnabled = true; },
  matrix: (e, a) => e._matrixOp(a.n),
  fix: (e, a) => { e.fmt = { mode: 'fix', digits: e._digits(a.n) }; },
  sci: (e, a) => { e.fmt = { mode: 'sci', digits: e._digits(a.n) }; },
  eng: (e, a) => { e.fmt = { mode: 'eng', digits: e._digits(a.n) }; },
  sf: (e, a) => e._setFlag(e._flagNumber(a.n), true),
  cf: (e, a) => e._setFlag(e._flagNumber(a.n), false),
  ftest: (e, a) => e._test(e._flagValue(e._flagNumber(a.n))),
  test: (e, a) => e._compare(a.n),
  testEq0: (e) => e._compare('eq0'),
  testLe: (e) => e._compare('le'),
  isg: (e, a) => e._loopOn(a, isgStep),
  dse: (e, a) => e._loopOn(a, dseStep),
  solve: (e, a) => e._solve(a),
  integ: (e, a) => e._integrate(a),
};

const TAPE15 = new Set(['matrix', 'cplx', 'swapIm', 'xch', 'dim', 'solve', 'integ']);

export class Engine15 extends EngineSci {
  constructor(opts = {}) {
    super({ ...opts, profile: opts.profile ?? '15c' });
    this.stack = new Stack15();
    this.dd = DEFAULT_DD; // maior registrador de dados
    this.regs = new Registers(DEFAULT_DD + 1);
    this.mats = emptyMats();
    this.result = 'A';
    this.flags = new Array(8).fill(false); // 8 = modo complexo e 9 = estouro ficam à parte
    this.blink = false; // flag 9
    this.active = []; // SOLVE e ∫ em andamento
    this.floor = 0; // altura da pilha de retornos em que a função do SOLVE ou da ∫ termina
    this.returned = false;
    this.callSteps = 0;
    this.lastY = 0;
    this.stop = null;
  }

  reset() {
    Object.assign(this, new Engine15({ locale: this.locale, profile: this.profile }));
  }

  // ---------- pontos de extensão ----------
  _ops() {
    return OPS15;
  }

  _taped(op) {
    return super._taped(op) || TAPE15.has(op);
  }

  _parse(keys) {
    return parse15(keys, getProfile(this.profile));
  }

  _programmable(ins) {
    return programmable15(ins);
  }

  _lineText(n, line) {
    return lineText15(n, line, getProfile(this.profile));
  }

  _text(v) {
    if (!isMat(v)) return formatDisplay(v, this.fmt, this.locale);
    const m = this.mats[v];
    return `${SEGMENTS[v]}${m.lu ? '--' : ''} ${m.rows} ${m.cols}`;
  }

  _regCount() {
    return this.dd + 1;
  }

  _maxReturns() {
    return MAX_RETURNS_15;
  }

  get state() {
    const s = super.state;
    const im = this.stack.im;
    return {
      ...s,
      complex: Boolean(im),
      im: im ? { ...im } : null,
      texts: { ...s.texts, im: im ? Object.fromEntries(STACK_SLOTS.map((k) => [k, this._text(im[k])])) : null },
      matrices: NAMES.filter((n) => this.mats[n].rows).map((n) => ({ name: SEGMENTS[n], rows: this.mats[n].rows, cols: this.mats[n].cols, lu: Boolean(this.mats[n].lu) })),
      result: SEGMENTS[this.result],
      dd: this.dd,
      blink: this.blink,
      flags: [...this.flags, Boolean(im), this.blink],
    };
  }

  loadValue(v) {
    if (Number.isFinite(Number(v))) super.loadValue(v);
  }

  // ---------- memória ----------
  _bytes(prog = this.prog) {
    const p = getProfile(this.profile);
    return prog.reduce((sum, line) => sum + lineBytes(line, p), 0);
  }

  _elements(except) {
    return NAMES.reduce((sum, n) => sum + (n === except ? 0 : this.mats[n].data.length), 0);
  }

  _memory(changes = {}) {
    const m = memory15({ dd: this.dd, bytes: this._bytes(), elements: this._elements(), complex: Boolean(this.stack.im), ...changes });
    return { ...m, uncommitted: m.uncommitted - this._reserved() };
  }

  // Cabe uma matriz de `size` elementos no lugar da matriz `name`?
  _fits(name, size) {
    if (this._memory({ elements: this._elements(name) + size }).uncommitted < 0) throw new CalcError(10);
  }

  _memText() {
    const m = this._memory();
    const two = (n) => String(n).padStart(2, '0');
    return `${two(m.dd)} ${two(m.uncommitted)} ${two(m.pp)}-${m.b}`;
  }

  _enterComplex() {
    if (this.stack.im) return;
    if (this._memory().uncommitted < COMPLEX_REGISTERS) throw new CalcError(10);
    this.stack.commit();
    this.stack.complexOn();
  }

  // ---------- programação ----------
  _program(ins) {
    super._program(this._programmable(ins) ? { ...ins, line: storedLine(ins, this.user) } : ins);
  }

  _write(line) {
    const p = getProfile(this.profile);
    const next = [...this.prog];
    next.splice(this.pc, 0, [...line]);
    if (next.length > p.maxLines || this._memory({ bytes: this._bytes(next) }).uncommitted < 0) throw new CalcError(4);
    this.prog = next;
    this.pc++;
    this.ret = [];
  }

  _shrink() {} // os registradores de dados não viram linhas: a área comum é à parte

  _findLabel(label) {
    const keys = label.startsWith('.') ? ['dot', label[1]] : [LABEL_KEY[label] ?? label];
    const wanted = ['f', 'sst', ...keys].join(' ');
    const len = this.prog.length;
    const from = Math.max(this.pc, 1) - 1;
    for (let i = 0; i < len; i++) {
      const n = (from + i) % len;
      if (this.prog[n].join(' ') === wanted) return n + 1;
    }
    throw new CalcError(4);
  }

  // GTO/GSB I: positivo = rótulo (0-9, .0-.9, A-E), negativo = linha; descritor = rótulo da letra (p.109, p.174)
  _target(a) {
    if (!a.indirect) return super._target(a);
    if (isMat(this.idx)) return this._findLabel(this.idx);
    const n = Math.trunc(Math.abs(this.idx));
    if (this.idx < 0) return super._target({ line: n });
    if (n > 24) throw new CalcError(4);
    return this._findLabel(n < 10 ? String(n) : n < 20 ? '.' + (n - 10) : NAMES[n - 20]);
  }

  _gsb(a) {
    if (a.indirect && !isMat(this.idx) && this.idx < 0) throw new CalcError(4); // linha não vale no GSB (p.271)
    super._gsb(a);
  }

  // ---------- SOLVE e integração ----------
  _rtn() {
    if (this.floor && this.ret.length === this.floor) {
      this.returned = true;
      this.halt = true;
    } else super._rtn();
  }

  // Roda a sub-rotina do rótulo com x nos quatro níveis da pilha e devolve o que ficar em X.
  _call(label, x) {
    const s = this.stack;
    s.x = s.y = s.z = s.t = x;
    s.entering = false;
    s.liftEnabled = true;
    this.pc = this._findLabel(label);
    this.returned = false;
    this.halt = false;
    while (!this.halt) {
      if (++this.callSteps > MAX_CALL_STEPS) this._abandon(true);
      if (this.pc > this.prog.length) this._endOfMemory();
      else this._line(this.pc);
    }
    if (!this.returned) this._abandon(false);
    this.lastY = s.y; // vai para T no fim do SOLVE (p.226)
    this._numbers(1);
    return s.x;
  }

  // A conta é abandonada: guarda onde a função parou, com os retornos feitos dentro dela (um R/S pode continuar).
  _abandon(limit) {
    this.stop = { pc: this.pc > this.prog.length ? 0 : this.pc, ret: this.ret.slice(this.floor).filter(Boolean), limit };
    throw STOPPED;
  }

  // Registradores ocupados por SOLVE (5) ou integral (23) em andamento.
  _reserved() {
    return this.active.includes('integ') ? NEED.integ : this.active.length ? NEED.solve : 0;
  }

  // Prepara a chamada, entrega a função a `work` e restaura a posição do programa.
  _withFunction(op, label, work) {
    if (this.active.includes(op)) throw new CalcError(7);
    this._numbers(2);
    const need = op === 'integ' || this.active.includes('integ') ? NEED.integ : NEED.solve;
    if (this._memory().uncommitted + this._reserved() < need) throw new CalcError(10);
    const inProgram = this.running;
    const outer = { pc: this.pc, ret: this.ret, floor: this.floor };
    // dentro de um programa a própria instrução ocupa um retorno; a sub-rotina chamada ocupa outro (p.192)
    const ret = [...outer.ret, ...(inProgram ? [0, 0] : [0])];
    if (ret.length > MAX_RETURNS_15) throw new CalcError(5);
    this._findLabel(label); // rótulo inexistente: Error 4 antes de mexer na pilha
    if (!this.active.length) this.callSteps = 0;
    this.active.push(op);
    let stopped = false;
    try {
      const f = (x) => {
        this.ret = [...ret];
        this.floor = ret.length;
        this.running = true;
        return this._call(label, x);
      };
      return work(f);
    } catch (e) {
      if (e !== STOPPED) throw e;
      stopped = true;
      return null;
    } finally {
      this.active.pop();
      this.floor = outer.floor;
      this.running = inProgram;
      if (stopped) {
        this.halt = true;
        if (!this.active.length) {
          this.pc = this.stop.pc;
          this.ret = this.stop.ret;
          if (this.stop.limit) this.temp = 'Interrompido';
        }
      } else {
        this.ret = outer.ret;
        this.pc = outer.pc;
        this.halt = false;
      }
      this.returned = false;
      if (stopped && this.active.length) throw STOPPED; // interrompe também a conta de fora
    }
  }

  // Resultado de SOLVE ou ∫: coloca os quatro níveis de uma vez.
  _four(x, y, z, t) {
    Object.assign(this.stack, { x, y, z, t, entering: false, liftEnabled: true });
  }

  _solve({ label }) {
    this._numbers(2);
    const { x, y } = this.stack;
    const r = this._withFunction('solve', label, (f) => solveRoot(f, y, x));
    if (!r) return;
    this._four(r.x, r.prev, r.fx, this.lastY);
    if (this.running) this._test(r.found); // sem raiz, o programa pula a linha seguinte
    else if (!r.found) throw new CalcError(8);
  }

  // A incerteza de f(x) vem do formato: casas decimais em FIX; algarismos significativos em SCI e ENG (p.200).
  _tolerance() {
    const { mode, digits } = this.fmt;
    if (mode === 'fix') return () => 0.5 * 10 ** -digits;
    return (v) => 0.5 * 10 ** (-digits + (v === 0 ? -99 : Math.floor(Math.log10(Math.abs(v)))));
  }

  _integrate({ label }) {
    this._numbers(2);
    const { x: upper, y: lower } = this.stack;
    const tolerance = this._tolerance();
    const r = this._withFunction('integ', label, (f) => integrate(f, lower, upper, tolerance));
    if (!r) return;
    this._four(this._fin(round10(r.value)), this._fin(round10(r.error)), upper, lower);
  }

  // ---------- resultados ----------
  _fin(v) {
    const r = clampResult(v);
    if (r.over) this.blink = true; // flag 9: o programa continua (p.61)
    return r.value;
  }

  // X (e Y, nas de dois) precisam ser números
  _numbers(arity) {
    const s = this.stack;
    s.commit();
    if (isMat(s.x) || (arity === 2 && isMat(s.y))) throw new CalcError(1);
  }

  _cunary(fn) {
    const s = this.stack;
    s.commit();
    const z = cplx(s.x, s.im.x);
    const r = fn(z);
    const re = this._fin(r.re);
    const im = this._fin(r.im);
    s.lastX = z.re;
    s.im.lastX = z.im;
    s.setResult(re);
    s.im.x = im;
  }

  _cbinary(fn) {
    const s = this.stack;
    s.commit();
    const x = cplx(s.x, s.im.x);
    const r = fn(cplx(s.y, s.im.y), x);
    const re = this._fin(r.re);
    const im = this._fin(r.im);
    s.lastX = x.re;
    s.im.lastX = x.im;
    s.setResult(re);
    s.im.x = im;
    s.y = s.z;
    s.z = s.t;
    s.dropIm();
  }

  _chs() {
    const s = this.stack;
    if (!s.entering && isMat(s.x)) {
      const m = this.mats[s.x];
      this.mats[s.x] = scalar(m, (v) => (v === 0 ? 0 : -v));
      s.liftEnabled = true;
      return;
    }
    const entering = s.entering;
    this._entry((st) => st.chs());
    if (!entering && s.x !== 0) s.liftEnabled = true; // com zero, a elevação não é habilitada (p.271)
  }

  _lastX() {
    const s = this.stack;
    s.commit();
    const im = s.im?.lastX;
    s.recall(s.lastX);
    if (s.im) s.im.x = im;
  }

  // f I: X vira a parte imaginária e a pilha desce (p.123)
  _makeComplex() {
    this._numbers(2);
    this._enterComplex();
    const s = this.stack;
    const imaginary = s.x;
    s.setResult(s.y);
    s.y = s.z;
    s.z = s.t;
    s.im.x = s.im.y;
    s.dropIm();
    s.im.x = imaginary;
  }

  _swapIm() {
    this._numbers(1);
    this._enterComplex();
    const s = this.stack;
    const x = s.x;
    s.setResult(s.im.x);
    s.im.x = x;
  }

  // ---------- flags e testes ----------
  _digits(n) {
    if (n !== 'I') return n;
    if (isMat(this.idx)) throw new CalcError(1);
    return Math.min(9, Math.max(0, Math.trunc(this.idx)));
  }

  _flagNumber(n) {
    if (n !== 'I') return n;
    if (isMat(this.idx)) throw new CalcError(1);
    const f = Math.trunc(Math.abs(this.idx));
    if (f > 9) throw new CalcError(6);
    return f;
  }

  _flagValue(n) {
    if (n === 8) return Boolean(this.stack.im);
    return n === 9 ? this.blink : this.flags[n];
  }

  _setFlag(n, on) {
    if (n === 8) {
      if (on) this._enterComplex();
      else this.stack.complexOff();
    } else if (n === 9) this.blink = on;
    else this.flags[n] = on;
  }

  _compare(test) {
    const { x, y, im } = this.stack;
    if (isMat(x) || isMat(y) && [5, 6].includes(test)) {
      // com descritores só valem x=0, TEST 0, 5 e 6 (p.174)
      if (test === 'eq0') return this._test(false);
      if (test === 0) return this._test(true);
      if (test === 5) return this._test(x === y);
      if (test === 6) return this._test(x !== y);
      throw new CalcError(1);
    }
    if (im) { // comparações complexas (p.132)
      const zero = x === 0 && im.x === 0;
      const same = x === y && im.x === im.y;
      if (test === 'eq0') return this._test(zero);
      if (test === 0) return this._test(!zero);
      if (test === 5) return this._test(same);
      if (test === 6) return this._test(!same);
    }
    if (test === 'eq0') return this._test(x === 0);
    if (isMat(y) && (test === 'le' || test >= 7)) throw new CalcError(1);
    if (test === 'le') return this._test(x <= y);
    return this._test(TESTS[test](x, y));
  }

  // ---------- registradores e elementos ----------
  _check(n) {
    if (n !== 'I' && n > this.dd) throw new CalcError(3);
  }

  _matrixName(m) {
    if (m !== 'I' && m !== 'ind') return m;
    if (!isMat(this.idx)) throw new CalcError(11);
    return this.idx;
  }

  // posição do elemento (linha e coluna contadas de 1)
  _offset(name, row, col) {
    const m = this.mats[name];
    if (isMat(row) || isMat(col)) throw new CalcError(1);
    const r = Math.trunc(Math.abs(row));
    const c = Math.trunc(Math.abs(col));
    if (r < 1 || r > m.rows || c < 1 || c > m.cols) throw new CalcError(3);
    return { r, c, i: (r - 1) * m.cols + c - 1 };
  }

  _setElement(name, i, v) {
    if (isMat(v)) throw new CalcError(1);
    const m = this.mats[name];
    m.data[i] = v;
    if (m.lu) m.lu.exact[i] = v;
  }

  // Alvo de STO, RCL, x≷, DSE e ISG: registrador, I, (i) ou o elemento indicado por R0 e R1.
  _ref(a) {
    let name = a.target === 'mat' ? a.m : null;
    if (a.target === 'ind' && isMat(this.idx)) name = this.idx;
    if (!name) {
      let n = a.target;
      if (n === 'ind') n = Math.trunc(Math.abs(this.idx));
      this._check(n);
      return { get: () => this._get(n), set: (v) => this._set(n, v) };
    }
    const at = this._offset(name, this._get(0), this._get(1));
    return { matrix: name, at, get: () => this.mats[name].data[at.i], set: (v) => this._setElement(name, at.i, v) };
  }

  // Modo USER: mostra o elemento e passa ao seguinte; num programa, ao voltar a 1,1 pula a próxima linha (p.176).
  _advance(ref, a) {
    if (!ref.matrix) return;
    if (!this.running) this.pauses.push(`${SEGMENTS[ref.matrix]}  ${ref.at.r},${ref.at.c}`);
    if (!(this.running ? a.user : this.user)) return;
    const { rows, cols } = this.mats[ref.matrix];
    let { r, c } = ref.at;
    let wrapped = false;
    if (++c > cols) {
      c = 1;
      if (++r > rows) {
        r = 1;
        wrapped = true;
      }
    }
    this._set(0, r);
    this._set(1, c);
    if (wrapped) this._test(false);
  }

  _store(a) {
    const s = this.stack;
    s.commit();
    const x = s.x;
    if (a.target === 'ran') {
      this._numbers(1);
      super._store(a);
      return;
    }
    if (a.target === 'result') {
      if (!isMat(x)) throw new CalcError(11);
      this.result = x;
    } else if (a.target === 'matrix') this._copyTo(a.m, x);
    else if (a.target === 'elem') {
      const name = this._matrixName(a.m);
      const at = this._offset(name, s.y, s.x);
      const v = s.z;
      this._setElement(name, at.i, v);
      s.x = v; // a linha e a coluna saem da pilha
      s.y = s.t;
      s.z = s.t;
    } else {
      const ref = this._ref(a);
      if (!a.fn) ref.set(x);
      else ref.set(this._combine(a.fn, ref.get(), x));
      this._advance(ref, a);
    }
    s.liftEnabled = true;
  }

  // aritmética de registrador: `a` é o lado esquerdo da conta
  _combine(fn, a, b) {
    if (isMat(a) || isMat(b)) throw new CalcError(1);
    if (fn === 'div' && b === 0) throw new CalcError(0);
    return this._fin({ add: a + b, sub: a - b, mul: a * b, div: a / b }[fn]);
  }

  _recall(a) {
    const s = this.stack;
    s.commit();
    if (a.target === 'sigma') {
      const r = this._statRegs();
      this._two(r[1], r[3]);
    } else if (a.target === 'ran') s.recall(this.seed);
    else if (a.target === 'result') s.recall(this.result);
    else if (a.target === 'matrix') s.recall(a.m);
    else if (a.target === 'dim') {
      if (a.m === 'ind') s.recall(this.dd);
      else {
        const m = this.mats[this._matrixName(a.m)];
        this._two(m.cols, m.rows); // linhas em Y, colunas em X
      }
    } else if (a.target === 'elem') {
      const name = this._matrixName(a.m);
      const at = this._offset(name, s.y, s.x);
      s.setResult(this.mats[name].data[at.i]);
      s.y = s.z;
      s.z = s.t;
    } else {
      const ref = this._ref(a);
      if (!a.fn) s.recall(ref.get());
      else s.setResult(this._combine(a.fn, s.x, ref.get())); // não eleva a pilha nem grava LAST X
      this._advance(ref, a);
    }
  }

  _exchange(a) {
    const s = this.stack;
    s.commit();
    const ref = this._ref(a);
    const old = ref.get();
    ref.set(s.x);
    s.setResult(old);
  }

  _loopOn(a, step) {
    const ref = this._ref(a);
    const v = ref.get();
    if (isMat(v)) throw new CalcError(1);
    const r = step(v);
    ref.set(this._fin(r.value));
    this._test(!r.skip);
  }

  // f DIM (i) reparte a memória; f DIM letra (ou I) dimensiona uma matriz.
  _dimension(a) {
    const s = this.stack;
    s.commit();
    if (a.m === 'ind') {
      this._numbers(1);
      const dd = Math.max(1, Math.trunc(s.x));
      if (dd > MAX_DD || this._memory({ dd }).uncommitted < 0) throw new CalcError(10);
      const old = this.regs.values();
      this.regs = new Registers(dd + 1);
      for (let n = 0; n <= Math.min(dd, this.dd); n++) this.regs.store(n, old[n]);
      this.dd = dd;
    } else {
      const name = this._matrixName(a.m);
      this._numbers(2);
      const rows = Math.trunc(Math.abs(s.y));
      const cols = Math.trunc(Math.abs(s.x));
      this._fits(name, rows * cols);
      this.mats[name] = resize(this.mats[name], rows, cols);
    }
    s.liftEnabled = true;
  }

  // ---------- estatística (R2 a R7) ----------
  _statRegs() {
    if (this.dd < 7) throw new CalcError(3);
    const r = this.regs.values().slice(2, 8);
    if (r.some(isMat)) throw new CalcError(1);
    return r;
  }

  _sigma(sign) {
    this._numbers(2);
    const s = this.stack;
    const next = accumulate(this._statRegs(), s.x, s.y, sign).map((v) => this._fin(v));
    next.forEach((v, i) => this.regs.store(i + 2, v));
    s.lastX = s.x;
    s.x = next[0];
    s.liftEnabled = false;
    s.keepIm = false;
  }

  _estimate(fn) {
    this._numbers(1);
    super._estimate(fn);
  }

  _pair(fn) {
    this._numbers(2);
    super._pair(fn);
  }

  _clearStats() {
    if (this.dd < 7) throw new CalcError(3);
    for (let n = 2; n <= 7; n++) this.regs.store(n, 0);
    const s = this.stack;
    s.x = s.y = s.z = s.t = 0;
    if (s.im) s.im.x = s.im.y = s.im.z = s.im.t = 0;
  }

  _clearReg() {
    this.regs.clear();
    this.idx = 0;
  }

  // ---------- matrizes ----------
  _copyTo(name, x) {
    if (isMat(x)) {
      const from = this.mats[x];
      this._fits(name, from.data.length);
      this.mats[name] = { ...from, data: [...from.data], lu: from.lu && { perm: [...from.lu.perm], exact: [...from.lu.exact] } };
    } else this.mats[name] = scalar(this.mats[name], () => x);
  }

  // arredonda a 10 dígitos (e satura) o que vai para a memória; a forma LU guarda a fatoração inteira à parte
  _rounded(m) {
    // a fatoração inteira também fica dentro da faixa: senão o estado salvo não abriria
    const finite = (v) => (Number.isNaN(v) ? 0 : Math.max(-OVERFLOW, Math.min(OVERFLOW, v)));
    return { ...m, data: m.data.map((v) => this._fin(v)), lu: m.lu && { perm: [...m.lu.perm], exact: m.lu.exact.map(finite) } };
  }

  _save(name, m) {
    this._fits(name, m.data.length);
    this.mats[name] = this._rounded(m);
  }

  // resultado em X; X vai para LAST X e, nas contas de dois argumentos, a pilha desce
  _answer(v, drop) {
    const s = this.stack;
    s.lastX = s.x;
    s.setResult(v);
    if (drop) {
      s.y = s.z;
      s.z = s.t;
    }
  }

  _matrixBinary(op) {
    const { x, y } = this.stack;
    const res = this.result;
    const fn = { add: (a, b) => a + b, sub: (a, b) => a - b, mul: (a, b) => a * b, div: (a, b) => a / b }[op];
    let out;
    let lu = null;
    if (isMat(x) && isMat(y)) {
      if (op === 'mul') {
        if (res === x || res === y) throw new CalcError(11);
        out = mul(this.mats[y], this.mats[x]);
      } else if (op === 'div') { // X⁻¹·Y; a matriz de X vira a sua LU
        if (res === x) throw new CalcError(11);
        lu = decompose(this.mats[x]);
        out = solve(lu, this.mats[y]);
      } else out = elementwise(this.mats[y], this.mats[x], fn);
    } else if (isMat(y)) {
      if (op === 'div' && x === 0) throw new CalcError(0);
      out = scalar(this.mats[y], (v) => fn(v, x));
    } else if (op === 'div') out = scalar(inverse(this.mats[x]), (v) => y * v);
    else out = scalar(this.mats[x], (v) => fn(y, v));
    this._fits(res, out.data.length);
    if (lu) this.mats[x] = this._rounded(lu);
    this._save(res, out);
    this._answer(res, true);
  }

  _matrixInverse() {
    const out = inverse(this.mats[this.stack.x]);
    this._save(this.result, out);
    this._answer(this.result, false);
  }

  // operação no próprio lugar (transposta e conversões): a pilha não se move
  _inPlace(fn) {
    const s = this.stack;
    if (!isMat(s.x)) throw new CalcError(11);
    this._save(s.x, fn(this.mats[s.x]));
    s.liftEnabled = true;
  }

  _transformOr(fn, otherwise) {
    this.stack.commit();
    if (isMat(this.stack.x)) this._inPlace(fn);
    else otherwise();
  }

  _matrixOp(n) {
    const s = this.stack;
    s.commit();
    const { x, y } = s;
    if (n === 0) this.mats = emptyMats();
    else if (n === 1) {
      this._set(0, 1);
      this._set(1, 1);
    } else if (n === 2) this._inPlace(toTilde);
    else if (n === 3) this._inPlace(fromTilde);
    else if (n === 4) this._inPlace(transpose);
    else if (n === 5 || n === 6) {
      const res = this.result;
      if (!isMat(x) || !isMat(y) || res === x || res === y) throw new CalcError(11);
      const out = n === 5 ? mul(transpose(this.mats[y]), this.mats[x]) : residual(this.mats[res], this.mats[y], this.mats[x]);
      this._save(res, out);
      this._answer(res, true);
      return;
    } else if (n === 7 || n === 8) { // normas: num programa, pulam a linha seguinte se X for número
      if (isMat(x)) this._answer(this._fin((n === 7 ? rowNorm : frobenius)(this.mats[x])), false);
      else s.lastX = x;
      this._test(isMat(x));
    } else { // determinante: a matriz resultado recebe a LU
      if (!isMat(x)) throw new CalcError(11);
      const lu = decompose(this.mats[x]);
      const det = determinant(lu);
      this._fits(this.result, lu.data.length);
      this.mats[this.result] = this._rounded(lu);
      this._answer(this._fin(det), false);
      return;
    }
    s.liftEnabled = true;
  }

  // ---------- fita ----------
  _record(ins) {
    if (ins.op === 'gsb' && ins.arg.label) return this._push(`GSB ${ins.arg.label}`);
    const at = ins.line.length > 1 && (ins.line[0] === 'f' || ins.line[0] === 'g') ? 1 : 0;
    const key = this.keyById.get(ins.line[at]);
    const label = (at ? key[ins.line[0]] : key.label) ?? key.label;
    const rest = ins.line.slice(at + 1);
    const args = [];
    for (let i = 0; i < rest.length; i++) {
      if (rest[i] === 'dot') args.push('.' + rest[++i]);
      else if (rest[i] === 'g') args.push('g');
      else if (ins.op === 'hyp' || ins.op === 'ahyp') args.push(this.keyById.get(rest[i]).label);
      else args.push(ARG_NAMES[rest[i]] ?? this.keyById.get(rest[i]).label);
    }
    return this._push([label, ...args].join(' '));
  }

  _push(label) {
    if (isMat(this.stack.x)) {
      this.tokens = []; // um descritor não é um valor para reaproveitar
      return undefined;
    }
    return super._push(label);
  }

  // ---------- serialização ----------
  serialize() {
    const o = JSON.parse(super.serialize());
    const desc = {};
    for (const k of STACK_SLOTS) {
      if (!isMat(this.stack[k])) continue;
      desc[k] = this.stack[k];
      o.stack[k] = 0;
    }
    return JSON.stringify({ ...o, v: VERSION, desc, dd: this.dd, mats: this.mats, result: this.result, blink: this.blink });
  }

  static restore(json) {
    const o = JSON.parse(json);
    if (!o || typeof o !== 'object' || o.v !== VERSION) throw bad();
    if (typeof o.profile !== 'string' || !hasProfile(o.profile) || !getProfile(o.profile).advanced) throw bad();
    if (o.locale !== 'br' && o.locale !== 'us') throw bad();
    const p = getProfile(o.profile);
    const e = new Engine15({ profile: o.profile, locale: o.locale });
    try {
      e.stack = Stack15.fromJSON(o.stack);
    } catch {
      throw bad();
    }
    if (!o.desc || typeof o.desc !== 'object' || !Object.entries(o.desc).every(([k, v]) => STACK_SLOTS.includes(k) && isName(v))) throw bad();
    Object.assign(e.stack, o.desc);
    if (!STACK_SLOTS.every((k) => value(e.stack[k]) && (!e.stack.im || num(e.stack.im[k])))) throw bad();
    if (!Number.isInteger(o.dd) || o.dd < 1 || o.dd > MAX_DD) throw bad();
    if (!Array.isArray(o.regs) || o.regs.length !== o.dd + 1 || !o.regs.every(value) || !value(o.idx)) throw bad();
    if (!o.fmt || !['fix', 'sci', 'eng'].includes(o.fmt.mode) || !Number.isInteger(o.fmt.digits) || o.fmt.digits < 0 || o.fmt.digits > 9) throw bad();
    if (!['deg', 'rad', 'grd'].includes(o.angle) || typeof o.user !== 'boolean' || typeof o.prgm !== 'boolean' || typeof o.blink !== 'boolean') throw bad();
    const keys = (l) => Array.isArray(l) && l.every((k) => typeof k === 'string' && p.keyById.has(k));
    if (!keys(o.buf) || o.buf.length > MAX_BUF || (o.buf.length && parse15(o.buf, p).state !== 'more')) throw bad();
    const line = (r) => r && ['keys', 'label', 'text'].every((k) => typeof r[k] === 'string') && typeof r.value === 'string' && num(Number(r.value)) && !/NaN|Infinity/.test(r.text);
    if (!Array.isArray(o.tape) || !o.tape.every(line) || !Array.isArray(o.tokens)) throw bad();
    if (!Array.isArray(o.flags) || o.flags.length !== 8 || !o.flags.every((f) => typeof f === 'boolean')) throw bad();
    if (typeof o.seed !== 'number' || !(o.seed >= 0 && o.seed < 1)) throw bad();
    if (!Array.isArray(o.prog) || o.prog.length > p.maxLines || !o.prog.every((l) => validLine15(l, p))) throw bad();
    const lineNo = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
    if (!lineNo(o.pc, o.prog.length)) throw bad();
    if (!Array.isArray(o.ret) || o.ret.length > MAX_RETURNS_15 || !o.ret.every((n) => lineNo(n, o.prog.length + 1))) throw bad();
    if (!isName(o.result) || !o.mats || typeof o.mats !== 'object') throw bad();
    const numbers = (a, size) => Array.isArray(a) && a.length === size && a.every((v) => typeof v === 'number' && Number.isFinite(v));
    for (const name of NAMES) {
      const m = o.mats[name];
      if (!m || !Number.isInteger(m.rows) || !Number.isInteger(m.cols) || m.rows < 0 || m.cols < 0 || (m.rows === 0) !== (m.cols === 0)) throw bad();
      const size = m.rows * m.cols;
      if (size > MAX_DD || !numbers(m.data, size) || !m.data.every(num)) throw bad();
      const lu = m.lu;
      if (lu !== null) {
        if (!lu || m.rows !== m.cols || m.rows > MAX_ORDER || !numbers(lu.exact, size) || !numbers(lu.perm, m.rows)) throw bad();
        if ([...lu.perm].sort((a, b) => a - b).some((v, i) => v !== i)) throw bad();
      }
      e.mats[name] = { rows: m.rows, cols: m.cols, data: [...m.data], lu: lu && { perm: [...lu.perm], exact: [...lu.exact] } };
    }
    e.dd = o.dd;
    e.regs = new Registers(o.dd + 1);
    o.regs.forEach((v, n) => e.regs.store(n, v));
    Object.assign(e, {
      idx: o.idx,
      fmt: { mode: o.fmt.mode, digits: o.fmt.digits },
      angle: o.angle,
      user: o.user,
      buf: [...o.buf],
      error: o.error && Number.isInteger(o.error.code) ? { code: o.error.code, message: String(o.error.message) } : null,
      tape: o.tape.map((r) => ({ keys: r.keys, label: r.label, value: r.value, text: r.text })),
      tokens: o.tokens.map(String),
      flags: [...o.flags],
      seed: o.seed,
      prog: o.prog.map((l) => [...l]),
      pc: o.pc,
      prgm: o.prgm,
      ret: [...o.ret],
      result: o.result,
      blink: o.blink,
    });
    if (e._memory().uncommitted < 0) throw bad();
    return e;
  }
}
