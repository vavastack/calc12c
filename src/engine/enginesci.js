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
import { parse, memInfo, isPrefix, programmable, validLine, validSize, emptyProgram, growProgram, lineText, isgStep, dseStep } from './programsci.js';

const VERSION = 1;
const MAX_TAPE = 200;
const MAX_BUF = 8;
const MAX_RUN = 100000; // passos por execução: evita travar a tela num laço sem fim
const MAX_PAUSES = 100; // idem para um laço que só pausa
const LABELS = ['A', 'B', 'C', 'D', 'E']; // nas teclas de LABEL_ROW
const LABEL_ROW = ['sqrt', 'exp', 'pow10', 'yx', 'recip']; // as teclas que viram A-E no modo USER
const ENTRY_OPS = /^(d[0-9]|dot|eex|chs|bsp)$/; // não encerram a digitação por si
const bad = () => new Error('estado salvo inválido');
const num = (v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= OVERFLOW;

// n·Σx² − (Σx)² (e o de y) não pode ser negativo; a folga absorve o resíduo da conta em ponto flutuante.
function checkRadicands([n, sx, sxx, sy, syy]) {
  const negative = (s, ss) => n * ss - s * s < -1e-9 * Math.max(Math.abs(n * ss), s * s);
  if (negative(sx, sxx) || negative(sy, syy)) throw new CalcError(2);
}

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
  sdev: (e) => { const r = e._statRegs(); checkRadicands(r); const s = deviations(r); e._two(s.x, s.y); },
  linReg: (e) => { const g = regression(e._statRegs()); e._two(g.A, g.B); }, // X = intercepto, Y = inclinação
  estY: (e) => e._estimate((g, x) => g.A + g.B * x),
  estX: (e) => e._estimate((g, y) => (g.B === 0 ? (() => { throw new CalcError(2); })() : (y - g.A) / g.B)),
};

export const SCI_OPS = {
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
  // ---------- programação ----------
  lbl: () => {},
  gsb: (e, a) => e._gsb(a),
  gto: (e, a) => e._gto(a),
  rtn: (e) => e._rtn(),
  rs: (e) => { if (e.running) e.halt = true; else e._run(); },
  sst: (e) => e._step(),
  bst: (e) => { e.pc = e.pc > 0 ? e.pc - 1 : e.prog.length; },
  pse: (e) => {
    if (!e.running) return;
    e._pause(e._text(e.stack.x));
    // na tela o programa para aqui e segue com resume(); dentro de SOLVE ou ∫ não há como suspender
    if (e.interactive && !e.active?.length) e.paused = e.halt = true;
  },
  pr: (e) => { e.prgm = true; },
  clearPrgm: (e) => { e.pc = 0; e.ret = []; }, // em RUN só volta à linha 000
  testLe: (e) => e._test(e.stack.x <= e.stack.y),
  testGt: (e) => e._test(e.stack.x > e.stack.y),
  testNe: (e) => e._test(e.stack.x !== e.stack.y),
  testEq: (e) => e._test(e.stack.x === e.stack.y),
  testLt0: (e) => e._test(e.stack.x < 0),
  testGt0: (e) => e._test(e.stack.x > 0),
  testNe0: (e) => e._test(e.stack.x !== 0),
  testEq0: (e) => e._test(e.stack.x === 0),
  sf: (e, { n }) => { e._flag(n); e.flags[n] = true; },
  cf: (e, { n }) => { e._flag(n); e.flags[n] = false; },
  ftest: (e, { n }) => { e._flag(n); e._test(e.flags[n]); },
  isg: (e) => e._loop(isgStep),
  dse: (e) => e._loop(dseStep),
};

// Operações resolvidas na montagem da instrução (programsci.parse).
const PARSED = new Set(['labelA', 'labelB', 'labelC', 'labelD', 'labelE', 'idx', 'ind']);
export const supportsOp = (op) => op in SCI_OPS || PARSED.has(op);

