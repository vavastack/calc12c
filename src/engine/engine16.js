// Motor da HP-16C: inteiros de largura fixa (1 a 64 bits) em HEX, DEC, OCT e BIN, com complemento de 1, de 2 ou sem sinal.
// Segue a interface do Engine da 12C (press, state, serialize, restore...), mas guarda tudo como BigInt "cru":
// o padrão de bits de cada registrador. Etapa atual: teclado sem programação nem ponto flutuante.
import { CalcError } from './errors.js';
import { getProfile } from './profiles.js';
import { F_MAX, floatToPair, formatFloat, intToFloat, round10 } from './float16.js';
import { labelKey, memInfo, MAX_LINES, MAX_RETURNS, MESSAGES_16C, isPrefix, lineDone, lineText, keyCode, runTest } from './program16.js';
import { add, asr, digitsOf, div, inRange, isqrt, leftJustify, maskOf, mul, negate, popcount, range, rmd, rotLeft, rotRight, shiftLeft, shiftRight, sub, toRaw, toSigned } from './intmath.js';

const VERSION = 1;
const MAX_TAPE = 200;
const WIN = 8; // dígitos por janela do visor, em qualquer base (manual, p. 33)
const LETTER = { hex: 'h', dec: 'd', oct: 'o', bin: 'b' };
const RADIX = { hex: 16, dec: 10, oct: 8, bin: 2 };
const CMP_CODE = { 2: '2', 1: '1', u: '0' };
const bad = () => new Error('estado salvo inválido');
const FLOAT_WS = 56; // o modo decimal fixa a palavra em 56 bits (p. 57)
const IDX_WS = 68; // o registrador I tem sempre 68 bits (p. 63)
const err16 = (code) => new CalcError(code, MESSAGES_16C[code]);
const MAX_RUN = 200000; // passos por execução: evita travar a tela num laço infinito
const TEST_KEYS = ['1', '2', '3', 'minus', '0', 'dot', 'chs', 'plus'];

const digitOf = (id) => (/^[0-9]$/.test(id) ? id : /^d[a-f]$/.test(id) ? id[1].toUpperCase() : null);

export class Engine16 {
  constructor(opts = {}) {
    this.profile = opts.profile ?? '16c';
    this.locale = opts.locale ?? 'br';
    this.mode = 'rpn';
    this.ws = 16;
    this.cmp = '2'; // '2' | '1' | 'u'
    this.base = 'hex'; // padrão de fábrica: HEX, complemento de 2, 16 bits (p. 20)
    this.st = { x: 0n, y: 0n, z: 0n, t: 0n, l: 0n };
    this.flags = [false, false, false, false, false, false]; // flags 0 a 5 (4 = C, 5 = G)
    this.regs = new Array(getProfile(this.profile).regCount).fill(0n);
    this.entry = null; // dígitos sendo digitados (texto) ou null
    this.lift = true;
    this.shift = null;
    this.pending = null; // 'sto' | 'rcl' | 'sto.' | 'rcl.' | 'sf' | 'cf' | 'window' e os de programa
    this.window = 0;
    this.temp = null; // texto temporário (SHOW, STATUS) até a próxima tecla
    this.error = null;
    this.tape = [];
    this.tokens = [];
    this.prog = []; // linhas do programa: cada uma é a lista de teclas de uma instrução
    this.pc = 0; // linha atual: a próxima a executar é prog[pc]
    this.prgm = false;
    this.rec = []; // instrução em montagem (modo PRGM)
    this.ret = []; // retornos de GSB pendentes
    this.idx = 0n; // registrador I
    this.running = false;
    this.halt = false;
    this.pauses = [];
    this.paused = false; // programa parado num PSE, esperando resume()
    this.gbuf = ''; // dígitos de GTO . nnn
    this.fmode = null; // null = inteiro; 0..9 casas ou 'sci' = decimal (f FLOAT)
    this.fst = { x: 0, y: 0, z: 0, t: 0, l: 0 };
    this.fregs = new Map(); // registradores que guardam decimais
    this.fidx = null; // número decimal guardado em I (null = I está no formato inteiro)
    this.fent = null; // digitação decimal em curso: { m, e, mneg, eneg }
  }

  get keyById() {
    return getProfile(this.profile).keyById;
  }

  // ---------- estado ----------
  get state() {
    const { x, y, z, t, l } = this.st;
    const fl = this.fmode !== null;
    const text = (v) => this._valText(v & maskOf(this.ws), 0);
    const ftext = (v) => formatFloat(v, this.fmode, this.locale);
    const f = this.fst;
    return {
      display: this._display(),
      profile: this.profile,
      mode: 'rpn',
      parens: 0,
      stack: fl ? { x: String(f.x), y: String(f.y), z: String(f.z), t: String(f.t), lastX: String(f.l) } : { x: String(x), y: String(y), z: String(z), t: String(t), lastX: String(l) },
      texts: fl
        ? { x: ftext(f.x), y: ftext(f.y), z: ftext(f.z), t: ftext(f.t), lastX: ftext(f.l), regs: this.regs.map((r, n) => (this.fregs.has(n) ? ftext(this.fregs.get(n)) : text(r))), idx: this.fidx === null ? text(this.idx) : ftext(this.fidx) }
        : { x: text(x), y: text(y), z: text(z), t: text(t), lastX: text(l), regs: this.regs.map(text), idx: text(this.idx) },
      regs: this.regs.map((r, n) => (this.fregs.has(n) ? String(this.fregs.get(n)) : String(r))),
      float: this.fmode,
      fin: { n: 0, i: 0, pv: 0, pmt: 0, fv: 0 },
      begin: false,
      compound: false,
      dmy: false,
      prgm: this.prgm,
      pc: this.pc,
      shift: this.shift,
      decimals: 0,
      locale: this.locale,
      error: this.error ? { ...this.error } : null,
      tape: this.tape.map((r) => ({ ...r })),
      pending: this.pending,
      undo: false,
      ws: this.ws,
      cmp: this.cmp,
      base: this.base,
      carry: this.flags[4],
      oor: this.flags[5],
      flags: [...this.flags],
      window: this.window,
    };
  }

  setLocale(locale) {
    if (locale !== 'br' && locale !== 'us') throw new Error('formato desconhecido: ' + locale);
    this.locale = locale;
  }

  reset() {
    const locale = this.locale;
    Object.assign(this, new Engine16({ locale, profile: this.profile }));
  }

  loadValue(v) {
    if (this.error) return;
    this.pending = null;
    this.shift = null;
    this._push(BigInt(v) & maskOf(this.ws));
  }

