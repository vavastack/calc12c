// Instruções das HP-10C e 11C: montagem das teclas (teclado e programa usam o mesmo caminho), linhas de programa,
// ISG/DSE e memória.
// Uma instrução é a lista de teclas que a formam, sem os prefixos desnecessários (ex.: ['gsb','sqrt'] = GSB A).
// Ficha: docs/referencia/hp10c-11c.md, §10 e §11.

import { round10 } from './number.js';

const LABEL_KEYS = { sqrt: 'A', exp: 'B', pow10: 'C', yx: 'D', recip: 'E' };
const REG_FN = { plus: 'add', minus: 'sub', times: 'mul', divide: 'div' };
const HYP_KEYS = ['sin', 'cos', 'tan'];
const isDigit = (id) => /^[0-9]$/.test(id);
const DROP = 'drop';
export const isPrefix = (id) => id === 'f' || id === 'g';

// Cada leitor recebe as teclas que vêm depois da operação e devolve:
// undefined = faltam teclas; null = a última tecla não serve; objeto = argumento completo.
function regArg(op, rest, p) {
  let i = 0;
  const fn = op === 'sto' ? REG_FN[rest[0]] ?? null : null;
  if (fn) i = 1;
  const key = rest[i];
  if (key === undefined) return undefined;
  if (isDigit(key)) return { fn, target: Number(key) };
  const indirect = p.keyById.get(key)?.ops.f;
  if (indirect === 'ind') return { fn, target: 'ind' };
  // STO + − × ÷ em .n ou em I não existe: a sequência é descartada por inteiro, sem executar a tecla
  if (fn && p.regCount > 10) {
    if (indirect === 'idx') return DROP;
    if (key === 'dot') return rest[i + 1] === undefined ? undefined : DROP;
  }
  // aritmética direta só em R0-R9; RI não aceita aritmética (ficha §8)
  if (p.regCount > 10 && !fn && key === 'dot') {
    if (rest[i + 1] === undefined) return undefined;
    return isDigit(rest[i + 1]) ? { fn, target: 10 + Number(rest[i + 1]) } : null;
  }
  if (!fn && indirect === 'idx') return { fn, target: 'I' };
  if (!fn && op === 'sto' && indirect === 'ran') return { fn, target: 'ran' };
  if (!fn && op === 'rcl' && p.rclSigma && key === 'sigma') return { fn, target: 'sigma' };
  return null;
}

const labelOf = (key) => (isDigit(key) ? key : LABEL_KEYS[key] ?? null);
const lineNumber = (digits, size) => {
  if (!digits.every(isDigit)) return null;
  return digits.length < size ? undefined : { line: Number(digits.join('')) };
};

function branchArg(op, rest, p) {
  const key = rest[0];
  if (key === undefined) return undefined;
  if (op === 'gto' && key === 'dot') {
    const n = lineNumber(rest.slice(1), p.lineDigits);
    return n && { goto: n.line };
  }
  if (!p.labels) return lineNumber(rest, p.lineDigits); // 10C: GTO nn
  if (p.keyById.get(key)?.ops.f === 'idx') return { indirect: true };
  const label = labelOf(key);
  return label && { label };
}

const digitArg = (rest) => (rest[0] === undefined ? undefined : isDigit(rest[0]) ? { n: Number(rest[0]) } : null);

const READERS = {
  sto: (rest, p) => regArg('sto', rest, p),
  rcl: (rest, p) => regArg('rcl', rest, p),
  gsb: (rest, p) => branchArg('gsb', rest, p),
  gto: (rest, p) => branchArg('gto', rest, p),
  lbl: (rest) => { if (rest[0] === undefined) return undefined; const label = labelOf(rest[0]); return label && { label }; },
  fix: digitArg, sci: digitArg, eng: digitArg, sf: digitArg, cf: digitArg, ftest: digitArg,
  hyp: (rest) => (rest[0] === undefined ? undefined : HYP_KEYS.includes(rest[0]) ? { fn: rest[0] } : null),
  ahyp: (rest) => (rest[0] === undefined ? undefined : HYP_KEYS.includes(rest[0]) ? { fn: rest[0] } : null),
};

// Estado da sequência de teclas `keys`:
//   { state: 'more', shift }        faltam teclas
//   { state: 'done', op, arg, line }
//   { state: 'restart', keys }      o prefixo foi abandonado: recomeça com estas teclas
//   { state: 'cancel' }             nada a fazer
export function parse(keys, p) {
  const key = (id) => p.keyById.get(id);
  const n = keys.length;
  // f CLEAR PREFIX desiste de qualquer sequência começada
  if (n >= 2 && keys[n - 2] === 'f' && key(keys[n - 1])?.ops.f === 'clearPrefix') {
    return { state: 'done', op: 'clearPrefix', arg: null, line: ['f', keys[n - 1]] };
  }
  let i = 0;
  let shift = null;
  while (i < n && isPrefix(keys[i])) shift = keys[i++]; // f depois de f ou g: vale o último
  if (i >= n) return { state: 'more', shift };
  const head = keys[i++];
  const op = key(head)?.ops[shift ?? 'none'];
  if (op === undefined) return { state: 'cancel' };
  if (/^label[A-E]$/.test(op)) {
    return { state: 'done', op: 'gsb', arg: { label: op.at(-1) }, line: ['gsb', head] };
  }
  if (op === 'idx' || op === 'ind') return { state: 'cancel' }; // I e (i) só valem depois de STO, RCL, GTO e GSB
  const start = shift ? [shift, head] : [head];
  const read = READERS[op];
  if (!read) return { state: 'done', op, arg: null, line: start };

  const rest = [];
  for (; i < n; i++) {
    if (keys[i] === 'f') continue; // prefixo desnecessário
    if (keys[i] === 'g') return { state: 'restart', keys: keys.slice(i) };
    rest.push(keys[i]);
    const arg = read(rest, p);
    if (arg === DROP) return { state: 'cancel' };
    if (arg) return { state: 'done', op, arg, line: [...start, ...rest] };
    if (arg === null) return { state: 'restart', keys: keys.slice(keys[i - 1] === 'f' ? i - 1 : i) };
  }
  return { state: 'more', shift: isPrefix(keys[n - 1]) ? keys[n - 1] : null };
}

