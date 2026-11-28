// Instruções da HP-15C: montagem das teclas (teclado e programa usam o mesmo caminho), linhas, bytes e memória.
// Uma instrução é a lista de teclas que a formam, sem o f desnecessário (ex.: ['sto','plus','sqrt'] = STO + A).
// A linha gravada em modo USER que acessa matriz começa com 'u' (p.176). Ficha: docs/referencia/hp15c.md.
import { keyCode, isPrefix } from './programsci.js';

// Depois de outro prefixo, as teclas de cima valem A-E, TAN vale I e COS vale (i).
const LETTERS = { sqrt: 'A', exp: 'B', pow10: 'C', yx: 'D', recip: 'E' };
const REG_FN = { plus: 'add', minus: 'sub', times: 'mul', divide: 'div' };
const HYP_KEYS = ['sin', 'cos', 'tan'];
const isDigit = (id) => /^[0-9]$/.test(id);
const COMMON = 97; // área comum = 97 − dd registradores
export const COMPLEX_REGISTERS = 5; // pilha imaginária

// Cada leitor recebe as teclas depois da operação: undefined = faltam teclas; null = a última não serve.
function digitOr(rest, extra = {}) {
  const key = rest[0];
  if (key === undefined) return undefined;
  if (isDigit(key)) return { n: Number(key) };
  return extra[key] ?? null;
}

const letter = (key, build) => (key === undefined ? undefined : LETTERS[key] ? build(LETTERS[key]) : null);

// Registrador (0-9, .0-.9), I, (i) ou elemento de matriz.
function targetArg(rest) {
  const key = rest[0];
  if (key === undefined) return undefined;
  if (isDigit(key)) return { target: Number(key) };
  if (key === 'dot') return rest[1] === undefined ? undefined : isDigit(rest[1]) ? { target: 10 + Number(rest[1]) } : null;
  if (key === 'tan') return { target: 'I' };
  if (key === 'cos') return { target: 'ind' };
  return letter(key, (m) => ({ target: 'mat', m }));
}

function storageArg(op, rest) {
  const key = rest[0];
  if (key === undefined) return undefined;
  const fn = REG_FN[key] ?? null;
  if (fn) {
    const t = targetArg(rest.slice(1));
    return t && { fn, ...t };
  }
  if (key === 'g') { // elemento indicado pela pilha
    const next = rest[1];
    if (next === 'cos') return { target: 'elem', m: 'ind' };
    return letter(next, (m) => ({ target: 'elem', m }));
  }
  if (key === 'enter') return { target: 'ran' };
  if (key === 'eex') return { target: 'result' };
  if (key === 'chs') return letter(rest[1], (m) => ({ target: 'matrix', m }));
  if (op === 'rcl' && key === 'sigma') return { target: 'sigma' };
  if (op === 'rcl' && key === 'sin') { // RCL DIM
    const next = rest[1];
    if (next === 'tan') return { target: 'dim', m: 'I' };
    if (next === 'cos') return { target: 'dim', m: 'ind' };
    return letter(next, (m) => ({ target: 'dim', m }));
  }
  const t = targetArg(rest);
  return t && { fn: null, ...t };
}

function labelArg(rest, indirect) {
  const key = rest[0];
  if (key === undefined) return undefined;
  if (isDigit(key)) return { label: key };
  if (key === 'dot') return rest[1] === undefined ? undefined : isDigit(rest[1]) ? { label: '.' + rest[1] } : null;
  if (indirect && key === 'tan') return { indirect: true };
  return letter(key, (label) => ({ label }));
}

function gtoArg(rest) {
  if (rest[0] !== 'chs') return labelArg(rest, true);
  const digits = rest.slice(1);
  if (!digits.every(isDigit)) return null;
  return digits.length < 3 ? undefined : { goto: Number(digits.join('')) };
}

const flagArg = (rest) => digitOr(rest, { tan: { n: 'I' } });
const hypArg = (rest) => (rest[0] === undefined ? undefined : HYP_KEYS.includes(rest[0]) ? { fn: rest[0] } : null);

const READERS = {
  sto: (rest) => storageArg('sto', rest),
  rcl: (rest) => storageArg('rcl', rest),
  gto: gtoArg,
  gsb: (rest) => labelArg(rest, true),
  lbl: (rest) => labelArg(rest, false),
  solve: (rest) => labelArg(rest, false),
  integ: (rest) => labelArg(rest, false),
  fix: flagArg, sci: flagArg, eng: flagArg, sf: flagArg, cf: flagArg, ftest: flagArg,
  test: (rest) => digitOr(rest),
  matrix: (rest) => digitOr(rest),
  hyp: hypArg,
  ahyp: hypArg,
  xch: targetArg,
  dse: targetArg,
  isg: targetArg,
  result: (rest) => letter(rest[0], (m) => ({ m })),
  dim: (rest) => {
    if (rest[0] === 'tan') return { m: 'I' };
    if (rest[0] === 'cos') return { m: 'ind' };
    return letter(rest[0], (m) => ({ m }));
  },
};

const matrixAccess = (op, arg) => (op === 'sto' || op === 'rcl') && !arg.fn && (arg.target === 'mat' || arg.target === 'ind');