  // ⌫ do teclado do PC
  backspace() {
    if (this.paused) {
      this.paused = false;
      return;
    }
    if (this.error) {
      this.error = null;
      this.shift = null;
      this.pending = null;
      return;
    }
    this.shift = null;
    this.pending = null;
    this._bsp();
  }

  // ---------- teclas ----------
  press(id) {
    const key = this.keyById.get(id);
    if (!key) throw new Error('tecla desconhecida: ' + id);
    if (this.paused) { // uma tecla durante o PSE interrompe o programa e não é executada
      this.paused = false;
      return;
    }
    if (id !== 'f' && id !== 'g') this.temp = null;
    if (this.error) {
      this.error = null;
      this.shift = null;
      this.pending = null;
      return;
    }
    if (!key.enabled) {
      this.shift = null;
      this.pending = null;
      return;
    }
    try {
      if (this.prgm && this.pending !== 'gtodot') this._recordPress(id);
      else this._pressRaw(id);
    } catch (e) {
      this._fail(e);
    }
  }

  _fail(e) {
    if (!(e instanceof CalcError)) throw e;
    this.error = { code: e.code, message: e.message };
    this.shift = null;
    this.pending = null;
    this.entry = null;
    this.tokens = [];
    this.rec = [];
    this.running = false;
  }

  // Continua o programa depois do tempo do PSE.
  resume() {
    if (!this.paused) return;
    this.paused = false;
    try {
      this._run();
    } catch (e) {
      this._fail(e);
    }
  }

  _pressRaw(id) {
    if (id === 'f' || id === 'g') {
      if (!['sto', 'rcl', 'gsb', 'gto'].includes(this.pending)) this.pending = null; // STO f I, GTO f I: o prefixo só prepara o argumento
      this.shift = id;
      return;
    }
    this._dispatch(this.keyById.get(id));
  }

  // ---------- programação ----------
  // Modo PRGM: as teclas viram linhas de programa em vez de serem executadas.
  _recordPress(id) {
    const r = this.rec;
    if (isPrefix(id) && (r.length === 0 || ['sto', 'rcl', 'gsb', 'gto'].includes(r[0]))) {
      if (r.length === 0) r.push(id);
      this.shift = id;
      return;
    }
    if (r.length === 1 && r[0] === 'gto' && id === 'dot') { this.rec = []; this.pending = 'gtodot'; this.gbuf = ''; return; } // GTO . nnn não é programável
    if (r.length === 0 && id === 'sst') { this.pc = Math.min(this.pc + 1, this.prog.length); return; }
    if (r.length === 0 && id === 'bsp') {
      if (this.pc > 0) this.prog.splice(--this.pc, 1);
      return;
    }
    if (r.length === 1 && isPrefix(r[0])) {
      const pre = r[0];
      if (pre === 'g' && id === 'rs') { this.rec = []; this.shift = null; this.prgm = false; return; }
      if (pre === 'g' && id === 'sst') { this.rec = []; this.shift = null; this.pc = Math.max(this.pc - 1, 0); return; }
      if (pre === 'f' && id === 'rdown') { this.rec = []; this.shift = null; this.prog = []; this.pc = 0; this.ret = []; return; }
      if (pre === 'f' && id === 'bsp') { this.rec = []; this.shift = null; return; } // CLEAR PREFIX não se grava
    }
    r.push(id);
    this.shift = null;
    if (!lineDone(r)) return;
    this.rec = [];
    if (this.prog.length >= MAX_LINES) throw err16(4);
    this.prog.splice(this.pc++, 0, r);
  }

  _findLabel(id) {
    const i = this.prog.findIndex((l) => l.length === 3 && l[0] === 'g' && l[1] === 'gto' && l[2] === id);
    if (i < 0) throw err16(4);
    return i;
  }

  _execLine(line) {
    this.shift = null;
    this.pending = null;
    if (line[0] === 'f' && ['4', '5', '6'].includes(line[1]) && line.length > 2) return this._oldBitLine(line);
    for (const k of line) this._pressRaw(k);
  }

  _run() {
    this.running = true;
    this.halt = false;
    this.paused = false;
    let steps = 0;
    try {
      while (!this.halt && this.pc < this.prog.length && ++steps <= MAX_RUN) this._execLine(this.prog[this.pc++]);
      if (!this.halt && this.pc >= this.prog.length) this.pc = 0;
    } finally {
      this.running = false;
    }
  }

  _step() {
    if (this.pc >= this.prog.length) { this.pc = 0; return; }
    this.running = true;
    this.halt = false;
    try {
      this._execLine(this.prog[this.pc++]);
      if (this.pc >= this.prog.length) this.pc = 0;
    } finally {
      this.paused = false;
      this.running = false;
    }
  }

  _skip() {
    if (this.running && this.pc < this.prog.length) this.pc++;
  }

  _rtn() {
    if (this.ret.length) this.pc = this.ret.pop();
    else {
      this.pc = 0;
      this.halt = true;
    }
  }

