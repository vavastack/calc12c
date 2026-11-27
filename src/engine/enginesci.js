// Motor das científicas (HP-11C e HP-10C): RPN de 4 níveis, registradores, estatística e visor FIX/SCI/ENG.
// O que muda entre os modelos é dado do perfil (profiles.js e keymapsci.js). Ficha: docs/referencia/hp10c-11c.md.
// Segue a interface dos outros motores (press, state, serialize, restore...).
import { Stack } from './stack.js';
import { Registers } from './registers.js';
import { CalcError } from './errors.js';
import { getProfile, hasProfile } from './profiles.js';
import { accumulate, means, deviations, regression } from './stats.js';
import { OVERFLOW, clampResult, trig, hyper, toPolar, toRect, toHms, fromHms, toRad, toDeg, factorial, combinations, permutations, log10, pow10 } from './scimath.js';
import { formatDisplay, formatEntry, roundToDisplay } from './sciformat.js';
import { parse, memInfo, isPrefix } from './programsci.js';

const VERSION = 1;
const MAX_TAPE = 200;
const MAX_BUF = 8;
const LABEL_ROW = ['sqrt', 'exp', 'pow10', 'yx', 'recip']; // as teclas que viram A-E no modo USER
const ENTRY_OPS = /^(d[0-9]|dot|eex|chs|bsp)$/; // não encerram a digitação por si
const bad = () => new Error('estado salvo inválido');
const num = (v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= OVERFLOW;

// ---------- tabelas de operações ----------
// Cada função recebe o motor e o argumento. Quem está em TAPE também vai para a fita.
const unary = (fn) => (e) => e.stack.applyUnary((x) => e._fin(fn(x, e)));
const binary = (fn) => (e) => e.stack.applyBinary((y, x) => e._fin(fn(y, x, e)));
const keepY = (fn) => (e) => e.stack.applyKeepY((y, x) => e._fin(fn(y, x, e)));
const err0 = () => { throw new CalcError(0); };

const MATH = {
  add: binary((y, x) => y + x),
  sub: binary((y, x) => y - x),
  mul: binary((y, x) => y * x),
  div: binary((y, x) => (x === 0 ? err0() : y / x)),
  yx: binary((y, x) => ((y === 0 && x <= 0) || (y < 0 && !Number.isInteger(x)) ? err0() : Math.pow(y, x))),
  perm: binary((y, x) => permutations(y, x)),
  comb: binary((y, x) => combinations(y, x)),
  pct: keepY((y, x) => (y * x) / 100),
  dpct: keepY((y, x) => (y === 0 ? err0() : ((x - y) / y) * 100)),
  sqrt: unary((x) => (x < 0 ? err0() : Math.sqrt(x))),
  sq: unary((x) => x * x),
  recip: unary((x) => (x === 0 ? err0() : 1 / x)),
  exp: unary((x) => Math.exp(x)),
  ln: unary((x) => (x <= 0 ? err0() : Math.log(x))),
  log: unary((x) => log10(x)),
  pow10: unary((x) => pow10(x)),
  abs: unary((x) => Math.abs(x)),
  int: unary((x) => Math.trunc(x)),
  frac: unary((x) => x - Math.trunc(x)),
  rnd: unary((x, e) => roundToDisplay(x, e.fmt)),
  sin: unary((x, e) => trig('sin', x, e.angle)),
  cos: unary((x, e) => trig('cos', x, e.angle)),
  tan: unary((x, e) => trig('tan', x, e.angle)),
  asin: unary((x, e) => trig('asin', x, e.angle)),
  acos: unary((x, e) => trig('acos', x, e.angle)),
  atan: unary((x, e) => trig('atan', x, e.angle)),
  toHms: unary((x) => toHms(x)),
  fromHms: unary((x) => fromHms(x)),
  toRad: unary((x) => toRad(x)),
  toDeg: unary((x) => toDeg(x)),
  fact: unary((x) => factorial(x)), // 11C: x! e gama
  nfact: unary((x) => (!Number.isInteger(x) || x < 0 ? err0() : factorial(x))), // 10C: só n!
  hyp: (e, { fn }) => unary((x) => hyper(fn + 'h', x))(e),
  ahyp: (e, { fn }) => unary((x) => hyper('a' + fn + 'h', x))(e),
  toPolar: (e) => e._pair((x, y) => { const p = toPolar(x, y, e.angle); return [p.r, p.theta]; }),
  toRect: (e) => e._pair((r, theta) => { const p = toRect(r, theta, e.angle); return [p.x, p.y]; }),
  sigmaPlus: (e) => e._sigma(1),
  sigmaMinus: (e) => e._sigma(-1),
  mean: (e) => { const m = means(e._statRegs()); e._two(m.x, m.y); },
  sdev: (e) => { const s = deviations(e._statRegs()); e._two(s.x, s.y); },
  linReg: (e) => { const g = regression(e._statRegs()); e._two(g.A, g.B); }, // X = intercepto, Y = inclinação
  estY: (e) => e._estimate((g, x) => g.A + g.B * x),
  estX: (e) => e._estimate((g, y) => (g.B === 0 ? (() => { throw new CalcError(2); })() : (y - g.A) / g.B)),
};

const OPS = {
  ...MATH,
  ...Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => ['d' + d, (e) => e._entry((s) => s.digit(String(d)))])),
  dot: (e) => e._entry((s) => s.dot()),
  eex: (e) => e._eex(),
  chs: (e) => e._chs(),
  bsp: (e) => (e.stack.entering ? e._entry((s) => s.backspace()) : e.stack.clx()),
  clx: (e) => e.stack.clx(),
  enter: (e) => e.stack.enter(),
  swap: (e) => e.stack.swap(),
  rdown: (e) => e.stack.rollDown(),
  rup: (e) => e.stack.rollUp(),
  lstx: (e) => e.stack.recall(e.stack.lastX),
  pi: (e) => e.stack.recall(3.141592654),
  ran: (e) => e.stack.recall(e._random()),
  clearStats: (e) => e._clearStats(),
  clearReg: (e) => e._clearReg(),
  clearPrefix: (e) => { e.temp = Math.abs(e.stack.x).toExponential(9).replace(/e.*|\./g, ''); },
  sto: (e, a) => e._store(a),
  rcl: (e, a) => e._recall(a),
  swapIdx: (e) => { const x = e.stack.x; e.stack.setResult(e.idx); e.idx = x; },
  swapInd: (e) => { const n = e._indirect(); const x = e.stack.x; e.stack.setResult(e._get(n)); e._set(n, x); },
  fix: (e, { n }) => { e.fmt = { mode: 'fix', digits: n }; },
  sci: (e, { n }) => { e.fmt = { mode: 'sci', digits: n }; },
  eng: (e, { n }) => { e.fmt = { mode: 'eng', digits: n }; },
  deg: (e) => { e.angle = 'deg'; },
  rad: (e) => { e.angle = 'rad'; },
  grd: (e) => { e.angle = 'grd'; },
  user: (e) => { e.user = !e.user; },
  mem: (e) => { e.temp = e._memText(); },
};