// Rótulo da fita (o nome impresso na tecla) para as operações que calculam.
const SCI_TAPE = new Set([...Object.keys(MATH), 'pi', 'ran', 'lstx', 'sto', 'rcl', 'swapIdx', 'swapInd']);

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
    this.prog = emptyProgram(p);
    this.pc = 0;
    this.prgm = false;
    this.ret = [];
    this.flags = [false, false];
    this.seed = 0;
    this.pauses = [];
    this.paused = false; // programa parado num PSE, esperando resume()
    this.running = false;
    this.halt = false;
    this.overflowed = false;
    this.stepEntry = false; // o número em digitação veio de um SST
  }

  get keyById() {
    return getProfile(this.profile).keyById;
  }

  // ---------- pontos de extensão (a 15C troca estes) ----------
  _ops() {
    return SCI_OPS;
  }

  _taped(op) {
    return SCI_TAPE.has(op);
  }

  _parse(keys) {
    return parse(keys, getProfile(this.profile));
  }

  _programmable(ins) {
    return programmable(ins);
  }

  _lineText(n, line) {
    return lineText(n, line, getProfile(this.profile));
  }

  _text(v) {
    return formatDisplay(v, this.fmt, this.locale);
  }

  // registradores de dados que existem agora
  _regCount() {
    return memInfo(this.prog.length, getProfile(this.profile)).regs;
  }

  _maxReturns() {
    return getProfile(this.profile).maxReturns ?? 4; // a seguinte dá Error 5
  }

  // ---------- estado ----------
  get state() {
    const p = getProfile(this.profile);
    const s = this.stack;
    const text = (v) => this._text(v);
    const regs = this.regs.values();
    const free = this._regCount();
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
      pending: this.buf.length && !isPrefix(last) ? this._parse(this.buf).state : null,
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
    if (this.prgm) return this._lineText(this.pc, this.prog[this.pc - 1]);
    if (this.stack.entering) return formatEntry(this.stack.entryText(), this.locale, getProfile(this.profile).entryDot);
    return this._text(this.stack.x);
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
  // Tecla durante o PSE: o programa para onde está.
  _stopPause() {
    this.paused = false;
    if (this.pc > this.prog.length) {
      this.pc = 0;
      this.ret = [];
    }
  }

  backspace() {
    if (this.paused) {
      this._stopPause();
      return;
    }
    this.temp = null;
    this.buf = [];
    if (this.error) {
      this.error = null;
      return;
    }
    const ins = { op: 'bsp', arg: null, line: ['bsp'] };
    if (!this.prgm) this._guard(() => this._execute(ins));
    else if (getProfile(this.profile).editMode === 'insert') this._guard(() => this._program(ins));
  }

  takePauses() {
    return this.pauses.splice(0);
  }

  // ---------- teclas ----------
  press(id) {
    if (!this.keyById.has(id)) throw new Error('tecla desconhecida: ' + id);
    if (id === 'on') return; // a tecla ON é da interface
    if (this.paused) { // uma tecla durante o PSE interrompe o programa e não é executada
      this._stopPause();
      return;
    }
    this.temp = null;
    if (this.error) {
      this.error = null;
      this.buf = [];
      return;
    }
    this._guard(() => this._key(id));
  }

  resume() {
    if (!this.paused) return;
    this.paused = false;
    this._guard(() => this._run());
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
    this.buf = this._userKeys([...this.buf, id]);
    let r = this._parse(this.buf);
    while (r.state === 'restart') {
      this.buf = this._userKeys(r.keys);
      r = this._parse(this.buf);
    }
    if (r.state === 'more') {
      if (this.buf.length > MAX_BUF) this.buf = this.buf.slice(-1);
      return;
    }
    this.buf = [];
    if (r.state !== 'done') return;
    if (this.prgm) this._program(r);
    else this._execute(r);
  }

  // modo USER: nas 5 teclas de cima, a primária roda o rótulo e f + tecla faz a conta
  _userKeys(keys) {
    const last = keys[keys.length - 1];
    if (!this.user || !LABEL_ROW.includes(last)) return keys;
    if (keys.length === 1) return ['gsb', last];
    if (keys.length === 2 && keys[0] === 'f') return [last];
    return keys;
  }

  _execute(ins) {
    const run = this._ops()[ins.op];
    if (!run) return;
    // SST em sequência continua o número que as próprias linhas estão digitando
    if (!ENTRY_OPS.test(ins.op) && !(ins.op === 'sst' && this.stepEntry)) this._commit();
    const fromKeyboard = !this.running;
    if (fromKeyboard && ins.op !== 'sst') this.stepEntry = false;
    run(this, ins.arg);
    if (fromKeyboard && (this._taped(ins.op) || ins.op === 'rs' || ins.op === 'gsb')) this._record(ins);
  }

  // ---------- programação ----------
  // Modo PRGM: as funções não programáveis agem; o resto vira linha.
  _program(ins) {
    if (this._programmable(ins)) {
      this._write(ins.line);
      return;
    }
    switch (ins.op) {
      case 'pr':
        this.prgm = false;
        this.stack.liftEnabled = true;
        if (getProfile(this.profile).runResetsPc) this.pc = 0;
        break;
      case 'sst':
        this.pc = this.pc < this.prog.length ? this.pc + 1 : 0;
        break;
      case 'bst':
        this.pc = this.pc > 0 ? this.pc - 1 : this.prog.length;
        break;
      case 'bsp': // só a 11C apaga linhas
        if (getProfile(this.profile).editMode === 'insert' && this.pc > 0) {
          this.prog.splice(--this.pc, 1);
          this.ret = [];
          this._shrink();
        }
        break;
      case 'clearPrgm':
        this.prog = emptyProgram(getProfile(this.profile));
        this.pc = 0;
        this.ret = [];
        break;
      case 'gto':
        this._goLine(ins.arg.goto);
        break;
      case 'mem':
        this.temp = this._memText();
        break;
      case 'user':
        this.user = !this.user; // só a 11C tem a tecla
        break;
      default: // CLEAR PREFIX: nada a fazer
    }
  }

  // Grava a instrução depois da linha atual: a 11C insere; a 10C substitui a linha seguinte.
  _write(line) {
    const p = getProfile(this.profile);
    const insert = p.editMode === 'insert';
    if ((insert ? this.prog.length : this.pc) >= p.maxLines) throw new CalcError(4);
    const stored = [...line];
    // SCI 8 e 9 e ENG 8 e 9 são guardados como 7 (11C p.68)
    const op = stored[0] === 'f' ? p.keyById.get(stored[1]).ops.f : null;
    if (p.storeSciAs7 && (op === 'sci' || op === 'eng') && Number(stored[2]) > 7) stored[2] = '7';
    if (insert) this.prog.splice(this.pc, 0, stored);
    else {
      if (this.pc >= this.prog.length) this.prog = growProgram(this.prog);
      this.prog[this.pc] = stored;
    }
    this.pc++;
    this.ret = [];
    this._shrink();
  }

  // Registradores convertidos em linhas perdem o valor.
  _shrink() {
    const p = getProfile(this.profile);
    for (let n = memInfo(this.prog.length, p).regs; n < p.regCount; n++) this.regs.store(n, 0);
  }

  _goLine(n) {
    if (n > this.prog.length) throw new CalcError(4);
    this.pc = n;
    this.ret = [];
  }

  // Linha do rótulo, procurando para baixo a partir da posição atual e voltando ao topo.
  _findLabel(label) {
    const at = LABELS.indexOf(label);
    const wanted = `f sst ${at < 0 ? label : LABEL_ROW[at]}`;
    const len = this.prog.length;
    const from = Math.max(this.pc, 1) - 1;
    for (let i = 0; i < len; i++) {
      const n = (from + i) % len;
      if (this.prog[n].join(' ') === wanted) return n + 1;
    }
    throw new CalcError(4);
  }

  // Destino de GTO e GSB: rótulo, linha (10C) ou RI (positivo = rótulo, negativo = linha).
  _target(a) {
    const line = a.line ?? a.goto;
    if (line !== undefined) {
      if (line > this.prog.length) throw new CalcError(4);
      return line;
    }
    if (!a.indirect) return this._findLabel(a.label);
    const t = Math.trunc(this.idx);
    if (t < 0) return this._target({ line: -t });
    const n = Math.abs(t);
    if (n > 14) throw new CalcError(4);
    return this._findLabel(n < 10 ? String(n) : LABELS[n - 10]);
  }

  _gto(a) {
    this.pc = this._target(a);
    if (!this.running) this.ret = []; // posicionar pelo teclado abandona as sub-rotinas pendentes
    else if (this.pc === 0) this.halt = true; // a linha 00 manda parar
  }

  _gsb(a) {
    if (this.running) {
      const to = this._target(a);
      if (this.ret.length >= this._maxReturns()) throw new CalcError(5);
      this.ret.push(this.pc);
      this.pc = to;
      return;
    }
    this.pc = this._target(a);
    this.ret = []; // iniciar pelo teclado limpa retornos antigos
    this._run();
  }

  _rtn() {
    if (this.running && this.ret.length) this.pc = this.ret.pop();
    else {
      this.pc = 0;
      this.ret = [];
      if (this.running) this.halt = true;
    }
  }

  _endOfMemory() {
    this._commit();
    this._rtn();
  }

  // Executa a linha `n`; a próxima passa a ser n + 1 (a instrução pode mudar isso).
  // Erro ou estouro deixam a calculadora na linha n.
  _line(n) {
    this.pc = n + 1;
    this.overflowed = false;
    try {
      this._execute(this._parse(this.prog[n - 1]));
    } catch (e) {
      this.pc = n;
      throw e;
    }
    if (this.overflowed) {
      this.pc = n;
      this.halt = true;
    }
  }

  // R/S: roda a partir da linha atual (000 começa na 001). Fim da memória vale como RTN.
  _run() {
    if (!this.prog.length) return;
    this.running = true;
    this.halt = false;
    this.paused = false;
    this.pc = Math.max(this.pc, 1);
    try {
      for (let steps = 0; !this.halt && steps < MAX_RUN; steps++) {
        if (this.pc > this.prog.length) this._endOfMemory();
        else this._line(this.pc);
      }
      // parado num PSE na última linha, o fim da memória ainda será tratado no resume()
      if (!this.paused && this.pc > this.prog.length) this.pc = 0;
    } finally {
      this.running = false;
      this._commit(); // o fim do programa encerra a digitação
    }
  }

  // SST em RUN: mostra a linha e executa só ela.
  _step() {
    if (this.running || !this.prog.length) return;
    const n = Math.max(this.pc, 1);
    if (n > this.prog.length) {
      this.pc = 0;
      return;
    }
    this._pause(this._lineText(n, this.prog[n - 1]));
    this.running = true;
    this.halt = false;
    try {
      this._line(n);
      if (this.pc > this.prog.length) this._endOfMemory();
    } finally {
      this.running = false;
      this.paused = false; // SST executa uma linha só
      this.stepEntry = this.stack.entering;
    }
  }

  _pause(text) {
    if (this.active?.length) { // dentro de SOLVE ou ∫ a pausa não para a conta
      if (this.pauses.length < MAX_PAUSES) this.pauses.push(text);
      return;
    }
    this.pauses.push(text);
    if (this.pauses.length >= MAX_PAUSES) this.halt = true;
  }

  // Teste falso pula a linha seguinte (só dentro de um programa).
  _test(ok) {
    if (this.running && !ok) this.pc++;
  }

  _flag(n) {
    if (n > 1) throw new CalcError(6);
  }

  _loop(step) {
    const r = step(this.idx);
    this.idx = this._fin(r.value);
    this._test(!r.skip);
  }

  _commit() {
    if (!this.stack.entering) return;
    if (!this.running) this.tokens.push(formatEntry(this.stack.entryText(), this.locale));
    this.stack.commit();
    this.stack.x = clampResult(this.stack.x).value; // a mantissa com EEX pode passar dos limites
  }

  _record(ins) {
    if (ins.op === 'gsb' && ins.arg.label) return this._push(`GSB ${ins.arg.label}`);
    const key = this.keyById.get(ins.line.find((k) => !isPrefix(k) || ins.line.length === 1));
    const pre = isPrefix(ins.line[0]) ? ins.line[0] : null;
    let label = (pre ? key[pre] : key.label) ?? key.label;
    const args = ins.line.slice(pre ? 2 : 1).map((k) => this.keyById.get(k).label);
    if (args.length) label += ' ' + args.join(' ');
    return this._push(label);
  }

  _push(label) {
    this.tokens.push(label);
    this.tape.push({ keys: this.tokens.join(' '), label, value: String(this.stack.x), text: this._text(this.stack.x) });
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
    if (r.over) this.overflowed = true; // estouro para o programa em execução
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
      pc: this.pc > this.prog.length ? 0 : this.pc, // pausa na última linha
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
    const line = (r) => r && ['keys', 'label', 'text'].every((k) => typeof r[k] === 'string') && typeof r.value === 'string' && num(Number(r.value)) && !/NaN|Infinity/.test(r.text);
    if (!Array.isArray(o.tape) || !o.tape.every(line) || !Array.isArray(o.tokens)) throw bad();
    if (!Array.isArray(o.flags) || o.flags.length !== 2 || !o.flags.every((f) => typeof f === 'boolean')) throw bad();
    if (typeof o.seed !== 'number' || !(o.seed >= 0 && o.seed < 1)) throw bad();
    if (!Array.isArray(o.prog) || !validSize(o.prog.length, p) || !o.prog.every((l) => validLine(l, p))) throw bad();
    const lineNo = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
    if (!lineNo(o.pc, o.prog.length)) throw bad();
    if (!Array.isArray(o.ret) || o.ret.length > e._maxReturns() || !o.ret.every((n) => lineNo(n, o.prog.length + 1))) throw bad();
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
    });
    return e;
  }
}