  // Teclas de programação; devolve true se tratou.
  _control(shift, id) {
    if (shift === null && (id === 'gsb' || id === 'gto')) { this._commit(); this.pending = id; return true; }
    if (shift === null && id === 'rs') {
      if (this.running) this.halt = true;
      else { this._commit(); this._run(); }
      return true;
    }
    if (shift === null && id === 'sst') { this._commit(); if (!this.running) this._step(); return true; }
    if (shift === 'f' && id === 'rdown') { this.pc = 0; this.ret = []; return true; }
    if (this.fmode !== null && shift === 'f' && id === '6') return true; // B? não tem efeito em decimal
    if (this.fmode !== null && shift === 'f' && (id === 'gto' || id === 'gsb')) {
      this._floatSwap(id === 'gsb');
      return true;
    }
    if (shift === 'f' && id === 'rcl') { this._commit(); this.pending = 'float'; return true; }
    if (shift === 'f' && id === 'gto') {
      this._commit();
      [this.st.x, this.idx] = [this._fromIdx(), this._toIdx(this.st.x)];
      this.fidx = null;
      this.lift = true;
      this._record('x≷I');
      return true;
    }
    if (shift === 'f' && id === 'gsb') {
      this._commit();
      const n = this._indirect();
      [this.st.x, this.regs[n]] = [this._reg(n), this.st.x];
      this.fregs.delete(n);
      this.lift = true;
      this._record('x≷(i)');
      return true;
    }
    if (shift === 'f' && id === '6') { this._bitTest(); return true; }
    if (shift === 'g' && id === '6') { this._commit(); this.pending = 'ftest'; return true; }
    if (shift === 'f' && id === '0') {
      this._commit();
      const { b, r } = memInfo(this.prog.length, this.ws);
      this.temp = `P-${b} r-${String(r).padStart(3, '0')}`;
      return true;
    }
    if (shift !== 'g') return false;
    if (id === 'gsb') { this._commit(); this._rtn(); return true; }
    if (id === 'gto') { this._commit(); this.pending = 'lbl'; return true; }
    if (id === 'hex' || id === 'dec') {
      this._commit();
      const step = id === 'hex' ? -1 : 1;
      if (this.fmode !== null) {
        const v = this._fround(this._floatIdx() + step);
        this._setFloatIdx(v);
        if (v === 0) this._skip();
        return true;
      }
      const next = toSigned(this.idx, IDX_WS, this.cmp) + BigInt(step);
      this.idx = toRaw(next, IDX_WS, this.cmp);
      this.fidx = null;
      if (next === 0n) this._skip();
      return true;
    }
    if (id === 'rs') { this._commit(); this.prgm = true; this.rec = []; return true; }
    if (id === 'sst') { this.pc = Math.max(this.pc - 1, 0); return true; }
    if (id === 'xy') { // PSE: mostra X
      this._commit();
      this.pauses.push(this._display());
      if (this.interactive && this.running) this.paused = this.halt = true;
      return true;
    }
    if (TEST_KEYS.includes(id)) {
      this._commit();
      if (this.fmode !== null) {
        const { x, y } = this.fst;
        const ok = { 1: x <= y, 2: x < 0, 3: x > y, minus: x > 0, 0: x !== y, dot: x !== 0, chs: x === y, plus: x === 0 }[id];
        if (!ok) this._skip();
      } else if (!runTest(id, this.st.x, this.st.y, this.ws, this.cmp)) this._skip();
      return true;
    }
    return false;
  }

  // ---------- decimal (f FLOAT) ----------
  _setFloat(n) {
    if (this.fmode === null) {
      const r = intToFloat(this.st.x, this.st.y, this.ws, this.cmp);
      this.fst = { x: r.v, y: 0, z: 0, t: 0, l: 0 };
      this.flags[5] = r.g;
      this.fent = null;
      this.lift = true;
      this.ws = FLOAT_WS;
      // os registradores ficam intactos (p. 56): quem lê é que corta à palavra
      for (const k of ['x', 'y', 'z', 't', 'l']) this.st[k] &= maskOf(FLOAT_WS);
    }
    this.fmode = n;
  }

  _toInt(base) {
    this._fcommit();
    const p = floatToPair(this.fst.x);
    const raw = (v) => toRaw(this.cmp === 'u' && v < 0n ? -v : v, this.ws, this.cmp);
    this.st = { x: raw(p.x), y: raw(p.y), z: 0n, t: 0n, l: 0n };
    this.fmode = null;
    this.fent = null;
    this.base = base;
    this.lift = true;
  }

  _fround(v) {
    return round10(v).v;
  }

  _fentryValue() {
    const e = this.fent;
    const m = (e.mneg ? '-' : '') + (e.m === '' || e.m === '.' ? '0' : e.m);
    return Number(m + (e.e !== null ? 'e' + (e.eneg ? '-' : '') + (e.e === '' ? '0' : e.e) : ''));
  }

  _fcommit() {
    if (this.fent === null) return;
    this.fst.x = this._fround(this._fentryValue());
    this.fent = null;
  }

  _fstart() {
    if (this.fent !== null) return;
    if (this.lift) this._frise();
    this.lift = true;
    this.fent = { m: '', e: null, mneg: false, eneg: false };
  }

  _frise() {
    const f = this.fst;
    f.t = f.z;
    f.z = f.y;
    f.y = f.x;
  }

  _fpush(v) {
    if (this.lift) this._frise();
    this.fst.x = v;
    this.lift = true;
  }

  _fsync() {
    const v = this._fentryValue();
    this.fst.x = Math.abs(v) > F_MAX || (v !== 0 && Math.abs(v) < 1e-99) ? this._fround(v) : v;
  }

  _floatKey(shift, id) {
    const f = this.fst;
    if (shift === null) {
      if (/^[0-9]$/.test(id)) {
        this._fstart();
        const e = this.fent;
        if (e.e !== null) e.e = (e.e + id).slice(-2);
        else if (e.m.replace(/[-.]/g, '').length < 10) e.m += id;
        return this._fsync();
      }
      switch (id) {
        case 'dot':
          this._fstart();
          if (this.fent.e === null && !this.fent.m.includes('.')) this.fent.m = (this.fent.m || '0') + '.';
          return this._fsync();
        case 'chs':
          if (this.fent !== null) {
            if (this.fent.e !== null) this.fent.eneg = !this.fent.eneg;
            else this.fent.mneg = !this.fent.mneg;
            return this._fsync();
          }
          f.x = -f.x;
          this.lift = true;
          return;
        case 'bsp':
          if (this.fent !== null) {
            const e = this.fent;
            if (e.e !== null) e.e = e.e.length ? e.e.slice(0, -1) : null;
            else if (e.m.length) e.m = e.m.slice(0, -1);
            else e.mneg = false;
            return this._fsync();
          }
          f.x = 0;
          this.lift = false;
          return;
        case 'enter':
          this._fcommit();
          f.t = f.z;
          f.z = f.y;
          f.y = f.x;
          this.lift = false;
          return;
        case 'xy':
          this._fcommit();
          [f.x, f.y] = [f.y, f.x];
          this.lift = true;
          return;
        case 'rdown':
          this._fcommit();
          [f.x, f.y, f.z, f.t] = [f.y, f.z, f.t, f.x];
          this.lift = true;
          return;
        case 'sto':
        case 'rcl':
          this._fcommit();
          this.pending = id;
          return;
        case 'hex':
        case 'dec':
        case 'oct':
        case 'bin':
          return this._toInt(id);
        case 'plus':
        case 'minus':
        case 'times':
        case 'divide': {
          this._fcommit();
          if (id === 'divide' && f.x === 0) throw new CalcError(0);
          const r = { plus: f.y + f.x, minus: f.y - f.x, times: f.y * f.x, divide: f.y / f.x }[id];
          const out = round10(r);
          this.flags[5] = out.g; // no decimal, das operações, só estas quatro mexem no flag 5 (p. 61)
          f.l = f.x;
          f.x = out.v;
          f.y = f.z;
          f.z = f.t;
          this.lift = true;
          return;
        }
      }
      return; // as demais teclas não funcionam em decimal
    }
    if (shift === 'f' && id === 'chs') { // EEX
      // não age com mais de sete inteiros nem com número menor que 0,000001 (p. 58)
      if (this.fent !== null && this.fent.e === null) {
        const m = this.fent.m;
        if (m.split('.')[0].length > 7 || (Number(m) !== 0 && Number(m) < 1e-6)) return;
      }
      this._fstart();
      if (this.fent.e === null) this.fent.e = '';
      return this._fsync();
    }
    if (shift === 'f') {
      if (id === '1' || id === '2' || id === '3') this.cmp = id === '3' ? 'u' : id; // complemento segue ativo (p. 58)
      else if (id === 'dot') this._status();
      else if (id === 'xy') this._clearRegs();
      else if (id === 'bsp') { // CLEAR PREFIX: os 10 algarismos da mantissa (p. 58)
        this._fcommit();
        this.temp = Math.abs(f.x).toExponential(9).replace(/e.*|\./g, '');
      }
      return;
    }
    if (shift === 'g') {
      switch (id) {
        case '4': // SF
        case '5': // CF
          this._fcommit();
          this.pending = id === '4' ? 'sf' : 'cf';
          return;
        case 'bin': // 1/x
        case 'oct': { // √x
          this._fcommit();
          if (id === 'bin' ? f.x === 0 : f.x < 0) throw new CalcError(0);
          f.l = f.x;
          f.x = this._fround(id === 'bin' ? 1 / f.x : Math.sqrt(f.x));
          this.lift = true;
          return;
        }
        case 'rdown':
          this._fcommit();
          [f.x, f.y, f.z, f.t] = [f.t, f.x, f.y, f.z];
          this.lift = true;
          return;
        case 'bsp':
          f.x = 0;
          this.fent = null;
          this.lift = false;
          return;
        case 'enter':
          this._fcommit();
          this._fpush(f.l);
          return;
      }
    }
  }