// Rótulo da fita (o nome impresso na tecla) para as operações que calculam.
const TAPE = new Set([...Object.keys(MATH), 'pi', 'ran', 'lstx', 'sto', 'rcl', 'swapIdx', 'swapInd']);

export class EngineSci {
  constructor(opts = {}) {
    this.profile = opts.profile ?? '11c';
    this.locale = opts.locale ?? 'br';
    this.mode = 'rpn';
    const p = getProfile(this.profile);
    this.stack = new Stack();
    this.regs = new Registers(p.regCount);
    this.idx = 0; // registrador I
    this.fmt = { mode: 'fix', digits: 4 };
    this.angle = 'deg';
    this.user = false;
    this.buf = []; // teclas da instrução em montagem
    this.temp = null; // texto momentâneo (mantissa, MEM) até a próxima tecla
    this.error = null;
    this.tape = [];
    this.tokens = [];
    this.prog = [];
    this.pc = 0;
    this.prgm = false;
    this.ret = [];
    this.flags = [false, false];
    this.seed = 0;
    this.pauses = [];
    this.running = false;
    this.halt = false;
  }

  get keyById() {
    return getProfile(this.profile).keyById;
  }

  // ---------- estado ----------
  get state() {
    const p = getProfile(this.profile);
    const s = this.stack;
    const text = (v) => formatDisplay(v, this.fmt, this.locale);
    const regs = this.regs.values();
    const free = memInfo(this.prog.length, p).regs;
    const last = this.buf[this.buf.length - 1];
    return {
      display: this._display(),
      profile: this.profile,
      mode: 'rpn',
      parens: 0,
      stack: { x: s.x, y: s.y, z: s.z, t: s.t, lastX: s.lastX },
      texts: { x: text(s.x), y: text(s.y), z: text(s.z), t: text(s.t), lastX: text(s.lastX), regs: regs.map((v, n) => (n < free ? text(v) : '—')), idx: text(this.idx) },
      regs,
      idx: this.idx,
      fin: null,
      begin: false,
      compound: false,
      dmy: false,
      prgm: this.prgm,
      pc: this.pc,
      shift: isPrefix(last) ? last : null,
      pending: this.buf.length && !isPrefix(last) ? parse(this.buf, p).state : null,
      decimals: this.fmt.digits,
      fmt: { ...this.fmt },
      angle: this.angle,
      user: this.user,
      flags: [...this.flags],
      locale: this.locale,
      error: this.error ? { ...this.error } : null,
      tape: this.tape.map((r) => ({ ...r })),
      undo: false,
    };
  }