// Mesmo contrato do parse das outras científicas:
//   { state: 'more', shift } | { state: 'done', op, arg, line } | { state: 'restart', keys } | { state: 'cancel' }
export function parse15(keys, p) {
  if (keys[0] === 'u') {
    const r = parse15(keys.slice(1), p);
    if (r.state !== 'done' || !matrixAccess(r.op, r.arg ?? {})) return { state: 'cancel' };
    return { ...r, arg: { ...r.arg, user: true }, line: ['u', ...r.line] };
  }
  const key = (id) => p.keyById.get(id);
  const n = keys.length;
  if (n >= 2 && keys[n - 2] === 'f' && key(keys[n - 1])?.ops.f === 'clearPrefix') {
    return { state: 'done', op: 'clearPrefix', arg: null, line: ['f', keys[n - 1]] };
  }
  let i = 0;
  let shift = null;
  while (i < n && isPrefix(keys[i])) shift = keys[i++];
  if (i >= n) return { state: 'more', shift };
  const head = keys[i++];
  const op = key(head)?.ops[shift ?? 'none'];
  if (op === undefined) return { state: 'cancel' };
  if (/^label[A-E]$/.test(op)) return { state: 'done', op: 'gsb', arg: { label: op.at(-1) }, line: ['gsb', head] };
  const start = shift ? [shift, head] : [head];
  const read = READERS[op];
  if (!read) return { state: 'done', op, arg: null, line: start };

  const rest = [];
  for (; i < n; i++) {
    if (keys[i] === 'f') continue; // prefixo desnecessário
    // g só entra na sequência logo depois de STO ou RCL (elemento indicado pela pilha)
    if (keys[i] === 'g' && !((op === 'sto' || op === 'rcl') && rest.length === 0)) return { state: 'restart', keys: keys.slice(i) };
    rest.push(keys[i]);
    const arg = read(rest);
    if (arg) return { state: 'done', op, arg, line: [...start, ...rest] };
    if (arg === null) return { state: 'restart', keys: keys.slice(keys[i - 1] === 'f' ? i - 1 : i) };
  }
  return { state: 'more', shift: isPrefix(keys[n - 1]) ? keys[n - 1] : null };
}

// Funções que não viram linha de programa (p.80). SOLVE e ∫ entram na parte 2.
const NOT_PROGRAMMABLE = new Set(['pr', 'sst', 'bst', 'bsp', 'clearPrgm', 'clearPrefix', 'mem', 'user', 'showIm', 'solve', 'integ']);
export const programmable15 = (ins) => !NOT_PROGRAMMABLE.has(ins.op) && ins.arg?.goto === undefined;

// A linha como deve ser gravada: no modo USER o acesso a matriz ganha o 'u'.
export function storedLine(ins, user) {
  return user && ins.line[0] !== 'u' && matrixAccess(ins.op, ins.arg ?? {}) ? ['u', ...ins.line] : ins.line;
}

export function validLine15(line, p) {
  if (!Array.isArray(line) || line.length === 0 || !line.every((k) => typeof k === 'string' && k !== 'on' && (k === 'u' || p.keyById.has(k)))) return false;
  const r = parse15(line, p);
  return r.state === 'done' && programmable15(r) && r.line.join(' ') === line.join(' ');
}

// "001-42,21,11", "005- 43 32", "006-44,40,.1"; a linha gravada em USER mostra "u" no lugar do traço.
export function lineText15(n, line, p) {
  const user = line?.[0] === 'u';
  const tag = String(n).padStart(p.lineDigits, '0') + (user ? 'u' : '-');
  if (!line) return tag;
  const keys = user ? line.slice(1) : line;
  const codes = [];
  for (let i = 0; i < keys.length; i++) {
    // ".1" é um código só
    if (keys[i] === 'dot' && i > 0 && /^[0-9]$/.test(keys[i + 1] ?? '')) codes.push('.' + keys[++i]);
    else codes.push(keyCode(keys[i], p));
  }
  const two = (c) => String(c).padStart(2, ' ');
  if (codes.length === 1) return `${tag}  ${codes[0]}`;
  if (codes.length === 2) return `${tag} ${two(codes[0])} ${two(codes[1])}`;
  return tag + codes.map(two).join(',');
}

// Instruções de 2 bytes (p.218); as outras ocupam 1.
export function lineBytes(line, p) {
  const { op, arg } = parse15(line, p);
  const two = () => {
    if (['lbl', 'gto', 'gsb'].includes(op)) return Boolean(arg.label?.startsWith('.'));
    if (['sf', 'cf', 'ftest', 'fix', 'sci', 'eng', 'solve', 'integ', 'matrix'].includes(op)) return true;
    if (['xch', 'dse', 'isg'].includes(op)) return arg.target === 'mat' || (Number.isInteger(arg.target) && arg.target >= 2);
    if (op !== 'sto' && op !== 'rcl') return false;
    if (arg.fn) return true;
    if (arg.target === 'matrix') return op === 'sto';
    if (arg.target === 'elem') return arg.m === 'ind';
    return Boolean(arg.user);
  };
  return two() ? 2 : 1;
}

// Memória (Apêndice C): área comum, o que está em uso e o que sobra.
export function memory15({ dd, bytes, elements, complex }) {
  const common = COMMON - dd;
  const pp = Math.ceil(bytes / 7);
  const uncommitted = common - pp - elements - (complex ? COMPLEX_REGISTERS : 0);
  return { dd, common, pp, b: pp * 7 - bytes, uncommitted };
}