  _floatReg(mode, key) {
    const d = digitOf(key.id);
    if (key.id === 'dot' && !mode.endsWith('.')) { this.pending = mode + '.'; return; }
    if (key.id === 'sst' && !mode.endsWith('.')) { // I
      if (mode === 'sto') {
        this._setFloatIdx(this.fst.x);
        this.lift = true;
      } else this._fpush(this._floatIdx());
      return;
    }
    const indirect = key.id === 'rs' && !mode.endsWith('.'); // (i): vale a parte inteira de I (p. 69)
    if (d === null && !indirect) return;
    const n = indirect ? Math.trunc(Math.abs(this._floatIdx())) : parseInt(d, 16) + (mode.endsWith('.') ? 16 : 0);
    if (n >= this.regs.length) throw err16(3);
    if (mode.startsWith('sto')) {
      this.fregs.set(n, this.fst.x);
      this.lift = true;
    } else {
      if (!this.fregs.has(n) && this.regs[n] !== 0n) throw new CalcError(6, 'Conteúdo inválido para o modo decimal');
      this._fpush(this.fregs.get(n) ?? 0);
    }
  }

  // I é um só: gravar no decimal deixa no inteiro a parte inteira do número.
  _setFloatIdx(v) {
    this.fidx = v;
    const whole = BigInt(Math.trunc(this.cmp === 'u' ? Math.abs(v) : v));
    this.idx = toRaw(whole, IDX_WS, this.cmp);
  }

  // x≷I e x≷(i) no modo decimal.
  _floatSwap(indirect) {
    this._fcommit();
    const f = this.fst;
    if (!indirect) {
      const old = this._floatIdx();
      this._setFloatIdx(f.x);
      f.x = old;
    } else {
      const n = Math.trunc(Math.abs(this._floatIdx()));
      if (n >= this.regs.length) throw err16(3);
      if (!this.fregs.has(n) && this.regs[n] !== 0n) throw new CalcError(6, 'Conteúdo inválido para o modo decimal');
      const old = this.fregs.get(n) ?? 0;
      this.fregs.set(n, f.x);
      f.x = old;
    }
    this.lift = true;
  }

  // I lido no modo decimal: só se foi guardado nele (ou se está zerado); senão Error 6 (p. 99).
  _floatIdx() {
    if (this.fidx === null && this.idx !== 0n) throw new CalcError(6, 'Conteúdo inválido para o modo decimal');
    return this.fidx ?? 0;
  }

  // Registrador apontado por I (o valor de I como número sem sinal).
  _indirect() {
    const sv = toSigned(this.idx, IDX_WS, this.cmp);
    const n = sv < 0n ? -sv : sv; // vale o valor absoluto (p. 69)
    if (n >= BigInt(this.regs.length)) throw err16(3);
    return Number(n);
  }

  // O registrador I tem 68 bits: guarda o mesmo número de X e, na volta, perde os bits que não cabem (p. 68).
  _toIdx(raw) {
    return toRaw(toSigned(raw, this.ws, this.cmp), IDX_WS, this.cmp);
  }

  _fromIdx() {
    return this.idx & maskOf(this.ws);
  }

  _reg(n) {
    return this.regs[n] & maskOf(this.ws);
  }

  takePauses() {
    const p = this.pauses;
    this.pauses = [];
    return p;
  }

  _dispatch(key) {
    const shift = this.shift;
    this.shift = null;
    const id = key.id;
    if (!(shift === 'g' && (id === 'sto' || id === 'rcl')) && !this.pending) this.window = 0; // quase toda tecla volta à janela 0
    if (this.pending) return this._finishPending(key);
    if (id === 'on') return;
    if (!this.pending && this._control(shift, id)) return;
    if (this.fmode !== null && !this.pending) return this._floatKey(shift, id);
    if (shift === 'f') return this._f(key);
    if (shift === 'g') return this._g(key);
    return this._primary(key);
  }

  // ---------- pilha e entrada ----------
  _commit() {
    if (this.fmode !== null) return this._fcommit();
    if (this.entry === null) return;
    this.tokens.push(this.entry === '' ? '0' : this.entry);
    this.st.x = this._parse(this.entry);
    this.entry = null;
  }

  _parse(text) {
    if (text === '') return 0n;
    const v = BigInt(({ hex: '0x', dec: '', oct: '0o', bin: '0b' })[this.base] + text);
    return this.base === 'dec' && this.cmp !== 'u' ? toRaw(v, this.ws, this.cmp) : v;
  }

