// Visor das HP-10C e 11C: FIX, SCI, ENG e a digitação. Ficha: docs/referencia/hp10c-11c.md, §3.
// O arredondamento é feito sobre os 10 dígitos decimais do número (como na máquina), não sobre o binário.
const MARKS = { br: { dec: ',', thou: '.' }, us: { dec: '.', thou: ',' } };
const MAX_DIGITS = 10;
const MAX_SCI = 6; // casas depois do primeiro dígito no científico (mantissa de 7 dígitos)

const group = (int, locale) => int.replace(/\B(?=(\d{3})+(?!\d))/g, MARKS[locale].thou);
const expText = (e) => (e < 0 ? '-' : '') + String(Math.abs(e)).padStart(2, '0');
const pow10Int = (e) => Math.floor(e / 3) * 3;

// |x| em 10 dígitos significativos: d = "dddddddddd", e = expoente do primeiro dígito.
function parts(x) {
  const [m, e] = Math.abs(x).toExponential(MAX_DIGITS - 1).split('e');
  return { d: m.replace('.', ''), e: Number(e) };
}

// Arredonda (meio para cima) para `n` dígitos significativos; devolve a nova sequência e o novo expoente.
function roundSig({ d, e }, n) {
  if (n >= d.length) return { d: d.padEnd(n, '0'), e };
  let head = d.slice(0, n);
  if (d[n] >= '5') {
    head = (BigInt(head || '0') + 1n).toString().padStart(n, '0');
    if (head.length > n) return { d: head.slice(0, n) || head, e: e + 1 }; // 999… virou 1000…
  }
  return { d: head, e };
}

// Mantissa e expoente do científico (eng = expoente múltiplo de 3). `digits` é o número pedido em SCI n / ENG n.
function exponential(x, digits, eng, locale) {
  const base = parts(x);
  const shown = Math.min(digits, MAX_SCI) + 1;
  let r = roundSig(base, Math.min(digits, MAX_DIGITS - 1) + 1);
  let count = shown;
  if (r.e > 99) { // o arredondamento passaria de e99 (estouro): mostra os 7 dígitos sem arredondar
    r = base;
    count = MAX_SCI + 1;
    eng = false;
  }
  const e = eng ? pow10Int(r.e) : r.e;
  const intLen = r.e - e + 1;
  const total = Math.max(count, intLen);
  const d = r.d.slice(0, count).padEnd(total, '0');
  const sign = x < 0 ? '-' : '';
  return `${sign}${d.slice(0, intLen)}${MARKS[locale].dec}${d.slice(intLen)} ${expText(e)}`;
}

function fixed(x, digits, locale) {
  const sign = x < 0 ? '-' : '';
  if (x === 0) return '0' + MARKS[locale].dec + '0'.repeat(digits);
  const base = parts(x);
  // o primeiro dígito significativo não apareceria nem arredondando: científico (a confirmar o limite exato)
  const sig = base.e + 1 + digits;
  let r;
  if (sig < 0 || (sig === 0 && base.d[0] < '5')) return exponential(x, digits, false, locale);
  if (sig === 0) r = { d: '1', e: base.e + 1 };
  else r = roundSig(base, Math.min(sig, MAX_DIGITS));
  if (r.e >= MAX_DIGITS) return exponential(x, digits, false, locale);
  const intLen = Math.max(r.e + 1, 1);
  const decimals = Math.min(digits, MAX_DIGITS - intLen);
  const all = r.e >= 0 ? r.d.padEnd(intLen + decimals, '0') : ('0'.repeat(-r.e) + r.d).padEnd(intLen + decimals, '0');
  return sign + group(all.slice(0, intLen), locale) + MARKS[locale].dec + all.slice(intLen, intLen + decimals);
}

// fmt = { mode: 'fix' | 'sci' | 'eng', digits: 0..9 }
export function formatDisplay(x, fmt, locale = 'br') {
  if (fmt.mode === 'fix') return fixed(x, fmt.digits, locale);
  if (x === 0) return '0' + MARKS[locale].dec + '0'.repeat(Math.min(fmt.digits, MAX_SCI)) + ' 00';
  return exponential(x, fmt.digits, fmt.mode === 'eng', locale);
}

// Valor de X depois do RND: arredondado como o formato atual o mostra.
export function roundToDisplay(x, fmt) {
  if (x === 0) return 0;
  if (fmt.mode === 'fix') {
    const text = fixed(x, fmt.digits, 'us');
    return Number(text.includes(' ') ? text.replace(' ', 'e') : text.replace(/,/g, ''));
  }
  const r = roundSig(parts(x), fmt.digits + 1);
  return Math.sign(x) * Number(`${r.d[0]}.${r.d.slice(1)}e${r.e}`);
}

// Número sendo digitado (texto de Stack.entryText(), com 'e' no expoente). `dot` = a 10C mostra o ponto no fim.
export function formatEntry(entryText, locale = 'br', dot = false) {
  const [mant, exp] = entryText.split('e');
  const sign = mant.startsWith('-') ? '-' : '';
  const [int, frac] = mant.slice(sign.length).split('.');
  const mark = frac !== undefined || dot ? MARKS[locale].dec : '';
  const text = sign + group(int, locale) + mark + (frac ?? '');
  if (exp === undefined) return text;
  const neg = exp.startsWith('-');
  return `${text} ${neg ? '-' : ''}${exp.replace('-', '').padStart(2, '0')}`;
}