  _display() {
    if (this.error) return 'Error ' + this.error.code;
    if (this.temp !== null) return this.temp;
    if (this.stack.entering) return formatEntry(this.stack.entryText(), this.locale, getProfile(this.profile).entryDot);
    return formatDisplay(this.stack.x, this.fmt, this.locale);
  }

  setLocale(locale) {
    if (locale !== 'br' && locale !== 'us') throw new Error('formato desconhecido: ' + locale);
    this.locale = locale;
  }

  reset() {
    Object.assign(this, new EngineSci({ locale: this.locale, profile: this.profile }));
  }

  loadValue(v) {
    if (this.error || this.prgm) return;
    this.buf = [];
    this.temp = null;
    this.stack.recall(Number(v));
  }

  // ⌫ do teclado do PC
  backspace() {
    this.temp = null;
    this.buf = [];
    if (this.error) {
      this.error = null;
      return;
    }
    this._guard(() => this._execute({ op: 'bsp', arg: null, line: ['bsp'] }));
  }

  takePauses() {
    return this.pauses.splice(0);
  }

  // ---------- teclas ----------
  press(id) {
    if (!this.keyById.has(id)) throw new Error('tecla desconhecida: ' + id);
    if (id === 'on') return; // a tecla ON é da interface
    this.temp = null;
    if (this.error) {
      this.error = null;
      this.buf = [];
      return;
    }
    this._guard(() => this._key(id));
  }

  _guard(fn) {
    try {
      fn();
    } catch (e) {
      if (!(e instanceof CalcError)) throw e;
      this.error = { code: e.code, message: getProfile(this.profile).messages[e.code] ?? e.message };
      this.buf = [];
      this.tokens = [];
      this.running = false;
    }
  }

  _key(id) {
    const p = getProfile(this.profile);
    // modo USER: nas 5 teclas de cima, a primária roda o rótulo e f + tecla faz a conta
    if (this.user && LABEL_ROW.includes(id) && this.buf.length === 0) this.buf = ['gsb', id];
    else if (this.user && LABEL_ROW.includes(id) && this.buf.length === 1 && this.buf[0] === 'f') this.buf = [id];
    else this.buf.push(id);
    let r = parse(this.buf, p);
    while (r.state === 'restart') {
      this.buf = r.keys;
      r = parse(this.buf, p);
    }
    if (r.state === 'more') {
      if (this.buf.length > MAX_BUF) this.buf = this.buf.slice(-1);
      return;
    }
    this.buf = [];
    if (r.state === 'done') this._execute(r);
  }

  _execute(ins) {
    const run = OPS[ins.op];
    if (!run) return;
    if (!ENTRY_OPS.test(ins.op)) this._commit();
    run(this, ins.arg);
    if (TAPE.has(ins.op) && !this.running) this._record(ins);
  }

  _commit() {
    if (!this.stack.entering) return;
    this.tokens.push(formatEntry(this.stack.entryText(), this.locale));
    this.stack.commit();
  }

  _record(ins) {
    const key = this.keyById.get(ins.line.find((k) => !isPrefix(k) || ins.line.length === 1));
    const pre = isPrefix(ins.line[0]) ? ins.line[0] : null;
    let label = (pre ? key[pre] : key.label) ?? key.label;
    const args = ins.line.slice(pre ? 2 : 1).map((k) => this.keyById.get(k).label);
    if (args.length) label += ' ' + args.join(' ');
    this.tokens.push(label);
    this.tape.push({ keys: this.tokens.join(' '), label, value: String(this.stack.x), text: formatDisplay(this.stack.x, this.fmt, this.locale) });
    if (this.tape.length > MAX_TAPE) this.tape.shift();
    this.tokens = [];
  }