  _fits(text) {
    const v = BigInt(({ hex: '0x', dec: '', oct: '0o', bin: '0b' })[this.base] + (text || '0'));
    if (this.base !== 'dec' || this.cmp === 'u') return v <= maskOf(this.ws);
    return v <= range(this.ws, this.cmp)[1]; // decimal com sinal: o negativo vem pelo CHS
  }

  _digit(d) {
    if (parseInt(d, 16) >= RADIX[this.base]) return; // dígito que não existe na base: ignorado
    const cur = this.entry ?? '';
    const next = (cur === '0' ? '' : cur) + d;
    if (!this._fits(next)) return;
    if (this.entry === null) {
      if (this.lift) this._rise();
      this.lift = true;
    }
    this.entry = next;
    this.st.x = this._parse(next);
  }

  _rise() {
    const s = this.st;
    s.t = s.z;
    s.z = s.y;
    s.y = s.x;
  }

  _push(raw) {
    if (this.lift) this._rise();
    this.st.x = raw;
    this.lift = true;
  }

  _drop() {
    const s = this.st;
    s.y = s.z;
    s.z = s.t;
  }

  _flags(r) {
    if (r.c !== undefined) this.flags[4] = r.c;
    if (r.g !== undefined) this.flags[5] = r.g;
  }

  // Operação de dois números (Y op X): o resultado fica em X e a pilha desce.
  _binary(fn, label, setFlags = true) {
    this._commit();
    const s = this.st;
    const r = fn(s.y, s.x, this.ws, this.cmp);
    if (!r) throw new CalcError(0);
    if (setFlags) this._flags(r);
    s.l = s.x;
    s.x = r.raw;
    this._drop();
    this.lift = true;
    this._record(label);
  }

  // Operação de um número (só X), com resultado { raw, c?, g? }.
  _unary(fn, label, flags = 'cg') {
    this._commit();
    const s = this.st;
    const r = fn(s.x, this.ws, this.cmp);
    if (!r) throw new CalcError(0);
    if (flags.includes('c')) this.flags[4] = r.c ?? false;
    if (flags.includes('g')) this.flags[5] = r.g ?? false;
    s.l = s.x;
    s.x = r.raw;
    this.lift = true;
    this._record(label);
  }

  _bsp() {
    if (this.entry !== null) {
      this.entry = this.entry.slice(0, -1);
      this.st.x = this._parse(this.entry);
      return;
    }
    this._clx();
  }

  _clx() {
    this.entry = null;
    this.st.x = 0n;
    this.lift = false;
    this.tokens.push('CLx');
  }

  // ---------- teclas sem prefixo ----------
  _primary(key) {
    const id = key.id;
    const d = digitOf(id);
    if (d !== null) return this._digit(d);
    switch (id) {
      case 'hex':
      case 'dec':
      case 'oct':
      case 'bin':
        this._commit();
        this.base = id;
        return;
      case 'plus':
        return this._binary(add, '+');
      case 'minus':
        return this._binary(sub, '−');
      case 'times':
        return this._binary(mul, '×');
      case 'divide':
        return this._binary(div, '÷');
      case 'enter': {
        this._commit();
        const s = this.st;
        s.t = s.z;
        s.z = s.y;
        s.y = s.x;
        this.lift = false;
        this.tokens.push('ENTER');
        return;
      }
      case 'xy': {
        this._commit();
        const s = this.st;
        [s.x, s.y] = [s.y, s.x];
        this.lift = true;
        this.tokens.push('x≷y');
        return;
      }
      case 'rdown': {
        this._commit();
        const s = this.st;
        [s.x, s.y, s.z, s.t] = [s.y, s.z, s.t, s.x];
        this.lift = true;
        this.tokens.push('R↓');
        return;
      }
      case 'bsp':
        return this._bsp();
      case 'chs':
        return this._chs();
      case 'sto':
      case 'rcl':
        this._commit();
        this.pending = id;
        return;
    }
  }

  _chs() {
    this._commit();
    const s = this.st;
    const signed = this.base === 'dec' && this.cmp !== 'u';
    const r = signed ? this._negateSigned(s.x) : negate(s.x, this.ws, this.cmp);
    this.flags[5] = r.g;
    s.x = r.raw;
    this.lift = true;
    this.tokens.push('CHS');
    this._record('CHS');
  }

  _negateSigned(raw) {
    const sv = toSigned(raw, this.ws, this.cmp);
    const n = -sv;
    if (!inRange(n, this.ws, this.cmp)) return { raw, g: true }; // −(menor negativo)
    return { raw: toRaw(n, this.ws, this.cmp), g: false };
  }

  // ---------- f ----------
  _f(key) {
    const id = key.id;
    const s = this.st;
    switch (id) {
      case 'da': return this._shiftOp(shiftLeft, 'SL');
      case 'db': return this._shiftOp(shiftRight, 'SR');
      case 'dc': return this._shiftOp(rotLeft, 'RL');
      case 'dd': return this._shiftOp(rotRight, 'RR');
      case 'de': return this._rotN(true, false, 'RLn');
      case 'df': return this._rotN(false, false, 'RRn');
      case '7': return this._maskOp(true);
      case '8': return this._maskOp(false);
      case '9': return this._binary(rmd, 'RMD', false);
      case 'divide': return this._binary((y, x) => ({ raw: y ^ x }), 'XOR', false);
      case 'times': return this._binary((y, x) => ({ raw: y & x }), 'AND', false);
      case 'plus': return this._binary((y, x) => ({ raw: y | x }), 'OR', false);
      case 'minus': return this._unary((x, ws) => ({ raw: maskOf(ws) ^ x }), 'NOT', '');
      case 'hex':
      case 'dec':
      case 'oct':
      case 'bin':
        this._commit();
        this.temp = this._valText(s.x, 0, id);
        return;
      case '1': this.cmp = '1'; return;
      case '2': this.cmp = '2'; return;
      case '3': this.cmp = 'u'; return;
      case 'sto': return this._wsize();
      case 'enter': this._commit(); this.pending = 'window'; return;
      case 'dot':
        this._commit();
        this._status();
        return;
      case '4': return this._setBit(true);
      case '5': return this._setBit(false);
      case 'xy': // CLEAR REG
        this._clearRegs();
        return;
      // CLEAR PRGM, CLEAR PREFIX: nada a fazer; demais: fora desta etapa
    }
  }

  _status() {
    this.temp = `${CMP_CODE[this.cmp]}-${this.ws}-${[3, 2, 1, 0].map((n) => (this.flags[n] ? 1 : 0)).join('')}`;
  }