// A linha está completa?
export function lineDone(rec, p) {
  return parse(rec, p).state === 'done';
}

// Funções que nunca viram linha de programa (11C p.88; 10C p.76).
const NOT_PROGRAMMABLE = new Set(['pr', 'sst', 'bst', 'bsp', 'clearPrgm', 'clearPrefix', 'mem', 'user']);
export const programmable = (ins) => !NOT_PROGRAMMABLE.has(ins.op) && ins.arg?.goto === undefined;

// Linha válida em um estado salvo: teclas do modelo, instrução completa, programável e escrita sem prefixo sobrando.
export function validLine(line, p) {
  if (!Array.isArray(line) || line.length === 0 || !line.every((k) => typeof k === 'string' && k !== 'on' && p.keyById.has(k))) return false;
  const r = parse(line, p);
  return r.state === 'done' && programmable(r) && r.line.join(' ') === line.join(' ');
}

// Código de uma tecla: linha 1-4 e coluna 1-9 e 0 do teclado original; os dígitos valem o próprio dígito.
export function keyCode(id, p) {
  if (isDigit(id)) return Number(id);
  const k = p.keyById.get(id);
  const row = k.row < 4 ? k.row + 1 : k.row - 3;
  const col = k.row < 4 ? k.col + 1 : k.col + 6;
  return row * 10 + (col % 10);
}

// Texto do visor para a linha n: "001-42,21,11", "002- 43 11", "004-  20" (10C: 2 dígitos e sem vírgulas).
export function lineText(n, line, p) {
  const tag = String(n).padStart(p.lineDigits, '0') + '-';
  if (!line) return tag;
  const codes = line.map((id) => keyCode(id, p));
  // 10C: o número da linha do GTO é um só elemento ("22 07")
  if (!p.labels && line[0] === 'gto') codes.splice(1, codes.length - 1, line.slice(1).join(''));
  const two = (c) => String(c).padStart(2, ' ');
  if (codes.length === 1) return `${tag}  ${codes[0]}`;
  if (codes.length === 2) return `${tag} ${two(codes[0])} ${two(codes[1])}`;
  return tag + codes.map(two).join(p.labels ? ',' : ' ');
}

// Número de controle nnnnn.xxxyy: contador, alvo (3 casas) e passo (2 casas; ausente = 1). Ficha §11.2.
function loopStep(v, sign) {
  const abs = Math.abs(v);
  const n = Math.trunc(abs);
  const text = abs.toPrecision(10);
  const frac = text.includes('e') ? '' : text.split('.')[1] ?? ''; // casas decimais como a máquina as guarda
  const five = Number((frac + '00000').slice(0, 5));
  const target = Math.floor(five / 100);
  const step = five % 100 || 1;
  const next = (v < 0 ? -n : n) + sign * step;
  // junta o novo contador às mesmas casas, arredondando no 10º dígito (meio para cima)
  const places = Math.max(0, 10 - String(Math.abs(next)).length);
  const kept = Math.round(Number('0.' + (frac || '0')) * 10 ** places + 1e-6) / 10 ** places;
  const value = (next < 0 ? -1 : 1) * round10(Math.abs(next) + kept);
  return { value, next, target };
}

export function isgStep(v) {
  const r = loopStep(v, 1);
  return { value: r.value, skip: r.next > r.target };
}

export function dseStep(v) {
  const r = loopStep(v, -1);
  return { value: r.value, skip: r.next <= r.target };
}

const STOP = ['gto', '0', '0']; // a 10C preenche a memória livre com GTO 00

// Memória de programa vazia: nenhuma linha (11C) ou o bloco inicial de GTO 00 (10C).
export function emptyProgram(p) {
  return p.editMode === 'overwrite' ? Array.from({ length: p.baseLines }, () => [...STOP]) : [];
}

// Mais um bloco de 7 linhas (10C).
export const growProgram = (prog) => prog.concat(Array.from({ length: 7 }, () => [...STOP]));

// Tamanho de memória possível para o modelo.
export function validSize(length, p) {
  if (length > p.maxLines) return false;
  return p.editMode !== 'overwrite' || (length >= p.baseLines && (length - p.baseLines) % 7 === 0);
}

// Memória compartilhada: `lines` linhas (ocupadas na 11C, alocadas na 10C) → linhas livres antes da próxima conversão,
// registradores que restam e o nome do próximo a ser convertido.
export function memInfo(lines, p) {
  const converted = Math.max(0, Math.ceil((lines - p.baseLines) / 7));
  const regs = p.regCount - converted;
  const next = regs > 0 ? (regs > 10 ? '.' + (regs - 11) : String(regs - 1)) : '';
  return { free: p.baseLines + 7 * converted - lines, regs, next };
}