  // ---------- entrada ----------
  _entry(fn) {
    fn(this.stack);
    this.stack.x = clampResult(this.stack.x).value;
  }

  // EEX não aceita mantissa com mais de 7 inteiros nem menor que 0,000001 (ficha §3)
  _eex() {
    const s = this.stack;
    if (s.entering && !s.entryText().includes('e')) {
      const mant = s.entryText().replace('-', '');
      if (mant.split('.')[0].length > 7 || (Number(mant) !== 0 && Number(mant) < 1e-6)) return;
    }
    this._entry((st) => st.eex());
  }

  _chs() {
    const entering = this.stack.entering;
    this._entry((s) => s.chs());
    if (!entering) this.stack.liftEnabled = true;
  }

  // ---------- resultados ----------
  _fin(v) {
    const r = clampResult(v);
    if (r.over) this.halt = true; // estouro para o programa em execução
    return r.value;
  }

  // →P e →R: usam X e Y, devolvem os dois; LAST X guarda o X
  _pair(fn) {
    const s = this.stack;
    const [x, y] = fn(s.x, s.y).map((v) => this._fin(v));
    s.lastX = s.x;
    s.setResult(x);
    s.y = y;
  }

  // dois resultados, como se fossem digitados dois números (x̄, s, L.R., RCL Σ+)
  _two(x, y) {
    const fx = this._fin(x);
    const fy = this._fin(y);
    this.stack.recall(fy);
    this.stack.recall(fx);
  }

  _random() {
    // o manual não publica o algoritmo (ficha §6): gerador próprio, semente de 10 casas
    const s = BigInt(Math.round(this.seed * 1e10));
    this.seed = Number((s * 31415821n + 2113254321n) % 10000000000n) / 1e10;
    return this.seed;
  }

  // ---------- estatística (R0 a R5) ----------
  _statRegs() {
    if (memInfo(this.prog.length, getProfile(this.profile)).regs < 6) throw new CalcError(3);
    return this.regs.values().slice(0, 6);
  }

  _sigma(sign) {
    const s = this.stack;
    const next = accumulate(this._statRegs(), s.x, s.y, sign).map((v) => clampResult(v).value); // estouro sem Error 1
    next.forEach((v, i) => this.regs.store(i, v));
    s.lastX = s.x;
    s.x = next[0];
    s.liftEnabled = false;
  }

  _estimate(fn) {
    const r = this._statRegs();
    const g = regression(r);
    if (r[0] * r[4] - r[3] * r[3] <= 0) throw new CalcError(2); // o r pediria divisão por zero
    const s = this.stack;
    const value = this._fin(fn(g, s.x));
    s.lastX = s.x;
    s.t = s.z;
    s.z = s.y;
    s.y = this._fin(g.r);
    s.setResult(value);
  }

  _clearStats() {
    for (let i = 0; i < 6 && i < memInfo(this.prog.length, getProfile(this.profile)).regs; i++) this.regs.store(i, 0);
    const s = this.stack;
    s.x = s.y = s.z = s.t = 0;
  }

  _clearReg() {
    this.regs.clear();
    this.idx = 0;
    if (getProfile(this.profile).clearRegClearsStack) {
      const lift = this.stack.liftEnabled;
      this.stack.clearAll();
      this.stack.liftEnabled = lift;
    }
  }

  // ---------- registradores ----------
  _check(n) {
    if (n === 'I') return;
    const p = getProfile(this.profile);
    if (n >= memInfo(this.prog.length, p).regs) throw new CalcError(p.regError);
  }

  _get(n) {
    this._check(n);
    return n === 'I' ? this.idx : this.regs.recall(n);
  }

  _set(n, v) {
    this._check(n);
    if (n === 'I') this.idx = v;
    else this.regs.store(n, v);
  }

  // (i): valor absoluto da parte inteira de RI; 0-19 = registradores, 20 = o próprio RI
  _indirect() {
    const p = getProfile(this.profile);
    const n = Math.trunc(Math.abs(this.idx));
    if (n === p.regCount) return 'I';
    if (n > p.regCount) throw new CalcError(p.regError);
    return n;
  }