  _clearRegs() {
    this.regs.fill(0n);
    this.fregs.clear();
  }

  // Grandeza de X lida conforme o complemento: é o argumento de WSIZE, máscaras, rotações e bits.
  _magnitude(max) {
    const sv = toSigned(this.st.x, this.ws, this.cmp);
    const n = sv < 0n ? -sv : sv;
    if (n > BigInt(max)) throw err16(2);
    return Number(n);
  }

  _wsize() {
    this._commit();
    const s = this.st;
    const n = this._magnitude(64) || 64;
    s.l = s.x;
    s.x = s.y; // a pilha desce depois do WSIZE (p. 32)
    this._drop();
    this.ws = n;
    const m = maskOf(n);
    for (const k of ['x', 'y', 'z', 't', 'l']) s[k] &= m;
    this.regs = this.regs.map((r) => r & m);
    this.lift = true;
  }

  // SB e CB: a palavra está em Y e o número do bit em X; a pilha desce (p. 50).
  _setBit(on) {
    this._commit();
    const s = this.st;
    const bit = 1n << BigInt(this._magnitude(this.ws - 1));
    s.l = s.x;
    s.x = on ? s.y | bit : s.y & ~bit;
    this._drop();
    this.lift = true;
    this._record(on ? 'SB' : 'CB');
  }

  // Linhas gravadas antes da etapa 4: o número do bit vinha na própria linha e a operação agia em X.
  _oldBitLine([, op, ...rest]) {
    if (this.fmode !== null) return;
    this._commit();
    const n = parseInt(digitOf(rest[rest.length - 1]) ?? '0', 16) + (rest[0] === 'dot' ? 16 : 0);
    if (n >= this.ws) throw err16(2);
    const bit = 1n << BigInt(n);
    if (op === '6') {
      if (!(this.st.x & bit)) this._skip();
      return;
    }
    this.st.x = op === '4' ? this.st.x | bit : this.st.x & ~bit;
    this.lift = true;
    this._record(op === '4' ? 'SB' : 'CB');
  }

  // B?: palavra em Y e número do bit em X, como SB e CB; bit limpo pula a próxima linha do programa.
  _bitTest() {
    this._commit();
    const s = this.st;
    const set = ((s.y >> BigInt(this._magnitude(this.ws - 1))) & 1n) === 1n;
    // como os outros testes condicionais, não mexe na pilha (o manual só cita a descida para SB e CB)
    if (!set) this._skip();
  }

  _shiftOp(fn, label) {
    this._commit();
    const s = this.st;
    const useCarry = fn === rotLeft || fn === rotRight ? null : undefined;
    const r = useCarry === undefined ? fn(s.x, this.ws) : fn(s.x, this.ws, null);
    this.flags[4] = r.c;
    s.l = s.x;
    s.x = r.raw;
    this.lift = true;
    this._record(label);
  }

  _carryOp(fn, label) {
    this._commit();
    const s = this.st;
    const r = fn(s.x, this.ws, this.flags[4]);
    this.flags[4] = r.c;
    s.l = s.x;
    s.x = r.raw;
    this.lift = true;
    this._record(label);
  }

  // RLn, RRn, RLCn, RRCn: giram Y pelas X posições; o resultado fica em X.
  _rotN(left, carry, label) {
    this._commit();
    const s = this.st;
    const n = this._magnitude(carry ? this.ws + 1 : this.ws);
    let v = s.y;
    let c = this.flags[4];
    for (let i = 0; i < n; i++) {
      const r = left ? rotLeft(v, this.ws, carry ? c : null) : rotRight(v, this.ws, carry ? c : null);
      v = r.raw;
      c = r.c;
    }
    this.flags[4] = n === 0 ? this.flags[4] : c;
    s.l = s.x;
    s.x = v;
    this._drop();
    this.lift = true;
    this._record(label);
  }

  _maskOp(left) {
    this._commit();
    const s = this.st;
    const n = this._magnitude(this.ws);
    const low = (1n << BigInt(n)) - 1n;
    s.l = s.x;
    s.x = left ? low << BigInt(this.ws - n) : low;
    this.lift = true;
    this._record(left ? 'MASKL' : 'MASKR');
  }

  // ---------- g ----------
  _g(key) {
    const id = key.id;
    const s = this.st;
    switch (id) {
      case 'da': return this._leftJustify();
      case 'db': return this._shiftOp((raw, ws) => asr(raw, ws), 'ASR');
      case 'dc': return this._carryOp(rotLeft, 'RLC');
      case 'dd': return this._carryOp(rotRight, 'RRC');
      case 'de': return this._rotN(true, true, 'RLCn');
      case 'df': return this._rotN(false, true, 'RRCn');
      case '7': return this._unary((x) => ({ raw: BigInt(popcount(x)) }), '#B', '');
      case '8': return this._unary((x, ws, cmp) => this._abs(x, ws, cmp), 'ABS', 'g');
      case 'oct': return this._unary((x, ws, cmp) => this._sqrt(x, ws, cmp), '√x', 'c'); // 1/x só existe no decimal
      case '4': this._commit(); this.pending = 'sf'; return;
      case '5': this._commit(); this.pending = 'cf'; return;
      case 'times': return this._dblMul();
      case 'divide': return this._dblDiv(false);
      case '9': return this._dblDiv(true);
      case 'rdown': {
        this._commit();
        [s.x, s.y, s.z, s.t] = [s.t, s.x, s.y, s.z];
        this.lift = true;
        this.tokens.push('R↑');
        return;
      }
      case 'bsp':
        return this._clx();
      case 'enter':
        this._commit();
        this._push(s.l);
        this.tokens.push('LSTx');
        return;
      case 'sto': return this._scroll(1);
      case 'rcl': return this._scroll(-1);
    }
  }

  _abs(x, ws, cmp) {
    if (cmp === 'u') return { raw: x, g: false };
    const sv = toSigned(x, ws, cmp);
    if (sv >= 0n) return { raw: x, g: false };
    if (!inRange(-sv, ws, cmp)) return { raw: x, g: true };
    return { raw: toRaw(-sv, ws, cmp), g: false };
  }

  _sqrt(x, ws, cmp) {
    const sv = toSigned(x, ws, cmp);
    if (sv < 0n) return null; // raiz de negativo: Error 0
    const r = isqrt(sv);
    return { raw: r, c: r * r !== sv };
  }

  _leftJustify() {
    this._commit();
    const s = this.st;
    const r = leftJustify(s.x, this.ws);
    s.l = s.x;
    this._rise();
    s.y = r.raw;
    s.x = BigInt(r.n);
    this.lift = true;
    this._record('LJ');
  }

  // Precisão dupla: o par (alto, baixo) é um número de 2·ws bits no complemento em uso (p. 52 a 54).
  _dblMul() {
    this._commit();
    const s = this.st;
    const p = toSigned(s.y, this.ws, this.cmp) * toSigned(s.x, this.ws, this.cmp);
    const u = toRaw(p, this.ws * 2, this.cmp);
    s.l = s.x;
    s.x = u >> BigInt(this.ws); // bits altos em X
    s.y = u & maskOf(this.ws); // bits baixos em Y
    this.flags[5] = false;
    this.lift = true;
    this._record('DBL×');
  }

  // Dividendo: parte alta em Y, parte baixa em Z; divisor em X. A pilha desce duas casas.
  _dblDiv(remainder) {
    this._commit();
    const s = this.st;
    const sx = toSigned(s.x, this.ws, this.cmp);
    if (sx === 0n) throw new CalcError(0);
    const n = toSigned((s.y << BigInt(this.ws)) | s.z, this.ws * 2, this.cmp);
    const q = n / sx;
    // o quociente tem de caber numa palavra (DBL÷) ou em 64 bits (DBLR)
    if (!inRange(q, remainder ? 64 : this.ws, this.cmp)) throw new CalcError(0);
    s.l = s.x;
    s.x = toRaw(remainder ? n % sx : q, this.ws, this.cmp);
    s.y = s.t;
    s.z = s.t;
    if (!remainder) {
      this.flags[4] = n % sx !== 0n;
      this.flags[5] = false;
    }
    this.lift = true;
    this._record(remainder ? 'DBLR' : 'DBL÷');
  }

  _scroll(dir) {
    const max = this._windowCount(this.st.x) - 1;
    this.window = Math.max(0, Math.min(Math.max(0, max), this.window + dir));
  }

  // ---------- STO, RCL, bits, flags, janela ----------
  _finishPending(key) {
    const mode = this.pending;
    this.pending = null;
    const id = key.id;
    const d = digitOf(id);
    const s = this.st;
    if (mode === 'float') {
      if (id !== 'dot' && (d === null || /[A-F]/.test(d))) { if (d !== null) throw err16(1); return; }
      this._setFloat(id === 'dot' ? 'sci' : Number(d));
      return;
    }
    if (this.fmode !== null && (mode === 'sto' || mode === 'rcl' || mode === 'sto.' || mode === 'rcl.')) return this._floatReg(mode, key);
    if (mode === 'gtodot') {
      if (d === null || /[A-F]/.test(d)) return;
      this.gbuf += d;
      if (this.gbuf.length < 3) { this.pending = 'gtodot'; return; }
      const n = Number(this.gbuf);
      this.gbuf = '';
      if (n > this.prog.length) throw err16(4);
      this.pc = n;
      return;
    }
    if (mode === 'gsb' || mode === 'gto' || mode === 'lbl') {
      if (mode === 'lbl') return;
      if (mode === 'gto' && id === 'dot') { this.pending = 'gtodot'; this.gbuf = ''; return; }
      let lab = id;
      if (id === 'sst') {
        const n = this.fmode === null ? this.idx : BigInt(Math.trunc(Math.abs(this._floatIdx())));
        if (n > 15n) throw err16(4);
        lab = labelKey(Number(n));
      } else if (d === null) return;
      const to = this._findLabel(lab);
      if (mode === 'gsb') {
        if (this.running) {
          if (this.ret.length >= MAX_RETURNS) throw err16(5);
          this.ret.push(this.pc);
        } else this.ret = [];
      }
      this.pc = to + 1;
      if (mode === 'gsb' && !this.running) this._run();
      return;
    }
    if (mode === 'sto' || mode === 'rcl' || mode === 'sto.' || mode === 'rcl.') {
      if (id === 'dot' && !mode.endsWith('.')) {
        this.pending = mode + '.';
        return;
      }
      if (id === 'sst' && !mode.endsWith('.')) {
        if (mode === 'sto') { this.idx = this._toIdx(s.x); this.fidx = null; this.lift = true; } else this._push(this._fromIdx());
        return;
      }
      if (id === 'rs' && !mode.endsWith('.')) {
        const n = this._indirect();
        if (mode === 'sto') { this.regs[n] = s.x; this.fregs.delete(n); this.lift = true; } else this._push(this._reg(n));
        return;
      }
      if (d === null) return;
      const n = parseInt(d, 16) + (mode.endsWith('.') ? 16 : 0);
      if (n >= this.regs.length) throw err16(3);
      const label = `${mode.startsWith('sto') ? 'STO' : 'RCL'} ${mode.endsWith('.') ? '.' : ''}${d}`;
      if (mode.startsWith('sto')) {
        this.fregs.delete(n);
        this.regs[n] = s.x;
        this.lift = true;
      } else this._push(this._reg(n));
      this._record(label);
      return;
    }
    if (d === null) return;
    const n = parseInt(d, 16);
    if (mode === 'ftest') {
      if (n > 5) throw err16(1);
      if (!this.flags[n]) this._skip();
      return;
    }
    if (mode === 'window') {
      if (n > 7) throw err16(1);
      this.window = n;
    } else if (mode === 'sf' || mode === 'cf') {
      if (n > 5) throw err16(1);
      this.flags[n] = mode === 'sf';
    }
  }

  // ---------- visor ----------
  _windowCount(raw) {
    const len = digitsOf(raw, this.ws, this.cmp, this.base, this.flags[3]).replace('-', '').length;
    return Math.ceil(len / WIN);
  }

  // Texto de um valor na base (a atual, se não vier outra) e janela dadas; o fim do número é a janela 0.
  _valText(raw, window = this.window, base = this.base) {
    const full = digitsOf(raw, this.ws, this.cmp, base, this.flags[3]);
    return this._slice(full, window, base);
  }

  _slice(full, window, base) {
    const neg = full.startsWith('-');
    const digits = neg ? full.slice(1) : full;
    const size = WIN;
    const end = digits.length - window * size;
    const part = end <= 0 ? '0' : digits.slice(Math.max(0, end - size), end);
    return (neg && window === 0 ? '-' : '') + part + ' ' + LETTER[base];
  }