  _store({ fn, target }) {
    const x = this.stack.x;
    if (target === 'ran') {
      const a = Math.abs(x);
      this.seed = a < 1 ? a : Number('0.' + a.toExponential(9).replace(/e.*|\./g, ''));
    } else {
      const n = target === 'ind' ? this._indirect() : target;
      if (!fn) this._set(n, x);
      else {
        if (n === 'I') throw new CalcError(getProfile(this.profile).regError);
        const old = this._get(n);
        if (fn === 'div' && x === 0) throw new CalcError(0);
        const v = { add: old + x, sub: old - x, mul: old * x, div: old / x }[fn];
        const r = clampResult(v);
        if (r.over) throw new CalcError(1);
        this._set(n, r.value);
      }
    }
    this.stack.liftEnabled = true;
  }

  _recall({ target }) {
    if (target === 'sigma') {
      const r = this._statRegs();
      this._two(r[1], r[3]);
      return;
    }
    this.stack.recall(this._get(target === 'ind' ? this._indirect() : target));
  }

  _memText() {
    const p = getProfile(this.profile);
    const m = memInfo(this.prog.length, p);
    const two = (n) => String(n).padStart(2, '0');
    return p.memText === 'alloc' ? `P-${two(this.prog.length)} r-${two(m.regs)}` : `p-${two(m.free)} r-${m.next}`;
  }

  // ---------- serialização ----------
  serialize() {
    return JSON.stringify({
      v: VERSION,
      profile: this.profile,
      locale: this.locale,
      stack: this.stack.toJSON(),
      regs: this.regs.values(),
      idx: this.idx,
      fmt: this.fmt,
      angle: this.angle,
      user: this.user,
      buf: this.buf,
      error: this.error,
      tape: this.tape,
      tokens: this.tokens,
      prog: this.prog,
      pc: this.pc,
      prgm: this.prgm,
      ret: this.ret,
      flags: this.flags,
      seed: this.seed,
    });
  }

  static restore(json) {
    const o = JSON.parse(json);
    if (!o || typeof o !== 'object' || o.v !== VERSION) throw bad();
    if (typeof o.profile !== 'string' || !hasProfile(o.profile) || getProfile(o.profile).kind !== 'sci') throw bad();
    if (o.locale !== 'br' && o.locale !== 'us') throw bad();
    const p = getProfile(o.profile);
    const e = new EngineSci({ profile: o.profile, locale: o.locale });
    try {
      e.stack = Stack.fromJSON(o.stack);
    } catch {
      throw bad();
    }
    if (!['x', 'y', 'z', 't', 'lastX'].every((k) => num(e.stack[k]))) throw bad();
    if (!Array.isArray(o.regs) || o.regs.length !== p.regCount || !o.regs.every(num) || !num(o.idx)) throw bad();
    if (!o.fmt || !['fix', 'sci', 'eng'].includes(o.fmt.mode) || !Number.isInteger(o.fmt.digits) || o.fmt.digits < 0 || o.fmt.digits > 9) throw bad();
    if (!['deg', 'rad', 'grd'].includes(o.angle) || typeof o.user !== 'boolean' || typeof o.prgm !== 'boolean') throw bad();
    const keys = (l) => Array.isArray(l) && l.every((k) => typeof k === 'string' && p.keyById.has(k));
    if (!keys(o.buf) || o.buf.length > MAX_BUF || (o.buf.length && parse(o.buf, p).state !== 'more')) throw bad();
    if (!Array.isArray(o.tape) || !Array.isArray(o.tokens)) throw bad();
    if (!Array.isArray(o.flags) || o.flags.length !== 2 || !o.flags.every((f) => typeof f === 'boolean')) throw bad();
    if (typeof o.seed !== 'number' || !(o.seed >= 0 && o.seed < 1)) throw bad();
    o.regs.forEach((v, n) => e.regs.store(n, v));
    Object.assign(e, {
      idx: o.idx,
      fmt: { mode: o.fmt.mode, digits: o.fmt.digits },
      angle: o.angle,
      user: o.user,
      buf: [...o.buf],
      error: o.error && Number.isInteger(o.error.code) ? { code: o.error.code, message: String(o.error.message) } : null,
      tape: o.tape.filter((r) => r && typeof r.keys === 'string' && typeof r.text === 'string').map((r) => ({ keys: r.keys, label: String(r.label), value: String(r.value), text: r.text })),
      tokens: o.tokens.map(String),
      flags: [...o.flags],
      seed: o.seed,
    });
    return e;
  }
}