  _display() {
    if (this.error) return 'Error ' + this.error.code;
    if (this.prgm) {
      if (this.rec.length) return String(this.pc + 1).padStart(3, '0') + '- ' + this.rec.map(keyCode).filter((c) => c !== undefined).join(',');
      return this.pc === 0 ? '000-' : lineText(this.pc, this.prog[this.pc - 1]);
    }
    if (this.temp !== null) return this.temp;
    if (this.fmode !== null) {
      if (this.fent !== null) {
        const e = this.fent;
        const m = (e.mneg ? '-' : '') + (e.m || '0');
        const t = e.e === null ? m : `${m} ${e.eneg ? '-' : ''}${e.e.padStart(2, '0')}`;
        return this.locale === 'br' ? t.replace('.', ',') : t;
      }
      return formatFloat(this.fst.x, this.fmode, this.locale);
    }
    if (this.entry !== null) return this._slice(this.entry === '' ? '0' : this.entry, 0, this.base);
    return this._valText(this.st.x);
  }

  _record(label) {
    this.tokens.push(label);
    this.tape.push({ keys: this.tokens.join(' '), label, value: String(this.st.x), text: this._valText(this.st.x, 0) });
    if (this.tape.length > MAX_TAPE) this.tape.shift();
    this.tokens = [];
  }

  // ---------- serialização ----------
  serialize() {
    const s = this.st;
    return JSON.stringify({
      v: VERSION,
      profile: this.profile,
      ws: this.ws,
      cmp: this.cmp,
      base: this.base,
      st: { x: String(s.x), y: String(s.y), z: String(s.z), t: String(s.t), l: String(s.l) },
      flags: this.flags,
      regs: this.regs.map(String),
      entry: this.entry,
      lift: this.lift,
      shift: this.shift,
      pending: this.pending,
      window: this.window,
      locale: this.locale,
      error: this.error,
      tape: this.tape,
      tokens: this.tokens,
      prog: this.prog,
      pc: this.pc,
      prgm: this.prgm,
      ret: this.ret,
      idx: String(this.idx),
      fmode: this.fmode,
      fst: Object.fromEntries(Object.entries(this.fst).map(([k, v]) => [k, v])),
      fregs: [...this.fregs.entries()],
      fidx: this.fidx,
    });
  }

  static restore(json) {
    const o = JSON.parse(json);
    const big = (v, ws) => {
      if (typeof v !== 'string' || !/^[0-9]+$/.test(v)) throw bad();
      const b = BigInt(v);
      if (b > maskOf(ws)) throw bad();
      return b;
    };
    if (!o || typeof o !== 'object' || o.v !== VERSION) throw bad();
    if (typeof o.profile !== 'string') throw bad();
    if (!Number.isInteger(o.ws) || o.ws < 1 || o.ws > 64) throw bad();
    if (!['2', '1', 'u'].includes(o.cmp) || !['hex', 'dec', 'oct', 'bin'].includes(o.base)) throw bad();
    if (!o.st || !Array.isArray(o.flags) || o.flags.length !== 6 || !o.flags.every((f) => typeof f === 'boolean')) throw bad();
    if (!Array.isArray(o.regs) || !Array.isArray(o.tape) || !Array.isArray(o.tokens)) throw bad();
    if (o.locale !== 'br' && o.locale !== 'us') throw bad();
    if (![null, 'f', 'g'].includes(o.shift) || ![null, 'sto', 'rcl', 'sto.', 'rcl.', 'sb', 'cb', 'sf', 'cf', 'window', 'gsb', 'gto', 'lbl', 'btest', 'ftest', 'float', 'gtodot'].includes(o.pending)) throw bad();
    if (o.entry !== null && !(typeof o.entry === 'string' && /^[0-9A-F]*$/.test(o.entry))) throw bad();
    const e = new Engine16({ locale: o.locale, profile: o.profile });
    Object.assign(e, {
      ws: o.ws,
      cmp: o.cmp,
      base: o.base,
      flags: [...o.flags],
      entry: o.entry,
      lift: o.lift !== false,
      shift: o.shift,
      pending: ['sb', 'cb', 'btest'].includes(o.pending) ? null : o.pending, // versões antigas pediam o bit por dígito
      window: Number.isInteger(o.window) && o.window >= 0 && o.window < 8 ? o.window : 0,
      error: o.error && Number.isInteger(o.error.code) ? { code: o.error.code, message: String(o.error.message) } : null,
      tape: o.tape.filter((r) => r && typeof r.keys === 'string' && typeof r.text === 'string').map((r) => ({ keys: r.keys, label: String(r.label), value: String(r.value), text: r.text })),
      tokens: o.tokens.map(String),
    });
    if (Array.isArray(o.prog)) {
      const okLine = (l) => Array.isArray(l) && l.length > 0 && l.length <= 4 && l.every((k) => typeof k === 'string' && e.keyById.has(k));
      if (o.prog.length > MAX_LINES || !o.prog.every(okLine)) throw bad();
      e.prog = o.prog.map((l) => [...l]);
      e.pc = Number.isInteger(o.pc) && o.pc >= 0 && o.pc <= e.prog.length ? o.pc : 0;
      e.prgm = o.prgm === true;
      e.ret = Array.isArray(o.ret) ? o.ret.filter((n) => Number.isInteger(n) && n >= 0 && n <= e.prog.length).slice(0, MAX_RETURNS) : [];
      e.idx = typeof o.idx === 'string' && /^[0-9]+$/.test(o.idx) ? big(o.idx, IDX_WS) : 0n;
    }
    const okF = (v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= F_MAX;
    if (o.fmode === 'sci' || (Number.isInteger(o.fmode) && o.fmode >= 0 && o.fmode <= 9)) {
      if (!o.fst || !['x', 'y', 'z', 't', 'l'].every((k) => okF(o.fst[k]))) throw bad();
      e.fmode = o.fmode;
      e.ws = FLOAT_WS; // estados salvos antes da etapa 4 guardavam outra palavra no decimal
      e.fst = { x: o.fst.x, y: o.fst.y, z: o.fst.z, t: o.fst.t, l: o.fst.l };
    }
    if (typeof o.fidx === 'number' && okF(o.fidx)) e.fidx = o.fidx;
    if (Array.isArray(o.fregs)) for (const [n, v] of o.fregs) if (Number.isInteger(n) && n >= 0 && n < e.regs.length && okF(v)) e.fregs.set(n, v);
    for (const k of ['x', 'y', 'z', 't', 'l']) e.st[k] = big(o.st[k], o.ws);
    o.regs.slice(0, e.regs.length).forEach((v, n) => { e.regs[n] = big(v, 64); }); // podem ser mais largos que a palavra atual
    return e;
  }
}
